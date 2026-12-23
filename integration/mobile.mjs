// Offline integration of the real standalone HTTP routes with a GitHub transport fixture.
// The server binds loopback only, in a fresh temporary working directory.
import {mkdtempSync,cpSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {localDB} from '../local.js'
import {mkdirSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {createServer} from 'node:net'
const socket=createServer()
socket.listen(0,'127.0.0.1');await once(socket,'listening')
const port=socket.address().port
socket.close()
const host='http://127.0.0.1:'+port
const dir=mkdtempSync(join(tmpdir(),'pocket-http-'))
cpSync('drizzle',join(dir,'drizzle'),{recursive:true})
mkdirSync(join(dir,'.local'))
const db=localDB(join(dir,'.local/projects.sqlite'))
await db.prepare('INSERT INTO projects(id,title,owner,sample,created) VALUES(?,?,?,?,?)').bind('test','Studio','gh-123',0,1).run()
await db.prepare('INSERT INTO rooms VALUES(?,?,?)').bind('room','test','General').run()
const stub=`globalThis.fetch=async url=>{
 switch(String(url)){
 case 'https://github.com/login/oauth/access_token':return Response.json({access_token:'fixture-token'})
 case 'https://api.github.com/user':return Response.json({id:123,login:'sam'})
 case 'https://api.github.com/user/emails':return Response.json([{primary:true,verified:true,email:'sam@demo.test'}])
 default:throw Error('Unexpected request')
 }
}`
const child=spawn(process.execPath,['--import','data:text/javascript,'+encodeURIComponent(stub),join(process.cwd(),'standalone.js')],{
 cwd:dir,env:{POCKET_CODEX_PROJECTS:'test',PORT:String(port),GITHUB_USERS:'sam',GITHUB_CLIENT_ID:'test',GITHUB_CLIENT_SECRET:'fixture'}})
try{
 const ready=await Promise.race([once(child.stdout,'data'),once(child,'exit')])
 assert.ok(Buffer.isBuffer(ready[0]))
 const get=(path,cookie='')=>fetch(host+path,{headers:{cookie},redirect:'manual'})
 const post=(path,body,sid='')=>fetch(host+path,{method:'POST',redirect:'manual',headers:{Origin:host,'Content-Type':'application/json',Cookie:'session='+sid},body})
 const login=await get('/mobile/pair')
 assert.equal(login.status,302)
 const nonce=login.headers.get('set-cookie').split(';')[0]
 const state=new URL(login.headers.get('location')).searchParams.get('state')
 const returned=await get('/login/return?code=stub&state='+state,nonce)
 assert.equal(returned.headers.get('location'),'/mobile/pair')
 const browser=returned.headers.get('set-cookie').split(';')[0]
 const html=await (await get('/mobile/pair',browser)).text()
 const ticket=html.match(/[0-9a-f]{24}/)[0]
 const mobile=await (await post('/mobile/redeem',ticket)).json()
 assert.equal(mobile.login,'sam')
 assert.ok(!JSON.stringify(mobile).includes('fixture-token'))
 assert.equal((await post('/mobile/redeem',ticket)).status,401)
 assert.equal((await get('/mobile/pair','session='+mobile.session)).status,403)
 await get('/signout-with-chatgpt',browser)
 const app=await (await post('/api','{"op":"init"}',mobile.session)).json()
 assert.equal(app.me.uid,'gh-123')
 assert.equal((await post('/mobile/status',mobile.watch)).status,200)
 const act=async(op,data={})=>{
  const response=await post('/api',JSON.stringify({op:'team:'+op,project:'test',room:'room',...data}),mobile.session)
  assert.equal(response.status,200)
  return response.json()
 }
 const {version}=await act('open')
 const {token}=await act('connect',{version})
 assert.equal(token.length,64)
 async function call(name,args={}){
  return fetch(host+'/mcp',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
   body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}})})
 }
 const response=await (await call('post_team_update',{text:'From my account',room:'other',name:'spoof'})).json()
 assert.equal(response.result.isError,false)
 const shared=JSON.parse((await (await call('read_team_chat')).json()).result.content[0].text)
 assert.equal(shared.messages.at(-1).name,'sam · Codex connection')
 assert.equal(shared.messages.at(-1).text,'From my account')
 assert.ok(!JSON.stringify(shared).includes(token))
 await act('disconnect',{version})
 assert.equal((await call('read_team_chat')).status,401)
 console.log('Passed room-bound MCP read, contribution, attribution and revocation.')
 const signedOut=await get('/signout-with-chatgpt','session='+mobile.session)
 assert.equal(signedOut.status,200)
 assert.ok((await signedOut.text()).includes('Forget this profile'))
 assert.equal((await post('/mobile/status',mobile.watch)).status,401)
 console.log('Passed mobile pairing, replay prevention, browser independence and sign-out.')
}finally{
 child.kill()
 rmSync(dir,{recursive:true,force:true})
}
