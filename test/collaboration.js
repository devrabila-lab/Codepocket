import {test} from 'node:test'
import assert from 'node:assert/strict'
import {api} from '../src/api.js'
import {localDB} from '../local.js'
import {from64,to64} from '../src/codec.js'
import * as Y from 'yjs'
test('collaborative project, simultaneous edits and per-chat access',async()=>{
 const db=localDB()
 let project,room
 async function run(name,op,params={},status=200){
  const req=new Request('https://app.test/api',{method:'POST',headers:{'content-type':'application/json','oai-authenticated-user-id':name,'oai-authenticated-user-email':name+'@demo.test'},body:JSON.stringify({op,project,room,...params})})
  const result=await api(req,db)
  const data=await result.json()
  assert.equal(result.status,status,JSON.stringify([name,op,data.error]))
  return data
 }
 for(const n of ['alex','sam','lee'])await run(n,'init')
 project=(await run('alex','create',{title:'Example',sample:true})).id
 const a=await run('alex','sync',{pulse:true})
 const rid=a.rooms[0].id
 const grant=(email,role,room='')=>run('alex','grant',{email:email+'@demo.test',role,room})
 await run('sam','sync',{},403)
 await grant('sam','editor')
 const b=await run('sam','sync',{pulse:true})
 assert.equal(b.online.length,2)
 assert.equal(a.files.length,4)
 const id=a.files[0].id
 function patch(data,value){
  const doc=new Y.Doc()
  Y.applyUpdate(doc,from64(data.changes.find(f=>f.id===id).data))
  const vec=Y.encodeStateVector(doc)
  doc.getText('code').insert(0,value)
  return to64(Y.encodeStateAsUpdate(doc,vec))
 }
 const change=patch(b,'Sam')
 await Promise.all([run('alex','edit',{id,patch:patch(a,'Alex')}),run('sam','edit',{id,patch:change})])
 await run('sam','edit',{id,patch:change})
 const after=await run('alex','sync')
 const doc=new Y.Doc()
 Y.applyUpdate(doc,from64(after.changes[0].data))
 assert.match(doc.getText('code').toString(),/^(AlexSam|SamAlex)<!DOCTYPE/)
 await run('sam','grant',{email:'lee@demo.test',role:'editor'},403)
 await grant('lee','editor',rid)
 const guest=await run('lee','sync',{room:a.rooms[1].id})
 assert.equal(guest.rooms.length,1)
 assert.equal(guest.room.id,rid)
 assert.deepEqual(guest.files,[])
 assert.deepEqual(guest.changes,[])
 await run('lee','edit',{id,patch:change},403)
 await run('lee','send',{room:rid,text:'Reply'})
 assert.equal((await run('sam','sync')).messages.at(-1).body,'Reply')
 await run('lee','send',{room:a.rooms[1].id,text:'No'},403)
 await grant('sam','viewer')
 await run('sam','edit',{id,patch:change},403)
 await run('sam','send',{room:rid,text:'No'},403)
 await grant('sam','none',rid)
 assert.equal((await run('sam','sync',{room:rid})).rooms.length,1)
 await grant('lee','remove',rid)
 await run('lee','sync',{},403)
 await grant('sam','editor',rid)
 await grant('sam','remove')
 await run('sam','sync',{},403)
})
