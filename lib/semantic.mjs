// 助手轻量语义检索：小型中文近义概念组与组合线索。
// 零依赖、纯本地；不建索引、不调用模型，只用于可解释的候选补充。

const CONCEPTS = [
  {
    id: 'life', label: '日常生活', requiresAnchor: true,
    aliases: ['日常生活', '生活方式', '生活状态', '生活节奏', '过日子', '起居', '生活'],
  },
  {
    id: 'chat_tone', label: '聊天语气',
    aliases: ['聊天语气', '说话语气', '聊天风格', '说话方式', '聊天方式', '表达方式', '语气', '口吻', '措辞', '用词', '话术'],
  },
  {
    id: 'brief_style', label: '简短/简洁',
    aliases: ['简短', '简洁', '话少', '少言', '短话'],
  },
  {
    id: 'cold_style', label: '冷淡/冷漠',
    aliases: ['冷淡', '冷漠', '疏离', '不理人', '冷冰冰'],
  },
  {
    id: 'brief_cold_contrast', label: '简短不等于冷淡',
    patterns: [
      /(?:简短|简洁|话少|少说|话不多|短)[^。；;\n]{0,12}(?:不等于|不代表|不是|未必是|不等于说)[^。；;\n]{0,8}(?:冷淡|冷漠|冷冰冰|冷)/,
      /(?:冷淡|冷漠|冷冰冰|冷)[^。；;\n]{0,12}(?:不等于|不代表|不是)[^。；;\n]{0,8}(?:简短|简洁|话少|少说)/,
    ],
  },
  {
    id: 'preference', label: '喜好', family: 'preference', requiresAnchor: true,
    positive: ['喜欢', '喜好', '偏爱', '偏好', '中意', '爱吃', '爱喝', '爱玩', '爱好', '感兴趣'],
    negative: ['不喜欢', '不爱', '讨厌', '厌恶', '反感', '不感兴趣'],
  },
  {
    id: 'promise', label: '约定', requiresAnchor: true,
    aliases: ['一言为定', '说定了', '约定', '约好', '说好', '答应', '承诺', '讲定', '说定'],
  },
  {
    id: 'schedule', label: '作息',
    aliases: ['作息时间', '作息', '睡眠时间', '睡觉时间', '入睡时间', '早睡', '晚睡', '熬夜', '睡眠', '睡觉', '起床', '入睡', '睡点'],
    patterns: [
      /(?:[0-9一二三四五六七八九十两]{1,3}(?:点|点半|时|点钟)?|凌晨|早上|上午|中午|下午|晚上|夜里|半夜)[^，。；;\n]{0,10}?(?:睡|睡觉|入睡|起床|起来|醒)/,
      /(?:睡|睡觉|入睡|起床|起来)[^，。；;\n]{0,10}?(?:[0-9一二三四五六七八九十两]{1,3}(?:点|点半|时)|凌晨|早上|上午|晚上|夜里)/,
    ],
  },
  {
    id: 'delivery_check', label: '交付前自检',
    aliases: ['交付前自检', '交付前检查', '交付前复核', '提交前检查', '提交前自查', '发布前检查', '上线前检查', '验收前自查', '完工前自查', '发出前检查', '发出去之前检查', '交之前检查', '交给前检查', '自行验证', '自己先验证', '先自己跑一遍', '先自测一遍'],
    patterns: [
      /(?:交付|提交|发布|上线|完工|验收|发出|发出去|交出去|交给|交之前)[^，。；;\n]{0,14}(?:检查|自查|复核|核对|验证|试跑|跑一遍|过一遍|审阅|复查|自测)/,
      /(?:检查|自查|复核|核对|验证|试跑|跑一遍|过一遍|审阅|复查|自测)[^，。；;\n]{0,14}(?:交付|提交|发布|上线|完工|验收|交给|再交)/,
      /(?:先自己|自行|自己先)[^，。；;\n]{0,12}(?:跑一遍|验证|检查|自测|试一遍)[^，。；;\n]{0,10}(?:再交|交给|提交|交付|发出)/,
    ],
  },
  {
    id: 'video_segment', label: '视频分段观看',
    aliases: ['视频分段', '分段看视频', '视频分次', '分次观看', '分几段看', '分好几段看', '一次看一段', '一集一集看', '一段一段看', '长视频分开看', '分集观看', '分集看', '多P观看', '分P看', '多 P 观看', '分 P 看', '分成好几段看'],
    patterns: [
      /(?:视频|影片|电影|番剧|录像|长视频)[^，。；;\n]{0,20}(?:分段|分次|分[一二三四五六七八九十两几多]?次|分开|分[一二三四五六七八九十两几多]?段|分几段|分好几段|分成(?:[一二三四五六七八九十两几多]+)?段|分成好几段|分集|分\s*[pPＰ]|多\s*[pPＰ]|好几集|一段一段|一集一集|看一段|慢慢看|暂停)/,
      /(?:分段|分次|分[一二三四五六七八九十两几多]?次|分开|分[一二三四五六七八九十两几多]?段|分几段|分好几段|分成(?:[一二三四五六七八九十两几多]+)?段|分成好几段|分集|分\s*[pPＰ]|多\s*[pPＰ]|一段一段|一集一集|看一段)[^，。；;\n]{0,20}(?:视频|影片|电影|番剧|录像|看)/,
    ],
  },
  {
    id: 'communicate_first', label: '沟通后动手',
    aliases: ['沟通后动手', '先沟通再动手', '沟通后再行动', '先沟通再行动', '先问再做', '先问清楚再执行', '问清楚再动手', '先确认再执行', '确认后再做', '先商量再动手', '先讨论再开工', '谈透再开工', '先谈透再动手', '讨论清楚再开始', '开工前先商量', '开工前是否商量'],
    patterns: [
      /(?:先|提前)?(?:问|沟通|商量|确认|说清|问清|问明白)[^，。；;\n]{0,12}(?:再|后|然后)[^，。；;\n]{0,6}(?:做|动手|执行|行动|开始)/,
      /(?:先|提前)?(?:讨论|谈透|谈清楚|商量|沟通)[^，。；;\n]{0,12}(?:再|后|然后)[^，。；;\n]{0,6}(?:开工|动手|开始|做|执行|行动)/,
      /(?:开工|动手|开始|执行)[^，。；;\n]{0,10}(?:前|之前)[^，。；;\n]{0,8}(?:是否|要不要|有没有|先)?(?:商量|讨论|沟通|确认)/,
    ],
  },
  {
    id: 'care_concern', label: '关心/关怀',
    aliases: ['关心', '关怀', '关照', '牵挂'],
  },
  {
    id: 'care_verbosity', label: '唠叨/啰嗦',
    aliases: ['唠叨', '啰嗦', '念叨', '叮嘱'],
  },
  {
    id: 'care_not_nag', label: '关心不等于唠叨',
    patterns: [
      /(?:关心|关怀|关照|牵挂)[^。；;\n]{0,12}(?:不等于|不代表|不是|未必是)[^。；;\n]{0,8}(?:唠叨|啰嗦|念叨|叮嘱)/,
      /(?:唠叨|啰嗦|念叨|叮嘱)[^。；;\n]{0,12}(?:不等于|不代表|不是)[^。；;\n]{0,8}(?:关心|关怀|关照|牵挂)/,
    ],
  },
  {
    id: 'apology', label: '承认错误/道歉',
    aliases: ['承认错误', '认错', '道歉', '对不起', '抱歉', '赔不是', '检讨', '反省'],
    patterns: [/(?:承认|认识到)[^，。；;\n]{0,6}(?:错误|不对|失误)/],
  },
  {
    id: 'memory_uncertain', label: '记不清/没记到',
    aliases: ['记不清', '记不得', '记不准', '没记到', '没有记录', '想不起来', '忘了'],
  },
  {
    id: 'fabrication', label: '编造/虚构',
    aliases: ['编造', '瞎编', '胡编', '捏造', '虚构'],
  },
  {
    id: 'uncertain_not_fabricate', label: '记不准时别编',
    patterns: [
      /(?:记不清|记不得|记不准|没记到|没有记录|想不起来|忘了)[^。；;\n]{0,14}(?:别|不要|不能|不可|勿|不应该|不该)[^。；;\n]{0,6}(?:编造|瞎编|胡编|捏造|虚构|编)/,
      /(?:编造|瞎编|胡编|捏造|虚构|编)[^。；;\n]{0,14}(?:不如|不要|不能|别)[^。；;\n]{0,6}(?:说记不清|说没记到|承认记不清|承认没记到)/,
    ],
  },

]


const ANCHOR_STOP = new Set([
  '一个', '一些', '什么', '这个', '那个', '我们', '你们', '他们', '她们', '咱们', '自己',
  '对方', '大家', '本人', '用户', '助手', '同事', '共同', '时候', '现在',
  '今天', '昨天', '明天', '因为', '所以', '但是', '然后', '就是', '还是', '可以', '没有',
  '不是', '已经', '觉得', '认为', '知道', '记得', '告诉', '帮我', '请问', '关于', '相关',
  '方面', '情况', '内容', '事情', '东西', '一起', '一下', '一样', '这样', '那样', '这种',
  '那种', '这里', '那里', '怎么', '什么', '为什么', '真的', '有点', '比较', '非常',
])
const ANCHOR_BAD_RE = /[我你他她它咱您俺的了着过和与跟及或是在有这那哪谁吗呢吧啊呀嘛]/

/** 去掉概念词后保留具体对象/主题锚点；人物、代词、时间和框架不作共同对象。 */
function contentAnchors(text, hits = []) {
  let s = normalize(text).replace(/(?:用户|助手|同事|我|你)(?:曾经|之前)?(?:说过|说|表示|提到)?/g,' ')
  const terms = [...new Set(hits.map((h) => h.term).filter((x) => x && x.length >= 2))].sort((a, b) => b.length - a.length)
  for (const term of terms) s = s.split(term).join(' ')
  const out = new Set()
  for (const run of s.match(/[a-z0-9][a-z0-9._-]*|[\u4e00-\u9fff]+/g) || []) {
    if (/^[a-z0-9]/.test(run)) {
      if (run.length >= 2) out.add(run)
      continue
    }
    for (const part of run.split(ANCHOR_BAD_RE)) {
      if (part.length >= 2 && !ANCHOR_STOP.has(part)) out.add(part)
      for (let i = 0; i + 1 < part.length; i += 1) {
        const gram = part.slice(i, i + 2)
        if (!ANCHOR_STOP.has(gram)) out.add(gram)
      }
    }
  }
  return out
}

const NEGATION_BEFORE_RE = /(?:不|没|没有|未|别|并非|不是|从不|并不)$/

function normalize(text) {
  return String(text ?? '').toLowerCase()
}

function isNegatedBefore(text, index) {
  return NEGATION_BEFORE_RE.test(text.slice(Math.max(0, index - 4), index))
}

function collectAlias(text, alias, polarity, out) {
  let from = 0
  while (from <= text.length - alias.length) {
    const index = text.indexOf(alias, from)
    if (index < 0) break
    from = index + Math.max(1, alias.length)
    // 正向词出现在“不喜欢”里时不重复算喜欢；反向词本身自带否定。
    if (polarity === 'positive' && isNegatedBefore(text, index)) continue
    out.push({ term: alias, polarity: polarity || '', via: 'alias', index })
  }
}

/** 返回文本中命中的概念及可解释线索。 */
export function semanticConcepts(text) {
  const s = normalize(text)
  const found = []
  for (const concept of CONCEPTS) {
    const hits = []
    for (const alias of concept.negative || []) collectAlias(s, alias, 'negative', hits)
    for (const alias of concept.positive || []) collectAlias(s, alias, 'positive', hits)
    for (const alias of concept.aliases || []) collectAlias(s, alias, '', hits)
    for (const pattern of concept.patterns || []) {
      const m = s.match(pattern)
      if (m) hits.push({ term: m[0].trim().slice(0, 18), polarity: '', via: 'pattern', index: m.index ?? 0 })
    }
    if (!hits.length) continue
    hits.sort((a, b) => b.term.length - a.term.length || a.index - b.index)
    found.push({
      id: concept.id,
      label: concept.label,
      family: concept.family || '',
      requiresAnchor: Boolean(concept.requiresAnchor),
      polarities: [...new Set(hits.map((h) => h.polarity).filter(Boolean))],
      hits,
    })
  }
  return found
}

// 同一套谓词同时用于解析提问和证据。只有句子明确指明主体时才比较主体。
const PREFERENCE = /不喜欢|不感兴趣|不爱|讨厌|厌恶|反感|喜欢|偏爱|偏好|中意|爱吃|爱喝|爱玩|感兴趣/
const negative = term => /^(不|讨厌|厌恶|反感)/.test(term)
const subject = before => before.match(/(用户|助手|同事)(?:说过|说|表示|也|还|最|很|更|特别|真的|到底|是否|对.{1,12})*$/)?.[1]

export function preferenceIntent(text) {
  const s = normalize(text).replace(/喜不喜欢|喜欢不喜欢/g, '喜欢')
  const match = PREFERENCE.exec(s)
  if (!match) return null
  const before = s.slice(0,match.index)
  const right = s.slice(match.index + match[0].length).split(/[，,。；;！？?!\n]/)[0]
    .replace(/^(?:[吃喝玩看听](?=.)|的是|的)/, '').replace(/(?:来着|对不对|是不是|吗|呢|吧|啊|呀|了|的)+$/, '')
  const left = before.match(/对([^，,。；;！？?!\n]{1,20})$/)?.[1]
  let object = (right || left || '').replace(/[“”「」《》"' \t]/g,'').replace(/吗$/,'')
  const open = object.match(/^(?:哪种|什么样的|哪类)(.{2,})$/)
  if (open) object = open[1].replace(/方式|类型|风格$/, '')
  if (!object || /什么|哪|怎么|谁|是否|怎样|还是|或者|以及|、/.test(object)) return null
  return { object, negative: negative(match[0]), term: match[0], subject: subject(before) }
}

export function preferenceEvidence(intent, text) {
  if (!intent) return null
  const s = normalize(text)
  if (!s.includes(intent.object)) return { missing: true }
  const directions = []
  let otherSubject = false
  for (const clause of s.split(/[，,。；;！!？?\n]|但是|不过|但|可是|然而|却/)) {
    if (!clause.includes(intent.object)) continue
    const verbs = [...clause.matchAll(new RegExp(PREFERENCE, 'g'))]
    for (const [i, m] of verbs.entries()) {
      const segment = clause.slice(i ? m.index : 0, verbs[i+1]?.index)
      if (!segment.includes(intent.object)) continue
      const actor = subject(clause.slice(0,m.index))
      if (intent.subject && actor && actor !== intent.subject) { otherSubject = true; continue }
      const neg = negative(m[0])
      const uncertain = /不太$|不是$|并非$|不再$|没说$|不$/.test(clause.slice(0,m.index))
      directions.push({ term: m[0], opposite: neg !== intent.negative || uncertain })
    }
  }
  return directions.find(d => d.opposite) || directions[0] || (otherSubject ? { missing: true } : { neutral: true })
}

export function semanticMatch(queryText, docText, preparedQuery = null) {
  const query = [...(preparedQuery || semanticConcepts(queryText))]
  // 提问可以省略动作或提出反问，原文仍须有完整的组合证据。
  const q = normalize(queryText)
  const expand = (id, term) => {
    if (query.some(c => c.id === id)) return
    const concept = CONCEPTS.find(c => c.id === id)
    query.push({ id, label: concept.label, hits: [{ term, via: 'pattern' }] })
  }
  if (/^(?:交付|提交前)$|(?:交给我|交付|提交)(?:之前|前)(?:要|需|该|做|先|应)/.test(q)) expand('delivery_check', q.slice(0,18))
  const has = id => query.some(c => c.id === id)
  if (has('brief_style') && has('cold_style') && /代表|等于|意味|就是/.test(q)) expand('brief_cold_contrast', q.slice(0,18))
  if (!query.length) return { score: 0, hits: [], opposite: false, reason: '' }
  const doc = semanticConcepts(docText)
  if (!doc.length) return { score: 0, hits: [], opposite: false, reason: '' }

  const byId = new Map(doc.map((x) => [x.id, x]))
  if (has('memory_uncertain') && has('fabrication') && byId.has('memory_uncertain') && /(?:别|不能|不要|不可|勿|不会|不准|不应|不许)[^，。\n]{0,8}编/.test(docText)) {
    byId.set('fabrication', { hits: [{term:'编',via:'pattern'}] })
  }
  const hits = []
  let opposite = false
  let oppositeReason = ''
  for (const qc of query) {
    const dc = byId.get(qc.id)
    if (!dc) continue
    if (qc.family === 'preference') {
      const intent = preferenceIntent(queryText)
      const evidence = preferenceEvidence(intent, docText)
      if (!evidence?.term) continue
      if (evidence.opposite) {
        opposite = true
        oppositeReason = '语义方向相反，请核对原文中的“' + intent.object + '”'
      } else hits.push({ conceptId: qc.id, label: qc.label, queryTerm: intent.term, docTerm: evidence.term, anchor: intent.object, via: '近义概念' })
      continue
    }
    let anchor = ''
    if (qc.requiresAnchor) {
      const qa = contentAnchors(queryText, qc.hits)
      const da = contentAnchors(docText, dc.hits)
      anchor = [...qa].filter((x) => da.has(x)).sort((a, b) => b.length - a.length)[0] || ''
      // 宽泛词只靠概念不能带出无关对象；反向告警也先要有共同对象。
      if (!anchor) continue
    }
    const qh = qc.hits[0]
    const dh = dc.hits[0]
    const via = qh.via === 'pattern' || dh.via === 'pattern' ? '组合线索' : '近义概念'
    hits.push({ conceptId: qc.id, label: qc.label, queryTerm: qh.term, docTerm: dh.term, anchor, via })
  }

  if (!hits.length) {
    return { score: 0, hits: [], opposite, reason: oppositeReason }
  }
  let score = 0
  for (const hit of hits) {
    const qLen = hit.queryTerm.length
    const dLen = hit.docTerm.length
    score += hit.conceptId === 'delivery_check' ? 4.4 : 3.2
    score += Math.min(1, (qLen + dLen) * 0.1)
    if (hit.via === '组合线索') score += 0.6
  }
  score = Math.min(7.5, score)
  const labels = [...new Set(hits.map((h) => h.label))].join('、')
  const first = hits[0]
  const anchorText = first.anchor ? `；共同对象“${first.anchor}”` : ''
  const reason = `${first.via}“${labels}”：查询“${first.queryTerm}”↔原文“${first.docTerm}”${anchorText}`
  return { score, hits, opposite, reason: opposite ? oppositeReason : reason }
}
