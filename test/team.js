import {test} from 'node:test'
import assert from 'node:assert/strict'
import {api} from '../src/api.js'
import {localDB} from '../local.js'
import {teamRooms} from '../team.js'
import {mobileAccess} from '../mobile.js'

test('Owner delegates the same turn across specialties and access revocation clears it',async()=>{
 const db=localDB(),allowed=new Set(),events=[]
 const env={TEAM:teamRooms('fixture',allowed,async (_,notify)=>({
  start(text){events.push(text);notify('turn/started',{turn:{id:'A'}})},
  steer(id,text){events.push([id,text])},
  stop(id){notify('turn/completed',{turn:{id,status:'interrupted'}})},
  close(){events.push('closed')}
 }))}
 let project,room,version
 async function call(user,op,data={},status=200){
  const res=await api(new Request('https://example.test/api',{method:'POST',headers:{'content-type':'application/json','oai-authenticated-user-id':user,'oai-authenticated-user-email':user+'@test.org'},body:JSON.stringify({op,project,room,version,...data})}),db,env)
  const body=await res.json()
  assert.equal(res.status,status,op+JSON.stringify(body))
  if(body.version)version=body.version
  return body
 }
 project=(await call('alex','create',{title:'Demo'})).id
 allowed.add(project)
 for(const [user,role] of [['sam','editor'],['lee','viewer']])await call('alex','grant',{email:user+'@test.org',role})
 room=(await call('alex','sync')).room.id
 await call('sam','team:open',{},403)
 await call('alex','team:open',{focus:'Frontend'})
 await call('lee','team:view',{},403)
 await call('sam','team:send',{text:'No'},403)
 await call('alex','team:send',{text:'Review the layout'})
 const old=version
 await call('sam','team:request',{focus:'QA'})
 await call('alex','team:pass',{to:'sam'})
 await call('alex','team:steer',{version:old,turn:'A',text:'Stale'},409)
 await call('sam','team:steer',{turn:'A',text:'Check accessibility'})
 assert.equal(events[1][0],'A')
 assert.equal(JSON.parse(events[1][1]).specialty,'QA')
 await call('sam','team:stop',{turn:'A'})
 assert.equal((await call('alex','team:view')).turn,null)
 await call('alex','team:reclaim')
 await call('alex','grant',{email:'sam@test.org',role:'viewer'})
 await call('sam','team:view',{},403)
 assert.deepEqual(await call('alex','team:view'),{live:false})
 assert.equal(events.at(-1),'closed')
})
test('Single-use pairing, independent sessions and private change alerts',async()=>{
 const db=localDB(),sessions=new Map([['a',{id:'alex',name:'Alex',email:'alex@demo.test',token:'internal',until:Date.now()+5000}]])
 const mobile=mobileAccess(sessions),ticket=mobile.issue('a')
 const device=mobile.redeem(ticket)
 assert.ok(!JSON.stringify(device).includes('internal'))
 assert.equal(mobile.redeem(ticket),undefined)
 assert.equal(mobile.redeem('anything'),undefined)
 sessions.delete('a')
 const a=await mobile.status(device.watch,db)
 await db.prepare('INSERT INTO projects(id,title,owner,sample,created) VALUES(?,?,?,?,?)').bind('p','Demo','alex',0,1).run()
 const b=await mobile.status(device.watch,db)
 assert.notEqual(a,b)
 assert.equal(b.length,64)
 sessions.delete(device.session)
 assert.equal(await mobile.status(device.watch,db),undefined)
})
test('Adding a new identity mid-turn keeps the active Codex thread, transcript and project',async()=>{
 const db=localDB(),allowed=new Set()
 let opens=0,steered,project,room
 const TEAM=teamRooms('fixture',allowed,async(_,emit)=>{
  opens++
  return {
   start(){emit('turn/started',{turn:{id:'same-turn'}})},
   steer(id,prompt){steered=[id,JSON.parse(prompt)]},close(){}
  }
 })
 async function invoke(name,op,body={},status=200){
  const req=new Request('https://code.example/api',{method:'POST',headers:{'content-type':'application/json',
    'oai-authenticated-user-id':'gh-'+name,'oai-authenticated-user-email':name+'@test.org',
    'oai-authenticated-user-full-name':name},body:JSON.stringify({op,project,room,...body})})
  const result=await api(req,db,{TEAM})
  const data=await result.json()
  assert.equal(result.status,status,JSON.stringify(data))
  return data
 }
 for(const name of ['alex','sam','lee'])await invoke(name,'init')
 project=(await invoke('alex','create',{title:'Launch',sample:true})).id
 allowed.add(project)
 room=(await invoke('alex','sync')).room.id
 const session=await invoke('alex','team:open',{focus:'Design'})
 const first=await invoke('alex','team:send',{version:session.version,text:'Add a quantity field'})
 await invoke('sam','team:view',{},403)
 const invite={version:first.version,contact:'@sam',focus:'QA',pass:true,confirm:true}
 await invoke('alex','team:invite',{...invite,confirm:false},400)
 await invoke('alex','team:invite',invite)
 const state=await invoke('sam','team:view')
 assert.ok(session.sessionId)
 assert.equal(state.sessionId,session.sessionId)
 assert.notEqual(state.version,session.version)
 assert.equal(state.mine,true)
 assert.equal(state.history[1].text,'Add a quantity field')
 assert.equal(state.turn,'same-turn')
 assert.equal((await invoke('sam','sync')).project.role,'editor')
 await invoke('sam','team:invite',{...invite,version:state.version,contact:'@lee'},403)
 await invoke('lee','team:view',{},403)
 await invoke('sam','team:steer',{version:state.version,turn:state.turn,text:'Test zero'})
 assert.deepEqual(steered,['same-turn',{participant:'sam',specialty:'QA',request:'Test zero'}])
 assert.equal(opens,1)
 const latest=await invoke('alex','team:view')
 await invoke('alex','team:close',{version:latest.version})
 const restarted=await invoke('alex','team:open')
 assert.notEqual(restarted.sessionId,session.sessionId)
 await invoke('alex','team:close',{version:restarted.version})
})
