import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createWhaleMemory } from '../lib/whale-memory.mjs'
import { semanticMatch } from '../lib/semantic.mjs'

// 近义概念是补充，不是全句硬编码：同一概念换措辞仍能命中。
const schedule = semanticMatch('最近作息怎么样', '我每天十一点睡，早上七点起。')
assert(schedule.hits.some((h) => h.conceptId === 'schedule'), JSON.stringify(schedule))
assert.match(schedule.reason, /作息|组合线索/)

const video = semanticMatch('视频分P看', '长视频我分好几集看。')
assert(video.hits.some((h) => h.conceptId === 'video_segment'), JSON.stringify(video))

const delivery = semanticMatch('交付前自检', '先自己跑一遍再交给对方。')
assert(delivery.hits.some((h) => h.conceptId === 'delivery_check'), JSON.stringify(delivery))

const communicate = semanticMatch('沟通后动手', '先问清楚再执行。')
assert(communicate.hits.some((h) => h.conceptId === 'communicate_first'), JSON.stringify(communicate))
assert(semanticMatch('先讨论再开工', '开工前是否商量。').hits.some((h) => h.conceptId === 'communicate_first'))
assert(semanticMatch('多 P 观看', '长视频我分成好几段看。').hits.some((h) => h.conceptId === 'video_segment'))
assert(semanticMatch('分p看', '多P视频我分集看。').hits.some((h) => h.conceptId === 'video_segment'))
assert.equal(semanticMatch('关心', '你真啰嗦。').hits.length, 0)
assert(semanticMatch('关心不等于唠叨', '关心不代表啰嗦。').hits.some((h) => h.conceptId === 'care_not_nag'))
assert(semanticMatch('承认错误', '我向你道歉。').hits.some((h) => h.conceptId === 'apology'))
assert.equal(semanticMatch('记不清', '必须编造。').hits.length, 0)
assert(semanticMatch('记不准时别编', '记不清时就别编造。').hits.some((h) => h.conceptId === 'uncertain_not_fabricate'))

// 简短/简短与冷淡不是反义；只有明确的组合对比才连接。
const toneContrast = semanticMatch('简短', '我说话冷淡。')
assert.equal(toneContrast.hits.length, 0)
assert.equal(toneContrast.opposite, false)
assert(semanticMatch('短不等于冷', '少说不代表冷漠。').hits.some((h) => h.conceptId === 'brief_cold_contrast'))

// 宽泛“喜欢/承诺”必须带共同对象，不能把不同对象互相扩展。
assert.equal(semanticMatch('喜欢蜜獾', '我偏爱小狗。').hits.length, 0)
assert.equal(semanticMatch('承诺', '我答应明天交。').hits.length, 0)
assert(semanticMatch('喜欢草莓', '我偏爱草莓。').hits.some((h) => h.anchor === '草莓'))
assert.equal(semanticMatch('作息', '今天吃了火锅。').hits.length, 0)

// 相反方向只提示核对，不当作同义事实。
const opposite = semanticMatch('喜欢草莓', '我不喜欢草莓。')
assert.equal(opposite.hits.length, 0)
assert.equal(opposite.opposite, true)
assert.match(opposite.reason, /方向相反/)

// 没有共同对象时，喜好反向也不告警。
const noSharedObject = semanticMatch('喜欢蜜獾', '我不喜欢小狗。')
assert.equal(noSharedObject.hits.length, 0)
assert.equal(noSharedObject.opposite, false)

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'whale-semantic-'))
const memory = path.join(root, 'memory')
fs.mkdirSync(path.join(memory, 'long'), { recursive: true })
fs.writeFileSync(path.join(memory, 'long', 'topics.md'), `## mem-20260101-001
- status: active
- type: topic
- domain: work
- speaker: 用户
- event_date: 2026-01-01
交付前自检：提交之前先检查一遍，再交给对方。项目 蓝鲸计划二期 的资料要核对。
## mem-20260101-002
- status: active
- type: topic
- domain: work
- speaker: 助手
- event_date: 2026-01-02
我每次交付前都会先自查，再发给用户。项目 蓝鲸计划二期 明天继续。
## mem-20260101-003
- status: active
- type: topic
- domain: work
- speaker: 助手
- event_date: 2026-01-03
用户今天心情不错。
## mem-20260101-004
- status: archived
- type: topic
- domain: work
- speaker: 助手
- event_date: 2026-01-04
交付前自检的归档版本。
## mem-20260101-005
- status: active
- type: fact
- domain: food
- speaker: 用户
- event_date: 2026-01-05
我偏爱草莓。
## mem-20260101-006
- status: active
- type: fact
- domain: food
- speaker: 用户
- event_date: 2026-01-06
我偏爱小狗。
## mem-20260101-007
- status: active
- type: topic
- domain: chat
- speaker: 用户
- event_date: 2026-01-07
我每天十一点睡，早上七点起。
## mem-20260101-008
- status: active
- type: topic
- domain: chat
- speaker: 助手
- event_date: 2026-01-08
长视频我分好几集看。
## mem-20260101-009
- status: active
- type: topic
- domain: chat
- speaker: 助手
- event_date: 2026-01-09
先问清楚再执行，不要直接动手。
## mem-20260101-010
- status: active
- type: topic
- domain: chat
- speaker: 助手
- event_date: 2026-01-10
今天天气不错。
## mem-20260101-011
- status: active
- type: topic
- domain: work
- speaker: 共同
- event_date: 2026-01-11
项目 蓝鲸计划二期 的第三份资料。
## mem-20260101-012
- status: active
- type: topic
- domain: travel
- speaker: 用户
- event_date: 2026-01-12
杭州西湖边拍荷花。
## mem-20260101-013
- status: active
- type: topic
- domain: travel
- speaker: 助手
- event_date: 2026-01-13
杭州的荷花照片整理好了。
## mem-20260101-014
- status: active
- type: topic
- domain: chat
- speaker: 用户
- event_date: 2026-01-14
用户今天谈到了火车。
## mem-20260101-015
- status: active
- type: topic
- domain: chat
- speaker: 用户
- event_date: 2026-01-15
用户今天谈到了柠檬。
## mem-20260101-016
- status: active
- type: topic
- domain: chat
- speaker: 助手
- event_date: 2026-01-16
他说今天下雨。
## mem-20260101-017
- status: active
- type: topic
- domain: chat
- speaker: 助手
- event_date: 2026-01-17
她说今天很热。
## mem-20260101-018
- status: active
- type: topic
- domain: chat
- speaker: 共同
- event_date: 2026-01-18
默认也开启缓存。
## mem-20260101-019
- status: active
- type: topic
- domain: chat
- speaker: 共同
- event_date: 2026-01-19
默认也关闭日志。
## mem-20260101-020
- status: active
- type: topic
- domain: code
- speaker: 助手
- event_date: 2026-01-20
api endpoint works.
## mem-20260101-021
- status: active
- type: topic
- domain: code
- speaker: 助手
- event_date: 2026-01-21
capital city is large.
## mem-20260101-022
- status: active
- type: topic
- domain: code
- speaker: 助手
- event_date: 2026-01-22
路径 https://example.com/api/v1 不要当主题。
## mem-20260101-023
- status: active
- type: topic
- domain: work
- speaker: 共同
- event_date: 2026-01-23
只是检查。
## mem-20260101-024
- status: active
- type: topic
- domain: work
- speaker: 共同
- event_date: 2026-01-24
先自己跑一遍再交给对方。
## mem-20260101-025
- status: active
- type: topic
- domain: chat
- speaker: 共同
- event_date: 2026-01-25
要认真对待。
## mem-20260101-026
- status: active
- type: topic
- domain: chat
- speaker: 共同
- event_date: 2026-01-26
要认真检查。
## mem-20260101-027
- status: active
- type: topic
- domain: chat
- speaker: 共同
- event_date: 2026-01-27
用工具处理。
## mem-20260101-028
- status: active
- type: topic
- domain: chat
- speaker: 共同
- event_date: 2026-01-28
工具很重要。
## mem-20260101-029
- status: active
- type: topic
- domain: code
- speaker: 共同
- event_date: 2026-01-29
pro 版本。
## mem-20260101-030
- status: active
- type: topic
- domain: code
- speaker: 共同
- event_date: 2026-01-30
pro 功能。
## mem-20260101-031
- status: active
- type: topic
- domain: code
- speaker: 共同
- event_date: 2026-01-31
本地 QQ 登录失败。
## mem-20260101-032
- status: active
- type: topic
- domain: code
- speaker: 共同
- event_date: 2026-02-01
本地 QQ 消息未读。
## mem-20260101-033
- status: active
- type: topic
- domain: code
- speaker: 共同
- event_date: 2026-02-02
消息 模型 参数。
## mem-20260101-034
- status: active
- type: topic
- domain: code
- speaker: 共同
- event_date: 2026-02-03
消息 模型 配置。
## mem-20260101-035
- status: active
- type: topic
- domain: code
- speaker: 共同
- event_date: 2026-02-04
state 字段异常。
## mem-20260101-036
- status: active
- type: topic
- domain: code
- speaker: 共同
- event_date: 2026-02-05
state 字段正常。
## mem-20260101-037
- status: active
- type: topic
- domain: chat
- speaker: 共同
- event_date: 2026-02-06
日常 维护 记录。
## mem-20260101-038
- status: active
- type: topic
- domain: chat
- speaker: 共同
- event_date: 2026-02-07
日常 维护 检查。
`)

try {
  const core = createWhaleMemory(root)
  const search = (query, args = {}) => JSON.parse(core.contextSearch({ query, ...args }))

  const scheduleRecall = search('最近作息怎么样')
  const scheduleItem = scheduleRecall.items.find((x) => x.id === 'mem-20260101-007')
  assert(scheduleItem, JSON.stringify(scheduleRecall.items))
  assert.equal(scheduleItem.matchQuality, 'weak')
  assert(scheduleItem.matched.includes('semantic:作息'))
  assert.match(scheduleItem.semanticBasis, /作息/)

  const videoRecall = search('影片分集看')
  assert(videoRecall.items.some((x) => x.id === 'mem-20260101-008' && x.matchQuality === 'weak'))

  const deliveryRecall = search('交付前自检')
  assert.equal(deliveryRecall.items[0]?.id, 'mem-20260101-001')
  assert(deliveryRecall.related.length >= 1, JSON.stringify(deliveryRecall.related))
  assert(deliveryRecall.related.some((x) => x.id === 'mem-20260101-011'))
  assert.equal(deliveryRecall.related[0].source, 'long')
  assert(deliveryRecall.related.every((x) => /蓝鲸计划二期/.test(x.reason)), JSON.stringify(deliveryRecall.related))
  assert(!deliveryRecall.related.some((x) => x.id === 'mem-20260101-004'), '关联不得泄漏归档')
  assert(!deliveryRecall.items.some((x) => deliveryRecall.related.some((y) => y.id === x.id)), '关联不得重复主结果')

  // 关联独立于 limit 和主结果，不重复主结果，不因人物/日期/领域硬连。
  const limited = search('交付前自检', { limit: 1 })
  assert.equal(limited.items.length, 1)
  assert.equal(limited.related.length, 2)
  assert(!limited.related.some((x) => x.id === limited.items[0].id))
  const exact = search('mem-20260101-001', { limit: 1 })
  assert.equal(exact.items[0]?.id, 'mem-20260101-001')
  assert(exact.related.some((x) => x.id === 'mem-20260101-002'))
  assert(exact.related.some((x) => x.id === 'mem-20260101-011'))
  assert.equal(exact.related.length, 2)
  assert(!exact.related.some((x) => x.id === 'mem-20260101-003'), '仅人物/日期/领域不能构成关联')
  assert(limited.related.length <= 2)

  const topics = search('mem-20260101-012')
  assert(topics.related.some((x) => x.id === 'mem-20260101-013'), JSON.stringify(topics.related))
  assert.match(topics.related.find((x) => x.id === 'mem-20260101-013').reason, /杭州.*荷花/)

  // 仅共享讲话框架或人物/时间，不再构成关联。
  assert.equal(search('mem-20260101-014').related.length, 0)
  assert.equal(search('mem-20260101-016').related.length, 0)
  assert.equal(search('mem-20260101-018').related.length, 0)
  // 英文按完整词边界，api 不应命中 capital；网址不进主题。
  assert.equal(search('mem-20260101-020').related.length, 0)
  assert.equal(search('mem-20260101-022').related.length, 0)
  // “认真/工具/pro”等泛词或常用缩写不能单独成边。
  assert.equal(search('mem-20260101-025').related.length, 0)
  assert.equal(search('mem-20260101-027').related.length, 0)
  assert.equal(search('mem-20260101-029').related.length, 0)
  assert.equal(search('mem-20260101-031').related.length, 0)
  assert.equal(search('mem-20260101-033').related.length, 0)
  assert.equal(search('mem-20260101-035').related.length, 0)
  assert.equal(search('mem-20260101-037').related.length, 0)

  // 历史接口/旧 includeHistory 直接调用都只用原词面，不引入纯语义候选。
  const historySemanticOnly = JSON.parse(core.contextHistory({ query: '最近作息怎么样' }))
  assert.equal(historySemanticOnly.no_match, true, JSON.stringify(historySemanticOnly))
  assert.equal(core.recall('最近作息怎么样', 10, '', true).length, 0)

  // 交付检查的组合线索分数应高于仅命中一个无关双字的弱候选。
  const deliveryRank = search('交付前检查', { limit: 5 })
  const semanticDelivery = deliveryRank.items.find((x) => x.id === 'mem-20260101-024')
  const weakSingle = deliveryRank.items.find((x) => x.id === 'mem-20260101-023')
  assert(semanticDelivery && weakSingle, JSON.stringify(deliveryRank.items))
  assert.equal(semanticDelivery.matchQuality, 'weak')
  assert.equal(weakSingle.matchQuality, 'weak')
  assert(semanticDelivery.score > weakSingle.score, `${semanticDelivery.score} <= ${weakSingle.score}`)

  // 语义不能把不同喜好对象连在一起。
  const honeyBadger = search('喜欢蜜獾')
  assert.equal(honeyBadger.no_match, true, JSON.stringify(honeyBadger))
  const strawberry = search('喜欢草莓')
  assert(strawberry.items.some((x) => x.id === 'mem-20260101-005' && x.matchQuality === 'weak'))
  assert(!strawberry.items.some((x) => x.id === 'mem-20260101-006'))

  // 类型过滤同时约束主结果与关联。
  const factOnly = search('交付前自检', { type: 'fact' })
  assert.equal(factOnly.no_match, true)
  assert.equal(factOnly.related.length, 0)

  console.log('whale semantic tests ok')
} finally {
  fs.rmSync(root, { recursive: true, force: true })
}
