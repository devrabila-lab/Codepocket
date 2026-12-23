import {projectTools} from './project-tools.js'
import {github} from './github.js'
import {assistant,history,aiSettings} from './assistant.js'
import {starter} from './sample.js'
import {to64,from64,encode} from './codec.js'
import * as Y from 'yjs'

const id=()=>crypto.randomUUID()
function check(ok,message='Access denied',status=403){
  if(!ok) throw Object.assign(new Error(message),{status})
}
function clean(s,max){
  check(typeof s==='string' && s.trim() && s.trim().length<=max,'Check the length and try again.',400)
  return s.trim()
}
function identity(req){
  const uid=req.headers.get('oai-authenticated-user-id')
  const email=req.headers.get('oai-authenticated-user-email')?.trim().toLowerCase()
  check(uid && email,'Sign in to use CodePocket.',401)
  let name=req.headers.get('oai-authenticated-user-full-name')
  if(name && req.headers.get('oai-authenticated-user-full-name-encoding')==='percent-encoded-utf-8'){
    try{name=decodeURIComponent(name)}catch{name=null}
  }
  return {uid,email,name:name||email.split('@')[0]}
}
export async function api(request,db,env={},fromPlugin=false,connector){
  const respond=(obj,status=200)=>Response.json(obj,{status,headers:{'Cache-Control':'no-store'}})
  try{
    check(request.method==='POST'&&request.headers.get('content-type')==='application/json','JSON required',400)
    check(request.headers.get('sec-fetch-site')!=='cross-site')
    const me=identity(request)
    const raw=await request.text()
    check(raw.length<650000,'Request too large',413)
    const b=JSON.parse(raw), {op}=b
    const q=(sql,...params)=>db.prepare(sql).bind(...params)
    const all=async(...args)=>(await q(...args).all()).results
    const one=(...args)=>q(...args).first()
    if(fromPlugin){
      const target=await one('SELECT project,room FROM assistant WHERE id=? AND kind=?',b.id,'plugin')
      check(target,'Request not found',404)
      b.project=target.project;b.room=target.room
    }
    const {project:p='',room:r=''}=b
    if(op==='init'){
      await q('INSERT OR REPLACE INTO people VALUES(?,?,?)',me.uid,me.email,me.name).run()
      const projects=await all('SELECT id,title,sample,owner=? AS mine FROM projects WHERE owner=? OR id IN (SELECT project FROM access WHERE email=? AND role<>?) ORDER BY created DESC',me.uid,me.uid,me.email,'none')
      return respond({me,projects})
    }
    if(op==='create'){
      const pid=id(), general=id(), now=Date.now()
      let batch=[q('INSERT INTO projects(id,title,owner,sample,created) VALUES(?,?,?,?,?)',pid,clean(b.title,50),me.uid,+!!b.sample,now),
        q('INSERT INTO rooms VALUES(?,?,?)',general,pid,'General')]
      if(b.sample){
        const files=starter(), page=id()
        for(const [path,text] of Object.entries(files)) batch.push(q('INSERT INTO files VALUES(?,?,?,?,?)',path==='index.html'?page:id(),pid,path,1,encode(text)))
        batch.push(q('INSERT INTO rooms VALUES(?,?,?)',id(),pid,'Design review'))
        const examples=[
          ['Maya Chen','I just pushed the new hero section. What do you think of the sunset?'],
          ['Leo Park','Love the colors! Can we make the headline a little bigger on mobile?'],
          ['Maya Chen','Good call. The heading is here if you want to try it.'],
          ['Leo Park','I’ll check the spacing on a smaller screen too.']]
        examples.forEach(([name,body],i)=>batch.push(q('INSERT INTO messages VALUES(?,?,?,?,?,?,?)',id(),general,'sample'+i%2,name,body,i===2?page:null,now-(9-2*i)*60000)))
      }
      await db.batch(batch)
      return respond({id:pid})
    }
    const project=await one('SELECT * FROM projects WHERE id=?',p)
    check(project)
    const owner=project.owner===me.uid
    const grants=owner?[]:await all('SELECT scope,role FROM access WHERE project=? AND email=?',p,me.email)
    const permissions=new Map(grants.map(g=>[g.scope,g.role]))
    const role=owner?'owner':permissions.get('')||'none'
    const write=owner||role==='editor'
    const rooms=(await all('SELECT id,title FROM rooms WHERE project=? ORDER BY rowid',p))
      .map(room=>({...room,role:permissions.get(room.id)??role})).filter(room=>room.role!=='none')
    check(role!=='none'||rooms.length)
    const current=rooms.find(x=>x.id===r)
    if(op==='export'){
      check(owner)
      const chats=[]
      for(const room of rooms){
        const messages=await history(all,room.id,true,-1)
        chats.push({title:room.title,messages:messages.map(({name,body,stamp,kind,state})=>({name,body,stamp,kind,state}))})
      }
      return respond({format:1,project:project.title,chats,repository:await one('SELECT repo,branch,codex FROM repositories WHERE project=?',p)})
    }
    if(op.startsWith('git:')){
      check(write)
      const origin=request.headers.get('origin')
      check(origin===new URL(request.url).origin,'Use the signed-in CodePocket site.')
      return respond(await github({b,p,me,owner,q,one,all,check,clean,connector}))
    }
    const ai=aiSettings(project,env,owner,write)
    if(op.startsWith('team:')){
      check(!fromPlugin && env.TEAM && current && ai.allowed && ['editor','owner'].includes(current.role))
      const work=async()=>{
        const active=()=>env.ROOM_GRANT?.workspace&&env.TEAM.lookup(env.ROOM_GRANT.token)===env.ROOM_GRANT
        return projectTools({db,project,room:r,me,b,check,clean,q,one,all,active})
      }
      const invite=async()=>{
        check(owner&&project.ai_mode==='editors','Enable editor access under Ask AI first.')
        check(b.confirm===true,'Confirm project access first.',400)
        const contact=clean(b.contact,254).toLowerCase()
        const login=contact.replace(/^@/,'')
        const existing=contact.includes('@',1)
          ? await one('SELECT id,name,email FROM people WHERE email=?',contact)
          : await one("SELECT id,name,email FROM people WHERE id LIKE 'gh-%' AND lower(name)=?",login)
        const email=existing?.email||contact
        check(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)&&email!==me.email,'Use their verified email or an existing GitHub login.',400)
        // Explicit project editing and room access. Other room-specific overrides remain intact.
        await db.batch(['',r].map(scope=>q("INSERT OR REPLACE INTO access VALUES(?,?,?,'editor')",p,scope,email)))
        return {id:existing?.id||null,name:existing?.name||'Invited teammate',email}
      }
      return respond(await env.TEAM.act({project:p,room:r,me,owner,b,clean,invite,work,session:env.ROOM_SESSION,grant:env.ROOM_GRANT}))
    }
    if(op.startsWith('ai:')){
      if(op==='ai:settings'&&owner)env.TEAM?.invalidate(p)
      return respond(await assistant({op,b,q,one,all,check,clean,me,project,owner,ai,current,env,fromPlugin}))
    }
    if(op==='grant'||op==='members'){
      check(owner)
      check(!r||current,'Chat not found',404)
      if(op==='grant'){
        const email=clean(b.email,254).toLowerCase()
        check(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)&&email!==me.email,'Enter a teammate’s email address.',400)
        check(['viewer','editor','none','remove'].includes(b.role),'Invalid permission',400)
        if(b.role==='remove'){
          if(r) await q('DELETE FROM access WHERE project=? AND email=? AND scope=?',p,email,r).run()
          else await q('DELETE FROM access WHERE project=? AND email=?',p,email).run()
        } else {
          check(r||b.role!=='none','Invalid permission',400)
          await q('INSERT OR REPLACE INTO access VALUES(?,?,?,?)',p,r,email,b.role).run()
        }
      }
      if(op==='grant'&&b.role!=='editor')env.TEAM?.invalidate(p)
      return respond({members:await all('SELECT scope,email,role FROM access WHERE project=? ORDER BY email',p)})
    }
    if(op==='sync'){
      const room=current||rooms[0]
      const files=role==='none'?[]:await all('SELECT id,name,rev FROM files WHERE project=? ORDER BY rowid',p)
      const changes=[]
      for(const file of files){
        if(file.rev!==b.versions?.[file.id]){
          const next=await one('SELECT rev,data FROM files WHERE id=? AND project=?',file.id,p)
          changes.push({...next,id:file.id})
        }
      }
      const messages=room?await history(all,room.id,role!=='none'):[]
      const now=Date.now()
      if(b.pulse) await q('INSERT OR REPLACE INTO presence VALUES (?,?,?,?)',p,me.uid,room?.id||'',now).run()
      const online=await all('SELECT people.id,people.name FROM presence JOIN people ON person=people.id WHERE project=? AND stamp>? AND (room=? OR ?=1) ORDER BY people.name',p,now-35000,room?.id||'',+(role!=='none'))
      const repository=role==='none'?null:await one('SELECT repo,branch,codex FROM repositories WHERE project=?',p)
      return respond({team:!!env.TEAM?.enabled(p),roomConnect:!!env.ROOM_SESSION,repository,project:{id:p,title:project.title,sample:project.sample,role},rooms,room,files,changes,messages,online,ai})
    }
    if(op==='send'){
      check(current&&['editor','owner'].includes(current.role))
      if(b.file) check(role!=='none'&&await one('SELECT id FROM files WHERE project=? AND id=?',p,b.file))
      await q('INSERT INTO messages VALUES(?,?,?,?,?,?,?)',id(),r,me.uid,me.name,clean(b.text,4000),b.file||null,Date.now()).run()
      return respond({ok:true})
    }
    check(write)
    const fid=id()
    if(op==='room'){
      await q('INSERT INTO rooms VALUES(?,?,?)',fid,p,clean(b.title,40)).run()
    }else if(op==='file'){
      const path=clean(b.name,120)
      check(path.split('/').every(part=>part!=='.'&&part!=='..'&&/^[\w. -]+$/.test(part)),'Use a relative path with letters, digits, dots, spaces, dashes or underscores.',400)
      check(typeof b.text==='string'&&new TextEncoder().encode(b.text).length<=100000,'Limit each file to 100 KB.',400)
      check((await one('SELECT COUNT(*) AS n FROM files WHERE project=?',p)).n<30,'Limit of 30 files per project.',400)
      await q('INSERT INTO files VALUES(?,?,?,?,?)',fid,p,path,1,encode(b.text)).run()
    }else if(op==='edit'){
      // Re-read and merge on a racing write. Updates are idempotent on retry.
      for(let attempt=0;attempt<5;attempt++){
        const file=await one('SELECT rev,data FROM files WHERE id=? AND project=?',b.id,p)
        check(file,'File unavailable',404)
        const doc=new Y.Doc()
        Y.applyUpdate(doc,from64(file.data))
        Y.applyUpdate(doc,from64(b.patch))
        const data=to64(Y.encodeStateAsUpdate(doc))
        check(data.length<=600000,'File history is full. Download your work and import it into a new project.',413)
        const result=await q('UPDATE files SET data=?,rev=rev+1 WHERE project=? AND id=? AND rev=?',data,p,b.id,file.rev).run()
        if(result.meta.changes) return respond({ok:true})
      }
      check(false,'Sync busy. Retrying…',409)
    }else check(false,'Unknown request',400)
    return respond({id:fid})
  }catch(e){
    if(String(e).includes('UNIQUE constraint'))return respond({error:'That name is already in use.'},409)
    if(!e.status) console.error('CodePocket operation failed',e.name)
    return respond({connect:e.connect?'/signin-with-chatgpt?return_to='+encodeURIComponent(new URL(request.headers.get('referer')||request.url).pathname.replace(/^\/+/, '/')):undefined,error:e.status?e.message:'Could not complete request.'},e.status||500)
  }
}
