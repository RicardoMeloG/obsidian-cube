// Lambda entry for the match-log receiver (spec 015, D-2/D-4).
// @aws-sdk/client-s3 ships with the Node.js 22 runtime; nothing is bundled.
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3'
import { handleRequest } from './logic.mjs'
import { createBrakes, viewerIp } from './brakes.mjs'

const s3 = new S3Client({})
const allowedOrigins = JSON.parse(process.env.ALLOWED_ORIGINS ?? '[]')
const bucket = process.env.BUCKET
// One per instance, kept while the instance lives (brakes.mjs).
const brakes = createBrakes()

export async function handler(event) {
  const result = handleRequest(
    {
      method: event.requestContext?.http?.method,
      headers: event.headers ?? {},
      body: event.body ?? '',
      isBase64Encoded: event.isBase64Encoded,
    },
    { allowedOrigins },
  )

  if (result.status === 204) {
    const ip = viewerIp(event.headers)
    // Whether the brake found the viewer, never the address (spec 013, E-03).
    const seen = `ip=${ip ? 'found' : 'none'}`
    const version = { ip, key: result.key, waves: result.waves, result: result.result }
    const refusal = brakes.take(version, Date.now())
    if (refusal) {
      // The object key names the match (a random UUID, logged on stores too), so a
      // refusal can be tied to its match without the address (spec 026).
      console.log(`refused ${refusal.status} ${refusal.reason} ${result.key} ${seen}`)
      const headers = refusal.retryAfter ? { 'retry-after': String(refusal.retryAfter) } : {}
      return { statusCode: refusal.status, headers, body: refusal.reason }
    }
    await s3.send(new PutObjectCommand({
      Bucket: bucket,
      Key: result.key,
      Body: result.json,
      ContentType: 'application/json',
    }))
    // Only a write that succeeded makes the version known: a failed one throws
    // before this line, and the same version is welcome again (spec 026).
    brakes.stored(version, Date.now())
    console.log(`stored ${result.key} ${Buffer.byteLength(result.json, 'utf8')} bytes ${seen}`)
    return { statusCode: 204 }
  }

  console.log(`refused ${result.status} ${result.reason}`)
  return { statusCode: result.status, body: result.reason }
}
