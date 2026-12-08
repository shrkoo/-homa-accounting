const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
const id=()=>crypto.randomUUID().replace(/-/g,'').slice(0,10);
const sha=async value=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))].map(x=>x.toString(16).padStart(2,'0')).join('');
export async function onRequest({request,env}){
  const requestId=id();
  if(request.method!=='POST')return json({error:'Method not allowed',requestId},405);
  if(!env?.DB)return json({error:'Internal server error',reasonCode:'DB_BINDING_MISSING',requestId},503);
  if(!env.SMOKE_CLEANUP_SECRET)return json({error:'Cleanup is not configured',reasonCode:'SECRET_MISSING',requestId},503);
  if(request.headers.get('authorization')!=='Bearer '+env.SMOKE_CLEANUP_SECRET)return json({error:'Unauthorized',requestId},401);
  let body;try{body=await request.json()}catch{return json({error:'Invalid request body',requestId},400)}
  const email=String(body.email||'').trim().toLowerCase();
  if(!/^smoke\+\d+@example\.test$/.test(email))return json({error:'Email is outside the smoke-test namespace',requestId},400);
  try{
    const user=await env.DB.prepare('SELECT id,verified FROM users WHERE email=?').bind(email).first();
    if(!user)return json({success:true,deleted:false,requestId});
    if(user.verified)return json({error:'Verified accounts cannot be removed by smoke cleanup',requestId},409);
    const emailHash=await sha(email);
    await env.DB.batch([
      env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(user.id),
      env.DB.prepare('DELETE FROM auth_codes WHERE user_id=?').bind(user.id),
      env.DB.prepare('DELETE FROM auth_locks WHERE email_hash=?').bind(emailHash),
      env.DB.prepare('DELETE FROM users WHERE id=? AND verified=0').bind(user.id)
    ]);
    return json({success:true,deleted:true,requestId});
  }catch(error){
    console.error(JSON.stringify({event:'homa_smoke_cleanup_error',requestId,path:'/api/smoke-cleanup',errorName:String(error?.name||'Error').slice(0,100),message:String(error?.message||'').slice(0,1000),stack:String(error?.stack||'').slice(0,3000)}));
    const message=String(error?.message||'');
    const reasonCode=/no such table|table .* does not exist/i.test(message)?'TABLE_MISSING':'UNKNOWN';
    return json({error:'Cleanup failed',reasonCode,requestId},500);
  }
}
