// The cost ceiling in the architecture (spec 014; docs/roadmap.md): resources
// billed outside the CloudFront flat-rate Free plan, or by the hour, never
// reach a deploy. Every stack is synthesised with every switch on, so a slip
// in any construct is caught here, not in the bill (pending item dt-35).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
const require = createRequire(import.meta.url)
// The CDK app's own compiler settings; the root is set because this test
// loads lib/ without bin/.
require('ts-node').register({ transpileOnly: true, compilerOptions: { rootDir: fileURLToPath(new URL('..', import.meta.url)) } })
const cdk = require('aws-cdk-lib')
const { Template } = require('aws-cdk-lib/assertions')
const { StaticSiteStack } = require('../lib/static-site-stack.ts')
const { CostGuardStack } = require('../lib/cost-guard-stack.ts')

const contactContext = {
  siteDomains: ['example.com', 'www.example.com'],
  certificateArn: 'arn:aws:acm:us-east-1:123456789012:certificate/abc',
  webAclArn: 'arn:aws:wafv2:us-east-1:123456789012:global/webacl/acl-name/abc-123',
  turnstileSitekey: '0x' + 'k'.repeat(22),
  contactSender: 'sender@example.com',
  contactRecipient: 'owner@example.com',
}
const app = new cdk.App({
  context: {
    ...contactContext,
    contactForm: true,
    visitLogs: true,
    wafSamples: true,
    githubDeploySubject: 'repo:owner@1/site@2',
    matchLogOrigins: ['https://example.github.io'],
  },
})
const stacks = [
  new StaticSiteStack(app, 'Site'),
  new CostGuardStack(app, 'CostGuard', { distributionId: 'E123EXAMPLE', limitUsd: 20 }),
]
const resources = stacks.flatMap((stack) => Object.entries(Template.fromStack(stack).toJSON().Resources).map(([id, resource]) => ({ stack: stack.stackName, id, ...resource })))

// Billed by the hour or by capacity, or outside the flat-rate plan.
const FORBIDDEN = [
  /^AWS::EC2::(NatGateway|Instance|LaunchTemplate|VPCEndpoint|TransitGateway)/,
  /^AWS::AutoScaling::/,
  /^AWS::RDS::/,
  /^AWS::ElastiCache::/,
  /^AWS::OpenSearchService::/,
  /^AWS::ECS::|^AWS::EKS::/,
  /^AWS::KMS::Key$/,
  /^AWS::SecretsManager::/,
  /^AWS::Kinesis/,
  /^AWS::ElasticLoadBalancing/,
  // The plan's web ACL is created by the console with the subscription; a
  // second one from the stack would be billed by the pay-as-you-go WAF.
  /^AWS::WAFv2::WebACL$/,
]

test('the stacks synthesise resources of every switch', () => {
  const types = new Set(resources.map((resource) => resource.Type))
  for (const type of ['AWS::CloudFront::Distribution', 'AWS::Lambda::Function', 'AWS::S3::Bucket', 'AWS::IAM::OIDCProvider', 'AWS::Events::Rule', 'AWS::Logs::Delivery']) {
    assert.ok(types.has(type), type)
  }
})

test('no resource billed by the hour or outside the flat-rate plan', () => {
  const found = resources.filter((resource) => FORBIDDEN.some((rule) => rule.test(resource.Type))).map((resource) => `${resource.stack}/${resource.id} ${resource.Type}`)
  assert.deepEqual(found, [])
})

test('no Lambda in a VPC (it would need a NAT gateway to reach AWS)', () => {
  const inVpc = resources.filter((resource) => resource.Type === 'AWS::Lambda::Function' && resource.Properties?.VpcConfig).map((resource) => resource.id)
  assert.deepEqual(inVpc, [])
})

test('every Lambda has a reserved concurrency and a timeout of at most five minutes', () => {
  // The cost guard's own function is exempt from the concurrency rule: it must
  // always find room to disable the distribution (spec 014).
  for (const fn of resources.filter((resource) => resource.Type === 'AWS::Lambda::Function')) {
    const timeout = fn.Properties.Timeout ?? 3
    assert.ok(timeout <= 300, `${fn.id} timeout ${timeout}`)
    if (fn.stack !== 'CostGuard') assert.ok(Number.isInteger(fn.Properties.ReservedConcurrentExecutions), `${fn.id} has no reserved concurrency`)
  }
})

test('every log group expires its logs', () => {
  for (const group of resources.filter((resource) => resource.Type === 'AWS::Logs::LogGroup')) {
    assert.ok(Number.isInteger(group.Properties?.RetentionInDays), `${group.id} keeps logs forever`)
  }
})

test('the site bucket keeps old versions for a bounded time (ADR 004 slice 1, dt-32)', () => {
  const site = resources.find((resource) => resource.stack === 'Site' && resource.Type === 'AWS::S3::Bucket' && resource.id.startsWith('SiteBucket'))
  assert.equal(site.Properties.VersioningConfiguration?.Status, 'Enabled')
  const rule = site.Properties.LifecycleConfiguration?.Rules?.find((r) => r.NoncurrentVersionExpiration)
  assert.ok(rule && rule.NoncurrentVersionExpiration.NoncurrentDays <= 90, 'old versions must expire')
})

test('www answers a redirect to the bare domain on the default behaviour (dt-34)', () => {
  const fn = resources.find((resource) => resource.Type === 'AWS::CloudFront::Function' && resource.id.startsWith('CleanPaths'))
  assert.match(fn.Properties.FunctionCode, /statusCode: 301/)
})

test('the match log behaviour passes the viewer address from the edge (spec 016 D-1)', () => {
  const fn = resources.find((resource) => resource.Type === 'AWS::CloudFront::Function' && resource.id.startsWith('ViewerIp'))
  assert.match(fn.Properties.FunctionCode, /event\.viewer\.ip/)
  const distribution = resources.find((resource) => resource.Type === 'AWS::CloudFront::Distribution')
  const api = distribution.Properties.DistributionConfig.CacheBehaviors.find((behavior) => behavior.PathPattern === '/api/iron-bastion/*')
  assert.ok(api.FunctionAssociations.some((association) => association.EventType === 'viewer-request'), 'no viewer-request function on the receiver')
})

const contactSite = (options) => new StaticSiteStack(new cdk.App({ context: { ...contactContext, ...options } }), 'Site')

test('contact is opt-in, independently of match logs (spec 027)', () => {
  for (const options of [{}, { contactForm: 'false', matchLogOrigins: ['https://example.com'] }]) {
    const off = Template.fromStack(contactSite(options))
    off.resourceCountIs('AWS::DynamoDB::Table', 0)
    assert.doesNotMatch(JSON.stringify(off.findResources('AWS::CloudFront::Distribution')), /\/api\/contact/)
    assert.doesNotMatch(JSON.stringify(off.toJSON()), /ContactForm|sender@example\.com/)
  }
  const on = Template.fromStack(contactSite({ contactForm: 'true' }))
  on.resourceCountIs('AWS::Lambda::Url', 1)
  assert.match(JSON.stringify(on.findResources('AWS::CloudFront::Distribution')), /\/api\/contact/)
})

test('contact fails synthesis without a protected site or fixed mailboxes', () => {
  for (const [key, bad] of [
    ['webAclArn', ''], ['webAclArn', 'regional'], ['siteDomains', []], ['siteDomains', ['example.com/path']],
    ['turnstileSitekey', undefined], ['turnstileSitekey', '1x00000000000000000000AA'],
    ['certificateArn', ''], ['contactSender', undefined], ['contactSender', '*@example.com'],
    ['contactRecipient', ''], ['contactRecipient', 'owner@example.com\nBcc: other@example.com'],
  ]) {
    assert.throws(() => contactSite({ contactForm: true, [key]: bad }), new RegExp(key))
  }
})

const contactResource = (type) => resources.find((r) => r.id.startsWith('ContactForm') && r.Type === type)

test('the contact URL is IAM-only, signed by this distribution and receives the viewer address', () => {
  const distribution = resources.find((r) => r.Type === 'AWS::CloudFront::Distribution')
  const config = distribution.Properties.DistributionConfig
  const api = config.CacheBehaviors.find((b) => b.PathPattern === '/api/contact')
  assert.equal(config.WebACLId, contactContext.webAclArn)
  assert.equal(api.ViewerProtocolPolicy, 'https-only')
  assert.ok(api.AllowedMethods.includes('POST') && api.AllowedMethods.includes('GET'))
  assert.equal(api.CachePolicyId, cdk.aws_cloudfront.CachePolicy.CACHING_DISABLED.cachePolicyId)
  assert.equal(api.OriginRequestPolicyId, cdk.aws_cloudfront.OriginRequestPolicy.ALL_VIEWER_EXCEPT_HOST_HEADER.originRequestPolicyId)
  const viewer = api.FunctionAssociations.find((a) => a.EventType === 'viewer-request')
  assert.match(viewer.FunctionARN['Fn::GetAtt'][0], /^ViewerIp/)
  const origin = config.Origins.find((o) => o.Id === api.TargetOriginId)
  const oac = resources.find((r) => r.id === origin.OriginAccessControlId['Fn::GetAtt'][0]).Properties.OriginAccessControlConfig
  assert.equal(oac.OriginAccessControlOriginType, 'lambda')
  assert.equal(oac.SigningBehavior, 'always')
  const url = contactResource('AWS::Lambda::Url')
  assert.match(JSON.stringify(origin.DomainName), new RegExp(url.id))
  assert.equal(url.Properties.AuthType, 'AWS_IAM')
  const grants = resources.filter((r) => r.Type === 'AWS::Lambda::Permission' && r.Properties.FunctionName['Fn::GetAtt']?.[0] === url.id)
  assert.deepEqual(grants.map((g) => g.Properties.Action).sort(), ['lambda:InvokeFunction', 'lambda:InvokeFunctionUrl'])
  for (const { Properties: grant } of grants) {
    assert.equal(grant.Principal, 'cloudfront.amazonaws.com')
    assert.match(JSON.stringify(grant.SourceArn), new RegExp(distribution.id))
    if (grant.Action === 'lambda:InvokeFunction') assert.equal(grant.InvokedViaFunctionUrl, true)
  }
})

test('contact can only update expiring counters, read two parameters and send to the owner', () => {
  const table = contactResource('AWS::DynamoDB::Table')
  assert.equal(table.Properties.BillingMode, 'PAY_PER_REQUEST')
  assert.deepEqual(table.Properties.OnDemandThroughput, { MaxReadRequestUnits: 12, MaxWriteRequestUnits: 12 })
  assert.deepEqual(table.Properties.KeySchema, [{ AttributeName: 'id', KeyType: 'HASH' }])
  assert.deepEqual(table.Properties.TimeToLiveSpecification, { AttributeName: 'expires', Enabled: true })
  const fn = contactResource('AWS::Lambda::Function').Properties
  assert.equal(fn.ReservedConcurrentExecutions, 2)
  assert.equal(fn.Timeout, 10)
  assert.deepEqual(fn.Environment.Variables, {
    CONTACT_SENDER: contactContext.contactSender,
    CONTACT_RECIPIENT: contactContext.contactRecipient,
    ORIGINS: JSON.stringify(['https://example.com', 'https://www.example.com']),
    COUNTERS_TABLE: { Ref: table.id },
    TURNSTILE_SITEKEY: contactContext.turnstileSitekey,
    TURNSTILE_PARAMETER: '/obsidian-cube/contact/turnstile-secret',
    HASH_PARAMETER: '/obsidian-cube/contact/hash-key',
  })
  const policies = contactResource('AWS::IAM::Policy').Properties.PolicyDocument.Statement
  assert.deepEqual(policies.map((s) => s.Action).sort(), ['dynamodb:UpdateItem', 'ses:SendEmail', 'ssm:GetParameter'])
  const update = policies.find((s) => s.Action === 'dynamodb:UpdateItem')
  assert.deepEqual(update.Resource, { 'Fn::GetAtt': [table.id, 'Arn'] })
  assert.deepEqual(update.Condition['ForAnyValue:StringEquals']['dynamodb:EnclosingOperation'], ['TransactWriteItems'])
  const parameter = policies.find((s) => s.Action === 'ssm:GetParameter')
  assert.deepEqual(parameter.Resource.map(r => r['Fn::Join'][1].at(-1)), [
    ':parameter/obsidian-cube/contact/hash-key', ':parameter/obsidian-cube/contact/turnstile-secret',
  ])
  const mail = policies.find((s) => s.Action === 'ses:SendEmail')
  assert.doesNotMatch(JSON.stringify(mail.Resource), /\*/)
  assert.equal(mail.Condition.StringEquals['ses:FromAddress'], contactContext.contactSender)
  assert.deepEqual(mail.Condition['ForAllValues:StringEquals']['ses:Recipients'], [contactContext.contactRecipient])
})
