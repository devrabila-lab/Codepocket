// Local Responses stream for the optional, checksum-verified CodePocket Qwen runtime.
import {createServer} from 'node:http'
import {randomBytes} from 'node:crypto'
import {once} from 'node:events'
import {connectCodex} from './codex-bridge.js'
const uuid=()=>randomBytes(18).toString('hex')
export function localConnector(generate){
 return async (model,notify)=>{
  const secret=uuid()
  const server=createServer(async (req,res)=>{
   if(req.method!=='POST'||req.url!=='/'+secret+'/v1/responses'){res.writeHead(404);return res.end()}
   try{
    let raw=''
    req.setEncoding('utf8')
    for await(const chunk of req){raw+=chunk;if(raw.length>2000000)throw Error()}
    const {input}=JSON.parse(raw)
    const recent=[]
    for(const item of input){
     if(!['assistant','user'].includes(item.role))continue
     const text=(item.content||[]).map(c=>c.text).join('\n')
     if(item.role==='assistant'){recent.push({role:'assistant',text});continue}
     try{
      const user=JSON.parse(text)
      if(typeof user.request==='string')recent.push({role:'user',text:user.request})
     }catch{}
    }
    const last=recent.pop()
    if(!last)throw Error()
    const id='msg_'+uuid(),response='resp_'+uuid()
    const emit=(type,data)=>res.write('event: '+type+'\ndata: '+JSON.stringify({type,...data})+'\n\n')
    res.writeHead(200,{'Content-Type':'text/event-stream'})
    emit('response.created',{response:{id:response,status:'in_progress'}})
    const abort=new AbortController()
    res.once('close',()=>abort.abort())
    const answer=await generate('You help a team with software. Use recent dialogue as context. Answer only the latest question concisely. Never claim to have run code.',JSON.stringify({turns:recent.slice(-6),question:last.text}),abort.signal)
    if(abort.signal.aborted)return
    const item={type:'message',id,role:'assistant',content:[{type:'output_text',text:answer}]}
    emit('response.output_item.added',{output_index:0,item:{...item,content:[]}})
    emit('response.output_text.delta',{item_id:id,output_index:0,content_index:0,delta:answer})
    emit('response.output_item.done',{output_index:0,item})
    emit('response.completed',{response:{id:response,status:'completed',output:[item]}})
    res.end()
   }catch{if(!res.headersSent)res.writeHead(503);res.end()}
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  function shutdown(){server.close();server.closeAllConnections()}
  try{
   return await connectCodex(model,(type,data)=>{
    if(type==='disconnected')shutdown()
    notify(type,data)
   },server.address().port,secret)
  }catch(e){shutdown();throw e}
 }
}
