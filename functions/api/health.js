const requiredTables=['users','sessions','auth_codes','rate_limits','auth_locks'];
const id=()=>crypto.randomUUID().replace(/-/g,'').slice(0,10);
function safe(value,env){let s=String(value??'');for(const secret of [env?.EMAIL_BRIDGE_SECRET,env?.GOOGLE_CLIENT_SECRET,env?.SESSION_SECRET])if(secret&&secret.length>3)s=s.split(secret).join('[REDACTED]');return s.replace(/(password|secret|token|credential|authorization)(["'\\s:=]+)[^"'\\s,;}]+/gi,'$1$2[REDACTED]').slice(0,2000)}
export async function onRequest({request,env}) {
  const requestId=id();
  if(request.method!=='GET')return new Response(JSON.stringify({error:'Method not allowed',requestId}),{status:405,headers:{'content-type':'application/json'}});
  let database={connected:false,tables:Object.fromEntries(requiredTables.map(x=>[x,false]))};
  let reasonCode=env.DB?null:'DB_BINDING_MISSING';
  try {
    if(env.DB) {
      const result=await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('users','sessions','auth_codes','rate_limits','auth_locks')").all();
      const names=new Set((result.results||[]).map(x=>x.name));
      database={connected:true,tables:Object.fromEntries(requiredTables.map(x=>[x,names.has(x)]))};
    }
  } catch(error) {
    reasonCode=/no such table|table .* does not exist|unknown table/i.test(String(error?.message||''))?'TABLE_MISSING':(!env.DB?'DB_BINDING_MISSING':'UNKNOWN');
    console.error(JSON.stringify({event:'homa_health_error',requestId,path:'/api/health',errorName:safe(error?.name||'Error',env),message:safe(error?.message||'',env),stack:safe(error?.stack||'',env)}));
  }
  const secrets={emailBridgeUrl:!!env.EMAIL_BRIDGE_URL,emailBridgeSecret:!!env.EMAIL_BRIDGE_SECRET,googleClientId:!!env.GOOGLE_CLIENT_ID};
  const allTablesPresent=Object.values(database.tables).every(Boolean);
  const mailSecretsPresent=secrets.emailBridgeUrl&&secrets.emailBridgeSecret;
  const ok=database.connected&&allTablesPresent&&mailSecretsPresent;
  if(!reasonCode&&!allTablesPresent)reasonCode='TABLE_MISSING';
  if(!reasonCode&&!mailSecretsPresent)reasonCode='SECRET_MISSING';
  return new Response(JSON.stringify({ok,requestId,reasonCode,database,secrets}),{status:200,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
}