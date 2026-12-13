export const memoryTools = [
  {
    name: 'whale_memory_note',
    description: '追加一条候选记忆至收件箱。请标明说话人，相对日期需给出 eventDate。supersedes 提交更正建议，等待人工确认。',
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string', description: '要记的内容，一句话，第一人称' },
        channel: { type: 'string', description: '来源渠道，默认 qq' },
        domain: { type: 'string', description: 'chat | relation | work | reading | game | group | misc，默认 misc' },
        speaker: { type: 'string', enum: ['用户', '助手', '同事', '共同', 'unknown'], description: '谁说的；不确定就 unknown，不许猜' },
        eventDate: { type: 'string', description: '事情发生的绝对日期 YYYY-MM-DD；有相对日期时必填' },
        supersedes: { type: 'string', description: '可选：要替换的旧条 id，例如 mem-20261102-001；只记录提案' },
      },
      required: ['text', 'speaker'],
    },
  },
  {
    name: 'whale_memory_recall',
    description: '按关键词与小型中文近义概念检索（人格、偏好、约定、教训、话题、项目）。支持 YYYY-MM-DD 事件日期；裸 用户/助手 作同主题加权，明确 speaker: 或 说话人: 作严格约束；日期可单查，指定日期无命中不会放宽。纯语义补充只标 weak 并给出依据；简短/冷淡、关怀/唠叨、记不清/编造等只是相近词组，需组合信号才连接；宽泛喜好/约定必须有共同对象才扩展，历史接口不引入纯语义候选。结果区分 strong/weak/日记仅线索；仅在相关同分句出现否定/相反、运行状态或不确定表述时提示核对。匹配不等于事实，查不到就如实说没记到，不要编。',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: '关键词，中英文都行' },
        limit: { type: 'number', description: '返回条数，默认 3，最多 10' },
        type: { type: 'string', description: '可选：user | rules | lesson | promise | topic | project | fact' },
      },
      required: ['query'],
    },
  },
  {
    name: 'context_search',
    description: '只读的本地记忆检索适配层：按关键词/近义概念在长期记忆里找，返回带 src、speaker、event_date、evidence 的原文片段；另给与可靠首条一跳相关的少量保守线索（related，独立于 items/limit，不是事实，只给 ID/原因/来源）。不总结、不编造。无命中时返回 no_match=true 和空数组。',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: '检索关键词，中英文都行' },
        limit: { type: 'number', description: '返回条数，默认 3，最多 5' },
        type: { type: 'string', description: '可选：user | rules | lesson | promise | topic | project | fact' },
      },
      required: ['query'],
    },
  },
  {
    name: 'context_history',
    description: '只读翻旧账：按关键词找记忆的版本链，返回 supersedes 链条、每个版本的值/日期/状态，标明当前有效和已作废；查不到旧版本就返回 no_history。不会拿当前值冒充最早。',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: '检索关键词，中英文都行' },
        limit: { type: 'number', description: '最多返回几条匹配，默认 10，最多 10' },
      },
      required: ['query'],
    },
  },
]

export function callMemory(memory, name, args) {
  if (name !== 'whale_memory_note' && (typeof args?.query !== 'string' || !args.query.trim() || args.query.length > 2000)) throw new Error('query 需为 1–2000 字')
  if (name === 'whale_memory_note') {
    if (typeof args?.speaker !== 'string' || typeof args.text !== 'string') throw new Error('text 和 speaker 必填')
    if (args.event_date !== undefined && args.eventDate !== undefined && args.event_date !== args.eventDate) throw new Error('日期字段冲突')
    for (const key of ['channel','domain','eventDate','event_date','supersedes']) {
      if (args[key] !== undefined && typeof args[key] !== 'string') throw new Error(key + ' 应为字符串')
    }
    const line = memory.note(args?.text, args?.channel ?? 'qq', args?.domain ?? 'misc', {
      speaker: args?.speaker ?? 'unknown',
      eventDate: args.eventDate ?? args.event_date ?? '',
      supersedes: args?.supersedes ?? '',
    })
    return `已记入 inbox：${line}`
  }
  if (name === 'whale_memory_recall') {
    const { rows, related, diaryTruncated, diaryOmitted } = memory.recallWithDiary(args?.query ?? '', Number(args?.limit ?? 3), args?.type ?? '')
    if (!rows.length) return '没有命中。标 evidence_gap：明说"我没记到"，不要编。'
    const body = rows
      .map((r, i) => {
        const quality = r.matchQuality === 'strong' ? 'strong' : 'weak'
        const risk = [
          r.needsVerification ? `⚠ ${r.verification}` : '',
          r.temporalNote ? `⏳ ${r.temporalNote}` : '',
          r.semanticBasis && r.semanticBasis !== r.temporalNote ? `🧩 ${r.semanticBasis}` : '',
        ].filter(Boolean).join('\n')
        return `[${i + 1}] ${r.id} ${r.source === 'diary' ? 'diary/recall-only' : r.type + '/' + r.domain} ${quality} s=${r.score}${r.source === 'diary' ? ' ageDays=' + r.ageDays : ''}\n说话人 ${r.speaker} | 事件日期 ${r.eventDate || '未知'}${r.eventDateInferred ? '（推定）' : ''}\n${r.text}\n门牌 ${r.src}${r.source === 'diary' ? '（日记兜底，仅线索）' : ''}${risk ? '\n' + risk : ''}`
      })
      .join('\n\n')
    const notes = []
    if (rows.every((r) => r.matchQuality !== 'strong')) notes.push('弱匹配/日记仅作线索；匹配不等于事实。')
    if (diaryTruncated) notes.push(`日记另有 ${diaryOmitted} 条命中因 limit 截断。`)
    if (related?.length) notes.push(`关联线索（不是事实，可用 ID 查原文）：\n${related.map((x) => `- ${x.id} ${x.reason}`).join('\n')}`)
    return body + (notes.length ? '\n\n' + notes.join('\n') : '')
  }
  if (name === 'context_search') return memory.contextSearch(args)
  if (name === 'context_history') return memory.contextHistory(args)
}
