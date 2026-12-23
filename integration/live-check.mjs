// Non-interactive preflight for the private computer + phone test. Never print settings or redirects.
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

export function configuration(env,bootstrap=false){
 const problems=[]
 let url
 try{url=new URL(env.APP_ORIGIN)}catch{}
 if(!url||url.protocol!=='https:'||url.origin!==env.APP_ORIGIN||url.port||
    ['localhost','127.0.0.1','[::1]'].includes(url.hostname)){
  problems.push('Use an HTTPS APP_ORIGIN reachable by the phone, with no path, port or trailing slash.')
 }
 for(const key of ['GITHUB_CLIENT_ID','GITHUB_CLIENT_SECRET']){
  if(!env[key]?.trim())problems.push('Missing '+key+'.')
 }
 const list=value=>(value||'').split(',').map(s=>s.trim().toLowerCase()).filter(Boolean)
 if(new Set(list(env.GITHUB_USERS)).size<2)problems.push('Allow at least two distinct GitHub logins in GITHUB_USERS.')
 if(!bootstrap&&!list(env.POCKET_CODEX_PROJECTS).length)problems.push('Select a disposable project in POCKET_CODEX_PROJECTS and restart.')
 return problems
}

export async function checkPairing(env,request=fetch){
 // No auth headers, no cookies, no redirect follow and no model call.
 const res=await request(env.APP_ORIGIN+'/mobile/pair',{redirect:'manual',signal:AbortSignal.timeout(10000)})
 if(res.status!==302)return false
 const login=new URL(res.headers.get('location'))
 return login.origin==='https://github.com'&&login.pathname==='/login/oauth/authorize'&&
  login.searchParams.get('client_id')===env.GITHUB_CLIENT_ID&&
  login.searchParams.get('redirect_uri')===env.APP_ORIGIN+'/login/return'&&
  login.searchParams.get('prompt')==='select_account'&&!!login.searchParams.get('state')
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const problems=configuration(process.env,process.argv.includes('--bootstrap'))
 if(!problems.length&&process.argv.includes('--probe')){
  try{
   if(!await checkPairing(process.env))problems.push('Unexpected pairing redirect. Check the host, proxy, callback and server revision.')
  }catch{problems.push('Pairing check failed. Check private DNS, HTTPS and server availability.')}
 }
 if(problems.length){console.error(problems.join('\n'));process.exitCode=1}
 else console.log('Preflight passed'+(process.argv.includes('--probe')?' including the pairing redirect':' locally')+'. Real logins and physical device checks still required.')
}
