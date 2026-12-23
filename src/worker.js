import {serveModel} from './model-assets.js'
import {mcp} from './mcp.js'
import {api} from './api.js'
import assets from '../dist/assets.js'
const html=`<!doctype html><html lang="en"><head><title>CodePocket · Shared workspace</title><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><link rel="stylesheet" href="/client.css"><link rel="icon" href="data:,"></head><body><div id="root"></div><script src="/client.js"></script></body></html>`
export default {fetch(req,env,ctx){
  const path=new URL(req.url).pathname
  if(path==='/runtime.js'||path==='/model.wasm')return serveModel(path)
  if(path==='/mcp') return mcp(req,env)
  if(path==='/api') return api(req,env.DB,env,false,ctx?.props?.CONNECTORS)
  if(!['/','/client.css','/client.js'].includes(path))return new Response('Missing',{status:404})
  return new Response(path==='/'?html:assets[path],{headers:{'Content-Type':(path==='/'?'text/html':path.endsWith('js')?'text/javascript':'text/css')+'; charset=utf-8','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':'no-cache','Content-Security-Policy':"default-src 'self'; font-src data:; img-src data:; style-src 'self' 'unsafe-inline'; frame-src 'self'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self' https://huggingface.co https://*.huggingface.co https://*.hf.co; base-uri 'none'; form-action 'none'; object-src 'none'"}})
}}
