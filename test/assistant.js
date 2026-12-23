import {test} from 'node:test'
import assert from 'node:assert/strict'
import {api} from '../src/api.js'
import {mcp} from '../src/mcp.js'
import {localDB} from '../local.js'
async function workspace(){
 const env={DB:localDB()}
 let project,room
 const request=(user,path,body)=>new Request('https://site.test/'+path,{method:'POST',headers:{
   'Content-Type':'application/json','oai-authenticated-user-id':user,'oai-authenticated-user-email':user+'@demo.test'
 },body:JSON.stringify(body)})
 const run=async(user,op,args={},status=200)=>{
   const res=await api(request(user,'api',{op,project,room,...args}),env.DB,env)
   const data=await res.json()
   assert.equal(res.status,status,JSON.stringify([user,op,data.error]))
   return data
 }
 const plugin=async(user,name,args,fail=false)=>{
   const res=await mcp(request(user,'mcp',{jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}}),env)
   const json=await res.json()
   assert.equal(json.result.isError,fail,JSON.stringify(json))
   return JSON.parse(json.result.content[0].text)
 }
 project=(await run('owner','create',{title:'Shared'})).id
 room=(await run('owner','sync')).room.id
 const grant=(user,role,r='')=>run('owner','grant',{room:r,email:user+'@demo.test',role})
 await grant('editor','editor')
 await grant('guest','editor',room)
 await grant('viewer','viewer')
 const file=(await run('owner','file',{name:'code.js',text:'const selected=7'})).id
 await run('owner','file',{name:'notes.md',text:'do not include me'})
 const ask={question:'What is selected?',kind:'plugin',file,rev:1,recent:true}
 return {env,run,plugin,grant,project,room,ask}
}
test('only an eligible editor can ask, and the plugin reads only approved context',async()=>{
 const {run,plugin,room,ask,grant}=await workspace()
 const other=await run('owner','room',{title:'Other'})
 await run('owner','send',{room:other.id,text:'private other discussion'})
 await run('editor','send',{text:'I like JS'})
 for(const user of ['viewer','guest','stranger'])await run(user,'ai:ask',ask,403)
 await run('editor','ai:settings',{mode:'off'},403)
 await run('editor','ai:ask',{...ask,rev:2},409)
 await run('editor','ai:ask',{...ask,kind:'api'},409)
 const {id}=await run('editor','ai:ask',ask)
 const info=await plugin('editor','read_question',{id})
 assert.equal(info.context.file.text,'const selected=7')
 assert.deepEqual(info.context.recent,[{speaker:'participant',text:'I like JS'}])
 assert.doesNotMatch(JSON.stringify(info),/do not include|private other/)
 await plugin('guest','read_question',{id},true)
 await plugin('viewer','post_answer',{id,answer:'no'},true)
 await grant('editor','viewer',room)
 await plugin('editor','read_question',{id},true)
 await plugin('editor','post_answer',{id,answer:'no'},true)
 await grant('editor','remove',room)
 await plugin('editor','post_answer',{id,answer:'selected is 7'})
 await plugin('editor','post_answer',{id,answer:'again'},true)
 const visible=(await run('viewer','sync')).messages
 assert.equal(visible.at(-1).body,'selected is 7')
 assert.equal(visible.at(-1).reply,id)
 assert.equal((await run('guest','sync')).messages.length,1)
 const otherAsk=await run('owner','ai:ask',{...ask,file:null})
 const chat=await plugin('owner','read_question',otherAsk)
 assert.doesNotMatch(JSON.stringify(chat.context),/selected is 7|const selected/)
 await plugin('owner','post_answer',{id:otherAsk.id,answer:'General advice'})
 assert.equal((await run('guest','sync')).messages.at(-1).body,'General advice')
})
test('owner controls, cancellation and on-device answers',async()=>{
 const {run,plugin,ask}=await workspace()
 await run('owner','ai:settings',{mode:'owner'})
 await run('editor','ai:ask',ask,403)
 const first=await run('owner','ai:ask',ask)
 await run('owner','ai:cancel',first)
 await plugin('owner','post_answer',{...first,answer:'late'},true)
 await run('owner','ai:settings',{mode:'off'})
 await run('owner','ai:ask',ask,403)
 await run('owner','ai:settings',{mode:'editors'})
 const {id,context}=await run('editor','ai:ask',{...ask,kind:'device'})
 assert.equal(JSON.parse(context).question,ask.question)
 await run('editor','ai:answer',{id,answer:'On device'})
 assert.equal((await run('owner','sync')).messages.at(-1).body,'On device')
})
test('automatic replies use a bounded server call and re-check access after generation',async t=>{
 const {run,env,project,grant,ask}=await workspace()
 env.OPENAI_API_KEY='test-only'
 const prompt={...ask,kind:'api'}
 await run('editor','ai:ask',prompt,409)
 env.OPENAI_PROJECT_IDS=project
 let count=0
 t.mock.method(globalThis,'fetch',async (url,opts)=>{
   count++
   assert.equal(url,'https://api.openai.com/v1/responses')
   assert.equal(JSON.parse(opts.body).store,false)
   if(count===2)await grant('editor','viewer')
   return Response.json({output:[{content:[{type:'output_text',text:'Reply '+count}]}]})
 })
 await run('editor','ai:ask',prompt)
 await run('editor','ai:ask',prompt,502)
 const data=await run('owner','sync')
 assert.equal(data.messages.filter(m=>m.reply).length,1)
 assert.equal(data.messages.find(m=>m.reply).body,'Reply 1')
 assert.doesNotMatch(JSON.stringify(data),/test-only/)
})
