import { verifyTurnstile } from './captcha.mjs'
import { receive } from './contact.mjs'

// Keep Lambda event decoding and the transaction contract testable offline.
export function contactHandler(env, aws) {
  const service = {
    origins: JSON.parse(env.ORIGINS),
    sender: env.CONTACT_SENDER,
    recipient: env.CONTACT_RECIPIENT,
    sitekey: env.TURNSTILE_SITEKEY,
    async verify(token, ip, origin, hash) {
      const { Parameter } = await aws.getParameter({ Name: env.TURNSTILE_PARAMETER, WithDecryption: true })
      return verifyTurnstile(aws.fetch, Parameter, token, ip, origin, hash)
    },
    async parameter() {
      const result = await aws.getParameter({ Name: env.HASH_PARAMETER, WithDecryption: true })
      return result.Parameter
    },
    async reserve(slots) {
      const TransactItems = slots.map(({ id, limit, expires }) => ({
        Update: {
          TableName: env.COUNTERS_TABLE,
          Key: { id: { S: id } },
          ConditionExpression: 'attribute_not_exists(#n) OR #n < :limit',
          UpdateExpression: 'SET #ttl = :expires ADD #n :one',
          ExpressionAttributeNames: { '#n': 'used', '#ttl': 'expires' },
          ExpressionAttributeValues: {
            ':one': { N: '1' },
            ':limit': { N: String(limit) },
            ':expires': { N: String(expires) },
          },
        },
      }))
      try {
        await aws.transact({ TransactItems })
        return true
      } catch (error) {
        if (error.CancellationReasons?.some(({ Code }) => Code === 'ConditionalCheckFailed')) return false
        throw error
      }
    },
    send: aws.sendEmail,
  }

  return (event) => {
    const body = event.isBase64Encoded ? Buffer.from(event.body ?? '', 'base64').toString('utf8') : event.body
    return receive({ method: event.requestContext.http.method, headers: event.headers, body }, service)
  }
}
