import { requireFounderAdmin } from "../_shared/admin-auth.js";
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
const now=()=>Date.now();
function dateKey(ts,zone){const parts=new Intl.DateTimeFormat("en-CA",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date(ts)),out={};for(const part of parts)if(["year","month","day"].includes(part.type))out[part.type]=part.value;return out.year+"-"+out.month+"-"+out.day}
function localStart(key,zone){const [year,month,day]=key.split("-").map(Number),target=Date.UTC(year,month-1,day);let guess=target;for(let i=0;i<3;i++){const parts=new Intl.DateTimeFormat("en-CA",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).formatToParts(new Date(guess)),out={};for(const part of parts)if(["year","month","day","hour","minute","second"].includes(part.type))out[part.type]=Number(part.value);guess+=target-Date.UTC(out.year,out.month-1,out.day,out.hour,out.minute,out.second||0)}return guess}
async function section(name,run,errors){try{return await run()}catch(error){errors[name]=String(error?.message||"Query unavailable").slice(0,160);console.warn("[admin/statistics] unavailable",name,errors[name]);return null}}
const countRow=async(db,sql,...values)=>{const row=await db.prepare(sql).bind(...values).first();return {count:Number(row?.count||0),users:Number(row?.users||0)}};
async function handle(request,env){
 const auth=await requireFounderAdmin(request,env);if(auth.response)return auth.response;
 if(request.method!=="GET")return json({error:"Method not allowed"},405);
 if(!env?.DB)return json({error:"Service unavailable"},503);
 const current=now();let zone=String(auth.user.timezone||"UTC");try{new Intl.DateTimeFormat("en",{timeZone:zone}).format(current)}catch{zone="UTC"}
 const today=localStart(dateKey(current,zone),zone),week=current-7*86400000,month=current-30*86400000,errors={};
 const [summary,countries,languages,plans,signup,usersByDay,features,active,platform]=await Promise.all([
  section("summary",async()=>{const r=await env.DB.prepare("SELECT COUNT(*) AS total,SUM(CASE WHEN created_at>=? THEN 1 ELSE 0 END) AS today,SUM(CASE WHEN created_at>=? THEN 1 ELSE 0 END) AS last7,SUM(CASE WHEN created_at>=? THEN 1 ELSE 0 END) AS last30,SUM(CASE WHEN last_seen_at>=? THEN 1 ELSE 0 END) AS active7,SUM(CASE WHEN last_seen_at>=? THEN 1 ELSE 0 END) AS active30,SUM(CASE WHEN last_seen_at IS NULL OR last_seen_at<? THEN 1 ELSE 0 END) AS inactive30,SUM(CASE WHEN verified=0 THEN 1 ELSE 0 END) AS unverified,SUM(CASE WHEN verified=1 THEN 1 ELSE 0 END) AS verified,SUM(CASE WHEN status='blocked' THEN 1 ELSE 0 END) AS blocked,SUM(CASE WHEN plan='pro' THEN 1 ELSE 0 END) AS pro,SUM(CASE WHEN plan='free' OR plan IS NULL THEN 1 ELSE 0 END) AS free FROM users").bind(today,week,month,week,month,month).first();return Object.fromEntries(["total","today","last7","last30","active7","active30","inactive30","unverified","verified","blocked","pro","free"].map(k=>[k,Number(r?.[k]||0)]))},errors),
  section("countries",async()=>{const r=await env.DB.prepare("SELECT COALESCE(NULLIF(trim(country),''),'unknown') AS label,COUNT(*) AS count FROM users GROUP BY COALESCE(NULLIF(trim(country),''),'unknown') ORDER BY count DESC").all();return r.results||[]},errors),
  section("languages",async()=>{const r=await env.DB.prepare("SELECT COALESCE(NULLIF(lower(trim(language)),''),'unknown') AS label,COUNT(*) AS count FROM users GROUP BY COALESCE(NULLIF(lower(trim(language)),''),'unknown') ORDER BY count DESC").all();return r.results||[]},errors),
  section("plans",async()=>{const r=await env.DB.prepare("SELECT COALESCE(NULLIF(plan,''),'free') AS label,COUNT(*) AS count FROM users GROUP BY COALESCE(NULLIF(plan,''),'free') ORDER BY count DESC").all();return r.results||[]},errors),
  section("signup",async()=>{const r=await env.DB.prepare("SELECT COALESCE(NULLIF(auth_provider,''),'email') AS label,COUNT(*) AS count FROM users GROUP BY COALESCE(NULLIF(auth_provider,''),'email') ORDER BY count DESC").all();return r.results||[]},errors),
  section("newUsers",async()=>{const start=localStart(dateKey(current-29*86400000,zone),zone),r=await env.DB.prepare("SELECT created_at FROM users WHERE created_at>=?").bind(start).all(),counts={};for(const row of r.results||[]){const key=dateKey(Number(row.created_at||0),zone);counts[key]=(counts[key]||0)+1}const total=Number((await env.DB.prepare("SELECT COUNT(*) AS count FROM users WHERE created_at<?").bind(start).first())?.count||0),days=[];let cumulative=total;for(let i=29;i>=0;i--){const key=dateKey(current-i*86400000,zone),count=Number(counts[key]||0);cumulative+=count;days.push({day:key,count,cumulative})}return days},errors),
  section("features",async()=>{const specs=[
   ["manualIncome","SELECT COUNT(*) AS count,COUNT(DISTINCT user_id) AS users FROM financial_transactions WHERE source='manual' AND kind='income' AND deleted_at IS NULL"],
   ["manualExpense","SELECT COUNT(*) AS count,COUNT(DISTINCT user_id) AS users FROM financial_transactions WHERE source='manual' AND kind='expense' AND deleted_at IS NULL"],
   ["transfers","SELECT COUNT(*) AS count,COUNT(DISTINCT user_id) AS users FROM financial_transfers WHERE deleted_at IS NULL"],
   ["accounts","SELECT COUNT(*) AS count,COUNT(DISTINCT user_id) AS users FROM financial_accounts WHERE archived_at IS NULL"],
   ["cheques","SELECT COUNT(*) AS count,COUNT(DISTINCT user_id) AS users FROM financial_checks WHERE deleted_at IS NULL"],
   ["budgets","SELECT COUNT(*) AS count,COUNT(DISTINCT user_id) AS users FROM financial_settings WHERE budgets_json IS NOT NULL AND trim(budgets_json) NOT IN ('','{}','[]')"],
   ["goals","SELECT COUNT(*) AS count,COUNT(DISTINCT user_id) AS users FROM goals WHERE deleted_at IS NULL"],
   ["reminders","SELECT COUNT(*) AS count,COUNT(DISTINCT user_id) AS users FROM financial_reminders"],
   ["notificationsEnabled","SELECT COUNT(*) AS count,COUNT(DISTINCT user_id) AS users FROM notification_preferences WHERE enabled=1"],
   ["pinEnabled","SELECT COUNT(*) AS count,COUNT(DISTINCT user_id) AS users FROM user_security WHERE method='pin'"],
   ["googleCalendar","SELECT COUNT(*) AS count,COUNT(DISTINCT user_id) AS users FROM google_calendar_connections"]
  ];const out={};await Promise.all(specs.map(async([key,sql])=>{out[key]=await section("feature_"+key,()=>countRow(env.DB,sql),errors)}));out.assistantChats=null;out.assistantChatsReason="No assistant conversation/history table exists in the current D1 schema.";return out},errors),
  section("activeDaily",async()=>{throw new Error("Historical daily active users cannot be reconstructed: users.last_seen_at stores only each user's latest activity timestamp; no per-day user activity event table exists.")},errors),
  section("platform",async()=>{throw new Error("No platform/device column exists on users. push_subscriptions.user_agent only covers subscribed devices and is not a complete user-platform record.")},errors)
 ]);
 return json({summary,countries,languages,plans,signup,newUsers:usersByDay,features,activeDaily:active,platform,errors,updatedAt:current,timezone:zone});
}
export async function onRequest({request,env}){try{return await handle(request,env)}catch(error){console.error("[admin/statistics]",String(error?.message||error).slice(0,160));return json({error:"Admin statistics unavailable"},500)}}
