// 记忆共用写入契约（memory-contract）
//
// 本模块只负责一件事：把一条记忆安全地追加成 inbox.md 的一行。
// 不做检索、不做历史、不整理、不直接改长期条目。
//
// 约束：
// - 根由宿主传入（requireRoot）；工具参数里没有数据路径。
// - 新行沿用 MCP v2 的 speaker / event_date / supersedes 元数据位置。
// - supersedes 只写 proposal=pending；旧条由人工整理时按现行 Markdown 流程处理。
// - 正文压成一个物理行，并中和换行、方括号、竖线与来源分隔符，避免伪造元数据。

import fs from 'node:fs'
import path from 'node:path'

const ALLOWED_SPEAKERS = new Set(['用户', '助手', '同事', '共同', 'unknown'])

const RELATIVE_DATE_RE = /(今天|明天|后天|昨天|前天|[上下这]周[一二三四五六日天]?|下个月[初底]?|月底|月初)/
const MEM_ID_RE = /^mem-\d{8}-\d{3}$/

function pad(n) { return String(n).padStart(2, '0') }
function localDate(now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}
function fmtLocal(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
function addDays(base, n) {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate(), 12)
  d.setDate(d.getDate() + n)
  return fmtLocal(d)
}
function weekdayIndex(ch) {
  return { 一: 0, 二: 1, 三: 2, 四: 3, 五: 4, 六: 5, 日: 6, 天: 6 }[ch] ?? null
}

/** 相对日期推定；推不出来返回 null。自动收记可保留原文并标 uncertain。 */
function inferEventDate(text, base = new Date()) {
  const s = String(text ?? '')
  const parts = s.match(new RegExp(RELATIVE_DATE_RE, 'g')) || []
  if (parts.length !== 1 || /\d{4}-\d{2}-\d{2}|[上这下本\d一二三四五六七八九十]月[底初]|大[前后]天/.test(s)) return null
  const [word] = parts
  const day = ['前天','昨天','今天','明天','后天'].indexOf(word)
  if (day >= 0) return { date: addDays(base, day - 2), precision: 'day' }
  if (word.includes('周')) {
    const monday = ('上这下'.indexOf(word[0]) - 1) * 7 - (base.getDay() + 6) % 7
    const index = weekdayIndex(word[2])
    return { date: addDays(base, monday + (index ?? 0)), precision: index == null ? 'week' : 'day' }
  }
  if (word === '下个月') return null
  const month = base.getMonth() + Number(word.startsWith('下个月'))
  const end = word.endsWith('底')
  return { date: fmtLocal(new Date(base.getFullYear(), month + Number(end), end ? 0 : 1, 12)), precision: 'month' }
}

export function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value + 'T00:00:00Z')
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value
}

/** 宿主根校验；不接受工具参数里的数据路径。 */
export function requireRoot(root) {
  const raw = String(root ?? '').trim()
  if (!raw) throw new Error('memory root 未由宿主配置；工具参数不能指定数据路径')
  return path.resolve(raw)
}

/** 宿主启动时定根：显式配置 → WHALE_MEMORY_ROOT → `--root=` → 调用方兜底。 */
export function resolveHostRoot({ explicit = '', env = process.env, argv = process.argv, fallback = '' } = {}) {
  const cli = Array.isArray(argv)
    ? (argv.find((a) => String(a).startsWith('--root='))?.slice('--root='.length) ?? '')
    : ''
  return requireRoot(String(explicit || env?.WHALE_MEMORY_ROOT || cli || fallback || '').trim())
}

const PROPOSAL_PREFIXES = ['[人格提案]', '[记忆提案]']

/** 正文压成一个物理行；只保留正文起始的两种既有提案标记，其余括号中和。 */
function oneLineText(value) {
  let s = String(value ?? '')
    .replace(/[\r\n\u2028\u2029]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  let prefix = ''
  for (const marker of PROPOSAL_PREFIXES) {
    if (s.startsWith(marker)) { prefix = marker; s = s.slice(marker.length).trim(); break }
  }
  s = s
    .replace(/\[/g, '［')
    .replace(/\]/g, '］')
    .replace(/\|/g, '｜')
    .replace(/——/g, '—')
    .trim()
  return prefix ? `${prefix}${s ? ' ' + s : ''}` : s
}

/** 元数据槽位只允许普通短 token，防止 channel/domain 注入新字段。 */
function safeToken(value, fallback) {
  const s = String(value ?? '')
    .replace(/[\[\]()\r\n\u2028\u2029|]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
  return s || fallback
}

/**
 * 唯一构建函数：返回一行 inbox 文本，不写文件。
 * allowUncertainDate=true 时，正文有相对日期但无法推定时保留消息，
 * 写 event_date_uncertain=true，交由人工整理时补日期。
 */
export function buildInboxLine({
  text,
  channel = 'dsh-web',
  domain = 'misc',
  speaker = 'unknown',
  eventDate = '',
  supersedes = '',
  source = 'whale-memory',
  allowUncertainDate = false,
  now = new Date(),
} = {}) {
  const clean = oneLineText(text)
  if (!clean) throw new Error('text 不能为空')
  if (!ALLOWED_SPEAKERS.has(String(speaker))) throw new Error('speaker 必须是 用户/助手/同事/共同/unknown')
  if (eventDate && !validDate(eventDate)) throw new Error('event_date 必须是 YYYY-MM-DD')
  if (supersedes && !MEM_ID_RE.test(String(supersedes))) throw new Error('supersedes 必须是 mem-YYYYMMDD-NNN')

  let inferred = false
  let uncertain = false
  let precision = ''
  if (RELATIVE_DATE_RE.test(clean) && !eventDate) {
    const guess = inferEventDate(clean, now)
    if (!guess) {
      if (!allowUncertainDate) throw new Error('正文有相对日期，但无法推定绝对日期；请给 event_date')
      uncertain = true
    } else {
      eventDate = guess.date
      inferred = true
      precision = guess.precision
    }
  }

  const meta = [`speaker=${speaker}`]
  if (eventDate) meta.push(`event_date=${eventDate}`)
  if (inferred) {
    meta.push('event_date_inferred=true')
    if (precision) meta.push(`event_date_precision=${precision}`)
  }
  if (uncertain) meta.push('event_date_uncertain=true')
  if (supersedes) meta.push(`supersedes=${supersedes}`)
  if (supersedes) meta.push('proposal=pending')

  const day = localDate(now)
  return `- [${day}] (${safeToken(channel, 'dsh-web')}) [${safeToken(domain, 'misc')}] [${meta.join(' | ')}] ${clean} —— 来源：${safeToken(source, 'whale-memory')}`
}

/**
 * 唯一写入函数：一次 appendFileSync，写且只写一个物理行。
 * 有 supersedes 时只加 proposal=pending，不读取也不修改长期条目。
 */
export function appendInboxNote({
  root,
  text,
  channel = 'dsh-web',
  domain = 'misc',
  speaker = 'unknown',
  eventDate = '',
  supersedes = '',
  source = 'whale-memory',
  allowUncertainDate = false,
  now = new Date(),
} = {}) {
  const abs = requireRoot(root)
  const line = buildInboxLine({ text, channel, domain, speaker, eventDate, supersedes, source, allowUncertainDate, now })
  const memory = path.join(abs, 'memory')
  fs.mkdirSync(memory, { recursive: true })
  const file = path.join(memory, 'inbox.md')
  if (fs.lstatSync(memory).isSymbolicLink() || fs.lstatSync(file, { throwIfNoEntry: false })?.isSymbolicLink()) throw new Error('收件箱不接受链接')
  const fd = fs.openSync(file, 'a+')
  try {
    const { size } = fs.fstatSync(fd)
    const tail = Buffer.alloc(1)
    if (size) fs.readSync(fd, tail, 0, 1, size - 1)
    fs.appendFileSync(fd, (size && tail[0] !== 10 ? '\n' : '') + line + '\n', 'utf8')
  } finally { fs.closeSync(fd) }
  return { line, text: oneLineText(text) }
}
