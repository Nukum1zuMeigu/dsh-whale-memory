import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createWhaleMemory } from '../lib/whale-memory.mjs'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'whale-core-'))
const long = path.join(root, 'memory', 'long')
fs.mkdirSync(long, { recursive: true })
fs.writeFileSync(path.join(long, 'facts.md'), [
  '## mem-20260101-001',
  '- type: fact',
  '- domain: relation',
  '- status: active',
  '- speaker: 用户',
  '- src: diary/x.md#L1',
  '',
  '用户喜欢深色主题。',
  '',
].join('\n'))
fs.mkdirSync(path.join(root, 'memory', 'diary'), { recursive: true })
const day = new Date()
const pad = (n) => String(n).padStart(2, '0')
const date = `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`
fs.writeFileSync(path.join(root, 'memory', 'diary', `${date}.md`), '- 今天聊了深色主题和界面颜色。\n')

assert.throws(() => createWhaleMemory(), /memory root/)
assert.throws(() => createWhaleMemory(''), /memory root/)
const core = createWhaleMemory(root)
assert.equal(core.recall('深色主题').length, 1)
assert.equal(core.recallDiary('深色主题').length, 1)
const line = core.note('记住深色主题', 'qq', 'chat', { speaker: '用户' })
assert.match(line, /speaker=用户/)
assert.match(fs.readFileSync(path.join(root, 'memory', 'inbox.md'), 'utf8'), /深色主题/)
assert.equal(JSON.parse(core.contextSearch({ query: '深色主题' })).ok, true)
assert.equal(JSON.parse(core.contextHistory({ query: '深色主题' })).ok, true)
fs.rmSync(root, { recursive: true, force: true })
console.log('whale memory core tests ok')
