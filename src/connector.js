// Only the server constructs GitHub operations. The binding belongs to this visitor and request.
const connectorId='connector_76869538009648d5b282a4bb21c3d157'
export async function invoke(binding,actionName,args){
  let response
  if(binding?.invoke)response=await binding.invoke(connectorId,actionName,args)
  else if(binding?.fetch){
    const result=await binding.fetch(new Request('https://connectors/invoke',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({connectorId,actionName,arguments:args})
    }))
    response=await result.json()
  }
  if(response?.status!=='success'){
    const code=response?.status||'binding_unavailable'
    const reasons={reauthentication_required:'Authorize GitHub to continue, then try the action again.',binding_unavailable:'GitHub is available on the connected, published app.',tool_not_allowed:'This GitHub action is unavailable. Check repository and workspace permissions.',invalid_request:'This GitHub request is invalid or too large.',rate_limited:'GitHub is rate limiting requests.'}
    const retry=response?.retryAfterMs?' Retry after '+Math.ceil(response.retryAfterMs/1000)+' seconds.':''
    throw Object.assign(Error((reasons[code]||'GitHub did not confirm this operation. Check repository permissions, branch and recent submissions.')+retry),{status:502,connect:code==='reauthentication_required'})
  }
  const result=response.result
  if(result?.structuredContent!==undefined)return result.structuredContent
  const content=result?.content?.find(c=>c.type==='text')?.text
  try{return JSON.parse(content)}catch{throw Object.assign(Error('Unexpected GitHub response.'),{status:502})}
}
