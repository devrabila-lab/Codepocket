import * as Y from 'yjs'
import {to64,from64} from './codec.js'

export async function api(op,body={}){
 const res=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,op})})
 const json=await res.json()
 if(!res.ok)throw Object.assign(new Error(json.error),{status:res.status,connect:json.connect})
 return json
}
export function shared(project,room,render,report,denied){
 const docs=new Map(), pending=new Map()
 let versions={}, pulse=0, busy=false,again=false,exit=false,timer,selected=room,last,dirty=false
 function defer(){
   clearTimeout(timer)
   timer=setTimeout(sync,400)
 }
 function save(id,patch,origin){
   if(origin==='remote')return
   pending.set(id,Y.mergeUpdates([...(pending.has(id)?[pending.get(id)]:[]),patch]))
   report('Saving…')
   defer()
 }
 function guard(e){if(pending.size){e.preventDefault();e.returnValue=''}}
 window.addEventListener('beforeunload',guard)
 async function sync(){
   if(exit)return
   if(busy){again=true;return}
   busy=true
   try{
     for(const [id,patch] of [...pending]){
       await api('edit',{project,id,patch:to64(patch)})
       if(pending.get(id)===patch)pending.delete(id)
     }
     const beat=Date.now()-pulse>13000
     const data=await api('sync',{project,room:selected,versions,pulse:beat})
     if(exit)return
     if(beat)pulse=Date.now()
     for(const [id,doc] of docs){
       if(!data.files.find(f=>f.id===id)){
         docs.delete(id);doc.destroy();delete versions[id]
       }
     }
     for(const f of data.changes){
       if(!docs.has(f.id)){
         const doc=new Y.Doc()
         doc.on('update',(patch,origin)=>save(f.id,patch,origin))
         docs.set(f.id,doc)
       }
       Y.applyUpdate(docs.get(f.id),from64(f.data),'remote')
       versions[f.id]=f.rev
     }
     if(!again){selected=data.room?.id||'';render({...data,docs})}
     report(pending.size?'Saving…':'Synced')
   }catch(e){
     if(exit)return
     if(e.status===403||e.status===401){
       if(pending.size){pending.clear();versions={};for(const d of docs.values())d.destroy();docs.clear();again=true}
       else{exit=true;denied(e.message)}
     }else report(e.status===413?e.message:'Offline · Retrying')
   }finally{
     busy=false
     if(again){again=false;sync()}
   }
 }
 const interval=setInterval(()=>{if(!document.hidden||pending.size)sync()},1800)
 const focus=()=>{if(!document.hidden)sync()}
 document.addEventListener('visibilitychange',focus)
 sync()
 return {sync,choose(id){selected=id;pulse=0;sync()},stop(){
   exit=true;clearTimeout(timer);clearInterval(interval)
   document.removeEventListener('visibilitychange',focus);window.removeEventListener('beforeunload',guard)
   for(const d of docs.values())d.destroy()
 }}
}
