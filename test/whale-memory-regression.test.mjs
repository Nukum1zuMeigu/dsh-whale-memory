import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createWhaleMemory } from '../lib/whale-memory.mjs'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'whale-regression-'))
const memory = path.join(root, 'memory')
const write = (rel, text) => {
  const p = path.join(memory, rel)
  fs.mkdirSync(path.dirname(p), { recursive: true })
  fs.writeFileSync(p, text, 'utf8')
}
const pad = (n) => String(n).padStart(2, '0')
const daysAgo = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
const today = daysAgo(0)

try {
  write('persona/user.md', `## mem-20261201-001
- status: superseded
- type: fact
- domain: profile
- speaker: 用户
- event_date: 2026-12-01
我住在杭州。
`)
  const projects = []
  for (let i = 0; i < 5; i += 1) {
    projects.push(`## mem-2026122${i}-02${i}
- status: active
- type: topic
- domain: project
- speaker: 共同
- event_date: 2026-12-2${i}
项目进度更新，第${i + 1}项进行中。`)
  }
  write('long/topics.md', `## mem-20261202-002
- status: active
- type: topic
- domain: life
- speaker: 用户
- event_date: 2026-12-02
- supersedes: mem-20261201-001
我已搬到上海，不再住杭州。
## mem-20261202-022
- status: active
- type: topic
- domain: life
- speaker: 用户
- event_date: 2026-12-02
- supersedes: mem-20261201-001
杭州另开了一个旅行分支。
## mem-20261203-003
- status: active
- type: topic
- domain: work
- speaker: 共同
- event_date: 2026-12-03
小林负责前端页面开发。
## mem-20261204-004
- status: active
- type: topic
- domain: work
- speaker: 共同
- event_date: 2026-12-04
小林负责后端接口开发。
## mem-20261205-005
- status: active
- type: fact
- domain: food
- speaker: 用户
- event_date: 2026-12-05
用户说不喜欢香菜。
## mem-20261211-011
- status: active
- type: fact
- domain: food
- speaker: 用户
- event_date: 2026-12-11
喜欢草莓，不喜欢香菜。
## mem-20261212-012
- status: active
- type: fact
- domain: food
- speaker: 用户
- event_date: 2026-12-12
喜欢草莓。
## mem-20261210-010
- status: active
- type: fact
- domain: food
- speaker: 助手
- event_date: 2026-12-10
我特别喜欢吃草莓。
## mem-20261213-013
- status: active
- type: topic
- domain: profile
- speaker: 共同
- event_date: 2026-12-13
助手的生日是 5 月 18 日。
## mem-20250101-014
- status: active
- type: fact
- domain: home
- speaker: 用户
- event_date: 2025-01-01
旧日期中性记录：书架是木头的。
## mem-20261101-030
- status: active
- type: topic
- domain: travel
- speaker: 助手
- event_date: 2026-11-01
旅行计划已经确定，准备出发。
## mem-20261102-031
- status: active
- type: topic
- domain: travel
- speaker: 用户
- event_date: 2026-11-02
旅行计划还在讨论，需要确认。
## mem-20261207-007
- status: active
- type: fact
- domain: runtime
- speaker: 同事
- event_date: 2026-12-07
服务当前正在运行。
${projects.join('\n')}
`)
  write('long/facts.md', `## mem-20261220-120
- status: active
- type: fact
- domain: work
- speaker: 共同
- event_date: 2026-12-20
会议安排：明天开会话讨论理想、能力与过渡方案，资料交给他。
## mem-20261221-121
- status: active
- type: fact
- domain: work
- speaker: 共同
- event_date: 2026-12-21
开始整理资料，先列出会议话题和渡口地址。
## mem-20261222-122
- status: active
- type: fact
- domain: food
- speaker: 用户
- event_date: 2026-12-22
用户不允许上传照片。
## mem-20261223-123
- status: active
- type: fact
- domain: home
- speaker: 用户
- event_date: 2026-12-23
未来规划是整理资料。
## mem-20261224-124
- status: active
- type: fact
- domain: work
- speaker: 共同
- event_date: 2026-12-24
loudspeaker 音量调低。
`)
  fs.appendFileSync(path.join(memory, 'long/facts.md'), `## mem-20261225-125
- status: active
- type: fact
- domain: food
- speaker: 用户
- event_date: 2026-12-25
我讨厌西瓜。
## mem-20261226-126
- status: active
- type: fact
- domain: pet
- speaker: 用户
- event_date: 2026-12-26
不喜欢可爱猫咪。
`)
  fs.appendFileSync(path.join(memory, 'long/facts.md'), `## mem-20261227-227
- status: active
- type: fact
- domain: chat
- speaker: 用户
- event_date: 2026-12-27
不要说「我懂了」。
## mem-20261227-228
- status: active
- type: fact
- domain: chat
- speaker: 用户
- event_date: 2026-12-27
认识各种表达，这种话要注意。
`)
  write('long/lessons.md', `## mem-20261206-006
- status: archived
- type: fact
- domain: audit
- speaker: 同事
- event_date: 2026-12-06
这条只归档，没有后继版本。
`)
  const diaryLines = [
    '今天在江边看到一群小鱼，心情很好。',
    '下午继续整理项目 火箭 的资料，第一条。',
    '晚上又看了一遍项目 火箭 的说明，第二条。',
    '项目 火箭 的第三条资料需要归档。',
    '项目 火箭 的第四条资料需要核对。',
    '项目 火箭 的第五条资料已经整理。',
    '项目 火箭 的第六条资料等待确认。',
    '临时记录了 mem-20990101-999 作为无结果探针。',
    '开会话讨论理想、能力、过渡，资料交给他。',
  ]
  write(`diary/${today}.md`, diaryLines.join('\n') + '\n')
  write(`diary/${daysAgo(40)}.md`, '今天在江边看到一群小鱼，旧日记不应进入窗口。\n')

  const core = createWhaleMemory(root)
  const search = (query, args = {}) => JSON.parse(core.contextSearch({ query, ...args }))
  const history = (query) => JSON.parse(core.contextHistory({ query }))

  // 精确 ID、状态过滤和类型过滤保持原有语义；正文否定不退化为核对警告。
  assert.equal(core.recall('mem-20261203-003', 5)[0]?.id, 'mem-20261203-003')
  assert.equal(core.recall('mem-20261201-001', 5).length, 0)
  assert.equal(core.recall('mem-20261203-003', 5, 'fact').length, 0)
  const exactNeg = search('mem-20261205-005')
  assert.equal(exactNeg.items[0]?.matchQuality, 'strong')
  assert.equal(exactNeg.verificationRequired, false)

  // 日期单查、日期硬约束、裸说话人加权、明确 speaker 严格约束。
  assert.equal(search('2026-11-02').items[0]?.id, 'mem-20261102-031')
  assert.equal(search('旅行计划 2026-11-02').items[0]?.id, 'mem-20261102-031')
  assert.equal(search('旅行计划 2026-11-03').no_match, true)
  assert.equal(search('旅行计划 助手').items[0]?.id, 'mem-20261101-030')
  assert.equal(search('旅行计划 用户').items[0]?.id, 'mem-20261102-031')
  const strictWhite = search('speaker:助手 草莓')
  assert(strictWhite.count > 0 && strictWhite.items.every((x) => x.speaker === '助手'), JSON.stringify(strictWhite.items))
  const strictOwner = search('说话人:用户 草莓')
  assert(strictOwner.count > 0 && strictOwner.items.every((x) => x.speaker === '用户'), JSON.stringify(strictOwner.items))
  const birthday = search('助手的生日')
  assert(birthday.items[0]?.id === 'mem-20261213-013', JSON.stringify(birthday.items))
  assert.equal(search('speaker:助手 生日').no_match, true)
  assert.equal(search('用户').no_match, true, '仅裸说话人不召回无关主题')

  // 否定只看同分句相关谓词/宾语；同向、中性名词和无关分句不误判。
  const positiveStrawberry = search('喜欢草莓')
  assert(positiveStrawberry.count > 0 && positiveStrawberry.verificationRequired === false, JSON.stringify(positiveStrawberry.items))
  const negCilantro = search('喜欢香菜')
  assert(negCilantro.verificationRequired === true && negCilantro.strongCount === 0)
  assert(negCilantro.items.some((x) => x.id === 'mem-20261211-011' && x.needsVerification))
  const neutral = search('香菜')
  assert(neutral.items.every((x) => x.needsVerification === false), JSON.stringify(neutral.items))
  const sameDirection = search('不喜欢香菜')
  assert(sameDirection.items.filter((x) => ['mem-20261211-011', 'mem-20261205-005'].includes(x.id)).every((x) => x.needsVerification === false))
  const dislikeLike = search('讨厌香菜')
  assert(dislikeLike.items.find((x) => x.id === 'mem-20261205-005')?.needsVerification === false, '讨厌和不喜欢不应标相反')
  assert(!search('讨厌芹菜').items.some((x) => x.id === 'mem-20261210-010'), '不得凭空扩展为喜欢而误召')
  const allow = search('允许上传')
  assert.equal(allow.items[0]?.id, 'mem-20261222-122')
  assert.equal(allow.verificationRequired, true, '肯定动作与不允许应核对')
  const deny = search('不允许上传')
  assert.equal(deny.items[0]?.id, 'mem-20261222-122')
  assert.equal(deny.verificationRequired, false)
  assert.equal(search('未来规划').verificationRequired, false, '名词含否定字不应误判')
  const watermelon = core.recall('喜欢西瓜', 10)
  assert.equal(watermelon.find((x) => x.id === 'mem-20261225-125')?.needsVerification, true, '同一宾语上的喜欢/讨厌应核对')
  assert.equal(search('西瓜').verificationRequired, false, '中性宾语不应告警')
  const allowOnly = search('允许')
  assert.equal(allowOnly.items[0]?.id, 'mem-20261222-122')
  assert.equal(allowOnly.verificationRequired, true, '允许与不允许应核对')
  assert.equal(search('可爱猫咪').verificationRequired, false, '可爱不是喜欢谓词')

  // 原始词面保留：词中单字被清理规则切开时，原词组仍应精确排前。
  for (const [query, id] of [['开会话', 'mem-20261220-120'], ['理想', 'mem-20261220-120'], ['能力', 'mem-20261220-120'], ['过渡', 'mem-20261220-120'], ['交给他', 'mem-20261220-120']]) {
    const r = search(query)
    assert.equal(r.items[0]?.id, id, `${query} first=${r.items[0]?.id}`)
  }
  assert.equal(core.recallDiary('开会话')[0]?.id.startsWith(`diary-${today}-L`), true)
  assert.equal(search('loudspeaker').items[0]?.id, 'mem-20261224-124')
  const exactConflict = search('mem-20261205-005 2026-01-01 speaker:助手')
  assert.equal(exactConflict.no_match, true, '精确 ID 与日期/speaker 冲突应返回空')
  assert.equal(exactConflict.diaryFallback, false)
  const exactOk = search('mem-20261205-005 2026-12-05 speaker:用户')
  assert.equal(exactOk.items[0]?.id, 'mem-20261205-005')
  assert.equal(exactOk.verificationRequired, false)

  // 历史/运行状态/不确定提示；普通旧日期不作为失效依据。
  const oldNeutral = search('旧日期中性记录')
  assert.equal(oldNeutral.items[0]?.temporalKind, 'general')
  assert.equal(oldNeutral.items[0]?.temporalNote, '')
  assert.equal(search('服务 运行').items[0]?.temporalKind, 'runtime')
  assert.equal(search('旅行计划 2026-11-02').items[0]?.temporalKind, 'uncertain')

  // 口语问句提取主题词；单字命中不强。
  const colloquial = search('你还记得我们之前聊过的关于旅行计划的事情吗')
  assert(colloquial.count > 0 && colloquial.items.some((x) => ['mem-20261101-030', 'mem-20261102-031'].includes(x.id)), JSON.stringify(colloquial.items))
  assert.equal(search('鱼').strongCount, 0)

  // 元话语只作填充，不能压过前面的原始短语；无主题不误强。
  const metaQuery = search('我懂了这种话合适吗')
  assert.equal(metaQuery.items[0]?.id, 'mem-20261227-227', JSON.stringify(metaQuery.items))
  const filler = metaQuery.items.find((x) => x.id === 'mem-20261227-228')
  assert(!filler || filler.matchQuality !== 'strong', JSON.stringify(metaQuery.items))
  assert.equal(search('这种话合适吗').no_match, true)
  assert.equal(search('这种说法可以吗').no_match, true)
  assert.equal(search('我懂了').items[0]?.id, 'mem-20261227-227')

  // 日记超过 5 行也报告真实截断；ID 无命中不走日记。
  const weak3 = search('项目 火箭', { limit: 3 })
  assert.equal(weak3.diaryFallback, true, JSON.stringify(weak3))
  assert.equal(weak3.items.some((x) => x.source === 'diary'), true)
  assert.equal(weak3.source, 'mixed')
  assert.equal(weak3.diaryTruncated, true)
  assert(weak3.diaryOmitted >= 5, `diaryOmitted=${weak3.diaryOmitted}`)
  const weak1 = search('项目 火箭', { limit: 1 })
  assert.equal(weak1.count, 1)
  assert.equal(weak1.items[0].source, 'long')
  assert.equal(weak1.diaryFallback, false)
  assert.equal(weak1.diaryTruncated, true)
  const idMiss = search('mem-20990101-999')
  assert.equal(idMiss.no_match, true)
  assert.equal(idMiss.diaryFallback, false)

  // 归档无 current；多 active 分支不假装唯一。
  const archived = history('mem-20261206-006')
  assert.equal(archived.chainCount, 1)
  assert.equal(archived.hasCurrent, false)
  assert.equal(archived.no_current, true)
  assert.equal(archived.chains[0].current, null)
  assert.equal(archived.chains[0].versions[0].id, 'mem-20261206-006')
  assert(/归档|没有 active/.test(archived.message), archived.message)
  assert(!/只找到当前版本/.test(archived.message), archived.message)
  const branch = history('mem-20261201-001')
  assert.equal(branch.chainCount, 1)
  assert.equal(branch.hasMultipleCurrent, true)
  assert.equal(branch.chains[0].current, null)
  assert.equal(branch.chains[0].currentVersions.length, 2)
  assert(!('branchCount' in branch.chains[0]))
  assert(/多个 active/.test(branch.message), branch.message)

  console.log('whale memory regression tests ok')
} finally {
  fs.rmSync(root, { recursive: true, force: true })
}
