import {getLlama,LlamaChatSession} from 'node-llama-cpp'
import {createHash} from 'node:crypto'
import {createReadStream} from 'node:fs'
export const url='https://huggingface.co/Qwen/Qwen2.5-Coder-0.5B-Instruct-GGUF/resolve/ebb2015119c907b064c512bf053e945850b5875f/qwen2.5-coder-0.5b-instruct-q4_k_m.gguf'
export async function verify(path){
 const hash=createHash('sha256')
 for await(const chunk of createReadStream(path))hash.update(chunk)
 if(hash.digest('hex')!=='1d9614638d18024d0fbb36575a15f1302a3adf044df10345688ec4f6e1c4ff32')throw Error('Incorrect Qwen model checksum')
}
export async function localEngine(path){
 await verify(path)
 const llama=await getLlama({gpu:false,build:'never'})
 const model=await llama.loadModel({modelPath:path})
 let busy=false
 return async (systemPrompt,input,signal)=>{
  if(busy)throw Error('Model busy')
  busy=true
  let context
  try{
   const data=JSON.parse(input)
   const prompt=[data.recent?.map(x=>x.text).join('\n').slice(-1200),data.file?.text.slice(0,5000),data.question].filter(Boolean).join('\n\n')
   context=await model.createContext({contextSize:4096})
   const session=new LlamaChatSession({contextSequence:context.getSequence(),systemPrompt})
   if(data.turns?.length){
    const items=[{type:'system',text:systemPrompt}]
    for(const m of data.turns){
     const text=m.text.slice(0,420)
     if(m.role==='user'){
      if(items.at(-1).type==='user')items.at(-1).text+='\n'+text
      else items.push({type:'user',text})
     }else if(items.at(-1).type==='user')items.push({type:'model',response:[text]})
    }
    if(items.at(-1).type==='user')items.pop()
    session.setChatHistory(items)
   }
   return await session.prompt(prompt,{maxTokens:450,temperature:0.15,signal:signal?AbortSignal.any([signal,AbortSignal.timeout(80000)]):AbortSignal.timeout(80000)})
  }finally{busy=false;await context?.dispose()}
 }
}
