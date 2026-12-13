import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { SOURCES } from '../lib/store.mjs'
import { createWhaleMemory } from '../lib/whale-memory.mjs'
import { callMemory } from '../lib/tools.mjs'
import { apply, guardDecision } from '../index.js'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(),'whale-v3-'))
const root = path.join(tmp,'原库')
const out = path.join(tmp,'新 客户端')
const file = rel => path.join(root,'memory',rel)
function write(rel, text) {
  fs.mkdirSync(path.dirname(file(rel)), {recursive:true})
  fs.writeFileSync(file(rel), text)
}
const run = (args, input = '', entry = path.join(out,'portable.mjs')) =>
  spawnSync(process.execPath,[entry,...args],{cwd:tmp,encoding:'utf8',input})
const bundle = dest => run(['export','--root='+root,'--out='+dest], '', path.resolve(import.meta.dirname,'../portable.mjs'))
const core = createWhaleMemory(root,{strict:true})
try {
  for (const rel of [...SOURCES,'tombstones.md','inbox.md']) write(rel,'')
  for (const rel of ['other-user/user.md','scripts/a.mjs','backups/a.md']) write(rel,'private')
  write('persona/images/图.png',Buffer.from([0,255,3]))
  const row = (n, text, state = 'active') => '## mem-20261213-00'+n+'\n- status: '+state+'\n\n'+text+'\n'
  const body = row(1,'用户喜欢红茶，但讨厌绿茶。')+row(2,'过期内容','archived')+row(3,'撤回内容')
  write('long/facts.md',body)
  write('tombstones.md','- mem-20261213-003')
  assert.equal(core.parseEntries().length,2)
  assert.equal(core.recall('用户偏爱红茶')[0].needsVerification,false)
  assert.equal(core.recall('助手喜欢红茶').length,0)
  assert.equal(core.recall('用户喜不喜欢红茶')[0].needsVerification,false)
  assert.equal(core.recall('喜欢绿茶')[0].needsVerification,true)
  assert.equal(core.recall('用户说喜欢蓝莓').length,0)
  assert.throws(()=>core.note('更新','qq','misc',{supersedes:'mem-20261213-003'}))
  assert.throws(()=>callMemory(core,'whale_memory_note',{speaker:'用户',text:'日期',event_date:'2026-12-11',eventDate:'2026-12-13'}))
  assert.throws(()=>apply({}))
  assert.throws(()=>apply({}, {guard:false}))
  assert.ok(guardDecision({get(){throw Error()}},{name:'mcp__whale-memory__context_search',agent:{session:{header:{agentPreset:'qq-chat'}}}}))
  assert.notEqual(bundle(path.join(root,'child')).status,0)
  const exported = bundle(out)
  assert.equal(exported.status,0,exported.stderr)
  assert.notEqual(bundle(out).status,0)
  for (const name of ['other-user','backups','scripts']) assert.ok(!fs.existsSync(path.join(out,'memory',name)))
  assert.equal(run(['verify']).status,0)
  assert.equal(run(['records']).stdout.trim().split('\n').length,1)
  assert.equal(run(['records','--history']).stdout.trim().split('\n').length,2)
  const msgs = [['initialize',{}],['notifications/initialized'],['tools/list',{}],
    ['tools/call',{name:'context_search',arguments:{query:'红茶'}}],
    ['tools/call',{name:'whale_memory_note',arguments:{text:'误写',speaker:'用户'}}]]
  const io = run(['serve'],msgs.map(([method,params],i)=>JSON.stringify({jsonrpc:'2.0',id:params?i:undefined,method,params})).join('\n')+'\n')
  assert.equal(io.status,0,io.stderr)
  const replies = io.stdout.trim().split('\n').map(s=>JSON.parse(s))
  assert.equal(replies.length,4)
  assert.equal(replies[1].result.tools.length,3)
  assert.equal(JSON.parse(replies[2].result.content[0].text).count,1)
  assert.equal(replies[3].error.code,-32602)
  assert.equal(run(['verify']).status,0)
  const copy = path.join(out,'memory','long','facts.md')
  fs.writeFileSync(copy,'changed')
  assert.notEqual(run(['verify']).status,0)
  assert.notEqual(run(['search','红茶']).status,0)
  fs.writeFileSync(copy,body)
  fs.writeFileSync(path.join(out,'extra'),'x')
  assert.notEqual(run(['verify']).status,0)
  assert.equal(fs.readFileSync(file('inbox.md'),'utf8'),'')
  write('long/facts.md',body+row(1,'重复'))
  assert.throws(()=>core.parseEntries(),/重复/)
  write('long/facts.md',row(1,'坏状态','bogus'))
  assert.throws(()=>core.parseEntries(),/状态/)
  fs.unlinkSync(file('tombstones.md'))
  assert.throws(()=>core.parseEntries(),/tombstones/)
  console.log('portable and isolation tests ok')
} finally { fs.rmSync(tmp,{recursive:true,force:true}) }
