import React,{useEffect,useState} from 'react'
import {GitBranch,GitPullRequest,RefreshCw,FolderGit2} from 'lucide-react'
import {api} from './sync.js'
const labels={new:'New file',edited:'Edited',import:'On GitHub',clean:'Synced',pull:'Updated on GitHub',conflict:'Both changed',collision:'Already exists',removed:'Removed upstream',unsupported:'Excluded'}
export function Repository({Modal,data,close,refresh,synced,start}){
 const {project}=data
 const owner=project.role==='owner'
 const [repo,setRepo]=useState(''),[branch,setBranch]=useState(''),[codex,task]=useState(data.repository?.codex||'')
 const [link,linked]=useState(data.repository),[result,show]=useState(),[repos,list]=useState([])
 const [busy,wait]=useState(false),[error,fail]=useState(),[history,log]=useState([])
 const [names,select]=useState([]),[review,inspect]=useState(),[filter,search]=useState('')
 const [title,setTitle]=useState(''),[description,describe]=useState(''),[info,note]=useState('')
 const call=(method,body)=>api('git:'+method,{project:project.id,...body})
 async function run(fn){
   if(busy)return
   wait(true);fail(null);note('')
   try{await fn()}catch(e){fail(e)}finally{wait(false)}
 }
 async function check(){
   inspect(null);show(null);select([])
   const result=await call('status')
   show(result)
 }
 async function recent(){log((await call('history')).items)}
 useEffect(()=>{if(link)recent().catch(fail)},[link])
 const base='https://github.com/'+link?.repo
 const taskInput=<label>Codex task link (optional)<input type="url" value={codex} onChange={e=>task(e.target.value)} placeholder="https://chatgpt.com/codex/tasks/…"/></label>
 const linkRepo=()=>run(async()=>{
    const result=await call('link',{repo,branch,codex})
    linked(result);refresh();await check()
 })
 const matching=result?.items.filter(f=>f.name.toLowerCase().includes(filter.toLowerCase()))||[]
 const imports=result?.items.filter(f=>names.includes(f.name)&&['pull','import','collision','conflict'].includes(f.state))||[]
 const changes=names.filter(n=>!imports.some(f=>f.name===n))
 const pull=()=>run(async()=>{
   let done=0
   try{
    for(const item of imports){
      await call('pull',{name:item.name,head:result.head,rev:item.rev})
      done++
    }
   }finally{
    refresh();note(done+' files synced.');await check()
   }
 })
 const submit=()=>run(async()=>{
   try{
    const pr=await call('pr',{title,description,head:result.head,key:review.key,names:changes})
    inspect(null);select([]);setTitle('');describe('');note('Pull request #'+pr.number+' is ready for review.')
   }finally{await recent()}
 })
 return <Modal heading={review?'Review pull request':'GitHub sync'} close={busy?()=>{}:close}>
 <div className="repo">
 {!link?<><p>Choose the repository and branch where Codex saved your work. Only code pushed to GitHub can be imported.</p>
 {project.sample===1&&<div className="tip">This is the sample project. <button disabled={busy} onClick={start}>Start a blank project</button> to keep your own work separate.</div>}
 <button disabled={busy} className="secondary" onClick={()=>run(async()=>list((await call('repos')).repos))}><FolderGit2/>Browse my repositories</button>
 {repos.length>0&&<select aria-label="Choose repository" value={repo} onChange={e=>{setRepo(e.target.value);setBranch(repos.find(r=>r.repo===e.target.value)?.branch||'')}}><option value="">Select a repository</option>{repos.map(r=><option key={r.repo}>{r.repo}</option>)}</select>}
 <label>Repository<input placeholder="owner/repository" value={repo} onChange={e=>setRepo(e.target.value)}/></label>
 <label>Base branch<input placeholder="Default branch" value={branch} onChange={e=>setBranch(e.target.value)}/></label>
 {taskInput}
 <p>This project will stay linked to this branch. A task link does not grant access to a Codex chat.</p>
 <button disabled={busy||!repo.trim()} className="primary" onClick={linkRepo}>Link repository</button></>:<>
 <div className="repoHead"><GitBranch/><div><a target="_blank" rel="noreferrer" href={base+'/tree/'+link.branch}>{link.repo}</a><small>{link.branch} {result&&' · '+result.head.slice(0,7)}</small></div>
 {!review&&<button disabled={busy||!synced} onClick={()=>run(check)}><RefreshCw/>Refresh</button>}</div>
 {review?<><p>Review the selected changes. CodePocket will create a new branch and open a pull request against <b>{link.branch}</b>. Nothing is merged automatically.</p>
 <div className="diff">{review.diffs.map((d,i)=><pre key={i}>{d.split('\n').map((line,n)=><div className={line.startsWith('+')?'add':line.startsWith('-')?'del':''} key={n}>{line}</div>)}</pre>)}</div>
 <label>Pull request title<input value={title} maxLength={150} onChange={e=>setTitle(e.target.value)}/></label>
 <label>Description<textarea rows={3} value={description} maxLength={5000} onChange={e=>describe(e.target.value)}/></label>
 <button disabled={busy||!synced||!title.trim()} className="primary" onClick={submit}><GitPullRequest/>Create pull request</button>
 <button disabled={busy} onClick={()=>inspect(null)}>Change selection</button></>:<>
 {link.codex&&<a href={link.codex} target="_blank" rel="noreferrer">Open original Codex task</a>}
 {owner&&<details><summary>Codex task settings</summary>{taskInput}<button disabled={busy} onClick={()=>run(async()=>{await call('task',{codex});linked({...link,codex});refresh();note('Task link saved.')})}>Save link</button></details>}
 {!result?<p>Refresh to compare this project with GitHub using your account.</p>:<>
 <input type="search" value={filter} placeholder="Find a file" aria-label="Find a file" onChange={e=>search(e.target.value)}/>
 <div className="choices">{matching.slice(0,150).map(f=><label key={f.name}><input type="checkbox" disabled={busy||['removed','clean','unsupported'].includes(f.state)||!owner&&!['new','edited'].includes(f.state)} checked={names.includes(f.name)} onChange={e=>select(e.target.checked?[...names,f.name]:names.filter(n=>n!==f.name))}/><span>{f.name}</span><small>{labels[f.state]}</small></label>)}{!matching.length&&<p>No matching text files.</p>}{matching.length>150&&<p>Use search to narrow the list.</p>}</div>
 <p>{owner?'Pulling shares selected text files with everyone who can read project files. Check for private data first.':'The owner imports files. Editors can submit changes with GitHub write access.'} If both copies changed, reconcile them before pulling.</p>
 {owner&&<button disabled={!imports.length||busy||!synced} className="secondary" onClick={pull}>Pull into shared project ({imports.length})</button>}
 <button disabled={!changes.length||busy||!synced} className="primary" onClick={()=>run(async()=>inspect(await call('review',{head:result.head,names:changes})))}><GitPullRequest/>Review changes ({changes.length})</button></>}
 </>}
 {history.length>0&&<><h3>Recent submissions</h3>{history.map(h=><a className="row" key={h.head} href={base+(h.number?'/pull/'+h.number:'/compare/'+link.branch+'...'+h.head)} target="_blank" rel="noreferrer">{h.number?'#'+h.number:'Check branch'} · {h.title} · {h.actor}</a>)}</>}
 </>}
 {busy&&<p role="status">Working with GitHub…</p>}{info&&<p role="status">{info}</p>}
 {error&&<p className="error" role="alert">{error.message} {error.connect&&<a href={error.connect} target="_top">Connect GitHub</a>}</p>}
 </div></Modal>
}
