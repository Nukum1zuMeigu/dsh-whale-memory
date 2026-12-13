import fs from 'node:fs'
import path from 'node:path'

export const SOURCES = [
    'persona/user.md',
    'persona/context.md',
    'long/facts.md',
    'long/promises.md',
    'long/lessons.md',
    'long/topics.md',
    'long/projects.md',
  ]

export function readSource(dir, rel, required = false) {
  const file = path.join(dir, rel)
  try {
    for (const part of new Set([dir, path.dirname(file), file])) {
      if (fs.lstatSync(part).isSymbolicLink()) throw new Error('link')
    }
    return fs.readFileSync(file, 'utf8')
  } catch (err) {
    if (!required && err.code === 'ENOENT') return ''
    throw new Error('无法读取 memory/' + rel + ' (' + (err.code || 'invalid source') + ')')
  }
}

// 所有检索入口共用可见性快照，先过滤再建图。
export function snapshot(dir, strict = false) {
  const blocked = new Set(readSource(dir, 'tombstones.md', strict).match(/\bmem-\d{8}-\d{3}\b/g))
  const entries = []
  const seen = new Set()
  for (const file of SOURCES) {
    let item
    const flush = () => {
      if (!item) return
      const { id, fields, body } = item
      if (fields.status === 'deleted') blocked.add(id)
      if (seen.has(id)) throw new Error('重复记忆编号 ' + id)
      seen.add(id)
      entries.push({ ...item, text: body.join('\n').trim() })
      item = null
    }
    for (const line of readSource(dir, file, strict).replace(/^\uFEFF/, '').split(/\r?\n/)) {
      if (/^##\s+/.test(line)) {
        flush()
        const match = line.match(/^##\s+(mem-\d{8}-\d{3})\s*$/)
        if (match) item = { id: match[1], fields: {}, body: [], file }
        continue
      }
      if (!item) continue
      if (!item.body.length) {
        if (!line.trim()) continue
        const field = line.match(/^\s*-\s+([a-zA-Z_]+)\s*[:：]\s*(.*)$/)
        if (field) {
          const key = field[1].toLowerCase()
          if (Object.hasOwn(item.fields, key)) throw new Error('重复字段 ' + file + ' ' + key)
          item.fields[key] = field[2].trim()
          if (key === 'status' && !/^(active|archived|superseded|void|deleted)$/.test(item.fields.status)) throw new Error('无效状态 ' + file)
          continue
        }
        if (/^[-*]?\s*status\b/i.test(line)) throw new Error('状态格式异常 ' + file)
      }
      item.body.push(line)
    }
    flush()
  }
  if (!seen.size && !fs.existsSync(dir)) throw new Error('未找到 memory 目录')
  const visible = entries.filter(e => !blocked.has(e.id))
  for (const e of visible) if (blocked.has(e.fields.supersedes)) delete e.fields.supersedes
  return { entries: visible, blocked }
}
