// Read-only release check for spec 027. No mail, parameter value, resource
// creation or raw AWS output. The local profile and addresses stay out of git.
import { execFileSync } from 'node:child_process'
import { mailbox } from '../lib/mailbox.cjs'

const hashKey = '/obsidian-cube/contact/hash-key'

function readAws(service, operation, ...args) {
  try {
    return JSON.parse(execFileSync('aws', [
      service, operation, ...args, '--output', 'json', '--no-cli-pager',
    ], { encoding: 'utf8', stdio: 'pipe', timeout: 30000 }))
  } catch (error) {
    if (operation === 'get-email-identity' && /NotFoundException/.test(error.stderr)) return null
    // Error messages and command arguments can contain addresses or account IDs.
    throw new Error('Could not run ' + service + ' ' + operation + '. Check AWS CLI, session, region and read permissions.')
  }
}

export function checkContact(env, read = readAws) {
  for (const name of ['AWS_PROFILE', 'AWS_REGION', 'CONTACT_SENDER', 'CONTACT_RECIPIENT']) {
    if (!env[name]?.trim()) throw new Error('Missing ' + name)
  }
  if (!/^0x[A-Za-z0-9_-]{18,128}$/.test(env.TURNSTILE_SITEKEY ?? '')) throw new Error('Missing production TURNSTILE_SITEKEY')
  const from = mailbox(env.CONTACT_SENDER, 'CONTACT_SENDER').split('@')[1]
  const to = mailbox(env.CONTACT_RECIPIENT, 'CONTACT_RECIPIENT').split('@')[1]
  const stack = read('cloudformation', 'describe-stacks', '--stack-name', 'ObsidianCubeStaticSite').Stacks?.[0]
  if (!['CREATE_COMPLETE', 'UPDATE_COMPLETE', 'UPDATE_ROLLBACK_COMPLETE'].includes(stack?.StackStatus)) {
    throw new Error('Check the static site stack and region.')
  }
  const account = read('sesv2', 'get-account')
  const quota = account.SendQuota
  if (!account.SendingEnabled || !(quota?.MaxSendRate > 0) ||
      !(quota.Max24HourSend === -1 || quota.Max24HourSend > quota.SentLast24Hours)) {
    throw new Error('SES sending is disabled or the sending quota is unavailable.')
  }
  const identity = name => read('sesv2', 'get-email-identity', '--email-identity', name)
  const domain = identity(from)
  if (!domain?.VerifiedForSendingStatus || !domain.DkimAttributes?.SigningEnabled || domain.DkimAttributes.Status !== 'SUCCESS') {
    throw new Error('Verify the sender domain and enable DKIM in this region.')
  }
  if (!account.ProductionAccessEnabled && from !== to &&
      !identity(to)?.VerifiedForSendingStatus && !identity(env.CONTACT_RECIPIENT)?.VerifiedForSendingStatus) {
    throw new Error('Verify the recipient or its domain in the SES sandbox.')
  }
  for (const name of [hashKey, '/obsidian-cube/contact/turnstile-secret']) {
    const params = read('ssm', 'describe-parameters', '--parameter-filters', 'Key=Name,Option=Equals,Values=' + name)
    if (!params.Parameters?.some(p => p.Name === name && p.Type === 'SecureString')) {
      throw new Error('Missing SecureString metadata for ' + name)
    }
  }
  return {
    sandbox: !account.ProductionAccessEnabled,
    remaining24h: quota.Max24HourSend === -1 ? 'unlimited' : quota.Max24HourSend - quota.SentLast24Hours,
    sendRate: quota.MaxSendRate,
  }
}

if (import.meta.main) {
  try {
    console.log('Contact prerequisites checked. Route and delivery remain untested.', checkContact(process.env))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
