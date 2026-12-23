import {build} from 'esbuild'
import {existsSync,mkdirSync,cpSync,writeFileSync} from 'node:fs'
mkdirSync('dist/server',{recursive:true})
mkdirSync('dist/.openai',{recursive:true})
if(existsSync('.openai/hosting.json'))cpSync('.openai/hosting.json','dist/.openai/hosting.json')
cpSync('drizzle','dist/drizzle',{recursive:true})
const files=await build({entryPoints:['src/app.jsx'],outfile:'client.js',external:['/runtime.js'],bundle:true,minify:true,write:false,loader:{'.woff2':'dataurl'}})
const assets=Object.fromEntries(files.outputFiles.map(f=>['/'+f.path.split('/').pop(),f.text]))
writeFileSync('dist/assets.js','export default '+JSON.stringify(assets))
await build({entryPoints:['src/worker.js'],outfile:'dist/server/index.js',bundle:true,minify:true,format:'esm',platform:'browser'})
