// 助手记忆接口。宿主负责定根与会话权限。
import { snapshot, readSource } from './store.mjs'
import { queryMeta, semanticWarning, temporalInfo, excerpt } from './query.mjs'
import { findRelated } from './related.mjs'
import { rank } from './rank.mjs'
import fs from 'node:fs'
import path from 'node:path'
import { appendInboxNote, requireRoot } from './memory-contract.mjs'
import { preferenceIntent, preferenceEvidence } from './semantic.mjs'

export function createWhaleMemory(root, { strict = false } = {}) {
  const ROOT = requireRoot(root)
  const MEMORY = path.join(ROOT, 'memory')
  const load = () => snapshot(MEMORY, strict)
  const parseEntries = () => load().entries

  const DIARY_WINDOW_DAYS = 30

  function ageInDays(dateStr, now = new Date()) {
    const m = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    const d = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
    const t = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
    return Math.floor((t - d) / 86400000);
  }

  function diary(query, limit = 5, days = DIARY_WINDOW_DAYS, blocked = load().blocked) {
    const meta = queryMeta(query)
    const intent = preferenceIntent(meta.topic)
    const querySets = []
    const seenSets = new Set()
    for (const tokens of [meta.tokens, meta.rawTokens]) {
      const key = tokens.join('|')
      if (tokens.length && !seenSets.has(key)) { seenSets.add(key); querySets.push(tokens) }
    }
    if (!querySets.length && !meta.dates.length) return [];
    const dir = path.join(MEMORY, 'diary');
    let files = [];
    try { files = fs.readdirSync(dir).filter((f) => /^\d{4}-\d{2}-\d{2}\.md$/.test(f)); } catch (err) { if (err.code === 'ENOENT') return []; throw new Error('无法读取 memory/diary') }
    const hits = [];
    for (const file of files) {
      const date = file.slice(0, 10);
      const age = ageInDays(date);
      if (age == null || age < 0 || age > days) continue;
      if (meta.dates.length && !meta.dates.includes(date)) continue;
      const dateOnly = !querySets.length && meta.dates.includes(date)
      const lines = readSource(MEMORY, 'diary/' + file, true).split(/\r?\n/)
      for (let i = 0; i < lines.length; i += 1) {
        const line = lines[i].trim();
        if (line.length < 8 || line.match(/\bmem-\d{8}-\d{3}\b/g)?.some(id => blocked.has(id))) continue;
        const hay = line.toLowerCase();
        if (intent && preferenceEvidence(intent, line)?.missing) continue
        const ageFactor = Math.pow(0.5, age / 30);
        let best = dateOnly ? { score: 6 * ageFactor, coverage: 1, hits: [] } : null;
        for (const tokens of querySets) {
          let raw = 0;
          const matched = [];
          for (const t of tokens) if (hay.includes(t)) { raw += Math.min(4, Math.max(1, t.length)); matched.push(t); }
          if (!raw) continue;
          const coverage = matched.length / tokens.length;
          if (coverage < 0.34) continue;
          let score = raw * (0.35 + 0.65 * coverage) * ageFactor;
          // 日记同样执行：清理后只剩孤立单字时，不压过原始多字词面。
          if (!matched.some((t) => t.length >= 2)) score *= 0.25;
          if (!best || score > best.score) best = { score, coverage, hits: matched };
        }
        if (!best) continue;
        const warning = intent ? (preferenceEvidence(intent, line)?.opposite ? '偏好方向需核对' : '') : semanticWarning(String(query ?? ''), line)
        const temporal = temporalInfo({ text: line, fields: {} })
        hits.push({
          id: `diary-${date}-L${i + 1}`,
          source: 'diary',
          status: 'diary',
          type: 'diary',
          domain: '',
          src: `diary/${file}#L${i + 1}`,
          score: Number(best.score.toFixed(2)),
          matchQuality: 'recall-only',
          coverage: Number(best.coverage.toFixed(2)),
          matched: best.hits,
          ageDays: age,
          text: excerpt(line, best.hits),
          speaker: 'unknown',
          eventDate: date,
          eventDateInferred: false,
          eventDatePrecision: '',
          evidence: '日记原文，仅作线索',
          supersedes: '',
          needsVerification: Boolean(warning),
          verification: warning,
          temporalKind: temporal.kind,
          temporalNote: temporal.note,
          matchNote: warning || temporal.note || '',
        });
      }
    }
    hits.sort((a, b) => (b.score - a.score) || String(a.id).localeCompare(String(b.id)));
    const rows = hits.slice(0, Math.max(1, Math.min(5, limit)));
    rows.diaryTotal = hits.length;
    rows.diaryTruncated = hits.length > rows.length;
    return rows;
  }

  function recallWithDiary(query, limit = 3, type = '') {
    const { entries: all, blocked } = load()
    const cap = Number.isFinite(limit) ? Math.max(1, Math.min(10, Math.trunc(limit))) : 3
    const meta = queryMeta(query)
    const rows = rank(query, cap, type, false, all)
    // 关联只从可靠首条扩散，且复用本次解析结果；不进入 limit，不读日记。
    const related = rows.some(r => r.needsVerification) ? [] : findRelated(rows, all, query, type)
    if (meta.ids.length || type || meta.speakerStrict) return { rows, related, diaryFallback: false, diaryTruncated: false, diaryOmitted: 0 }
    const strong = rows.some((r) => r.matchQuality === 'strong')
    if (strong) return { rows, related, diaryFallback: false, diaryTruncated: false, diaryOmitted: 0 }
    const diaryRows = diary(query, 5, DIARY_WINDOW_DAYS, blocked)
    const total = diaryRows.diaryTotal ?? diaryRows.length
    if (!total) return { rows, related, diaryFallback: false, diaryTruncated: false, diaryOmitted: 0 }
    const out = []
    let omitted = 0
    if (cap === 1) {
      if (rows.length) {
        out.push(rows[0])
        omitted = total
      } else {
        out.push(diaryRows[0])
        omitted = Math.max(0, total - 1)
      }
    } else {
      const keepLong = Math.max(0, cap - 1)
      out.push(...rows.slice(0, keepLong))
      const room = cap - out.length
      out.push(...diaryRows.slice(0, room))
      omitted = Math.max(0, total - room)
    }
    const diaryFallback = out.some((r) => r.source === 'diary')
    return { rows: out, related, diaryFallback, diaryTruncated: omitted > 0, diaryOmitted: omitted }
  }

  function note(text, channel = 'qq', domain = 'misc', { speaker = 'unknown', eventDate = '', supersedes = '' } = {}) {
    if (supersedes && !/^mem-\d{8}-\d{3}$/.test(String(supersedes))) throw new Error('supersedes 必须是 mem-YYYYMMDD-NNN')
    if (supersedes && !parseEntries().find((e) => e.id === supersedes)) throw new Error(`supersedes 指向的旧条不存在：${supersedes}`)
    if (strict && !supersedes) load()
    const result = appendInboxNote({
      root: ROOT,
      text,
      channel,
      domain,
      speaker,
      eventDate,
      supersedes,
      source: 'whale-memory MCP',
    })
    return result.line.trim()
  }

  function contextSearch(args) {
    const q = String(args?.query ?? '').trim()
    if (!q) throw new Error('query 不能为空')
    if (q.length > 2000) throw new Error('query 超过 2000 字')
    const requested = Number(args?.limit ?? 3)
    const limit = Number.isFinite(requested) ? Math.max(1, Math.min(5, Math.trunc(requested))) : 3
    const type = String(args?.type ?? '').trim()
    const { rows, related, diaryFallback, diaryTruncated, diaryOmitted } = recallWithDiary(q, limit, type)
    const strongRows = rows.filter((r) => r.matchQuality === 'strong')
    const source = rows.length === 0 ? 'none' : rows.every((r) => r.source === 'diary') ? 'diary' : rows.some((r) => r.source === 'diary') ? 'mixed' : 'long'
    const verificationRequired = rows.some((r) => r.needsVerification)
    const temporalReviewRequired = rows.some((r) => r.temporalKind === 'uncertain' || r.temporalKind === 'runtime')
    const messages = []
    if (rows.length > 0 && strongRows.length === 0) messages.push(diaryFallback ? '只有弱匹配/日记兜底，仅作线索，不要当确定记忆；匹配不等于事实' : '只有弱匹配，不建议当成确定记忆；匹配不等于事实')
    if (diaryTruncated) messages.push(`日记命中${diaryOmitted}条因 limit 截断`)
    if (verificationRequired) messages.push('方向或日期需核对原文')
    if (temporalReviewRequired) messages.push('含不确定或运行状态表述，请核对当下')
    const message = messages.join('；')
    return JSON.stringify({
      ok: true,
      query: q,
      count: rows.length,
      no_match: rows.length === 0,
      weak_match: rows.length > 0 && strongRows.length === 0,
      strongCount: strongRows.length,
      relatedCount: related.length,
      diaryFallback,
      diaryTruncated,
      diaryOmitted,
      verificationRequired,
      temporalReviewRequired,
      source,
      message,
      items: rows.map((r) => ({
        id: r.id,
        source: r.source ?? 'long',
        ageDays: r.ageDays ?? null,
        type: r.type,
        domain: r.domain,
        src: r.src,
        score: r.score,
        matchQuality: r.matchQuality,
        coverage: r.coverage,
        matched: r.matched,
        text: r.text,
        speaker: r.speaker,
        eventDate: r.eventDate,
        eventDateInferred: r.eventDateInferred,
        eventDatePrecision: r.eventDatePrecision,
        evidence: (r.evidence ?? '').slice(0, 500),
        supersedes: r.supersedes,
        needsVerification: Boolean(r.needsVerification),
        verification: r.verification ?? '',
        temporalKind: r.temporalKind ?? 'general',
        temporalNote: r.temporalNote ?? '',
        matchNote: r.matchNote ?? '',
        semanticBasis: r.semanticBasis ?? '',
      })),
      related,
    })
  }

  function contextHistory(args) {
    const q = String(args?.query ?? '').trim()
    if (!q || q.length > 2000) throw new Error('query 需为 1–2000 字')
    const requested = Number(args?.limit ?? 10)
    const limit = Number.isFinite(requested) ? Math.max(1, Math.min(10, Math.trunc(requested))) : 10
    const all = parseEntries()
    const matches = rank(q, limit, '', true, all, false)
    if (!matches.length) {
      return JSON.stringify({ ok: true, query: q, no_match: true, no_history: true, chainCount: 0, chains: [], message: '没有记录到相关版本' })
    }
    const byId = new Map(all.map((e) => [e.id, e]))
    const children = new Map()
    for (const e of all) {
      const old = e.fields.supersedes
      if (old) {
        const arr = children.get(old) || []
        arr.push(e)
        children.set(old, arr)
      }
    }
    const warnings = new Set()
    const roots = new Set()
    for (const hit of matches) {
      let cur = byId.get(hit.id)
      const seen = new Set()
      while (cur && cur.fields.supersedes && byId.has(cur.fields.supersedes) && !seen.has(cur.id)) {
        seen.add(cur.id)
        cur = byId.get(cur.fields.supersedes)
      }
      if (cur && seen.has(cur.id)) {
        warnings.add('版本关系存在循环，不能认定当前版本')
        roots.add([...seen].slice([...seen].indexOf(cur.id)).sort()[0])
      } else if (cur) {
        if (cur.fields.supersedes) warnings.add('部分版本缺少上游记录')
        roots.add(cur.id)
      }
    }
    const collectVersions = (rootId) => {
      const out = []
      const stack = [rootId]
      const seen = new Set()
      while (stack.length) {
        const id = stack.pop()
        if (seen.has(id)) continue
        seen.add(id)
        const cur = byId.get(id)
        if (!cur) continue
        out.push({
          id: cur.id,
          status: cur.fields.status ?? 'active',
          isCurrent: (cur.fields.status ?? 'active') === 'active',
          eventDate: cur.fields.event_date ?? '',
          eventDateInferred: cur.fields.event_date_inferred === 'true',
          speaker: cur.fields.speaker ?? 'unknown',
          text: cur.text.replace(/\s+/g, ' ').slice(0, 300),
          src: cur.fields.src ?? '',
          supersedes: cur.fields.supersedes ?? '',
        })
        const kids = children.get(id) || []
        for (let i = kids.length - 1; i >= 0; i -= 1) stack.push(kids[i].id)
      }
      return out
    }
    const chains = []
    for (const rootId of roots) {
      const versions = collectVersions(rootId)
      if (byId.has(byId.get(rootId).fields.supersedes)) for (const v of versions) v.isCurrent = false
      const currentVersions = versions.filter((v) => v.isCurrent)
      chains.push({
        root: rootId,
        current: currentVersions.length === 1 ? currentVersions[0] : null,
        currentVersions,
        hasMultipleCurrent: currentVersions.length > 1,
        versions,
      })
    }
    const hasHistory = chains.some((c) => c.versions.length > 1)
    const hasCurrent = chains.some((c) => c.currentVersions.length > 0)
    const hasMultipleCurrent = chains.some((c) => c.hasMultipleCurrent)
    let message = ''
    if (!hasCurrent) message = '找到历史/归档版本，但当前没有 active 版本；请核对是否已归档或失效'
    else if (hasMultipleCurrent) message = '存在多个 active 版本，current 不唯一；请核对分支，勿当作单一当前版'
    else if (!hasHistory) message = '只找到当前版本，没有更早记录'
    return JSON.stringify({
      ok: true, query: q, no_match: false, chainCount: chains.length,
      warnings: [...warnings],
      hasHistory,
      hasCurrent,
      hasMultipleCurrent,
      no_current: !hasCurrent,
      message,
      chains,
    })
  }

  return {
    root: ROOT,
    memory: MEMORY,
    parseEntries,
    recall: (query, limit, type, history, _unused, semantic) => rank(query, limit, type, history, parseEntries(), semantic),
    recallDiary: (query, limit, days) => diary(query, limit, days),
    recallWithDiary,
    note,
    contextSearch,
    contextHistory,
  }
}
