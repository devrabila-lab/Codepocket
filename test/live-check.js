import {test} from 'node:test'
import assert from 'node:assert/strict'
import {configuration,checkPairing} from '../integration/live-check.mjs'

const env={APP_ORIGIN:'https://studio.example',GITHUB_CLIENT_ID:'fixture',GITHUB_CLIENT_SECRET:'fixture',
 GITHUB_USERS:'alex, sam',POCKET_CODEX_PROJECTS:'sandbox'}
test('live preflight distinguishes initial setup, two accounts and a selected project',()=>{
 assert.deepEqual(configuration(env),[])
 const empty={...env,POCKET_CODEX_PROJECTS:''}
 assert.deepEqual(configuration(empty,true),[])
 assert.equal(configuration(empty).length,1)
 assert.equal(configuration({...env,GITHUB_USERS:'Alex, alex'}).length,1)
 for(const origin of ['http://studio.example','https://localhost','https://studio.example:3000','https://studio.example/path']){
  assert.equal(configuration({...env,APP_ORIGIN:origin}).length,1)
 }
 assert.equal(configuration({}).length,5)
})
test('pairing probe checks callback and client without forwarding credentials or following the redirect',async()=>{
 function pairing(params){
  return async(url,opts)=>{
   assert.equal(url,env.APP_ORIGIN+'/mobile/pair')
   assert.equal(opts.redirect,'manual')
   assert.equal(opts.headers,undefined)
   return Response.redirect('https://github.com/login/oauth/authorize?'+new URLSearchParams({
    client_id:env.GITHUB_CLIENT_ID,redirect_uri:env.APP_ORIGIN+'/login/return',state:'fixture',prompt:'select_account',...params}))
  }
 }
 assert.ok(await checkPairing(env,pairing({})))
 assert.equal(await checkPairing(env,pairing({redirect_uri:'https://another.example/login/return'})),false)
 assert.equal(await checkPairing(env,pairing({client_id:'other'})),false)
 assert.equal(await checkPairing(env,async()=>new Response('unavailable')),false)
})
