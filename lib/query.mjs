export const STOP = new Set([
  '给我', '能不', '了能', '要不', '一个', '一些', '什么', '这个', '那个', '我们', '他们', '自己', '时候', '现在', '今天',
  '因为', '所以', '但是', '然后', '就是', '还是', '可以', '没有', '不是',
  '记得', '请问', '帮我', '告诉', '想知道', '知道', '说过', '提到过', '聊过', '提过', '来着',
  '有没有', '是不是', '怎么', '怎么样', '为什么', '多少', '哪个', '哪里', '哪儿',
  '吗', '呢', '吧', '啊', '呀', '嘛', '哦', '嗯', '的', '了', '着', '过', '我', '你',
  '他', '她', '它', '这', '那', '哪', '谁', '一下', '关于', '有关', '相关', '之前',
  '以前', '当时', '后来', '目前', '当下', '还', '又', '再', '也', '都', '很', '太',
  '更', '最', '会', '能', '要', '想', '说', '讲', '问', '觉得', '认为', '请', '帮',
  '事情', '内容', '方面', '情况', '的话',
])

const FRAME_RE = /你还记得|还记得|记得|请问|帮我|告诉我|我想知道|想知道|有没有|是不是|说过|提到过|聊过|提过|来着|什么样|怎么样|怎么|为什么|多少|哪个|哪里|哪儿|什么|吗|呢|吧|啊|呀|嘛|哦|嗯|关于|有关|以及|还有|顺便|那个|这个|那些|这些|的话|的事情|事情|内容|方面|相关|情况/g
const CONNECTOR_RE = /(?:然后|但是|不过|而且|并且|因为|所以|如果|那么|就是|也就是说|跟|和|对|给|把|被|就|都|也|还|又|再|在|是|说|想|要|会|能|有|我|你|他|她|它|我们|他们|的|了|着|过)/g
const META_DISCOURSE_RE = /(?:这种话|那种话|这句话|那句话|这种说法|那种说法|这样的话|那样的话|这么说|这样说|这么讲|那么讲)/g

/** 去掉泛指元话语和句末询问框架，保留前面的原始短语。 */
function stripMetaDiscourse(text) {
  return String(text ?? '')
    .replace(META_DISCOURSE_RE, ' ')
    .replace(/(?:合适|可以|对|行|好|是|真|能|会|该|应|对不对|是不是)?[吗呢吧啊呀嘛]\s*[？?]?\s*$/, ' ')
}

function tokenize(text, mode = 'clean') {
  const out = new Set()
  const raw = stripMetaDiscourse(String(text ?? '').toLowerCase())
  for (const m of raw.matchAll(/[a-z0-9][a-z0-9._-]*/g)) out.add(m[0])
  // raw 保留原始连续词组和原始双字；clean 才做口语框架/连接词清理。
  const cleaned = mode === 'raw' ? raw : raw.replace(FRAME_RE, ' ').replace(CONNECTOR_RE, ' ')
  for (const seg of cleaned.replace(/[^\u4e00-\u9fff]+/g, ' ').split(/\s+/)) {
    if (!seg || STOP.has(seg)) continue
    if (seg.length === 1) { out.add(seg); continue }
    if (seg.length <= 12) out.add(seg)
    for (let i = 0; i + 1 < seg.length; i += 1) {
      const gram = seg.slice(i, i + 2)
      if (!STOP.has(gram)) out.add(gram)
    }
  }
  return [...out].filter((t) => t.length >= 1 && !STOP.has(t))
}

export function queryMeta(query) {
  const q = String(query ?? '')
  const dates = [...new Set(q.match(/\b\d{4}-\d{2}-\d{2}\b/g) || [])]
  const ids = [...new Set(q.match(/\bmem-\d{8}-\d{3}\b/g) || [])]
  const explicit = q.match(/(?:^|[\s，,。！？!?])(?:说话人|speaker)\s*[:：]\s*([^\s，,。！？!?]*)/i)
  if (explicit && !['用户','助手','同事','共同','unknown'].includes(explicit[1])) throw new Error('无效 speaker')
  // 裸说话人只认独立词；"助手的生日"里的助手仍是主题词。
  const bare = q.match(/(?:^|[\s，,。！？!?])(用户|助手)(?=$|[\s，,。！？!?])/)
  const speaker = (explicit || bare)?.[1] || ''
  const speakerStrict = Boolean(explicit)
  let topic = q.replace(/\b\d{4}-\d{2}-\d{2}\b/g, ' ').replace(/\bmem-\d{8}-\d{3}\b/g, ' ')
  // 只清显式的 speaker:/说话人: 标记，不碰 loudspeaker 这类普通英文词。
  if (explicit) topic = topic.replace(explicit[0], ' ')
  else if (speaker) topic = topic.split(speaker).join(' ')
  return { dates, ids, speaker, speakerStrict, topic, tokens: tokenize(topic, 'clean'), rawTokens: tokenize(topic, 'raw') }
}

function hasNegation(text) {
  const s = String(text ?? '')
    .replace(/不过|不仅|不但|不断|不同|不少|不久|未来|淹没|埋没|出没|沉没|没落|不锈钢|不丹/g, '')
    .replace(/特别|区别|别的|别人|个别|别针|别处|别字|别墅|别名|告别|类别|级别|性别|识别|鉴别|离别/g, '')
  const negPredicate = /(?:不(?:喜欢|爱|想|要|是|会|能|再|去|在|允许|同意|支持|接受|知道|记得|舒服|安全|确定|方便|开放|让|用|吃|喝|住|来|走|说|做|给|看|听|玩|睡|工作|上传|下载|可以|需要|应该|愿意|希望|打算|准备|觉得|认为|属于|存在|发生|改变|影响|管|问|回答|告诉|联系|打扰|介意|在乎|关心|承认|参加|出现|完成|通过|开始|结束|停止|继续|保持|成为|拥有|获得|失去|达到|实现|解决|处理|保存|删除|修改|更新|发布|购买|使用|打开|关闭|安装|运行|启动|连接|登录|退出|成功|失败|正常|重要|清楚|明白|认识)|没有|没(?:去|做|见|吃|喝|来|走|给|看|听|上传|下载)|从未|并未|并非|毫无)/
  return negPredicate.test(s)
}

function splitClauses(text) {
  return String(text ?? '')
    .split(/[，,。；;！!？?\n]+|(?:但是|不过|但|可是|然而|而且|然后|同时|另外)/)
    .map((x) => x.trim())
    .filter(Boolean)
}

function sentiments(text) {
  const s = String(text ?? '')
  return {
    like: /喜欢|热爱|中意|愿意|(?:^|[我你他她它咱])爱(?![好])/.test(s),
    dislike: /讨厌|不喜欢|不爱|厌恶|反感/.test(s),
  }
}

const NEGATED_PREDICATES = ['允许', '同意', '支持', '接受', '上传', '下载', '喜欢', '讨厌', '知道', '记得', '告诉', '联系', '打扰', '介意', '在乎', '关心', '参加', '出现', '完成', '通过', '开始', '结束', '停止', '继续', '保持', '成为', '拥有', '获得', '失去', '达到', '实现', '解决', '处理', '保存', '删除', '修改', '更新', '发布', '购买', '使用', '打开', '关闭', '安装', '运行', '启动', '连接', '登录', '退出']

function sharedNegatedPredicate(qClause, dClause) {
  for (const pred of NEGATED_PREDICATES) {
    if (!qClause.includes(pred)) continue
    if (new RegExp(`(?:不|没|没有|别|未|并未|从未)${pred}`).test(dClause)) return true
  }
  return false
}

export function semanticWarning(query, docText) {
  const q = String(query ?? '').replace(/(要|能|可|会|是|该|用|行|应)不\1/g, '$1')
  const d = String(docText ?? '')
  if (/^\s*(?:mem-\d{8}-\d{3}|\d{4}-\d{2}-\d{2})\s*$/.test(q)) return ''
  if (!/[不没未别非无讨厌反感]/.test(q + d)) return ''
  const docClauses = splitClauses(d)
  if (!docClauses.length) return ''
  for (const qClause of splitClauses(q)) {
    if (!hasNegation(qClause) && !sentiments(qClause).like && !sentiments(qClause).dislike && !sharedNegatedPredicate(qClause, d)) continue
    const qt = tokenize(qClause, 'clean')
    if (!qt.length) continue
    const qNeg = hasNegation(qClause)
    const qSent = sentiments(qClause)
    let best = null
    for (const dc of docClauses) {
      const dt = new Set(tokenize(dc, 'clean'))
      const shared = qt.filter((t) => dt.has(t))
      const commonLen = shared.filter((t) => t.length >= 2).length
      const weight = shared.reduce((n, t) => n + (t.length >= 2 ? 2 : 1), 0)
      if (!best || weight > best.weight) best = { dc, shared, commonLen, weight }
    }
    if (!best || best.weight === 0) continue
    const dNeg = hasNegation(best.dc)
    const dSent = sentiments(best.dc)
    // 同向否定不标相反；中性名词仅宾语相交也不告警。
    if (qSent.dislike && dSent.dislike) continue
    const sharedContent = best.shared.filter((t) => t.length >= 2 && !/喜欢|讨厌|爱|厌恶|反感|愿意/.test(t))
    const opposite = (qSent.like && dSent.dislike) || (qSent.dislike && dSent.like)
    if (opposite && sharedContent.length > 0) return '查询与原文的否定/相反表述不一致，请核对原文'
    // 直接相反谓词：喜欢西瓜 / 讨厌西瓜，允许 / 不允许。
    const directNegation = qNeg !== dNeg && (qNeg || sharedNegatedPredicate(qClause, best.dc))
    if (directNegation) return '查询与原文的否定/相反表述不一致，请核对原文'
    if (best.commonLen >= 2 && qSent.like && dSent.dislike) return '查询与原文的否定/相反表述不一致，请核对原文'
  }
  return ''
}

export function temporalInfo(e) {
  const text = String(e?.text ?? '')
  if (/可能|也许|大概|好像|似乎|应该|不确定|待定|还需?要?确认|计划(?!第|[一二三四五六七八九十]期)|准备|打算|希望|想要/.test(text)) {
    return { kind: 'uncertain', note: '原文含不确定/计划表述，请核对确认' }
  }
  if (/当前|现在|正在|运行|状态|在线|离线|启动|停止|开着|挂着|正常|异常|服务|进程/.test(text)) {
    return { kind: 'runtime', note: '运行状态会变化，请核对当下' }
  }
  if (/曾经|以前|当时|去年|上次|当初|那时|那时候|历史|已经|已|过去/.test(text)) {
    return { kind: 'historical', note: '原文是历史表述，请核对当下' }
  }
  return { kind: 'general', note: '' }
}

export function excerpt(text, terms = []) {
  const plain = text.replace(/\s+/g, ' ')
  if (plain.length <= 300) return plain
  const lower = plain.toLowerCase()
  const pos = [...terms].sort((a,b) => b.length - a.length).map(t => lower.indexOf(t.toLowerCase())).find(i => i >= 0) ?? 0
  const start = Math.min(plain.length - 298, Math.max(0, pos - 110))
  return (start ? '…' : '') + plain.slice(start, start + 298) + (start + 298 < plain.length ? '…' : '')
}
