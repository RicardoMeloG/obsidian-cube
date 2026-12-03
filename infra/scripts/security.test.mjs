import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { MINIMATCH, patchArchive, verifySource } from './prepare-cdk.mjs'
const require = createRequire(import.meta.url)

test('rejects a CDK source whose checksum is not the pinned upstream checksum', () => {
  assert.throws(() => verifySource(Buffer.from('untrusted source')), /integrity mismatch/)
})

test('rejects an archive without the expected manifest and bundled dependency', () => {
  assert.throws(() => patchArchive(Buffer.alloc(1024)), /layout changed/)
})

// The first minimatch clear of the advisories of 2026-12-02. A floor of the
// test's own: the pin may move up with the script, never below this.
const MINIMATCH_FLOOR = '11.0.8'
const atLeast = (version, floor) => {
  const [a, b] = [version, floor].map((value) => value.split('.').map(Number))
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i]
  return true
}

test('CDK resolves the patched minimatch installed by npm', () => {
  const cdkRoot = dirname(require.resolve('aws-cdk-lib/package.json'))
  const minimatch = require.resolve('minimatch/package.json', { paths: [cdkRoot] })
  const version = JSON.parse(readFileSync(minimatch, 'utf8')).version
  assert.equal(version, MINIMATCH)
  assert.ok(atLeast(version, MINIMATCH_FLOOR), `minimatch ${version} is below ${MINIMATCH_FLOOR}`)
})

test('the minimatch floor compares versions by number', () => {
  assert.equal(atLeast('11.0.10', MINIMATCH_FLOOR), true)
  assert.equal(atLeast('11.0.8', MINIMATCH_FLOOR), true)
  assert.equal(atLeast('12.0.0', MINIMATCH_FLOOR), true)
  assert.equal(atLeast('11.0.7', MINIMATCH_FLOOR), false)
  assert.equal(atLeast('11.0.5', MINIMATCH_FLOOR), false)
  assert.equal(atLeast('10.9.9', MINIMATCH_FLOOR), false)
})

test('CDK asset exclusions still match nested paths and brace patterns', () => {
  const { IgnoreStrategy } = require('aws-cdk-lib')
  const root = resolve('asset-fixture')
  const strategy = IgnoreStrategy.glob(root, ['**/node_modules/**', '**/*.test.ts', 'src/{generated,fixtures}/**'])
  for (const path of ['node_modules/a/index.js', 'src/unit.test.ts', 'src/generated/schema.ts', 'src/fixtures/example.json']) {
    assert.equal(strategy.ignores(resolve(root, path)), true, path)
  }
  assert.equal(strategy.ignores(resolve(root, 'src/main.ts')), false)
})
