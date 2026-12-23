// Keep large optional browser runtimes outside the Worker bundle. Serve only pinned builds.
const resources={
 '/runtime.js':['https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/lib/index.js','2655840c7eb90cd8b310a3e3394a91fae30d20012fd8274e9291d688e88325b5','text/javascript'],
 '/model.wasm':['https://raw.githubusercontent.com/mlc-ai/binary-mlc-llm-libs/main/web-llm-models/v0_2_87/base/Qwen2-0.5B-Instruct-q4f32_1_cs1k-webgpu.wasm','6ba8b8f85be2e86f7ca16454d199bfc83e672ec010f4f6e265240c22505f5829','application/wasm']
}
export async function serveModel(path){
 const [url,hash,mime]=resources[path]
 const response=await fetch(url)
 if(!response.ok)return new Response('AI runtime unavailable',{status:503})
 const bytes=await response.arrayBuffer()
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')
 if(digest!==hash)return new Response('Runtime verification failed',{status:502})
 return new Response(bytes,{headers:{'Content-Type':mime,'Cache-Control':'private, max-age=604800'}})
}
