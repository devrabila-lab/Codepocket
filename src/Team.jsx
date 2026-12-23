import React,{useState,useEffect,useRef} from 'react'
import {CopyButton} from './Assistant.jsx'
import {api} from './sync.js'
import {SendHorizontal,ArrowRightLeft} from 'lucide-react'

function excerpt(history){
 return history.filter(m=>!['Invite','Session','Handoff'].includes(m.name))
  .map(m=>m.name+' — '+m.text).join('\n').slice(-6000)
}

export function Team({connect,project,room,me,Modal,close}){
 const [state,set]=useState(null),[focus,choose]=useState('Frontend'),[text,write]=useState(''),[error,warn]=useState(''),[pending,wait]=useState(false)
 const [adding,show]=useState(false),[contact,setContact]=useState(''),[pass,give]=useState(true),[added,linked]=useState(false)
 const [workspace,allow]=useState(false)
 const [access,code]=useState(''),[contribution,setNote]=useState('')
 const [carry,carryText]=useState(null)
 const sessionId=useRef()
 const link=location.origin+'/?'+new URLSearchParams({project:project.id,room:room.id,team:'1'})
 const busy=useRef(false),feed=useRef(null)
 const owner=project.role==='owner',mine=state?.mine
 async function act(action,to){
  if(busy.current&&(action==='view'||busy.current.action!=='view'))return
  const request={action}
  busy.current=request
  if(action!=='view'){wait(true);warn('')}
  try{
   const data=await api('team:'+action,{project:project.id,room:room.id,version:state?.version,turn:state?.turn,focus,text:action==='post'?contribution:['send','steer'].includes(action)?text:'',to,workspace,...(action==='invite'?{contact,pass,confirm:true}:{})})
   if(busy.current!==request)return
   const {token,...next}=data
   // A room can close and reopen between two polls.
   if(sessionId.current!==next.sessionId){
    sessionId.current=next.sessionId
    carryText(null)
    code('')
   }
   if(action==='connect'||action==='disconnect')code(token||'')
   set(next)
   if(action==='post')setNote('')
   if(action==='invite'){show(false);setContact('');linked(true)}
   if(action==='view')warn(prev=>prev==='Access denied'?'':prev)
   if(action==='send'||action==='steer')write('')
  }catch(e){if(busy.current!==request)return;warn(e.message);if(action==='view')set(null)}
  finally{if(busy.current===request){busy.current=null;wait(false)}}
 }
 useEffect(()=>{
  act('view')
  const id=setInterval(()=>{if(!document.hidden)act('view')},1700)
  return ()=>clearInterval(id)
 },[])
 useEffect(()=>{if(feed.current)feed.current.scrollTop=feed.current.scrollHeight},[state?.history?.length,state?.partial])
 const selector=<label>Your specialty<select value={focus} onChange={e=>choose(e.target.value)}>{['Frontend','Backend','Design','QA','Product','General'].map(x=><option key={x}>{x}</option>)}</select></label>
 const lock=!!(pending||state?.busy)
 return <Modal close={close} heading="Team Codex">
 <div className="teamPanel">
 <div className="scopeTag">{project.title} · #{room.title} · {state?.local?'Local model':'Shared chat'}</div>
 {error&&<p role="alert" className="error">{error}</p>}
 {state&&!state.live&&<>
 <h3>One thread for the team</h3>
 <p>Eligible editors can read this session and request control. Send only text suitable for everyone here. No files or private conversations are imported.</p>
 <p>Adding someone keeps the thread intact. It clears after 30 idle minutes, permission restrictions or a server restart.</p>
 {owner?<>{selector}<button className="primary" disabled={lock} onClick={()=>act('open')}>Start shared chat</button></>:<p>Ask the project owner to start the chat.</p>}</>}
 {state?.live&&<>
 {owner&&<button className="secondary" onClick={()=>{show(!adding);linked(false)}}>{adding?'Back to chat':'+ Add teammate'}</button>}
 {owner&&adding&&<form onSubmit={e=>{e.preventDefault();act('invite')}}>
 <label>GitHub login or verified email<input autoComplete="off" value={contact} onChange={e=>setContact(e.target.value)} required maxLength={254} placeholder="@teammate"/></label>
 <label>Specialty<select value={focus} onChange={e=>choose(e.target.value)}>{['Frontend','Backend','Design','QA','Product','General'].map(x=><option key={x}>{x}</option>)}</select></label>
 <p>Grants project editing, access to this conversation including earlier turns, and other chats that inherit project access. They must be allowed on this host. Use verified email for a first visit.</p>
 <label className="give"><input type="checkbox" checked={pass} onChange={e=>give(e.target.checked)}/> Pass control now</label>
 <button className="primary" disabled={lock||!contact.trim()}>{pass?'Add and pass control':'Add to project and chat'}</button>
 </form>}
 {owner&&!adding&&<div className="join">{added?'Access granted. Share this link privately.':'Same project and chat'} <CopyButton value={link} label="Copy link"/></div>}
 <div className="leadBadge"><ArrowRightLeft/> {state.lead.name} · {state.lead.focus} {mine?'(you)':''}</div>
 <div className="teamHistory" ref={feed} role="log">{state.history.map((m,i)=><div key={i}><strong>{m.name}</strong><div>{m.text}</div></div>)}
 {state.turn&&<div><strong>Codex</strong><div>{state.partial||'Working…'}</div></div>}</div>
 {mine&&state.local?<form onSubmit={e=>{e.preventDefault();act(state.turn?'steer':'send')}}>
 <textarea aria-label="Team prompt" rows={3} maxLength={3000} placeholder="Describe the next change or review…" value={text} onChange={e=>write(e.target.value)}/>
 <button className="primary" disabled={lock||!text.trim()}><SendHorizontal/>{state.turn?'Steer reply':'Send to Codex'}</button></form>:!mine?<>
 {selector}
 {state.waiting.some(m=>m.id===me.uid)?<button className="secondary" disabled={lock} onClick={()=>act('withdraw')}>Withdraw request</button>:<button className="primary" disabled={lock} onClick={()=>act('request')}>Request control</button>}
 {owner&&<button className="secondary" disabled={lock} onClick={()=>act('reclaim')}>Take control back</button>}</>:null}
 {(mine||owner)&&<>{state.turn&&<button disabled={lock} className="secondary" onClick={()=>act('stop')}>Stop reply</button>}
 {state.waiting.map(m=><button className="row" key={m.id} disabled={lock} onClick={()=>act('pass',m.id)}>Pass to {m.name} · {m.focus}</button>)}</>}
 <details className="continueCloud" open={!state.local||undefined}>
 <summary>Contribute from my account</summary>
 <textarea aria-label="Team contribution" placeholder="Post a change, decision or handoff…" maxLength={3000} value={contribution} onChange={e=>setNote(e.target.value)}/>
 <button className="secondary" disabled={lock||!contribution.trim()} onClick={()=>act('post')}>Post to this chat</button>
 </details>
 <details key={state.sessionId} className="continueCloud" onToggle={e=>{
  // An empty string may be an intentional redaction. Only seed an untouched draft.
  if(e.currentTarget.open&&carry===null)carryText(excerpt(state.history))
 }}>
 <summary>Continue in my own Codex</summary>
 {connect&&<>
 <p>For Codex clients with HTTP MCP support, connect to <code>{location.origin}/mcp</code>. This private key lets your client read this room and post as you for up to 30 minutes. Use a secret setting, never a prompt.</p>
 <label className="give"><input type="checkbox" checked={workspace} onChange={e=>allow(e.target.checked)}/> Also allow reading project chat and reading, creating and editing shared files</label>
 <p>Creating a new key replaces your previous key. File edits sync to everyone. No merge or push to GitHub.</p>
 <button className="secondary" disabled={lock} onClick={()=>act('connect')}>Create personal key</button>
 {access&&<CopyButton value={access} label="Copy secret"/>}
 <button className="row" disabled={lock} onClick={()=>act('disconnect')}>Revoke my key</button></>}
 <p>Review the excerpt before sharing it with your authorized Codex client. New messages stay out until you refresh. Closing Team Codex discards your draft.</p>
 <textarea aria-label="Reviewed handoff" rows={5} value={carry||''} onChange={e=>carryText(e.target.value)}/>
 <CopyButton value={carry||''} label="Copy reviewed text"/>
 <button type="button" className="row" disabled={carry===null||carry===excerpt(state.history)} onClick={()=>{
  if(confirm('Replace your reviewed text with the latest chat excerpt?'))carryText(excerpt(state.history))
 }}>Refresh from chat</button>
 </details>
 {owner&&<button disabled={lock} className="row" onClick={()=>confirm('Clear the shared session for everyone?')&&act('close')}>End and clear chat</button>}</>}
 </div></Modal>
}
