// Self-hosted runner. All provider endpoints are operator-configured, never visitor-supplied.
import {roomMCP} from './room-mcp.js'
import {mobileAccess} from './mobile.js'
import {createServer} from 'node:http'
import {randomBytes} from 'node:crypto'
import {mkdirSync,existsSync} from 'node:fs'
import {localDB} from './local.js'
import worker from './dist/server/index.js'

const port=Number(process.env.PORT||3000)
const site=new URL(process.env.APP_ORIGIN||'http://127.0.0.1:'+port)
const team=!!process.env.GITHUB_CLIENT_ID
const users=(process.env.GITHUB_USERS||'').toLowerCase().split(',').map(x=>x.trim()).filter(Boolean)
const loopback=['127.0.0.1','localhost'].includes(site.hostname)
if(team&&(!users.length||!process.env.GITHUB_CLIENT_SECRET))throw Error('Set GITHUB_USERS and GITHUB_CLIENT_SECRET.')
if(!loopback&&(!team||site.protocol!=='https:'))throw Error('Network hosting requires HTTPS and GitHub login.')
mkdirSync('.local',{recursive:true})
const env={DB:localDB('.local/projects.sqlite'),STANDALONE:true,AI_BASE_URL:process.env.AI_BASE_URL,AI_MODEL:process.env.AI_MODEL,AI_API_KEY:process.env.AI_API_KEY}
if(!env.AI_BASE_URL&&existsSync('.local/qwen.gguf')&&process.env.LOCAL_AI!=='off'){
  const {localEngine}=await import('./model/local.js')
  env.LOCAL_GENERATE=await localEngine('.local/qwen.gguf')
  env.AI_MODEL='Qwen2.5-Coder · local'
}
if(process.env.POCKET_CODEX_PROJECTS){
 const {teamRooms}=await import('./team.js')
 const bundled=process.env.POCKET_CODEX_MODEL==='bundled'
 if(bundled&&!env.LOCAL_GENERATE)throw Error('Run npm run setup:ai and enable the local model first.')
 const connect=bundled?(await import('./local-codex.js')).localConnector(env.LOCAL_GENERATE):undefined
 env.TEAM=teamRooms(bundled?'qwen2.5-coder':process.env.POCKET_CODEX_MODEL,new Set(process.env.POCKET_CODEX_PROJECTS.split(',').map(s=>s.trim())),connect)
}
const sessions=new Map(),mobile=mobileAccess(sessions),pendingLogins=new Map()
const random=()=>randomBytes(32).toString('hex')
const callback=site.origin+'/login/return'
const cookie=(key,val,seconds)=>key+'='+val+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+seconds+(site.protocol==='https:'?'; Secure':'')
const cookies=req=>Object.fromEntries((req.headers.cookie||'').split('; ').map(pair=>pair.split('=')))
setInterval(()=>{for(const [id,n] of pendingLogins)if(n.until<Date.now())pendingLogins.delete(id);for(const [id,s] of sessions)if(s.until<Date.now())sessions.delete(id)},60000).unref()
async function github(token,url,body){
 const res=await fetch(url,{method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(20000),
  headers:{'User-Agent':'CodePocket','Accept':'application/vnd.github+json',...(token?{Authorization:'Bearer '+token}:{}),'Content-Type':'application/json'},
  body:body?JSON.stringify(body):undefined})
 if(!res.ok)throw Error('GitHub request failed')
 return res.json()
}
function connector(token){
 return {async invoke(_,name,a){
  const api='https://api.github.com'
  const base=api+'/repos/'+a.repository_full_name
  const call=(url,body)=>github(token,url,body)
  let data
  try{
   switch(name){
    case 'list_repositories': data={repositories:(await call(api+'/user/repos?per_page=50')).map(x=>({...x,repository_full_name:x.full_name}))};break
    case 'fetch_file':data=await call(base+'/contents/'+a.path.split('/').map(encodeURIComponent).join('/')+'?ref='+encodeURIComponent(a.ref));break
    case 'get_repo': data=await call(base);break
    case 'fetch': if(!a.url.startsWith(api+'/repos/'))throw Error();data={content:JSON.stringify(await call(a.url))};break
    case 'create_tree':data=await call(base+'/git/trees',{tree:a.tree_elements,base_tree:a.base_tree_sha});break
    case 'create_commit':data=await call(base+'/git/commits',{message:a.message,tree:a.tree_sha,parents:[a.parent_sha]});break
    case 'create_branch':data=await call(base+'/git/refs',{ref:'refs/heads/'+a.branch_name,sha:a.sha});break
    case 'create_pull_request':data=await call(base+'/pulls',{title:a.title,body:a.body,head:a.head,base:a.base});break
    default:throw Error()
   }
   return {status:'success',result:{structuredContent:data}}
  }catch{return {status:'tool_error'}}
 }}
}
createServer(async(req,res)=>{
 try{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Referrer-Policy','no-referrer')
  const url=new URL(req.url,site)
  if(team&&url.pathname==='/mcp'&&url.origin===site.origin&&req.headers.host===site.host&&(!req.headers.origin||req.headers.origin===site.origin)){
   return await roomMCP(req,res,env,sessions)
  }
  if(url.origin!==site.origin||req.headers.host!==site.host||(req.method==='POST'&&req.headers.origin!==site.origin)){
   res.writeHead(403);return res.end('Invalid host or origin.')
  }
  const c=cookies(req)
  function redirect(path,value){res.writeHead(302,{Location:path,'Set-Cookie':value});res.end()}
  if(url.pathname==='/signout-with-chatgpt'){
   const phone=sessions.get(c.session)?.phone
   sessions.delete(c.session)
   if(!team)return redirect('/',cookie('session','',0))
   // A redirect to / would immediately start another GitHub login on shared phones.
   res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Set-Cookie':cookie('session','',0),
    'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'"})
   return res.end(`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Signed out of CodePocket</title><body style="font:17px/1.6 system-ui;max-width:28em;margin:9vh auto;padding:22px;color:#242036">
    <h1>Signed out of CodePocket</h1>${phone?
     '<p>Tap Lock &amp; switch. Choose this profile again and tap Forget this profile before pairing again.</p>':
     '<p>Paired Android profiles stay signed in. On a shared device, also sign out of GitHub in this browser.</p><a href="/">Sign in to CodePocket</a>'}</body></html>`)
  }
  if(url.pathname==='/mcp'){res.writeHead(404);return res.end()}
  let user={id:'owner',name:'Local owner',email:'owner@localhost.test',token:process.env.GITHUB_TOKEN}
  if(team){
   if(req.method==='POST'&&['/mobile/redeem','/mobile/status'].includes(url.pathname)){
    let raw=''
    for await(const chunk of req){raw+=chunk;if(raw.length>256){res.writeHead(413);return res.end()}}
    const result=url.pathname==='/mobile/status'?await mobile.status(raw,env.DB):mobile.redeem(raw)
    if(!result){res.writeHead(401);return res.end()}
    res.writeHead(200,{'Content-Type':'application/json'})
    return res.end(JSON.stringify(result))
   }
   user=sessions.get(c.session)
   if(url.pathname==='/mobile/pair'&&user?.phone){res.writeHead(403);return res.end()}
   if(url.pathname==='/mobile/pair'&&user?.until>Date.now()){
    const code=mobile.issue(c.session)
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'"})
    const login=user.name.replace(/[^a-zA-Z0-9-]/g,'')
    return res.end(`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pair CodePocket</title>
    <body style="font:17px/1.6 system-ui;max-width:28em;margin:9vh auto;padding:22px;color:#242036"><b style="color:#5131cf">CODEPOCKET / ANDROID</b>
    <h1>Pair @${login}</h1>Only continue if you started pairing in the Android app. Copy this one-time code into your own app within two minutes. Never send it to anyone.
    <p style="padding:12px;background:#f1eeff;font:600 17px monospace;user-select:all;overflow-wrap:anywhere">${code}</p>
    <p>On a shared phone, sign out of this browser and GitHub after pairing.</p><a href="/signout-with-chatgpt">Sign out of the browser</a></body></html>`)
   }
   if(url.pathname==='/login/return'){
    if(!c.nonce||c.nonce!==url.searchParams.get('state'))throw Error()
    const pending=pendingLogins.get(c.nonce)
    pendingLogins.delete(c.nonce)
    if(!pending||pending.until<=Date.now())throw Error()
    const exchange=await fetch('https://github.com/login/oauth/access_token',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({
     client_id:process.env.GITHUB_CLIENT_ID,client_secret:process.env.GITHUB_CLIENT_SECRET,redirect_uri:callback,code:url.searchParams.get('code')
    })})
    const {access_token:token}=await exchange.json()
    if(!token)throw Error()
    const profile=await github(token,'https://api.github.com/user')
    const emails=await github(token,'https://api.github.com/user/emails')
    const email=emails.find(x=>x.primary&&x.verified)?.email
    if(!email||!users.includes(profile.login.toLowerCase())){res.writeHead(403);return res.end('GitHub account not allowed or no verified primary email.')}
    const id=random()
    sessions.set(id,{id:'gh-'+profile.id,email,name:profile.login,token,until:Date.now()+3600000})
    return redirect(pending.path,[cookie('session',id,3600),cookie('nonce','',0)])
   }
   if(!user||user.until<Date.now()){
    if(req.method!=='GET'){res.writeHead(401);return res.end(JSON.stringify({error:'Sign in again.'}))}
    const state=random()
    if(pendingLogins.size>=1024){res.writeHead(429);return res.end()}
    let path=url.pathname==='/mobile/pair'?'/mobile/pair':'/'
    const project=url.searchParams.get('project'),room=url.searchParams.get('room')
    const valid=id=>id&&/^[a-zA-Z0-9_-]{1,80}$/.test(id)
    if(url.pathname==='/'&&valid(project)&&valid(room)&&url.searchParams.get('team')==='1'){
     path='/?'+new URLSearchParams({project,room,team:'1'})
    }
    pendingLogins.set(state,{path,until:Date.now()+600000})
    return redirect('https://github.com/login/oauth/authorize?'+new URLSearchParams({state,client_id:process.env.GITHUB_CLIENT_ID,redirect_uri:callback,prompt:'select_account'}),cookie('nonce',state,600))
   }
  }
  const headers=new Headers({'oai-authenticated-user-id':user.id,'oai-authenticated-user-email':user.email,'oai-authenticated-user-full-name':user.name})
  for(const h of ['origin','content-type','sec-fetch-site'])if(req.headers[h])headers.set(h,req.headers[h])
  const chunks=[];let size=0
  for await(const chunk of req){if((size+=chunk.length)>1000000){res.writeHead(413);return res.end()}chunks.push(chunk)}
  const request=new Request(url,{headers,method:req.method,body:chunks.length?Buffer.concat(chunks):undefined})
  const result=await worker.fetch(request,team?{...env,ROOM_SESSION:c.session}:env,{props:{CONNECTORS:connector(user.token)}})
  res.writeHead(result.status,Object.fromEntries(result.headers))
  res.end(Buffer.from(await result.arrayBuffer()))
 }catch{res.writeHead(500);res.end('Request failed. Check server configuration and sign in again.')}
}).listen(port,loopback||process.env.POCKET_LOOPBACK==='1'?'127.0.0.1':'0.0.0.0',()=>console.log('CodePocket running at '+site.origin))
