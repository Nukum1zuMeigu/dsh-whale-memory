import { STOP, queryMeta } from './query.mjs'

const RELATED_STOP = new Set([
  ...STOP,
  '项目', '工作', '用户', '助手', '同事', '共同', '今天', '昨天', '明天', '现在',
  '时候', '事情', '内容', '问题', '东西', '资料', '记忆', '记录', '一个', '这个',
  '那个', '那些', '这些', '我们', '你们', '他们', '她们', '咱们', '自己', '对方',
  '大家', '本人', '用户', '助手', '可以', '没有', '不是', '就是', '还是', '因为',
  '所以', '但是', '然后', '已经', '觉得', '认为', '知道', '记得', '告诉', '喜欢',
  '讨厌', '偏爱', '偏好', '承诺', '答应', '约定', '生活', '默认', '原话', '保留',
  '说话', '聊天', '谈', '说', '讲', '问', '答', '也', '都', '还', '又', '再', '就', '才', '只',
  '一句', '每句', '认真', '愿意', '随时', '具体', '平常', '直接', '允许', '不同', '判断',
  '更好', '确定', '重新', '时间', '主动', '工具', '自然', '本地', '消息', '模型',
  '日常', '相处', '维护', 'state', 'qq', 'pro', 'ai',
])
const RELATED_BAD_RE = /[的了着过和与跟及或是在有这那哪谁吗呢吧啊呀嘛]/
const RELATED_EN_STOP = new Set(['http', 'https', 'www', 'com', 'the', 'and', 'for', 'with', 'this', 'that', 'from', 'state', 'qq'])

// 先切断人称、时间泛词、说话框架、常用动词和填充词，再提取短语。
const RELATION_NOISE = [
  '原话保留', '原话是', '原话说', '原话', '说道', '说到', '谈到', '谈起', '提到', '说起',
  '说过', '回答', '回复', '告诉', '表示', '内容是', '内容为', '意思是', '承认',
  '用户', '助手', '同事', '共同', '我们', '你们', '他们', '她们', '咱们', '自己',
  '对方', '大家', '本人', '用户', '助手', '我', '你', '他', '她', '它', '咱', '您', '俺',
  '今天', '昨天', '明天', '前天', '后天', '现在', '当前', '当时', '最近', '刚才',
  '刚刚', '早上', '上午', '中午', '下午', '晚上', '夜里', '凌晨', '以前', '以后',
  '之后', '之前', '后来', '目前', '平时',
  '默认', '其实', '只是', '就是', '还是', '也是', '因为', '所以', '但是', '不过',
  '然后', '如果', '那么', '这个', '那个', '这些', '那些', '这样', '那样', '这种',
  '那种', '什么', '怎么', '可以', '没有', '不是', '已经', '觉得', '认为', '知道',
  '记得', '喜欢', '讨厌', '偏爱', '偏好', '承诺', '答应', '约定', '生活', '工作', '项目',
  '说', '讲', '聊', '问', '答', '想', '要', '会', '能', '去', '来', '做', '用', '看', '听', '吃', '喝', '玩', '睡',
  '也', '都', '还', '又', '再', '就', '才', '只', '被', '把', '给', '对', '跟', '和', '与', '及', '或', '而', '并', '却',
].sort((a, b) => b.length - a.length)
const RELATION_NOISE_RE = new RegExp(RELATION_NOISE.map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g')
const SEGMENTER = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('zh', { granularity: 'word' }) : null

function stripRelationNoise(text) {
  let s = String(text ?? '').toLowerCase()
  s = s.replace(/https?:\/\/[^\s，。；;]+|www\.[^\s，。；;]+|\b(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s，。；;]*)?|(?:[a-z]:[\\/]|\/)[^\s，。；;]*/gi, ' ')
  s = s.replace(RELATION_NOISE_RE, ' ')
  s = s.replace(/[的了着过也都还又再就才只被把给对和与跟及或而并且]/g, ' ')
  return s
}

function containsTerm(hay, term) {
  if (/^[a-z0-9._-]+$/.test(term)) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return new RegExp(`(^|[^a-z0-9_])${escaped}(?=[^a-z0-9_]|$)`, 'i').test(hay)
  }
  return hay.includes(term)
}

function isConcretePhrase(p) {
  return p.length >= 4 && p.length <= 10 &&
    !RELATED_STOP.has(p) && !RELATED_BAD_RE.test(p) &&
    !/^\d/.test(p) && !/^[a-z0-9._-]+$/.test(p)
}

/** 具体中文短语 >=4 字；具体英文术语 >=3 字符，排除网址与纯数字日期。 */
function relationPhrases(text) {
  const s = stripRelationNoise(text).slice(0, 320)
  const out = new Set()
  for (const run of s.match(/[a-z0-9][a-z0-9._-]*|[\u4e00-\u9fff]+/g) || []) {
    if (/^[a-z0-9]/.test(run)) {
      if (run.length >= 4 && !RELATED_EN_STOP.has(run) && !/^https?/.test(run) && !/^www\./.test(run) && !/^\d+(?:[-_.]\d+)*$/.test(run)) out.add(run)
      continue
    }
    for (let len = Math.min(10, run.length); len >= 4; len -= 1) {
      for (let i = 0; i + len <= run.length; i += 1) {
        const p = run.slice(i, i + len)
        if (isConcretePhrase(p)) out.add(p)
      }
    }
  }
  return out
}

function isTopicWord(p) {
  return p.length >= 2 && p.length <= 4 &&
    !RELATED_STOP.has(p) && !RELATED_BAD_RE.test(p) && !/^\d+$/.test(p) &&
    !/^(?:这个|那个|什么|怎么|可以|没有|不是|就是|还是|因为|所以|但是|然后|已经|觉得|认为|知道|记得|告诉|时候|事情|内容|问题|东西|资料|项目|工作|生活|喜欢|讨厌|偏爱|偏好|承诺|答应|约定|默认|原话|保留|说话|聊天)$/.test(p)
}

function topicWords(text, segmentFirst = false) {
  const s = stripRelationNoise(text).slice(0, 320)
  const out = new Set()
  if (segmentFirst && SEGMENTER) {
    for (const part of SEGMENTER.segment(s)) {
      const word = String(part.segment ?? '').trim()
      if (part.isWordLike && isTopicWord(word)) out.add(word)
    }
    return [...out]
  }
  for (const run of s.match(/[\u4e00-\u9fff]+/g) || []) {
    for (let len = 2; len <= Math.min(4, run.length); len += 1) {
      for (let i = 0; i + len <= run.length; i += 1) {
        const p = run.slice(i, i + len)
        if (isTopicWord(p)) out.add(p)
      }
    }
  }
  return [...out]
}

function pickNonOverlapping(anchorText, candidateText, terms) {
  const chosen = []
  for (const term of [...terms].sort((a, b) => b.length - a.length)) {
    const ai = anchorText.indexOf(term)
    const bi = candidateText.indexOf(term)
    if (ai < 0 || bi < 0) continue
    const aEnd = ai + term.length
    const bEnd = bi + term.length
    if (chosen.some((x) => (ai < x.aEnd && x.ai < aEnd) || (bi < x.bEnd && x.bi < bEnd))) continue
    chosen.push({ term, ai, aEnd, bi, bEnd })
  }
  return chosen
}

/** 从可靠首条出发，仅扫一遍候选池，最多返回 2 条一跳关联。 */
export function findRelated(rows, all, queryText, type) {
  const first = rows[0]
  if (!first || first.needsVerification || first.source === 'diary' || first.matchQuality !== 'strong') return []
  const anchor = all.find((e) => e.id === first.id) || { id: first.id, text: first.text, fields: {} }
  const meta = queryMeta(queryText)
  const mainIds = new Set(rows.map((r) => r.id))
  const pool = all.filter((e) =>
    e.id !== anchor.id && !mainIds.has(e.id) &&
    (!type || e.fields.type === type) &&
    (e.fields.status ?? 'active') === 'active' &&
    (!meta.dates.length || meta.dates.includes(e.fields.event_date ?? '')) &&
    (!meta.speakerStrict || (e.fields.speaker ?? '') === meta.speaker))
  if (!pool.length) return []

  const anchorClean = stripRelationNoise(anchor.text)
  const anchorPhrases = [...relationPhrases(anchor.text)]
  const anchorTopics = topicWords(anchor.text, true)
  const phraseDf = new Map(anchorPhrases.map((p) => [p, 0]))
  const topicDf = new Map(anchorTopics.map((t) => [t, 0]))
  for (const e of pool) {
    const hay = stripRelationNoise(e.text)
    for (const p of phraseDf.keys()) if (containsTerm(hay, p)) phraseDf.set(p, phraseDf.get(p) + 1)
    for (const t of topicDf.keys()) if (containsTerm(hay, t)) topicDf.set(t, topicDf.get(t) + 1)
  }
  // 小库允许同一个项目名被三条共同持有；库稍大时按 10% 控制泛词。
  const maxDf = pool.length <= 6 ? pool.length : Math.max(2, Math.floor(pool.length * 0.1))
  const rarePhrases = anchorPhrases.filter((p) => phraseDf.get(p) >= 1 && phraseDf.get(p) <= maxDf)
  const rareTopics = anchorTopics.filter((t) => topicDf.get(t) >= 1 && topicDf.get(t) <= maxDf)

  const scored = []
  for (const e of pool) {
    const hay = stripRelationNoise(e.text)
    const phrase = rarePhrases.filter((p) => containsTerm(hay, p)).sort((a, b) => b.length - a.length)[0] || ''
    const sharedTopics = rareTopics.filter((t) => containsTerm(hay, t))
    const topics = pickNonOverlapping(anchorClean, hay, sharedTopics)
    if (!phrase && topics.length < 2) continue
    const reason = phrase
      ? `共享具体短语“${phrase}”`
      : `共同主题词：${topics.slice(0, 3).map((x) => x.term).join('、')}`
    scored.push({ e, score: (phrase ? phrase.length * 1.2 : 0) + topics.reduce((n, x) => n + x.term.length, 0), reason })
  }
  scored.sort((a, b) => b.score - a.score || String(a.e.id).localeCompare(String(b.e.id)))
  return scored.slice(0, 2).map(({ e, reason }) => ({
    id: e.id,
    reason,
    source: 'long',
    src: e.fields.src || e.file || '',
  }))
}
