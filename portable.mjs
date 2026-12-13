// 本地迁移工具。源目录由操作者指定，绝不从模型工具参数读取。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { createInterface } from 'node:readline'
import { createWhaleMemory } from './lib/whale-memory.mjs'
import { memoryTools, callMemory } from './lib/tools.mjs'

const home = path.dirname(fileURLToPath(import.meta.url))
const [command, ...args] = process.argv.slice(2)
const option = name => args.find(arg => arg.startsWith('--' + name + '='))?.slice(name.length + 3)
const root = path.resolve(option('root') || home)
const format = 'whale-memory/1'
const digest = bytes => createHash('sha256').update(bytes).digest('hex')
const json = value => process.stdout.write(JSON.stringify(value) + '\n')
const core = createWhaleMemory(root, { strict: true })

function check(file) {
  const info = fs.lstatSync(file)
  if (info.isSymbolicLink() || !(info.isFile() || info.isDirectory())) throw new Error('不支持链接或特殊文件')
  return info
}

function walk(base, rel, result, data = false) {
  const source = path.join(base, rel)
  if (check(source).isDirectory()) {
    for (const name of fs.readdirSync(source).sort()) {
      if (data && rel === 'memory' && !/^(long|persona|diary|inbox\.md|tombstones\.md)$/.test(name)) continue
      if (!rel && name === 'manifest.json') continue
      walk(base, rel ? rel + '/' + name : name, result, data)
    }
  } else {
    if (data && !/\.(md|jsonl|jpg|jpeg|png|webp)$/i.test(rel)) throw new Error('存在未识别的资料格式，请先检查')
    result.set(rel, source)
  }
}

function sources() {
  const files = new Map()
  walk(root, 'memory', files, true)
  for (const rel of ['portable.mjs','PORTABLE.md','LICENSE','lib']) walk(home, rel, files)
  return files
}

function inventory(files) {
  return [...files].sort(([a],[b]) => a < b ? -1 : a > b ? 1 : 0)
    .map(([file, source]) => ({ file, sha256: digest(fs.readFileSync(source)) }))
}

function verify(dir) {
  check(dir)
  const manifest = path.join(dir, 'manifest.json')
  check(manifest)
  const bytes = fs.readFileSync(manifest)
  const meta = JSON.parse(bytes)
  const files = new Map()
  walk(dir, '', files)
  // 清单只是对照数据，绝不将其中的路径用于读取文件。
  if (meta.format !== format || JSON.stringify(meta.files) !== JSON.stringify(inventory(files))) throw new Error('清单不一致，文件可能缺失、增加或已变化')
  const entries = createWhaleMemory(dir, { strict: true }).parseEntries()
  if (entries.length !== meta.records) throw new Error('记录数量不一致')
  return { format, files: files.size, records: entries.length, manifestSHA256: digest(bytes) }
}

function bundle() {
  if (!option('root') || !option('out')) throw new Error('请提供 --root=源目录 和 --out=新目录')
  const out = path.resolve(option('out'))
  const target = path.join(fs.realpathSync(path.dirname(out)), path.basename(out))
  for (const base of [fs.realpathSync(root), fs.realpathSync(home)]) {
    const rel = path.relative(base, target)
    if (!path.isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + path.sep)) throw new Error('目标不能位于源目录内')
  }
  const records = core.parseEntries().length
  const files = sources()
  const meta = { format, records, files: inventory(files) }
  fs.mkdirSync(target, { mode: 0o700 })
  for (const [name, source] of files) {
    const dest = path.join(target, name)
    fs.mkdirSync(path.dirname(dest), { recursive: true, mode: 0o700 })
    fs.copyFileSync(source, dest, fs.constants.COPYFILE_EXCL)
  }
  if (JSON.stringify(inventory(sources())) !== JSON.stringify(meta.files)) throw new Error('迁移时源文件发生变化，请换新目录重试')
  const temp = path.join(target, 'manifest.json')
  fs.writeFileSync(temp, JSON.stringify(meta, null, 2) + '\n', { flag: 'wx' })
  return verify(target)
}

// 提供本地只读 MCP 子集。工具白名单同时约束发现与调用。
async function serve() {
  const tools = memoryTools.filter(t => ['context_search','context_history','whale_memory_recall'].includes(t.name))
  const versions = ['2025-06-18','2025-03-26','2024-11-05']
  for await (const line of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
    let req
    try { req = JSON.parse(line) } catch {
      json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } })
      continue
    }
    const reply = { jsonrpc: '2.0', id: req?.id ?? null }
    const error = (code, message) => json({ ...reply, error: { code, message } })
    if (req?.jsonrpc !== '2.0' || typeof req.method !== 'string') { error(-32600,'Invalid Request'); continue }
    if (req.id === undefined) continue
    const params = req.params ?? {}
    let result
    if (req.method === 'initialize') {
      result = { protocolVersion: versions.includes(params.protocolVersion) ? params.protocolVersion : versions[0],
        capabilities: { tools: {} }, serverInfo: { name: 'whale-memory', version: '1.0.0' } }
    } else if (req.method === 'ping') result = {}
    else if (req.method === 'tools/list') result = { tools }
    else if (req.method === 'tools/call') {
      if (!tools.some(t => t.name === params.name)) { error(-32602,'Unknown read-only tool'); continue }
      try {
        const text = callMemory(core, params.name, params.arguments)
        result = { content: [{ type: 'text', text }] }
      } catch {
        result = { isError: true, content: [{ type: 'text', text: '查询失败，请检查参数或本地记忆文件' }] }
      }
    } else { error(-32601,'Method not found'); continue }
    json({ ...reply, result })
  }
}

try {
  if (command === 'export') json(bundle())
  else if (command === 'verify') json(verify(root))
  else {
    if (fs.existsSync(path.join(root, 'manifest.json'))) verify(root)
    else if (!option('root')) throw new Error('缺少清单，请指定 --root 或使用完整迁移包')
    if (command === 'search') console.log(core.contextSearch({ query: args[0] }))
    else if (command === 'records') {
      for (const { id, fields, text, file } of core.parseEntries()) {
        if ((fields.status ?? 'active') === 'active' || args.includes('--history')) json({ id, fields, text, file })
      }
    } else if (command === 'serve') await serve()
    else throw new Error('请使用 export / verify / search / records / serve')
  }
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
