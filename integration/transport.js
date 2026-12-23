// Real Codex App Server, isolated loopback-only Responses transport fixture. No model or login.
import {connectCodex} from '../codex-bridge.js'
import {createServer} from 'node:http'
import assert from 'node:assert/strict'
import {setTimeout as pause} from 'node:timers/promises'
const calls=[],events=[]
let finish
const server=createServer(async(req,res)=>{
 let body=''
 for await(const chunk of req)body+=chunk
 if(req.url!='/v1/responses'){res.writeHead(404);return res.end()}
 const data=JSON.parse(body)
 calls.push(data)
 const id='msg_'+calls.length
 res.writeHead(200,{'Content-Type':'text/event-stream'})
 function emit(type,fields){res.write('event: '+type+'\ndata: '+JSON.stringify({type,...fields})+'\n\n')}
 emit('response.created',{response:{id:'resp_'+id,status:'in_progress'}})
 finish=()=>{
  const item={type:'message',id,role:'assistant',content:[{type:'output_text',text:'Transport fixture'}]}
  emit('response.output_item.added',{output_index:0,item:{...item,content:[]}})
  emit('response.output_text.delta',{item_id:id,output_index:0,content_index:0,delta:'Transport fixture'})
  emit('response.output_item.done',{output_index:0,item})
  emit('response.completed',{response:{id:'resp_'+id,status:'completed',output:[item]}})
  res.end()
 }
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
const wait=async cond=>{for(let i=0;i<150;i++){if(cond())return;await pause(50)}throw Error('Missing transport event')}
let c
try{
 c=await connectCodex('pocket-fixture',(m,p)=>events.push([m,p]),server.address().port)
 const t=await c.start('Team A, frontend')
 await wait(()=>calls.length===1)
 assert.equal(calls[0].model,'pocket-fixture')
 console.log('Offered tools',calls[0].tools?.map(t=>t.name||t.type))
 await c.steer(t,'Team B, backend')
 await c.stop(t)
 await wait(()=>events.some(([m,p])=>m==='turn/completed'&&p.turn.status==='interrupted'))
 await c.start('Check the project')
 await wait(()=>calls.length>=2);finish()
 await wait(()=>events.some(([m,p])=>m==='turn/completed'&&p.turn.status==='completed'))
 await c.start('Continue in QA')
 await wait(()=>calls.length>=3)
 assert.ok(JSON.stringify(calls.at(-1).input).includes('Transport fixture'))
 finish()
 await wait(()=>events.filter(([m,p])=>m==='turn/completed'&&p.turn.status==='completed').length===2)
 assert.ok(events.some(([m,p])=>m==='item/completed'&&p.item.text==='Transport fixture'))
 console.log('Start, steer, interrupt, resume, context continuity and output passed.')
}finally{c?.close();server.closeAllConnections();server.close()}
