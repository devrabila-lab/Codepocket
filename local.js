// Local demonstration only. Sites supplies verified identity in production.
import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync,existsSync,mkdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {pathToFileURL} from 'node:url'
export function localDB(file=':memory:'){
 const sql=new DatabaseSync(file)
 if(!sql.prepare("SELECT name FROM sqlite_master WHERE name='projects'").get())
   sql.exec(readFileSync('drizzle/0000_shared.sql','utf8'))
 if(!sql.prepare("SELECT name FROM sqlite_master WHERE name='assistant'").get())
   sql.exec(readFileSync('drizzle/0001_assistant.sql','utf8'))
 if(!sql.prepare("SELECT name FROM sqlite_master WHERE name='repositories'").get())
   sql.exec(readFileSync('drizzle/0002_repository.sql','utf8'))
 return {prepare(s){const stmt=sql.prepare(s)
   return {bind(...a){return {first:()=>stmt.get(...a),all:()=>({results:stmt.all(...a)}),run:()=>({meta:stmt.run(...a)})}}}},
   batch(queries){sql.exec('BEGIN');try{const results=queries.map(q=>q.run());sql.exec('COMMIT');return results}catch(e){sql.exec('ROLLBACK');throw e}}}
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
 mkdirSync('.local',{recursive:true})
 execFileSync(process.execPath,['build.js'])
 const DB=localDB('.local/demo.sqlite')
 const env={DB}
 if(process.argv.includes('--partners')){
  const {teamRooms}=await import('./team.js')
  env.TEAM=teamRooms(null,{has:()=>true})
 }
 if(process.argv.includes('--team-codex')){
  const {teamRooms}=await import('./team.js')
  const {localConnector}=await import('./local-codex.js')
  const {localEngine}=await import('./model/local.js')
  const generate=await localEngine('.local/qwen.gguf')
  env.TEAM=teamRooms('qwen2.5-coder',{has:()=>true},localConnector(generate))
 }
 const worker=(await import('./dist/server/index.js')).default
 const port=Number(process.argv.includes('--port') ? process.argv[process.argv.indexOf('--port')+1] : process.env.PORT||3000)
 createServer(async (req,res)=>{
   const url=new URL(req.url,'http://localhost')
   if(url.pathname==='/demo'){
     const name=['alex','sam','lee'].includes(url.searchParams.get('as'))?url.searchParams.get('as'):'alex'
     res.writeHead(302,{'Set-Cookie':'demo='+name+'; SameSite=Lax; Path=/; HttpOnly',Location:'/'});return res.end()
   }
   const name=req.headers.cookie?.match(/demo=(alex|sam|lee)/)?.[1]||'alex'
   const headers=new Headers(req.headers)
   headers.set('oai-authenticated-user-id','local-'+name)
   headers.set('oai-authenticated-user-email',name+'@demo.test')
   headers.set('oai-authenticated-user-full-name',{alex:'Alex Morgan',sam:'Sam Lee',lee:'Lee Chen'}[name])
   const chunks=[]
   for await(const chunk of req) chunks.push(chunk)
   const result=await worker.fetch(new Request(url,{headers,method:req.method,body:chunks.length?Buffer.concat(chunks):undefined}),env)
   res.writeHead(result.status,Object.fromEntries(result.headers))
   res.end(Buffer.from(await result.arrayBuffer()))
 }).listen(port,'127.0.0.1',()=>console.log('CodePocket demo on http://127.0.0.1:'+port))
}
