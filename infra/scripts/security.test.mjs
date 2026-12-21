import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
const require = createRequire(import.meta.url)

// The first minimatch clear of the advisories of 2026-12-02. A floor of the
// test's own, independent of the bundled version.
const MINIMATCH_FLOOR = '11.0.8'
const atLeast = (version, floor) => {
  const [a, b] = [version, floor].map((value) => value.split('.').map(Number))
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i]
  return true
}

const cdk = createRequire(require.resolve('aws-cdk-lib/package.json'))
const schema = createRequire(cdk.resolve('@aws-cdk/cloud-assembly-schema'))

test('CDK resolves a patched minimatch', () => {
  const { version } = cdk('minimatch/package.json')
  assert.ok(atLeast(version, MINIMATCH_FLOOR), `minimatch ${version} is below ${MINIMATCH_FLOOR}`)
})

for (const [name, resolver] of [['CDK', cdk], ['cloud assembly schema', schema]]) {
  test(`${name} resolves a patched semver`, () => {
    const { version } = resolver('semver/package.json')
    assert.ok(atLeast(version, '7.8.6'), `semver ${version} is below 7.8.6`)
  })
}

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
