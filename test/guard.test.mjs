import assert from 'node:assert/strict'
import { apply, guardDecision } from '../index.js'

const qq = { header: { agentPreset: 'qq-chat' } }
const desktop = { header: { agentPreset: 'minimal' } }
const ctx = { get: () => undefined }
assert.equal(guardDecision(ctx, { name: 'mcp__whale-memory__whale_memory_note', agent: { session: qq } }), undefined)
assert.match(guardDecision(ctx, { name: 'mcp__whale-memory__whale_memory_note', agent: { session: desktop } }), /只允许原 QQ/)
assert.match(guardDecision(ctx, { name: 'mcp__whale-memory__whale_memory_note', agent: { session: { header: {} } } }), /只允许原 QQ/)
assert.equal(guardDecision(ctx, { name: 'whale_file_list', agent: { session: desktop } }), undefined)

let registered = 0
let guarded = 0
const guardedCtx = {
  get: (key) => key === 'tools' ? { guard: (fn) => { guarded += 1; return fn } } : undefined,
  effect: (fn) => fn(),
}
apply(guardedCtx, {})
assert.equal(guarded, 1)
assert.equal(registered, 0)
console.log('guard tests ok')
