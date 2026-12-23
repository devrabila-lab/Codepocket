import {localEngine} from './local.js'
import {localDB} from '../local.js'
import {api} from '../src/api.js'
const env={STANDALONE:true,LOCAL_GENERATE:await localEngine('.local/qwen.gguf'),AI_MODEL:'Qwen local'}
const db=localDB()
async function call(op,body={}){
 const res=await api(new Request("https://test.local/api",{method:'POST',headers:{'Content-Type':'application/json','oai-authenticated-user-id':'test','oai-authenticated-user-email':'test@example.org'},body:JSON.stringify({op,...body})}),db,env)
 if(!res.ok)throw Error(await res.text())
 return res.json()
}
const {id:project}=await call('create',{title:'Test'})
const {room}=await call('sync',{project})
await call('ai:ask',{project,room:room.id,question:'In JavaScript what does [1,2,3].length return? Give one short sentence.',kind:'api'})
console.log((await call('sync',{project})).messages.at(-1).body.slice(0,200))
