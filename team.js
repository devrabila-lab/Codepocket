// Ephemeral team sessions. No database history or private Codex session is imported.
import {randomBytes} from 'node:crypto'
import {connectCodex} from './codex-bridge.js'

const fail=(status,message)=>{throw Object.assign(Error(message),{status})}
const roles=['Frontend','Backend','Design','QA','Product','General']
export function teamRooms(model,allowed,connect=connectCodex){
 const active=new Map()
 function end(key){
  const s=active.get(key)
  if(!s)return
  active.delete(key)
  clearTimeout(s.expire)
  s.client?.close()
 }
 function touch(key,s){
  clearTimeout(s.expire)
  s.expire=setTimeout(()=>end(key),30*60000)
  s.expire.unref()
 }
 function log(s,name,text){
  s.log.push({name,text:text.slice(0,5000),stamp:Date.now()})
  if(s.log.length>40)s.log.shift()
 }
 function event(key,s,method,p){
  if(active.get(key)!==s)return
  if(method==='disconnected')return end(key)
  if(method==='turn/started'){s.turn=p.turn.id;s.partial=''}
  if(method==='item/agentMessage/delta'&&s.turn===p.turnId)s.partial=(s.partial+p.delta).slice(0,5000)
  if(method==='item/completed'&&s.turn===p.turnId&&p.item.type==='agentMessage'){
   log(s,'Codex',p.item.text)
   s.partial=''
  }
  if(method==='turn/completed'&&s.turn===p.turn.id){
   if(p.turn.status!=='completed')log(s,'Session',p.turn.status==='interrupted'?'Stopped':'Turn failed. Check the local model.')
   s.turn=null;s.partial=''
  }
 }
 return {
  lookup(token){
   for(const s of active.values()){
    const grant=s.keys.get(token)
    if(grant&&grant.until>Date.now())return grant
   }
  },
  enabled:p=>allowed.has(p),
  invalidate(p){for(const key of active.keys())if(key.startsWith(p+'/'))end(key)},
  async act({project,room,me,owner,b,clean,invite,work,session,grant}){
   const key=project+'/'+room
   if(!allowed.has(project))fail(403,'Team Codex is disabled.')
   let s=active.get(key)
   const who={id:me.uid,name:me.name,focus:roles.includes(b.focus)?b.focus:'General'}
   // Resolve a first-time email invitation once the verified member arrives.
   if(s?.lead.email===me.email&&me.email&&(!s.lead.id||s.lead.id===me.uid)){
    s.lead={...who,focus:s.lead.focus}
   }
   const isLead=()=>s.lead.id===me.uid
   if(grant&&(!s||s.keys.get(grant.token)!==grant||grant.uid!==me.uid||grant.until<=Date.now()))fail(403,'Expired connection.')
   const view=()=>s?{live:true,sessionId:s.sessionId,local:!!model,mine:isLead(),lead:{name:s.lead.name,focus:s.lead.focus},version:s.version,waiting:[...s.waiting.values()],history:s.log,turn:s.turn,partial:s.partial,busy:s.busy}:{live:false}
   if(b.op==='team:view')return view()
   if(grant&&['team:context','team:file','team:add','team:edit'].includes(b.op)){
    if(!grant.workspace)fail(403,'Enable project access for this key.')
    const out=await work()
    if(out.message){
      log(s,me.name+' · Codex connection',out.message)
      touch(key,s)
    }
    return out
   }
   if(b.op==='team:open'){
    if(!owner)fail(403,'Only the owner can start a chat.')
    if(s||active.size>=4)fail(409,'A session is already open or the host is busy.')
    s={keys:new Map(),lead:who,waiting:new Map(),version:crypto.randomUUID(),turn:null,partial:'',log:[],busy:true}
    // The version rotates on handoff. Keep a stable ID for session-local UI drafts.
    s.sessionId=s.version
    active.set(key,s);touch(key,s)
    try{
     const c=model?await connect(model,(m,p)=>event(key,s,m,p)):{close(){}}
     if(active.get(key)!==s){c.close();fail(409,'Session closed.')}
     s.client=c;s.busy=false
     log(s,'Session',me.name+' started a '+who.focus+' discussion.')
     return view()
    }catch{if(active.get(key)===s)end(key);fail(503,'Cannot start Codex. Check the host configuration.')}
   }
   if(b.op==='team:post'&&s){
    const text=clean(b.text,3000)
    const name=me.name+(grant?' · Codex connection':isLead()?' · '+s.lead.focus:' · Contributor')
    if(s.log.filter(row=>row.name===name&&row.stamp>Date.now()-60000).length>=8)fail(429,'Wait a minute.')
    log(s,name,text);touch(key,s)
    return grant?{posted:true}:view()
   }
   if(!s||s.version!==b.version||s.busy)fail(409,'Chat changed. Refresh and try again.')
   if((b.op==='team:connect'||b.op==='team:disconnect')&&session){
    for(const [id,g] of s.keys)if(g.uid===me.uid||g.until<=Date.now())s.keys.delete(id)
    if(b.op==='team:disconnect')return view()
    const token=randomBytes(32).toString('hex')
    s.keys.set(token,{workspace:b.workspace===true,token,session,uid:me.uid,project,room,until:Date.now()+1800000})
    return {...view(),token}
   }
   const control=isLead()
   if(b.op==='team:invite'){
    if(!owner)fail(403,'Only the owner may invite teammates.')
    s.busy=true
    try{
     const target=await invite()
     if(active.get(key)!==s)fail(409,'The chat ended. Check project access.')
     s.waiting.delete(target.id)
     if(b.pass===true)s.lead={...target,focus:who.focus}
     s.version=crypto.randomUUID()
     log(s,'Invite',target.name+' added to project'+(b.pass===true?' · '+who.focus+' has control':''))
     touch(key,s)
     return view()
    }finally{s.busy=false}
   }
   if(b.op==='team:close'&&owner){end(key);return {live:false}}
   if(b.op==='team:request'&&!control){
    s.waiting.set(me.uid,who)
    return view()
   }
   if(b.op==='team:withdraw'){s.waiting.delete(me.uid);return view()}
   if(!control&&!owner)fail(403,'Ask for control first.')
   if(b.op==='team:pass'||(owner&&b.op==='team:reclaim')){
    const target=b.op==='team:reclaim'?who:s.waiting.get(b.to)
    if(!target)fail(409,'Choose someone who requested control.')
    s.lead=target;s.waiting.delete(target.id)
    s.version=crypto.randomUUID()
    log(s,'Handoff',me.name+' → '+target.name+' · '+target.focus)
    touch(key,s)
    return view()
   }
   if(!model)fail(409,'Use your personal Codex connection or post a contribution.')
   const stop=b.op==='team:stop'
   if(!control&&!stop)fail(403,'Take control first.')
   if(!['team:send','team:steer','team:stop'].includes(b.op))fail(400,'Unknown action.')
   if(b.op==='team:send'?s.turn:(!s.turn||b.turn!==s.turn))fail(409,'This turn has changed.')
   const from=me.name+' · '+s.lead.focus
   const text=stop?'':clean(b.text,3000)
   const prompt=JSON.stringify({participant:me.name,specialty:s.lead.focus,request:text})
   s.busy=true;touch(key,s)
   try{
    if(stop)await s.client.stop(s.turn)
    else if(s.turn)await s.client.steer(s.turn,prompt)
    else await s.client.start(prompt)
    if(active.get(key)!==s)fail(409,'Session closed.')
    log(s,stop?'Session':from,stop?me.name+' requested a stop.':text)
    s.version=crypto.randomUUID()
    return view()
   }catch{fail(409,'Codex did not accept the action. Refresh the session.')}
   finally{s.busy=false}
  }
 }
}
