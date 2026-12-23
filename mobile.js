import {randomBytes,createHash} from 'node:crypto'
// Pairing code is single-use and lives for two minutes. Only the server keeps GitHub credentials.
export function mobileAccess(sessions){
 const codes=new Map(),watchers=new Map()
 const random=()=>randomBytes(32).toString('hex')
 function prune(){
  const now=Date.now()
  for(const [key,row] of codes)if(row.until<=now||!sessions.has(row.sid))codes.delete(key)
  for(const [key,sid] of watchers)if(!sessions.has(sid)||sessions.get(sid).until<=now)watchers.delete(key)
 }
 const timer=setInterval(prune,60000);timer.unref()
 return {
  issue(sid){
   prune()
   if(!sessions.has(sid)||sessions.get(sid).until<Date.now())return
   for(const [code,row] of codes)if(row.sid===sid)codes.delete(code)
   const code=randomBytes(12).toString('hex')
   codes.set(code,{sid,until:Date.now()+120000})
   return code
  },
  redeem(code){
   prune()
   const ticket=codes.get(code)
   codes.delete(code)
   const account=ticket&&sessions.get(ticket.sid)
   if(!account||account.until<=Date.now())return
   const sid=random(),watch=random()
   sessions.set(sid,{...account,phone:true})
   watchers.set(watch,sid)
   return {session:sid,watch,login:account.name,until:account.until}
  },
  async status(key,db){
   prune()
   const user=sessions.get(watchers.get(key))
   if(!user)return
   // Anonymous change fingerprint, no file contents or contributor names.
   const rows=(await db.prepare(`SELECT p.id,f.id AS file,f.rev FROM projects p
    LEFT JOIN files f ON p.id=f.project WHERE p.owner=? OR EXISTS(
    SELECT 1 FROM access a WHERE a.project=p.id AND a.email=? AND a.scope='' AND a.role IN ('viewer','editor'))
    ORDER BY p.id,f.id`).bind(user.id,user.email).all()).results
   return createHash('sha256').update(key).update(JSON.stringify(rows)).digest('hex')
  }
 }
}
