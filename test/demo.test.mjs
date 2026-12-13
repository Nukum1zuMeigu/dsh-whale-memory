import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'whale-demo-'))
function run(script, ...args) {
  const p = spawnSync(process.execPath, [path.resolve(import.meta.dirname, '..', script), ...args],
    { cwd: tmp, encoding: 'utf8' })
  assert.equal(p.status, 0, p.stderr)
  return p.stdout
}
try {
  run('init.mjs', 'empty')
  const search = root => JSON.parse(run('portable.mjs', 'search', '偏爱红茶', '--root=' + root))
  assert.equal(search('empty').no_match, true)
  run('init.mjs', 'demo', '--demo')
  assert.throws(() => run('init.mjs', 'demo'))
  assert.equal(search('demo').items[0].matchQuality, 'weak')
  assert.equal(JSON.parse(run('portable.mjs','search','偏爱绿茶','--root=demo')).no_match, true)
  run('portable.mjs', 'export', '--root=demo', '--out=snapshot')
  assert.equal(JSON.parse(run('portable.mjs','verify','--root=snapshot')).records, 1)
  assert.equal(search('snapshot').items[0].id, 'mem-20260101-001')
} finally {
  fs.rmSync(tmp, { recursive: true, force: true })
}
