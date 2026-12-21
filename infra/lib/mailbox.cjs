const domain = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/

// These values enter SES identity ARNs and conditions. In particular, reject
// wildcards, variable substitutions, display names and multiple addresses.
function mailbox(value, key) {
  if (typeof value === 'string' && value.length <= 254) {
    const [local, host, extra] = value.split('@')
    if (local.length <= 64 && /^[a-z0-9_+-]+(?:\.[a-z0-9_+-]+)*$/i.test(local) && host && domain.test(host) && extra === undefined) {
      return value
    }
  }
  throw new Error(key + ' must be one fixed email address')
}

module.exports = { domain, mailbox }
