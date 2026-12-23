// The HTTP server, SQLite, Yjs and both MCP clients are real. Only upstream sign-in is a fixture.
import {localDB} from '../local.js'
import {mkdtempSync,cpSync,rmSync,mkdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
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
try{
 await once(child.stdout,'data')
 // Never accept a redirect target from the invitation URL.
 const init=await fetch(host+'/?team=1&project=//invalid.example&room=room&next=https://invalid.example',{redirect:'manual'})
 const nonce=init.headers.get('set-cookie').split(';')[0]
 const state=new URL(init.headers.get('location')).searchParams.get('state')
 const callback=()=>fetch(host+'/login/return?code=alex&state='+state,{headers:{cookie:nonce},redirect:'manual'})
 if((await callback()).headers.get('location')!=='/'||(await callback()).status===302)throw Error('Invalid redirect or replay')
 const ui=spawn('python',[join(process.cwd(),'integration/partner-ui.py'),host],{cwd:process.env.CP_SCREENSHOTS||dir,stdio:'inherit'})
 const [code]=await once(ui,'exit')
 if(code)throw Error('UI test failed')
}finally{child.kill();rmSync(dir,{recursive:true,force:true})}
