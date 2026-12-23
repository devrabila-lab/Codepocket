import {Team} from './Team.jsx'
import {Repository} from './Repository.jsx'
import {GitBranch} from 'lucide-react'
import {AssistantDialog,AiMessage} from './Assistant.jsx'
import {Bot} from 'lucide-react'
import React,{useState as state,useRef,useEffect as effect} from 'react'
import {createRoot} from 'react-dom/client'
import {Users,UserPlus,CloudCheck,CloudOff,ChevronDown,Plus,Folder,FileText,FileCode2,Image,Hash,MessageSquare,PanelLeft,Maximize2,Minimize2,Eye,CodeXml,X,Check,Copy,Link2,Download,FolderPlus,Upload,Paperclip,SendHorizontal,ChevronRight,LockKeyhole,Ellipsis,Monitor,Smartphone,RefreshCw,Braces,AtSign,Layers,SquareCode,UserRound,MessagesSquare,Trash2,Globe,FilePlus2} from 'lucide-react'
import {zipSync,strToU8} from 'fflate'
import {api,shared} from './sync.js'
import {Code,preview} from './editor.jsx'
import './style.css'

const params=new URLSearchParams(location.search)
const route=(project,room)=>location.origin+'/?project='+project+(room?'&room='+room:'')
const go=(project,room)=>location.assign(route(project,room))
const Icon=({title,children,...props})=><button className="icon" title={title} aria-label={title} {...props}>{children}</button>
const logo=<div className="brand"><span><CodeXml size={24} strokeWidth={2.6}/></span>CodePocket</div>
function Avatar({name,sample}){
 const initials=name.split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase()
 if(sample){
   const maya=name==='Maya Chen'
   return <svg className="avatar" viewBox="0 0 40 40" aria-label={name}>
    <rect width="40" height="40" fill={maya?'#ffd2b8':'#b5d5ff'}/>
    <path d={maya?'M5 35Q7 29 7 17A13 14 0 0 1 33 17Q33 30 36 35Z':'M9 21Q4 8 14 6Q29 -1 32 11L31 21Z'} fill="#302039"/>
    <path d="M4 42Q6 29 20 29T36 42" fill={maya?'#ff805c':'#454888'}/>
    <path d="M16 26V31Q20 36 24 31V26" fill="#df8966"/>
    <rect x="10" y="8" width="20" height="21" rx="10" fill={maya?'#ffbd92':'#ecac7e'}/>
    <path d={maya?'M8 19Q5 2 20 4Q33 3 31 18Q24 16 21 10Q17 17 8 19':'M9 16Q3 6 14 5Q17 1 23 4Q34 3 31 17L27 12Q20 14 14 11Z'} fill="#302039"/>
    <g stroke="#442435" fill="none" strokeWidth="1.4" strokeLinecap="round"><path d="M15 19v1m10-1v1M18 24q2 2 4 0"/>{!maya&&<><circle cx="15" cy="19" r="4"/><circle cx="25" cy="19" r="4"/><path d="M19 19h2"/></>}</g>
   </svg>
 }
 return <span className="avatar" title={name}>{initials}</span>
}
function FileIcon({name}){
 const ext=name.split('.').pop()
 if(ext==='html')return <CodeXml className="orange"/>
 if(ext==='css')return <Hash className="blue"/>
 if(ext==='svg')return <Image className="pink"/>
 if(ext==='js')return <Braces className="orange"/>
 return <FileText/>
}
function Modal({heading,close,children}){
 const ref=useRef()
 effect(()=>{ref.current.showModal();return()=>ref.current?.close()},[])
 return <dialog ref={ref} onCancel={close} onClick={e=>{if(e.target===ref.current)close()}}><section>
 <header><h2>{heading}</h2><Icon title="Close" onClick={close}><X/></Icon></header>{children}
 </section></dialog>
}
function Access({data,scope,setScope,close,me,toast}){
 const {project,rooms}=data
 const [people,setPeople]=state([]),[email,setEmail]=state(''),[role,setRole]=state('editor'),[error,setError]=state(''),[busy,setBusy]=state(false)
 const own=project.role==='owner'
 const link=route(project.id,scope)
 const update=async (email,role)=>{
  setBusy(true);setError('')
  try{
   const result=await api(email?'grant':'members',{project:project.id,room:scope,email,role})
   setPeople(result.members)
   if(email){setEmail('');toast('Access updated')}
  }catch(e){setError(e.message)}finally{setBusy(false)}
 }
 effect(()=>{if(own)update()},[])
 const rows=[...new Set(people.filter(g=>!scope||!g.scope||g.scope===scope).map(g=>g.email))]
 const options=<><option value="editor">{scope?'Can reply':'Can edit'}</option><option value="viewer">Can view</option></>
 return <Modal close={close} heading={own?'Invite & manage access':'Share link'}>
 <label>Share access to<select value={scope} onChange={e=>setScope(e.target.value)}>
 {project.role!=='none'&&<option value="">Entire project · {project.title}</option>}{rooms.map(r=><option key={r.id} value={r.id}>Chat only · #{r.title}</option>)}
 </select></label>
 {own?<><p>{scope?'This setting overrides project access for this chat. Chat-only guests cannot see project files.':'Editors can change files, create chats and reply. Viewers can read files and chats. Individual chat settings take priority.'}</p>
 <form onSubmit={e=>{e.preventDefault();update(email,role)}}>
 <div className="inviteForm"><input required type="email" placeholder="Teammate’s sign-in email" aria-label="Teammate email" value={email} onChange={e=>setEmail(e.target.value)}/>
 <select aria-label="Permission" value={role} onChange={e=>setRole(e.target.value)}>{options}</select></div>
 <button className="primary" disabled={busy}><UserPlus/>Add person</button></form>
 {error&&<p className="error">{error}</p>}
 <h3>People with access</h3><div className="member"><Avatar name={me.name}/><strong>{me.name} (you)</strong>Owner</div>
 {rows.map(addr=>{
  const list=people.filter(g=>g.email===addr),base=list.find(g=>!g.scope)?.role, override=list.find(g=>g.scope===scope)?.role
  return <div className="member" key={addr}><span>{addr}{!scope&&!base&&<small>Chats only</small>}</span>
  <select disabled={busy} aria-label={'Access for '+addr} value={override||'remove'} onChange={e=>update(addr,e.target.value)}>
  {!scope&&!base&&<option disabled value="remove">Chats only</option>}
  {scope&&<option value="remove">{base?'Inherit · '+base:'Remove'}</option>}{options}{scope&&base&&<option value="none">No access</option>}</select>
  {!scope&&<Icon title="Remove all access" disabled={busy} onClick={()=>{if(confirm('Remove '+addr+' from this project and all its chats?'))update(addr,'remove')}}><Trash2/></Icon>}</div>
 })}
 </>:<p>Only the owner can add people or change access.</p>}
 <div className="linkbox"><button className="secondary" onClick={async()=>{try{await navigator.clipboard.writeText(link);toast('Link copied')}catch{prompt('Copy this link',link)}}}><Link2/>Copy {scope?'chat':'project'} link</button>
 <p>Links don’t grant access or send email. For a private site, allow your teammate in Sites sharing settings first.</p></div>
 </Modal>
}

function App(){
 const [info,setInfo]=state(),[data,setData]=state(),[status,setStatus]=state('Connecting…'),[fatal,setFatal]=state('')
 const [fileId,selectFile]=state(),[modal,setModal]=state(params.get('team')==='1'?'team':''),[scope,setScope]=state(''),[notice,notify]=state('')
 const [pane,setPane]=state(params.has('room')?'chat':'code'),[full,expand]=state(''),[narrow,resize]=state(false),[previewKey,refresh]=state(0)
 const [draft,setDraft]=state({}),[attachment,attach]=state(null),[submitting,setSubmitting]=state(false),[aiTask,setTask]=state(null)
 const session=useRef(),upload=useRef(),messages=useRef(),timeout=useRef(),follow=useRef(true),newFile=useRef()
 function toast(text){notify(text);clearTimeout(timeout.current);timeout.current=setTimeout(()=>notify(''),3000)}
 const start=async()=>{
  try{
   const result=await api('init')
   setInfo(result)
   let project=params.get('project')||result.projects[0]?.id
   if(!project){
    const out=await api('create',{title:'Horizon',sample:true})
    project=out.id
    setInfo(await api('init'))
   }
   history.replaceState(null,'',route(project,params.get('room')))
   session.current=shared(project,params.get('room')||'',value=>{
    setData(value)
    if(value.project.role==='none')setPane(prev=>prev==='files'?'files':'chat')
    if(newFile.current&&value.files.some(f=>f.id===newFile.current)){selectFile(newFile.current);newFile.current=null}
   },setStatus,setFatal)
  }catch(e){setFatal(e.message)}
 }
 effect(()=>{start();return()=>session.current?.stop()},[])
 const rid=data?.room?.id
 effect(()=>{attach(null);follow.current=true;setModal(old=>old==='assistant'?'':old)},[rid])
 effect(()=>{if(messages.current&&follow.current)messages.current.scrollTop=messages.current.scrollHeight},[rid,data?.messages.at(-1)?.id,pane])
 if(fatal||!data)return <main className="loading">{logo}<p>{fatal||status}</p>{fatal&&<a href="/">Open my projects</a>}</main>
 const {project,files,docs,rooms,room,online}=data
 const me=info.me, owner=project.role==='owner', write=owner||project.role==='editor', chatOnly=project.role==='none'
 const file=files.find(f=>f.id===fileId)||files[0]
 const openFile=id=>{selectFile(id);setPane('code');expand('')}
 const openRoom=id=>{session.current.choose(id);setPane('chat');history.replaceState(null,'',route(project.id,id))}
 const showAccess=(s='')=>{setScope(s);setModal('access')}
 const askAI=(task=null)=>{setTask(task);setModal('assistant')}
 const canAsk=room && room.role!=='viewer' && data.ai.allowed
 const close=()=>setModal('')
 const add=async(e)=>{
  e.preventDefault()
  const title=new FormData(e.target).get('name')
  setSubmitting(true)
  try{
   const out=await api(modal,{project:project.id,title,name:title,text:''})
   if(modal==='create')return go(out.id)
   if(modal==='room')openRoom(out.id)
   if(modal==='file'){newFile.current=out.id;openFile(out.id)}
   close();session.current.sync()
  }catch(e){toast(e.message);alert(e.message)}finally{setSubmitting(false)}
 }
 async function send(e){
  e.preventDefault()
  if(!draft[rid]?.trim()||submitting)return
  setSubmitting(true)
  try{await api('send',{project:project.id,room:rid,text:draft[rid],file:attachment?.id})
    setDraft(old=>({...old,[rid]:''}));attach(null);follow.current=true;session.current.sync()
  }catch(e){toast(e.message)}finally{setSubmitting(false)}
 }
 async function download(withChats=false){
  const entries=Object.create(null)
  for(const f of files)entries[f.name]=strToU8(docs.get(f.id).getText('code').toString())
  if(withChats){
   try{
    const history=await api('export',{project:project.id})
    let name='codepocket-history.json'
    while(entries[name])name='_'+name
    entries[name]=strToU8(JSON.stringify(history,null,2))
   }catch(err){toast(err.message);return}
  }
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([zipSync(entries)],{type:'application/zip'}))
  link.download=project.title+'.zip';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
 }
 async function importFiles(e){
  const selected=[...e.target.files];e.target.value=''
  for(const f of selected){
   try{
    if(f.size>100000)throw Error('File exceeds 100 KB')
    const text=await f.text()
    if(text.includes('\u0000')||text.includes('\ufffd'))throw Error('Choose UTF-8 text files')
    const result=await api('file',{project:project.id,name:f.name,text})
    newFile.current=result.id;openFile(result.id)
   }catch(err){alert(f.name+' — '+err.message)}
  }
  session.current.sync()
 }
 const previewHtml=preview(files,docs,file)
 function tree(list,folder=''){
  const dirs=[...new Set(list.filter(f=>f.name.slice(folder.length).includes('/')).map(f=>f.name.slice(folder.length).split('/')[0]))]
  const single=list.filter(f=>!f.name.slice(folder.length).includes('/'))
  return <>{dirs.map(d=><details open key={d}><summary><ChevronRight/><Folder/>{d}</summary><div className="nested">{tree(list.filter(f=>f.name.startsWith(folder+d+'/')),folder+d+'/')}</div></details>)}
  {single.map(f=><button key={f.id} onClick={()=>openFile(f.id)} className={'row '+(file?.id===f.id?'chosen':'')}><FileIcon name={f.name}/><span>{f.name.slice(folder.length)}</span></button>)}</>
 }
 const synced=status==='Synced'
 return <div className={'app pane-'+pane+(chatOnly?' chatOnly':'')}>
  <header className="top">{logo}<i className="divider"/>
    <button className="project" onClick={()=>setModal('list')}><span>{project.title}</span><ChevronDown/></button>
    <div className="push"/>
    {write&&(owner||data.repository)&&<Icon title="GitHub sync" onClick={()=>setModal('github')}><GitBranch/></Icon>}
    <button className="online" onClick={()=>setModal('people')}><span className="dot"/>{online.length} online</button>
    <button className="primary" onClick={()=>showAccess(chatOnly?rid:'')}><UserPlus/>{owner?'Invite':'Share'}</button>
  </header>
  <aside>
   <div className="scroll">
   {write&&(owner||data.repository)&&<button className="row git" onClick={()=>setModal('github')}><GitBranch/><span>{data.repository?.repo||'GitHub sync'}</span></button>}
   {!chatOnly&&<><div className="label"><span>Files</span><div className="push"/>{write&&<><Icon title="Import text files" onClick={()=>upload.current.click()}><Upload/></Icon><Icon title="New file" onClick={()=>setModal('file')}><Plus/></Icon></>}</div>
    <input type="file" ref={upload} hidden multiple onChange={importFiles}/>
    <div className="tree">{tree(files)}{!files.length&&<p>No files yet.</p>}</div></>}
    <div className="label"><span>Chats</span><div className="push"/>{write&&<Icon title="New chat" onClick={()=>setModal('room')}><Plus/></Icon>}</div>
    {rooms.map(r=><button key={r.id} className={'row '+(rid===r.id?'active':'')} onClick={()=>openRoom(r.id)}><Hash/>{r.title}</button>)}
   </div>
   <footer>
    {owner&&<button className="row" onClick={()=>showAccess()}><Users/>Manage access</button>}
    {!chatOnly&&<button className="row" disabled={!files.length} onClick={()=>download()}><Download/>Download ZIP</button>}
    {owner&&<button className="row" disabled={!synced} onClick={()=>download(true)}><MessagesSquare/>Export files & chats</button>}
    <button className="profile" onClick={()=>setModal('profile')}><Avatar name={me.name}/><div><strong>{me.name}</strong><small>{chatOnly?'Chat guest':owner?'Project owner':write?'Editor':'Viewer'}</small></div><Ellipsis/></button>
   </footer>
  </aside>
  {!chatOnly&&<main className={'center expand-'+full}>
    <section className="code">
    <header className="bar"><div className="filename">{file?<><FileIcon name={file.name}/>{file.name}</>:'Editor'}</div><div className="push"/>
    <span className={'sync '+(!synced?'warning':'')}>{synced?<CloudCheck/>:<CloudOff/>}{write?status:'View only'}</span>
    <Icon title="Expand editor" onClick={()=>expand(full?'':'code')}>{full?<Minimize2/>:<Maximize2/>}</Icon></header>
    {file?<Code file={file} write={write} doc={docs.get(file.id)}/>:<div className="empty"><FilePlus2 size={36}/> {write?<><button className="primary" onClick={()=>setModal('file')}>Create a file</button><button className="secondary" onClick={()=>upload.current.click()}>Import text files</button></>:'Waiting for project files'}</div>}
    </section>
    <section className="preview">
      <header className="bar"><Eye/>Preview<div className="push"/>
      <Icon title={narrow?'Desktop preview':'Phone preview'} onClick={()=>resize(!narrow)}>{narrow?<Monitor/>:<Smartphone/>}</Icon>
      <Icon title="Reload preview" onClick={()=>refresh(previewKey+1)}><RefreshCw/></Icon>
      <Icon title="Expand preview" onClick={()=>expand(full?'':'preview')}>{full?<Minimize2/>:<Maximize2/>}</Icon></header>
      <div className="stage">{previewHtml?<iframe key={previewKey} title="HTML and CSS preview" className={narrow?'thin':''} sandbox="" srcDoc={previewHtml}/>:<div className="empty">Add an HTML file to see a preview.</div>}</div>
    </section>
  </main>}
  <section className="chat">
    {canAsk&&data.team&&<button className="teamLaunch" onClick={()=>setModal("team")}><Bot/> Team Codex</button>}
    <header className="bar"><button className="switcher" onClick={()=>setModal('chats')}><Hash/>{room?.title||'Chats'}<ChevronDown/></button><div className="push"/>{room&&<Icon title="Share chat" onClick={()=>showAccess(rid)}><UserPlus/></Icon>}</header>
    <div className="feed" ref={messages} onScroll={e=>{const node=e.target;follow.current=node.scrollHeight-node.scrollTop-node.clientHeight<65}}>
    {!data.messages.length&&<div className="empty"><MessagesSquare size={34}/>{room?'Start the conversation':'No available chats'}</div>}
    {data.messages.map((m,i)=>{
     const sample=m.author.startsWith('sample')&&m.author.length===7
     const linked=files.find(f=>f.id===m.file)
     const date=new Date(m.stamp)
     const previous=new Date(data.messages[i-1]?.stamp)
     return <React.Fragment key={m.id}>
      {date.toDateString()!==previous.toDateString()&&<div className="date">{date.toDateString()===new Date().toDateString()?'Today':date.toLocaleDateString()} {sample?'· Sample chat':''}</div>}
      <article className={m.reply?'aiReply':''}>{m.reply?<span className="avatar"><Bot size={20}/></span>:<Avatar name={m.name} sample={sample}/>}<div><header><strong>{m.author===me.uid?'You':m.name}</strong><time>{date.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})}</time></header>
      {m.kind?<AiMessage m={m} manage={canAsk&&(owner||me.uid===m.author)} open={()=>askAI(m)}/>:<div className="body">{m.body}</div>}
      {linked&&<button className="attach" onClick={()=>openFile(linked.id)}><FileIcon name={linked.name}/>{linked.name}</button>}</div></article>
     </React.Fragment>
    })}
    </div>
    {room&&(room.role==='viewer'?<div className="readOnly"><LockKeyhole/>You have view-only access</div>:
    <form className="compose" onSubmit={send}>
    {attachment&&<button type="button" className="attach" onClick={()=>attach(null)}>{attachment.name}<X/></button>}
    <textarea rows={2} maxLength={4000} placeholder={'Message #'+room.title} aria-label="Message" value={draft[rid]||''} disabled={submitting} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing&&window.innerWidth>760){send(e)}}} onChange={e=>setDraft({...draft,[rid]:e.target.value})}/>
    <footer>{(canAsk||owner)&&<button type="button" className="ask" onClick={()=>askAI()}><Bot/>{canAsk?'Ask AI':'AI access'}</button>}{file&&<Icon type="button" title="Attach a project file reference" onClick={()=>setModal('attach')}><Paperclip/></Icon>}<div className="push"/><button className="send" aria-label="Send message" disabled={!draft[rid]?.trim()||submitting}><SendHorizontal/></button></footer>
    </form>)}
  </section>
  <nav>{[['files',Folder,'Project'],...chatOnly?[]:[['code',CodeXml,'Code'],['preview',Eye,'Preview']],['chat',MessageSquare,'Chat']].map(([p,I,label])=><button key={p} className={pane===p?'selected':''} onClick={()=>setPane(p)}><I/>{label}</button>)}</nav>
  {modal==="team"&&room&&canAsk&&data.team&&<Team connect={data.roomConnect} key={rid} {...{Modal,project,room,me,close}}/>}
  {modal==='github'&&write&&<Repository Modal={Modal} data={data} synced={synced} close={close} refresh={()=>session.current.sync()} start={()=>setModal('create')}/>}
  {modal==='assistant'&&room&&(canAsk||owner)&&<AssistantDialog key={rid} Modal={Modal} data={data} task={aiTask} me={me} seed={draft[rid]} close={close} synced={synced} refresh={()=>session.current.sync()} autoScroll={()=>{follow.current=true}}/>}
  {modal==='access'&&<Access {...{data,scope,setScope,close,me,toast}}/>}
  {['file','room','create'].includes(modal)&&<Modal heading={{file:'New file',room:'New chat',create:'New project'}[modal]} close={close}><form onSubmit={add}>
  <label>{{file:'File path',room:'Chat name',create:'Project name'}[modal]}<input autoFocus name="name" required maxLength={modal==='file'?120:40} placeholder={{file:'index.html',room:'Feature ideas',create:'My website'}[modal]}/></label>
  {modal==='room'&&<p>Project members inherit their usual access. You can adjust permissions in Share chat.</p>}
  <button className="primary" disabled={submitting}>Create</button></form></Modal>}
  {modal==='list'&&<Modal heading="Your projects" close={close}>{info.projects.map(p=><button key={p.id} className="row" onClick={()=>go(p.id)}><Layers/>{p.title}{p.sample?' · Starter':''}{p.id===project.id&&<Check/>}</button>)}<button className="primary" onClick={()=>setModal('create')}><Plus/>New project</button></Modal>}
  {modal==='people'&&<Modal heading="Online now" close={close}>{online.map(p=><div className="member" key={p.id}><Avatar name={p.name}/>{p.name}{p.id===me.uid?' (you)':''}</div>)}{owner&&<button className="primary" onClick={()=>showAccess()}>Manage access</button>}</Modal>}
  {modal==='profile'&&<Modal heading="Your profile" close={close}><div className="member"><Avatar name={me.name}/>{me.name}</div><p>{me.email}</p><p>Your signed-in account determines your permissions. On shared phones, sign out before switching people.</p>
  {me.uid.startsWith('local-')?<div>{['alex','sam','lee'].map(n=><a className="row" href={'/demo?as='+n} key={n}>{n}@demo.test</a>)}</div>:<a href="/signout-with-chatgpt?return_to=/" target="_top">Sign out</a>}</Modal>}
  {modal==='chats'&&<Modal heading="Chats" close={close}>{rooms.map(r=><button className="row" key={r.id} onClick={()=>{openRoom(r.id);close()}}><Hash/>{r.title}</button>)}{write&&<button className="primary" onClick={()=>setModal('room')}>New chat</button>}</Modal>}
  {modal==='attach'&&<Modal heading="Attach a file reference" close={close}>{files.map(f=><button key={f.id} className="row" onClick={()=>{attach(f);close()}}><FileIcon name={f.name}/>{f.name}</button>)}<p>Only participants with file access will see the reference.</p></Modal>}
  {notice&&<div className="toast">{notice}</div>}
 </div>
}
createRoot(document.getElementById('root')).render(<App/>)
