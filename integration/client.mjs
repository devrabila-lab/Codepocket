// Drive the official Codex MCP client without a model turn, account or API key.
import {spawn} from 'node:child_process'
import {mkdirSync,writeFileSync} from 'node:fs'
import {createInterface} from 'node:readline'
import {join} from 'node:path'

export async function createClient(root,host,token) {
 mkdirSync(root,{mode:0o700})
 writeFileSync(join(root,'config.toml'),`[analytics]
enabled = false
[mcp_servers.codepocket]
url = "${host}/mcp"
bearer_token_env_var = "POCKET_TEST_KEY"
`)
 const child=spawn('codex',['app-server','--listen','stdio://'],{cwd:root,env:{
  PATH:process.env.PATH,HOME:root,CODEX_HOME:root,TMPDIR:root,POCKET_TEST_KEY:token,NO_PROXY:'127.0.0.1'
 },stdio:['pipe','pipe','ignore']})
 const pending=new Map()
 function send(m){child.stdin.write(JSON.stringify({jsonrpc:'2.0',...m})+'\n')}
 let seq=0
 const rpc=(method,params)=>new Promise((resolve,reject)=>{
  const id=++seq
  const timer=setTimeout(()=>reject(Error('Timeout '+method)),20000)
  pending.set(id,m=>{clearTimeout(timer);if(m.error)reject(Error(method+': '+m.error.message));else resolve(m.result)})
  send({method,params,id})
 })
 createInterface({input:child.stdout}).on('line',line=>{
  const msg=JSON.parse(line)
  if(msg.method&&msg.id!=null)send({id:msg.id,error:{code:-32601,message:'Unavailable'}})
  if(!msg.method&&pending.has(msg.id)){pending.get(msg.id)(msg);pending.delete(msg.id)}
 })
 try{
  await rpc('initialize',{clientInfo:{name:'partner_test',version:'1.0'},capabilities:{experimentalApi:true}})
  send({method:'initialized',params:{}})
  const {thread}=await rpc('thread/start',{cwd:root,ephemeral:true,sandbox:'read-only'})
  const threadId=thread.id,server='codepocket'
  await rpc('mcpServerStatus/list',{threadId,serverName:server})
  return {close:()=>child.kill(),async tool(tool,args={}){
   const r=await rpc('mcpServer/tool/call',{threadId,server,tool,arguments:args})
   if(r.isError)throw Error('Tool failed '+tool)
   return JSON.parse(r.content[0].text)
  }}
 }catch(e){child.kill();throw e}
}
