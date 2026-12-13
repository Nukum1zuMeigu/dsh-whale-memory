import fs from 'node:fs'
import path from 'node:path'
import { SOURCES } from './lib/store.mjs'

const [, , dest, flag] = process.argv
if (!dest || (flag && flag !== '--demo') || process.argv.length > 4) {
  throw new Error('用法：node init.mjs <新目录> [--demo]')
}
const root = path.resolve(dest)
fs.mkdirSync(root, { mode: 0o700 })
for (const rel of [...SOURCES, 'inbox.md', 'tombstones.md']) {
  const file = path.join(root, 'memory', rel)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const example = flag && rel === 'long/facts.md'
    ? '## mem-20260101-001\n- speaker: 用户\n- type: fact\n\n用户喜欢红茶。\n'
    : ''
  fs.writeFileSync(file, example, { flag: 'wx', mode: 0o600 })
}
console.log('记忆库已创建')
