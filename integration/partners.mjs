// The HTTP server, SQLite, Yjs and both MCP clients are real. Only upstream sign-in is a fixture.
import {createClient} from './client.mjs'
const clients=[]
import {localDB} from '../local.js'
import {mkdtempSync,cpSync,rmSync,mkdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {createServer} from 'node:net'
const socket=createServer()
socket.listen(0,'127.0.0.1');await once(socket,'listening')
const port=socket.address().port
socket.close()
const host='http://127.0.0.1:'+port,dir=mkdtempSync(join(tmpdir(),'partners-'))
cpSync('drizzle',join(dir,'drizzle'),{recursive:true})
mkdirSync(join(dir,'.local'))
const db=localDB(join(dir,'.local/projects.sqlite'))
await db.prepare('INSERT INTO projects(id,title,owner,sample,created) VALUES(?,?,?,?,?)').bind('work','Studio','gh-123',0,1).run()
await db.prepare('INSERT INTO rooms VALUES(?,?,?)').bind('room','work','Build')
 .run()
const stub=`globalThis.fetch=async(url,options)=>{
 if(url==='https://github.com/login/oauth/access_token')return Response.json({access_token:JSON.parse(options.body).code})
 const login=options.headers.Authorization.split(' ')[1]
 if(url==='https://api.github.com/user')return Response.json({id:login==='alex'?123:456,login})
 if(url==='https://api.github.com/user/emails')return Response.json([{primary:true,verified:true,email:login+'@demo.test'}])
 throw Error('Unexpected endpoint')
}`
const child=spawn(process.execPath,['--import','data:text/javascript,'+encodeURIComponent(stub),join(process.cwd(),'standalone.js')],{
 cwd:dir,env:{PORT:String(port),POCKET_CODEX_PROJECTS:'work',GITHUB_USERS:'alex,sam',GITHUB_CLIENT_ID:'test',GITHUB_CLIENT_SECRET:'fixture'}})
async function actor(name){
 const resp=await fetch(host,{redirect:'manual'})
 const nonce=resp.headers.get('set-cookie').split(';')[0]
 const state=new URL(resp.headers.get('location')).searchParams.get('state')
 const login=await fetch(host+'/login/return?code='+name+'&state='+state,{headers:{cookie:nonce},redirect:'manual'})
 let cookie=login.headers.get('set-cookie').split(';')[0]
 if(process.argv.includes('--paired')){
  // Exercise the HTTP contract used by Android, with a separate session per profile.
  const get=path=>fetch(host+path,{headers:{cookie},redirect:'manual'})
  const pair=await get('/mobile/pair')
  assert.equal(pair.status,200)
  const html=await pair.text()
  assert.ok(html.includes('Pair @'+name+'<'))
  const ticket=html.match(/[0-9a-f]{24}/)?.[0]
  assert.ok(ticket)
  const redeemed=await fetch(host+'/mobile/redeem',{method:'POST',headers:{Origin:host,'Content-Type':'text/plain'},body:ticket})
  assert.equal(redeemed.status,200)
  const phone=await redeemed.json()
  assert.equal(phone.login,name)
  const logout=await get('/signout-with-chatgpt')
  assert.equal(logout.status,200,'Signing out must stop before the next login')
  assert.equal(logout.headers.get('location'),null)
  assert.ok(logout.headers.get('set-cookie').includes('Max-Age=0'))
  const next=await get('/mobile/pair')
  assert.equal(new URL(next.headers.get('location')).searchParams.get('prompt'),'select_account')
  cookie='session='+phone.session
 }
 let token
 async function api(op,body={},status=200){
  const res=await fetch(host+'/api',{method:'POST',headers:{'Content-Type':'application/json',Origin:host,cookie},body:JSON.stringify({op,project:'work',room:'room',...body})})
  assert.equal(res.status,status,op)
  const data=await res.json()
  if(data.token)token=data.token
  return data
 }
 const who=await api('init')
 assert.equal(who.me.name,name)
 async function tool(name,args={},ok=true){
  const res=await fetch(host+'/mcp',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
   body:JSON.stringify({jsonrpc:'2.0',method:'tools/call',id:1,params:{name,arguments:args}})})
  if(ok===401){assert.equal(res.status,401);return}
  const rpc=await res.json()
  if(!ok&&rpc.error)return
  assert.equal(rpc.result.isError,!ok,name+JSON.stringify(rpc.result.content).slice(0,150))
  return JSON.parse(rpc.result.content[0].text)
 }
 return {api,tool,async connect(){
  if(!process.argv.includes('--codex'))return
  const client=await createClient(join(dir,name),host,token)
  clients.push(client)
  this.tool=(...args)=>args[2]===undefined?client.tool(...args):tool(...args)
 }}
}
try{
 await once(child.stdout,'data')
 const a=await actor('alex'),b=await actor('sam')
 const {version}=await a.api('team:open',{focus:'Design'})
 await a.api('team:connect',{version,workspace:true})
 await a.connect()
 await a.tool('post_team_update',{text:'I built the heading. Sam, add the Join button.'})
 await a.tool('add_project_file',{path:'index.html',text:'<h1>Meet at 7</h1>',note:'Added heading'})
 await b.api('team:view',{},403)
 await a.api('team:invite',{contact:'@sam',pass:true,focus:'Frontend',confirm:true,version})
 const joined=await b.api('team:view')
 assert.equal(joined.mine,true)
 await b.api('team:connect',{version:joined.version})
 await b.tool('read_project_file',{path:'index.html'},false)
 await b.api('team:connect',{version:joined.version,workspace:true})
 await b.connect()
 const chat=await b.tool('read_team_chat')
 assert.ok(chat.messages.some(m=>m.text.includes('Sam, add the Join button')))
 assert.equal(chat.lead.name,'sam')
 const context=await b.tool('read_project_state')
 assert.equal(context.files[0].revision,1)
 assert.equal(context.projectChat.at(-1).speaker,'alex')
 const file=await b.tool('read_project_file',{path:'index.html'})
 const patch={path:file.path,revision:file.revision,find:'</h1>',text:'</h1><button>Join</button>',note:'Added Join button'}
 await b.tool('edit_project_file',patch)
 await a.tool('edit_project_file',patch,false)
 await b.tool('read_project_file',{path:'.env'},false)
 await b.tool('add_project_file',{path:'../test',text:'test',note:'invalid'},false)
 const updated=await a.tool('read_project_file',{path:file.path})
 assert.equal(updated.text,'<h1>Meet at 7</h1><button>Join</button>')
 assert.equal(updated.revision,2)
 const final=await a.tool('read_project_state')
 assert.equal(final.projectChat.length,2)
 assert.equal(final.projectChat.at(-1).speaker,'sam')
 await b.tool('post_team_update',{text:'Button added. Alex, please check the preview.'})
 const reply=await a.tool('read_team_chat')
 assert.equal(reply.messages.at(-1).text,'Button added. Alex, please check the preview.')
 assert.equal(reply.messages.at(-1).name,'sam · Codex connection')
 const reclaim=await a.api('team:reclaim',{version:joined.version,focus:'Design'})
 assert.equal(reclaim.mine,true)
 assert.equal((await b.tool('read_team_chat')).lead.name,'alex')
 await a.api('grant',{email:'sam@demo.test',role:'remove',room:''})
 await b.tool('read_team_chat',{},401)
 await b.api('team:view',{},403)
 if(process.argv.includes('--paired'))console.log('Two paired HTTP sessions passed after both browsers signed out.')
 console.log('Two authenticated test users passed. Read ongoing thread, transfer control, add shared file, edit, revision conflict, attribution and removal.')
}finally{for(const client of clients)client.close();child.kill();rmSync(dir,{recursive:true,force:true})}
