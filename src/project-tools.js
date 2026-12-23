import * as Y from 'yjs'
import {to64,from64,encode} from './codec.js'
import {history} from './assistant.js'

// A tool operates on the project's SQLite copies. It never opens an OS path.
function plain(path){
 return typeof path==='string'&&path.length<=120&&path.split('/').every(part=>
   /^[a-z0-9_-][a-z0-9_. -]*$/i.test(part)&&!/(^id_(rsa|ed25519)|^credentials|^secrets?|^private|^env$|\.(key|pem|jks|p12|pfx|keystore|env)$)/i.test(part))
}
export async function projectTools({db,project,room,me,b,check,clean,q,one,all,active}){
 const {op,path}=b,p=project.id
 const read=()=>check(active(),'Connection revoked.',403)
 read()
 if(op==='team:context'){
  const files=(await all('SELECT name,rev FROM files WHERE project=? ORDER BY name',p))
   .filter(f=>plain(f.name)).map(f=>({path:f.name,revision:f.rev}))
  const messages=(await history(all,room,true,40)).filter(m=>!m.author.startsWith('sample'))
    .map(m=>({speaker:m.name,text:m.body.slice(0,1500),stamp:m.stamp}))
  read()
  return {project:project.title,files,projectChat:messages}
 }
 check(plain(path),'Choose a supported text file.',400)
 const row=await one('SELECT id,rev,data FROM files WHERE project=? AND name=?',p,path)
 read()
 const doc=new Y.Doc()
 if(row)Y.applyUpdate(doc,from64(row.data))
 const code=doc.getText('code')
 if(op==='team:file'){
  check(row,'File missing.',404)
  return {path,revision:row.rev,text:code.toString()}
 }
 const adding=op==='team:add'
 check(adding||op==='team:edit','Unknown file operation.',400)
 check(typeof b.text==='string'&&!b.text.includes('\u0000'),'Text required.',400)
 if(!adding){
  check(row&&row.rev===b.revision,'File changed. Read the current revision first.',409)
  const before=code.toString()
  const i=typeof b.find==='string'&&b.find.length?before.indexOf(b.find):-1
  check(i>=0&&i===before.lastIndexOf(b.find),'Select a single exact match.',409)
  doc.transact(()=>{code.delete(i,b.find.length);code.insert(i,b.text)})
 }else check(!row&&b.text.trim(),'File already exists or is empty.',409)
 const next=adding?b.text:code.toString()
 check(new TextEncoder().encode(next).length<=100000,'100 KB maximum.',413)
 const data=adding?encode(next):to64(Y.encodeStateAsUpdate(doc))
 check(data.length<=600000,'History limit reached.',413)
 const fid=adding?crypto.randomUUID():row.id
 const revision=adding?1:row.rev+1
 const change=adding?q(`INSERT INTO files(id,project,name,rev,data) SELECT ?,?,?,1,?
  WHERE (SELECT COUNT(*) FROM files WHERE project=?)<30`,fid,p,path,data,p):
  q('UPDATE files SET data=?,rev=rev+1 WHERE project=? AND id=? AND rev=?',data,p,fid,row.rev)
 const message=(adding?'Added ':'Edited ')+path+' · r'+revision+' · '+clean(b.note,300)
 const audit=q('INSERT INTO messages SELECT ?,?,?,?,?,?,? WHERE changes()=1',
  crypto.randomUUID(),room,me.uid,me.name,message,fid,Date.now())
 read()
 const [result]=await db.batch([change,audit])
 check(result.meta.changes,'File changed or project full. Read the latest state.',409)
 return {path,revision,message}
}
