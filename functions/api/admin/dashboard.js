const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
const fail=(error,status)=>json({error},status);
const now=()=>Date.now();
function sessionToken(req){const cookie=String(req.headers.get("Cookie")||"").split(";").find(x=>x.trim().startsWith("homa_session="));return cookie?cookie.trim().slice(13):""}
const hex=bytes=>[...new Uint8Array(bytes)].map(x=>x.toString(16).padStart(2,"0")).join("");
const sha=value=>crypto.subtle.digest("SHA-256",new TextEncoder().encode(value)).then(hex);
async function requireAdmin(req,env){
 const token=sessionToken(req);if(!token)return {response:fail("Authentication required",401)};
 const user=await env.DB.prepare("SELECT u.id,u.timezone,u.role,u.status FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>? LIMIT 1").bind(await sha(token),now()).first();
 if(!user)return {response:fail("Authentication required",401)};
 if(String(user.role||"user")!=="admin"||String(user.status||"active")==="blocked")return {response:fail("Forbidden",403)};
 return {user};
}
function dateKey(ts,zone){const parts=new Intl.DateTimeFormat("en-CA",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date(ts)),out={};for(const part of parts)if(["year","month","day"].includes(part.type))out[part.type]=part.value;return out.year+"-"+out.month+"-"+out.day}
function localStart(key,zone){const [year,month,day]=key.split("-").map(Number),target=Date.UTC(year,month-1,day);let guess=target;for(let i=0;i<3;i++){const parts=new Intl.DateTimeFormat("en-CA",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).formatToParts(new Date(guess)),out={};for(const part of parts)if(["year","month","day","hour","minute","second"].includes(part.type))out[part.type]=Number(part.value);guess+=target-Date.UTC(out.year,out.month-1,out.day,out.hour,out.minute,out.second||0)}return guess}
async function section(name,run,errors){try{return await run()}catch(error){errors[name]={status:500,section:name};console.warn("[admin/dashboard] section failed",name,String(error?.message||error).slice(0,120));return null}}
async function handle(request,env){
 if(request.method!=="GET")return fail("Method not allowed",405);
 if(!env?.DB)return fail("Service unavailable",503);
 const auth=await requireAdmin(request,env);if(auth.response)return auth.response;
 const current=now();let zone=String(auth.user.timezone||"UTC");try{new Intl.DateTimeFormat("en",{timeZone:zone}).format(current)}catch{zone="UTC"}const today=localStart(dateKey(current,zone),zone),week=current-7*86400000,chartStart=localStart(dateKey(current-6*86400000,zone),zone),errors={};
 const [users,chart,countries,plans,activity,news]=await Promise.all([
  section("counts",async()=>{const row=await env.DB.prepare("SELECT COUNT(*) AS total,SUM(CASE WHEN created_at>=? THEN 1 ELSE 0 END) AS today,SUM(CASE WHEN created_at>=? THEN 1 ELSE 0 END) AS week,SUM(CASE WHEN last_seen_at>=? THEN 1 ELSE 0 END) AS active_now,SUM(CASE WHEN last_seen_at>=? THEN 1 ELSE 0 END) AS active_today FROM users").bind(today,week,current-300000,today).first();return {total:Number(row?.total||0),today:Number(row?.today||0),week:Number(row?.week||0),active_now:Number(row?.active_now||0),active_today:Number(row?.active_today||0)}},errors),
  section("chart",async()=>{const rows=await env.DB.prepare("SELECT created_at FROM users WHERE created_at>=?").bind(chartStart).all(),counts={};for(const row of rows.results||[]){const key=dateKey(Number(row.created_at||0),zone);counts[key]=(counts[key]||0)+1}const by_day=[];for(let i=6;i>=0;i--){const key=dateKey(current-i*86400000,zone);by_day.push({day:key,count:Number(counts[key]||0)})}return {by_day}},errors),
  section("countries",async()=>{const rows=await env.DB.prepare("SELECT COALESCE(NULLIF(trim(country),''),'unknown') AS country,COUNT(*) AS count FROM users GROUP BY COALESCE(NULLIF(trim(country),''),'unknown') ORDER BY count DESC").all();return (rows.results||[]).map(row=>({country:String(row.country||"unknown"),count:Number(row.count||0)}))},errors),
  section("plans",async()=>{const rows=await env.DB.prepare("SELECT COALESCE(plan,'free') AS plan,COUNT(*) AS count FROM users GROUP BY COALESCE(plan,'free')").all(),out={free:0,pro:0,other:0};for(const row of rows.results||[]){const key=["free","pro"].includes(String(row.plan))?String(row.plan):"other";out[key]+=Number(row.count||0)}return out},errors),
  section("activity",async()=>{const row=await env.DB.prepare("SELECT (SELECT COUNT(*) FROM financial_transactions WHERE kind='income' AND deleted_at IS NULL) AS income,(SELECT COUNT(*) FROM financial_transactions WHERE kind='expense' AND deleted_at IS NULL) AS expense,(SELECT COUNT(*) FROM financial_transfers WHERE deleted_at IS NULL) AS transfers,(SELECT COUNT(*) FROM goals WHERE deleted_at IS NULL) AS goals,(SELECT COUNT(*) FROM financial_reminders) AS reminders").first();return {transactions:{income:{total:Number(row?.income||0)},expense:{total:Number(row?.expense||0)},transfer:{total:Number(row?.transfers||0)}},goals:{total:Number(row?.goals||0)},reminders:{total:Number(row?.reminders||0)}}},errors),
  section("news",async()=>{const row=await env.DB.prepare("SELECT COUNT(*) AS published FROM app_news WHERE is_published=1").first();return {published:Number(row?.published||0)}},errors)
 ]);
 return json({users,chart,countries,plans,activity,news,errors});
}
export async function onRequest({request,env}){try{return await handle(request,env)}catch(error){console.error("[admin/dashboard]",String(error?.message||error).slice(0,160));return json({error:"Admin dashboard service unavailable",section:"dashboard"},500)}}
