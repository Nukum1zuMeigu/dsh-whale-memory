import { queryMeta, semanticWarning, temporalInfo, excerpt } from './query.mjs'
import { preferenceIntent, preferenceEvidence, semanticConcepts, semanticMatch } from './semantic.mjs'

function makeRow(e, score, lexicalHits, coverage, extra = {}) {
  const warning = extra.warning || ''
  const temporal = temporalInfo(e)
  const semanticBasis = extra.semanticBasis || ''
  return {
    id: e.id,
    status: e.fields.status ?? 'active',
    type: e.fields.type ?? '',
    domain: e.fields.domain ?? '',
    src: e.fields.src ?? '',
    score: Number(score.toFixed(2)),
    matchQuality: warning ? 'weak' : extra.matchQuality,
    coverage: Number(coverage.toFixed(2)),
    matched: [...lexicalHits, ...(extra.metadataHits || [])],
    text: excerpt(e.text, [...lexicalHits, ...(extra.terms || [])]),
    speaker: e.fields.speaker ?? 'unknown',
    eventDate: e.fields.event_date ?? '',
    eventDateInferred: e.fields.event_date_inferred === 'true',
    eventDatePrecision: e.fields.event_date_precision ?? '',
    evidence: e.fields.evidence ?? '',
    supersedes: e.fields.supersedes ?? '',
    needsVerification: Boolean(warning),
    verification: warning,
    temporalKind: temporal.kind,
    temporalNote: temporal.note,
    matchNote: warning || semanticBasis || temporal.note || '',
    semanticBasis,
  }
}

const approximate = fields => fields.event_date_uncertain === 'true' ||
  Boolean(fields.event_date_precision && fields.event_date_precision !== 'day')

export function rank(query, limit = 3, type = '', includeHistory = false, all, semanticEnabled = true) {
  const rawQuery = String(query ?? '')
  const meta = queryMeta(rawQuery)
  const docs = all.filter((e) => (!type || e.fields.type === type) && (includeHistory || (e.fields.status ?? 'active') === 'active'))

  if (meta.ids.length) {
    let exact = docs.filter((e) => meta.ids.includes(e.id))
    if (meta.dates.length) exact = exact.filter((e) => meta.dates.includes(e.fields.event_date ?? ''))
    if (meta.speakerStrict) exact = exact.filter((e) => (e.fields.speaker ?? '') === meta.speaker)
    if (!exact.length) return []
    return exact.slice(0, Math.max(1, Math.min(10, limit))).map((e) => makeRow(e, 100, [`id:${e.id}`], 1, { matchQuality: 'strong', warning: meta.dates.length && approximate(e.fields) ? '日期精度不足' : '' }))
  }

  if (!meta.tokens.length && !meta.rawTokens.length && !meta.dates.length && !(meta.speakerStrict && meta.speaker)) return []
  let candidates = docs
  if (meta.dates.length) {
    // 明确日期是硬约束：指定日期无命中就返回空，绝不放宽到别日。
    candidates = docs.filter((e) => meta.dates.includes(e.fields.event_date ?? ''))
    if (!candidates.length) return []
  }
  if (meta.speakerStrict) {
    candidates = candidates.filter((e) => (e.fields.speaker ?? '') === meta.speaker)
    if (!candidates.length) return []
  }
  if (!meta.tokens.length && !meta.rawTokens.length && !meta.dates.length) {
    return candidates
      .slice(0, Math.max(1, Math.min(10, limit)))
      .map((e) => makeRow(e, 4, [], 0, { matchQuality: 'weak', metadataHits: [`speaker:${meta.speaker}`] }))
  }

  const intent = preferenceIntent(meta.topic)
  if (intent) candidates = candidates.filter(e => e.text.toLowerCase().includes(intent.object))
  const docsText = candidates.map(e => e.text.toLowerCase())
  // includeHistory / 显式关闭语义时只走旧词面；查询概念仍只解析一次。
  const useSemantic = semanticEnabled && !includeHistory
  const preparedQuery = useSemantic ? semanticConcepts(rawQuery) : null
  const emptySemantic = { score: 0, hits: [], opposite: false, reason: '' }
  const semanticByIndex = candidates.map((e) => useSemantic ? semanticMatch(rawQuery, e.text, preparedQuery) : emptySemantic)
  const scoreWith = (tokens) => {
    const N = Math.max(1, candidates.length)
    const df = new Map()
    for (const t of tokens) {
      let n = 0
      for (const hay of docsText) if (hay.includes(t)) n += 1
      df.set(t, n)
    }
    const out = []
    for (let i = 0; i < candidates.length; i += 1) {
      const e = candidates[i]
      const hay = docsText[i]
      let raw = 0
      const hits = []
      for (const t of tokens) {
        if (!hay.includes(t)) continue
        const idf = Math.log((N + 1) / ((df.get(t) ?? 0) + 0.5)) + 1
        raw += idf * Math.min(4, Math.max(1, t.length))
        hits.push(t)
      }
      const metadataHits = []
      const exactDate = meta.dates.length > 0 && meta.dates.includes(e.fields.event_date ?? '')
      if (exactDate) { raw += 7; metadataHits.push(`date:${e.fields.event_date}`) }
      const exactSpeaker = meta.speaker && (e.fields.speaker ?? '') === meta.speaker
      if (exactSpeaker) { raw += 4; metadataHits.push(`speaker:${meta.speaker}`) }
      // 词面保留原打分；语义只作平行补充，不改变原 IDF/强匹配判定。
      const sem = semanticByIndex[i]
      if (!raw && !sem.hits.length) continue
      if (tokens.length && !hits.length && !sem.hits.length) continue
      const lexicalCoverage = tokens.length ? hits.length / tokens.length : 0
      const distinctive = tokens.length ? hits.some((t) => t.length >= 2 && (df.get(t) ?? 0) <= Math.max(2, Math.floor(N * 0.15))) : true
      const hasWordHit = hits.some((t) => t.length >= 2)
      let matchQuality = (tokens.length ? hasWordHit && distinctive && lexicalCoverage >= 0.34 : exactDate) ? 'strong' : 'weak'
      let coverage = tokens.length ? lexicalCoverage : 1
      let score = raw ? raw * (0.35 + 0.65 * coverage) : 0
      if (raw) {
        const rareHits = hits.filter((t) => t.length >= 2 && (df.get(t) ?? 0) <= Math.max(1, Math.floor(N * 0.15)))
        if (rareHits.length) score *= 1 + Math.min(0.5, rareHits.length * 0.15)
        // 清理后只剩孤立单字时，不能压过原始多字词面。
        if (tokens.length && !hasWordHit) score *= 0.25
      }
      if (sem.hits.length) {
        if (!raw) {
          score = sem.score
          coverage = Math.min(1, 0.4 + sem.hits.length * 0.2)
          matchQuality = 'weak'
        } else if (matchQuality !== 'strong') {
          // 旧强匹配的分数和排序原样保留，语义仅作依据说明。
          score += sem.score
        }
        hits.push(...sem.hits.map((h) => `semantic:${h.label}`))
      }
      const warning = sem.opposite ? sem.reason : ''
      out.push({ e, score, hits, coverage, matchQuality, metadataHits, terms: sem.hits.map(h => h.docTerm), semanticBasis: sem.hits.length ? sem.reason : '', warning })
    }
    return out
  }

  // 清理词面与原始词面平行打分；同一 ID 取较高者，清理结果不覆盖原始精确词面。
  const merged = new Map()
  for (const item of [...scoreWith(meta.tokens), ...scoreWith(meta.rawTokens)]) {
    const prev = merged.get(item.e.id)
    if (!prev || item.score > prev.score) merged.set(item.e.id, item)
  }
  const scored = []
  // 在截断之前核对每条候选，避免高词面分的反例占满返回名额。
  for (const item of merged.values()) {
    const { text, fields } = item.e
    const evidence = preferenceEvidence(intent, text)
    if (evidence?.missing) continue
    scored.push(item)
    if (evidence?.opposite) item.warning ||= '查询与原文的否定/相反表述不一致，请核对原文'
    if (!intent) item.warning ||= semanticWarning(rawQuery, text)
    if (meta.dates.length && approximate(fields)) {
      item.warning ||= '日期精度不足，不能确认具体日期'
    }
    const actionQuestion = /要不要|能不能|可不可以|应不应该/.test(rawQuery)
    if (item.warning || evidence?.neutral || (actionQuestion && !item.semanticBasis && item.coverage < 0.75)) item.matchQuality = 'weak'
    if (intent) item.terms.push(intent.object)
  }
  const priority = item => item.matchQuality === 'strong' ? 2 : item.warning && intent ? 0 : 1
  const importance = item => Math.min(1, Math.max(0, Number(item.e.fields.salience) || 0))
  const recent = /最近|最新|近来/.test(meta.topic)
  const recency = item => item.e.fields.event_date || item.e.fields.created || ''
  scored.sort((a, b) => (useSemantic && priority(b) - priority(a)) || b.score - a.score ||
    (recent && (recency(b).localeCompare(recency(a)) || importance(b) - importance(a))))
  const result = scored.slice(0, Math.max(1, Math.min(10, limit))).map(item =>
    makeRow(item.e, item.score, item.hits, item.coverage, item))
  if (intent && result.length && scored.slice(result.length).some(x => x.warning)) {
    result[0].needsVerification = true
    result[0].verification ||= '另有相反或不确定记录因 limit 未展示，请核对原文'
  }
  return result
}
