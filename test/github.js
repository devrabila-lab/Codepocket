import {test} from 'node:test'
import assert from 'node:assert/strict'
import {localDB} from '../local.js'
import {api} from '../src/api.js'
import {encode} from '../src/codec.js'
test('GitHub scope, imports, conflict detection, review, duplicate PRs and project exports', async()=>{
 const db=localDB()
 const repo='example/code'
 let project,head='012345',sha='b1'
 const calls=[]
 const connector={async invoke(id,action,args){
  calls.push({action,args})
  let payload
  if(action==='fetch'){
    const url=new URL(args.url)
    assert.equal(url.hostname,'api.github.com')
    assert.ok(url.pathname.startsWith('/repos/'+repo+'/'))
    const content=url.pathname.includes('/branches/')?{commit:{sha:head,commit:{tree:{sha:'a1'}}}}:
    url.pathname.includes('/trees/')?{tree:['app.js','.env','.github/workflows/push.yml'].map(path=>({path,sha,mode:'100644',type:'blob',size:20}))}:
    {encoding:'base64',sha,content:btoa('export const a=1')}
    payload={content:JSON.stringify(content)}
  }else payload=({fetch_file:{encoding:'base64',sha,content:btoa('export const a=1')},get_repo:{default_branch:'main',permissions:{push:true}},create_tree:{sha:'tree2'},create_commit:{sha:'commit2'},create_branch:{branch:args.branch_name},create_pull_request:{number:32}})[action]
  assert.ok(payload)
  return {status:'success',result:{structuredContent:payload}}
 }}
 async function run(user,op,body={},status=200){
  const req=new Request('https://cp.test/api',{method:'POST',headers:{origin:'https://cp.test','content-type':'application/json','oai-authenticated-user-id':user,'oai-authenticated-user-email':user+'@x.test'},body:JSON.stringify({project,op,...body})})
  const res=await api(req,db,{},false,connector)
  const data=await res.json()
  assert.equal(res.status,status,JSON.stringify({op,data}))
  return data
 }
 project=(await run('a','create',{title:'Collaboration'})).id
 await run('a','grant',{email:'b@x.test',role:'editor'})
 await run('a','grant',{email:'c@x.test',role:'viewer'})
 await run('a','git:link',{repo:'../../xx'},400)
 await run('b','git:link',{repo},403)
 await run('a','git:link',{repo,codex:'https://example.org'},400)
 await run('a','git:link',{repo,codex:'https://chatgpt.com/codex/tasks/task_abcd'})
 await run('c','git:status',{},403)
 let status=await run('a','git:status')
 assert.deepEqual(status.items,[{name:'app.js',state:'import'}])
 await run('b','git:pull',{head,name:'app.js'},403)
 const {id}=await run('a','git:pull',{head,name:'app.js'})
 assert.equal((await run('b','git:status')).items[0].state,'clean')
 db.prepare('UPDATE files SET data=?,rev=2 WHERE id=?').bind(encode('export const a=2'),id).run()
 const params={head,names:['app.js']}
 const {key,diffs}=await run('b','git:review',params)
 assert.ok(diffs[0].includes('+export const a=2'))
 const submit={...params,key,title:'Update app'}
 await run('b','git:pr',{...submit,key:'wrong'},409)
 await run('c','git:pr',submit,403)
 const pr=await run('b','git:pr',submit)
 assert.equal(pr.number,32)
 assert.equal((await run('b','git:pr',submit)).number,32)
 assert.equal(calls.filter(x=>x.action==='create_pull_request').length,1)
 assert.equal(calls.find(x=>x.action==='create_pull_request').args.base,'main')
 assert.match(calls.find(x=>x.action==='create_branch').args.branch_name,/^codepocket\//)
 head='444444';sha='b2'
 await run('b','git:pr',submit,409)
 assert.equal((await run('b','git:status')).items[0].state,'conflict')
 await run('a','git:pull',{name:'app.js',head,rev:2},409)
 await run('b','export',{},403)
 assert.equal((await run('a','export')).repository.branch,'main')
})
