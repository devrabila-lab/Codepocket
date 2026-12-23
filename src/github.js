import {invoke} from './connector.js'
import * as Y from 'yjs'
import {encode,from64,to64} from './codec.js'
import {createTwoFilesPatch} from 'diff'

function pathAllowed(path){
  return path.length<=120 && path.split('/').every(s=>s!=='.'&&s!=='..'&&/^[\w.@+ -]+$/.test(s))
    && !/(^|\/)(\.git($|\/)|\.env($|\.)|\.github\/workflows\/|\.npmrc$|\.netrc$|id_(rsa|ed25519)$)|\.(key|pem|pfx|p12)$/i.test(path)
}
function document(data){
  const doc=new Y.Doc()
  Y.applyUpdate(doc,from64(data))
  return doc
}
function safeCodex(url,check){
  if(!url)return ''
  check(/^https:\/\/(?:chatgpt\.com\/codex|codex\.openai\.com)(?:\/[\w./-]*)?$/.test(url)&&url.length<=500 && !url.includes('..'),'Use a Codex task URL without query parameters.',400)
  return url
}
const hex=bytes=>Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('')
async function digest(text){
 return hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))
}

export async function github({b,p,me,owner,q,one,all,check,clean,connector}){
  const op=b.op
  if(op==='git:repos'){
    check(owner)
    const result=await invoke(connector,'list_repositories',{page_size:50,page_offset:0})
    return {repos:result.repositories.map(x=>({repo:x.repository_full_name,branch:x.default_branch}))}
  }
  const link=await one('SELECT * FROM repositories WHERE project=?',p)
  if(op==='git:history')return {items:await all('SELECT head,title,actor,stamp,number FROM proposals WHERE project=? ORDER BY stamp DESC LIMIT 12',p)}
  if(op==='git:task'){
    check(owner&&link)
    await q('UPDATE repositories SET codex=? WHERE project=?',safeCodex(b.codex,check),p).run()
    return {ok:true}
  }
  if(op==='git:link')check(owner&&!link,'Only the owner can link an unlinked project.')
  else check(link,'Link a GitHub repository first.',409)
  const repo=link?.repo||clean(b.repo,160).replace(/^https:\/\/github\.com\//i,'').replace(/\/$/,'').replace(/\.git$/,'')
  check(/^[a-z0-9-]{1,39}\/[\w.-]{1,100}$/i.test(repo)&&!['.','..'].includes(repo.split('/')[1]),'Enter owner/repository or a GitHub repository URL.',400)
  const base='https://api.github.com/repos/'+repo
  const call=(action,args={})=>invoke(connector,action,{repository_full_name:repo,...args})
  async function gh(path){
    if(!path)return call('get_repo')
    const result=await invoke(connector,'fetch',{url:base+path})
    const payload=JSON.parse(result.content)
    check(payload && !payload.message,'Check your repository and branch name.',502)
    return payload
  }
  if(op==='git:link'){
    const codex=safeCodex(b.codex,check)
    const info=await gh('')
    const branch=clean(b.branch||info.default_branch,200)
    check(!/[\s~^:?*\[\\]/.test(branch)&&!branch.includes('..')&&!branch.startsWith('/')&&!branch.endsWith('/'),'Invalid branch name.',400)
    await gh('/branches/'+encodeURIComponent(branch))
    await q('INSERT INTO repositories VALUES(?,?,?,?)',p,repo,branch,codex).run()
    return {repo,branch,codex}
  }
  const branch=link.branch
  const branchInfo=await gh('/branches/'+encodeURIComponent(branch))
  const head=branchInfo.commit.sha
  const treeId=branchInfo.commit.commit.tree.sha
  const tree=await gh('/git/trees/'+treeId+'?recursive=1')
  check(!tree.truncated,'GitHub truncated this tree. Select a smaller repository.',400)
  const remote=new Map(tree.tree.map(x=>[x.path,x]))
  const eligible=x=>x && x.type==='blob' && ['100644','100755'].includes(x.mode) && pathAllowed(x.path)&&x.size<=100000
  const files=await all('SELECT f.*,t.sha,t.original FROM files f LEFT JOIN tracked t ON f.id=t.file WHERE f.project=?',p)
  const local=new Map(files.map(f=>[f.name,{...f,text:document(f.data).getText('code').toString()}]))
  function status(name){
    const f=local.get(name),src=remote.get(name)
    if(!f)return 'import'
    if(!pathAllowed(name)||src&&!eligible(src))return 'unsupported'
    if(!f.sha)return src?'collision':'new'
    if(!src)return 'removed'
    if(src.sha===f.sha)return f.text===f.original?'clean':'edited'
    return f.text===f.original?'pull':'conflict'
  }
  const list=[...new Set([...local.keys(),...tree.tree.filter(eligible).map(x=>x.path)])]
  if(op==='git:status')return {head,items:list.map(name=>({name,state:status(name),rev:local.get(name)?.rev}))}
  check(b.head===head,'The base branch changed. Refresh and review again.',409)
  if(op==='git:pull'){
    check(owner,'Only the project owner can import repository files.')
    const name=clean(b.name,120),entry=remote.get(name),f=local.get(name)
    check(eligible(entry),'This file cannot be imported.',400)
    check(!f||f.rev===b.rev,'A teammate changed this file. Refresh before pulling.',409)
    const raw=await call('fetch_file',{path:name,ref:head,encoding:'base64'})
    check(!raw.git_lfs_pointer&&raw.encoding==='base64'&&raw.sha===entry.sha,'Could not verify the GitHub file.',409)
    let text
    try{text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(from64(raw.content))}
    catch{check(false,'Only UTF-8 text files can be shared.',400)}
    check(!text.includes('\0'),'Binary files are not supported.',400)
    const file=f?.id||crypto.randomUUID()
    if(f){
      // Match a merged PR without disturbing newer local edits. Divergent edits need human review.
      if(f.text!==text){
        check(status(name)==='pull','Both copies differ. Reconcile in the editor before syncing.',409)
        const doc=document(f.data),code=doc.getText('code')
        doc.transact(()=>{code.delete(0,code.length);code.insert(0,text)})
        const data=to64(Y.encodeStateAsUpdate(doc))
        check(data.length<600000,'File history is full.',413)
        const changed=await q('UPDATE files SET data=?,rev=rev+1 WHERE project=? AND id=? AND rev=?',data,p,file,f.rev).run()
        check(changed.meta.changes,'File changed while pulling. Refresh and review again.',409)
      }
    }else{
      check(files.length<30,'This project already has 30 files.',400)
      await q('INSERT INTO files VALUES(?,?,?,?,?)',file,p,name,1,encode(text)).run()
    }
    await q('INSERT OR REPLACE INTO tracked VALUES(?,?,?)',file,entry.sha,text).run()
    return {id:file}
  }
  check(op==='git:review'||op==='git:pr','Unknown GitHub action.',400)
  check(Array.isArray(b.names)&&b.names.length&&b.names.length<=30&&new Set(b.names).size===b.names.length,'Choose files to submit.',400)
  const entries=b.names.slice().sort().map(name=>{
    const f=local.get(name)
    check(f&&['edited','new'].includes(status(name)),'File no longer eligible. Refresh the comparison.',409)
    return {path:name,mode:remote.get(name)?.mode||'100644',type:'blob',content:f.text}
  })
  const snapshot=JSON.stringify([p,repo,branch,head,entries])
  check(snapshot.length<=400000,'Choose a smaller group of changes.',413)
  const key=await digest(snapshot)
  if(op==='git:review'){
    return {key,diffs:entries.map(e=>createTwoFilesPatch(e.path,e.path,local.get(e.path).original||'',e.content,undefined,undefined,{maxEditLength:6000})||'').map((s,i)=>{
      check(s,'The change is too large for a reliable diff. Split it into smaller changes.',400)
      return s
    })}
  }
  check(new TextEncoder().encode(JSON.stringify(entries)).length<58000,'Submit a smaller set of changes (under 58 KB).',413)
  check(b.key===key,'A submitted file changed. Review the latest diff first.',409)
  const title=clean(b.title,150)
  const description=b.description?clean(b.description,5000):''
  const feature='codepocket/'+key.slice(0,18)
  const existing=await one('SELECT number FROM proposals WHERE project=? AND key=?',p,key)
  if(existing?.number)return {number:existing.number,feature}
  const repoInfo=await gh('')
  check(repoInfo.permissions?.push,'Your GitHub account needs write access to this repository.')
  if(existing){
    const matches=await gh('/pulls?state=all&head='+encodeURIComponent(repo.split('/')[0]+':'+feature)+'&base='+encodeURIComponent(branch))
    if(matches[0]){
      await q('UPDATE proposals SET number=? WHERE project=? AND key=?',matches[0].number,p,key).run()
      return {number:matches[0].number,feature}
    }
    check(false,'A previous submission is pending. Check the branch in Recent submissions before retrying.',409)
  }
  const reserved=await q('INSERT OR IGNORE INTO proposals VALUES(?,?,?,?,?,?,NULL)',p,key,feature,title,me.name,Date.now()).run()
  check(reserved.meta.changes,'A teammate is already submitting this change.',409)
  let created=false
  try{
    const next=await call('create_tree',{base_tree_sha:treeId,tree_elements:entries})
    const commit=await call('create_commit',{message:title,tree_sha:next.sha,parent_sha:head})
    await call('create_branch',{branch_name:feature,sha:commit.sha})
    created=true
    const pr=await call('create_pull_request',{title,head:feature,base:branch,body:description})
    await q('UPDATE proposals SET number=? WHERE project=? AND key=?',pr.number,p,key).run()
    return {number:pr.number,feature}
  }catch(err){
    if(!created)await q('DELETE FROM proposals WHERE project=? AND key=? AND number IS NULL',p,key).run()
    if(created&&!err.connect)check(false,'Branch created. Check Recent submissions to finish or verify the pull request on GitHub.',409)
    throw err
  }
}
