import {url,verify} from './local.js'
import {pipeline} from 'node:stream/promises'
import {mkdirSync,existsSync,createWriteStream,renameSync} from 'node:fs'
mkdirSync('.local',{recursive:true})
const path='.local/qwen.gguf'
if(!existsSync(path)){
 console.log('Downloading Qwen2.5-Coder 0.5B (491 MB)…')
 const response=await fetch(url)
 if(!response.ok)throw Error('Could not download Qwen. HTTP '+response.status)
 await pipeline(response.body,createWriteStream(path+'.part'))
 await verify(path+'.part')
 renameSync(path+'.part',path)
}else await verify(path)
console.log('Local AI is ready. Run npm start.')
