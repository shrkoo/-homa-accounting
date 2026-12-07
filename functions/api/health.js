const requiredTables=['users','sessions','auth_codes','rate_limits','auth_locks'];
const id=()=>crypto.randomUUID().replace(/-/g,'').slice(0,10);
export async function onRequest({request,env}) {
  const requestId=id();
  if(request.method!=='GET')return new Response(JSON.stringify({error:'Method not allowed',requestId}),{status:405,headers:{'content-type':'application/json'}});
  let database={connected:false,tables:Object.fromEntries(requiredTables.map(x=>[x,false]))};
  try {
    if(env.DB) {
      const result=await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('users','sessions','auth_codes','rate_limits','auth_locks')").all();
      const names=new Set((result.results||[]).map(x=>x.name));
      database={connected:true,tables:Object.fromEntries(requiredTables.map(x=>[x,names.has(x)]))};
    }
  } catch(error) {
    console.error(JSON.stringify({event:'homa_health_error',requestId,path:'/api/health',errorName:String(error?.name||'Error').slice(0,100),message:String(error?.message||'').replace(/(password|secret|token|credential|authorization)(["'\\s:=]+)[^"'\\s,;}]+/gi,'$1$2[REDACTED]').slice(0,1000),stack:String(error?.stack||'').slice(0,2000)}));
  }
  const secrets={emailBridgeUrl:!!env.EMAIL_BRIDGE_URL,emailBridgeSecret:!!env.EMAIL_BRIDGE_SECRET,googleClientId:!!env.GOOGLE_CLIENT_ID};
  const ok=database.connected&&Object.values(database.tables).every(Boolean);
  return new Response(JSON.stringify({ok,requestId,database,secrets}),{status:200,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
}