import { requireFounderAdmin } from "../_shared/admin-auth.js";

const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
const DATABASE_LIMIT_BYTES=500*1024*1024,MAX_TABLES=60,SECTION_TIMEOUT_MS=10_000,CACHE_TTL_MS=60_000;
const sectionCache=new Map();
const quoteIdentifier=value=>'"'+String(value).replace(/"/g,'""')+'"';
const firstValue=(result,key)=>result&&Object.prototype.hasOwnProperty.call(result,key)?result[key]:result?.results?.[0]?.[key]??null;
function errorInfo(error){const message=String(error?.message||error||"Database query failed").slice(0,180),code=/SQLITE_AUTH/i.test(message)?"SQLITE_AUTH":/no such table/i.test(message)?"NO_SUCH_TABLE":/no such column/i.test(message)?"NO_SUCH_COLUMN":/timeout/i.test(message)?"TIMEOUT":"DB_QUERY_FAILED";return {error_code:code,reason:message}}
async function timedSection(name,work){const started=Date.now();let timer;try{const data=await Promise.race([work(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error("SECTION_TIMEOUT_"+name)),SECTION_TIMEOUT_MS)})]);return {status:Date.now()-started>2500?"slow":"ok",duration_ms:Date.now()-started,data}}catch(error){const info=errorInfo(error),timeout=info.error_code==="TIMEOUT";return {status:"error",duration_ms:Date.now()-started,error_code:timeout?"TIMEOUT":info.error_code,reason:timeout?"Section timed out after 10 seconds":info.reason}}finally{if(timer)clearTimeout(timer)}}
async function runCached(name,refresh,work){const cached=sectionCache.get(name);if(!refresh&&cached&&Date.now()-cached.at<CACHE_TTL_MS)return {...cached.value,cached:true};const value=await timedSection(name,work);sectionCache.set(name,{at:Date.now(),value});return value}
async function safeFirst(db,sql,params=[]){let query=db.prepare(sql);if(params.length)query=query.bind(...params);let timer;try{return await Promise.race([query.first(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error("QUERY_TIMEOUT")),8000)})])}finally{if(timer)clearTimeout(timer)}}
async function safeAll(db,sql,params=[]){let query=db.prepare(sql);if(params.length)query=query.bind(...params);let timer;try{return await Promise.race([query.all(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error("QUERY_TIMEOUT")),8000)})])}finally{if(timer)clearTimeout(timer)}}
async function readDatabaseSize(db){let pragmaError=null;try{const [pages,size]=await Promise.all([safeFirst(db,"PRAGMA page_count"),safeFirst(db,"PRAGMA page_size")]),pageCount=Number(firstValue(pages,"page_count")),pageSize=Number(firstValue(size,"page_size"));if(Number.isFinite(pageCount)&&pageCount>=0&&Number.isFinite(pageSize)&&pageSize>0)return {available:true,bytes:pageCount*pageSize,page_count:pageCount,page_size:pageSize,limit_bytes:DATABASE_LIMIT_BYTES}}catch(error){pragmaError=error}try{const result=await safeAll(db,"SELECT 1 AS ok"),bytes=Number(result?.meta?.size_after);if(Number.isFinite(bytes)&&bytes>0)return {available:true,bytes,limit_bytes:DATABASE_LIMIT_BYTES,source:"D1 query metadata",note:pragmaError?errorInfo(pragmaError).reason:null}}catch(error){if(!pragmaError)pragmaError=error}return {available:false,...errorInfo(pragmaError||new Error("Database size metadata is unavailable"))}}
async function databaseHealth(db,receipt=false){const start=Date.now();try{await safeFirst(db,"SELECT 1 AS ok");if(receipt)await safeFirst(db,"SELECT COUNT(*) AS count FROM receipt_images");const duration=Date.now()-start;return {status:duration>2500?"slow":"ok",duration_ms:duration}}catch(error){return {status:"error",duration_ms:Date.now()-start,...errorInfo(error)}}}
async function readOverview(env){
 const definitions={
  users:"SELECT COUNT(*) AS count FROM users",
  accounts:"SELECT COUNT(*) AS count FROM financial_accounts WHERE archived_at IS NULL",
  transactions:"SELECT COUNT(*) AS count FROM financial_transactions WHERE deleted_at IS NULL",
  transfers:"SELECT COUNT(*) AS count FROM financial_transfers WHERE deleted_at IS NULL",
  income:"SELECT COUNT(*) AS count FROM financial_transactions WHERE kind='income' AND deleted_at IS NULL",
  expenses:"SELECT COUNT(*) AS count FROM financial_transactions WHERE kind='expense' AND deleted_at IS NULL",
  goals:"SELECT COUNT(*) AS count FROM goals WHERE deleted_at IS NULL",
  reminders:"SELECT COUNT(*) AS count FROM financial_reminders",
  cheques:"SELECT COUNT(*) AS count FROM financial_checks WHERE doc_type IS NULL OR doc_type='check'",
  promissory_notes:"SELECT (SELECT COUNT(*) FROM financial_promissory_notes)+(SELECT COUNT(*) FROM financial_checks WHERE doc_type='promissory') AS count",
  budgets:"SELECT COUNT(*) AS count FROM financial_settings WHERE budgets_json IS NOT NULL AND budgets_json NOT IN ('','{}')",
  push_subscriptions:"SELECT COUNT(*) AS count FROM push_subscriptions",
  notifications:"SELECT COUNT(*) AS count FROM user_notifications"
 };
 const countEntries=await Promise.all(Object.entries(definitions).map(async([key,sql])=>{try{const row=await safeFirst(env.DB,sql);return [key,{value:Number(row?.count||0),status:"ok"}]}catch(error){return [key,{value:null,status:"error",...errorInfo(error)}]}}));
 const [databaseSize,dbHealth,receiptsHealth,lastWrite,receiptLastWrite]=await Promise.all([
  readDatabaseSize(env.DB),
  databaseHealth(env.DB),
  env.RECEIPTS_DB?databaseHealth(env.RECEIPTS_DB,true):Promise.resolve({status:"error",error_code:"BINDING_UNAVAILABLE",reason:"RECEIPTS_DB binding is unavailable"}),
  (async()=>{try{const row=await safeFirst(env.DB,"SELECT MAX(value) AS last_write_at FROM (SELECT MAX(updated_at) AS value FROM users UNION ALL SELECT MAX(updated_at) FROM financial_accounts UNION ALL SELECT MAX(updated_at) FROM financial_transactions UNION ALL SELECT MAX(updated_at) FROM financial_transfers UNION ALL SELECT MAX(updated_at) FROM goals UNION ALL SELECT MAX(updated_at) FROM financial_reminders UNION ALL SELECT MAX(created_at) FROM user_notifications UNION ALL SELECT MAX(updated_at) FROM push_subscriptions UNION ALL SELECT MAX(updated_at) FROM financial_checks UNION ALL SELECT MAX(updated_at) FROM financial_promissory_notes)");return row?.last_write_at??null}catch{return null}})(),
  (async()=>{if(!env.RECEIPTS_DB)return null;try{const row=await safeFirst(env.RECEIPTS_DB,"SELECT MAX(created_at) AS last_write_at FROM receipt_images");return row?.last_write_at??null}catch{return null}})()
 ]);
 const lastWriteValues=[lastWrite,receiptLastWrite].map(Number).filter(Number.isFinite);
 return {counts:Object.fromEntries(countEntries),database_size:databaseSize,last_write_at:lastWriteValues.length?Math.max(...lastWriteValues):null,health:{DB:dbHealth,RECEIPTS_DB:receiptsHealth}};
}
async function readTableInfo(db,name){const result=await safeAll(db,"PRAGMA table_info("+quoteIdentifier(name)+")");return (result.results||[]).map(row=>({name:String(row.name||""),type:String(row.type||"")}))}
async function readOneTable(db,name){try{const columns=await readTableInfo(db,name),hasCreated=columns.some(col=>col.name==="created_at"),hasUpdated=columns.some(col=>col.name==="updated_at");let newest="NULL";if(hasCreated&&hasUpdated)newest='MAX(COALESCE("updated_at","created_at"))';else if(hasCreated)newest='MAX("created_at")';else if(hasUpdated)newest='MAX("updated_at")';const row=await safeFirst(db,"SELECT COUNT(*) AS row_count, "+newest+" AS newest_at FROM "+quoteIdentifier(name));return {name,row_count:Number(row?.row_count??0),newest_at:row?.newest_at??null,columns}}catch(error){return {name,row_count:null,newest_at:null,columns:[],status:"error",...errorInfo(error)}}}
async function readTables(env){const listing=await safeAll(env.DB,"SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name LIMIT 200"),names=(listing.results||[]).map(row=>String(row.name||"")).filter(name=>name&&!name.startsWith("_cf_")),truncated=names.length>MAX_TABLES,selected=names.slice(0,MAX_TABLES),items=await Promise.all(selected.map(name=>readOneTable(env.DB,name)));items.sort((a,b)=>a.name.localeCompare(b.name));const valid=items.filter(item=>item.row_count!==null),totalRows=valid.reduce((sum,item)=>sum+item.row_count,0),failed=items.filter(item=>item.status==="error").length;return {table_count:names.length,total_rows:valid.length?totalRows:null,biggest_table:[...valid].sort((a,b)=>b.row_count-a.row_count)[0]?.name||null,empty_tables:valid.filter(item=>item.row_count===0).length,truncated,items,failed_tables:failed}}
function maskEmail(value){const email=String(value||"").trim(),at=email.lastIndexOf("@");if(at<1)return "";const local=email.slice(0,at),domain=email.slice(at+1);return (local.slice(0,Math.min(2,local.length))+"***@"+domain).slice(0,120)}
async function recentRows(db,table,selectSql){try{const result=await safeAll(db,selectSql);return {status:"ok",items:(result.results||[]).map(row=>({id:String(row.id||"").slice(0,8),created_at:row.created_at??null,updated_at:row.updated_at??row.created_at??null,creator:maskEmail(row.creator_email),source:row.source==null?null:String(row.source),status:row.status==null?null:String(row.status)}))}}catch(error){return {status:"error",items:[],...errorInfo(error)}}}
async function readRecent(env){
 const queries={
  users:"SELECT u.id,u.created_at,u.created_at AS updated_at,u.email AS creator_email,u.auth_provider AS source,u.status AS status FROM users u ORDER BY u.created_at DESC LIMIT 10",
  transactions:"SELECT t.id,t.created_at,t.updated_at,u.email AS creator_email,t.source AS source,t.kind AS status FROM financial_transactions t LEFT JOIN users u ON u.id=t.user_id ORDER BY t.created_at DESC LIMIT 10",
  transfers:"SELECT t.id,t.created_at,t.updated_at,u.email AS creator_email,NULL AS source,NULL AS status FROM financial_transfers t LEFT JOIN users u ON u.id=t.user_id ORDER BY t.created_at DESC LIMIT 10",
  reminders:"SELECT r.id,r.created_at,r.updated_at,u.email AS creator_email,NULL AS source,r.status AS status FROM financial_reminders r LEFT JOIN users u ON u.id=r.user_id ORDER BY r.created_at DESC LIMIT 10",
  notifications:"SELECT n.id,n.created_at,n.created_at AS updated_at,u.email AS creator_email,n.related_type AS source,CASE WHEN n.read_at IS NULL THEN 'unread' ELSE 'read' END AS status FROM user_notifications n LEFT JOIN users u ON u.id=n.user_id ORDER BY n.created_at DESC LIMIT 10"
 };
 const entries=await Promise.all(Object.entries(queries).map(async([name,sql])=>[name,await recentRows(env.DB,name,sql)]));return Object.fromEntries(entries)
}
export async function onRequest({request,env}){
 const auth=await requireFounderAdmin(request,env);if(auth.response)return auth.response;
 if(request.method!=="GET")return json({error:"Method not allowed"},405);
 if(!env?.DB)return json({error:"Database binding unavailable",error_code:"DB_BINDING_UNAVAILABLE"},503);
 const url=new URL(request.url),requested=url.searchParams.get("section")||"all",refresh=url.searchParams.get("refresh")==="1";
 if(!["all","overview","tables","recent"].includes(requested))return json({error:"Unknown database section"},400);
 try{await env.DB.prepare("INSERT INTO admin_audit_log(id,admin_user_id,target_user_id,action,details,created_at) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(),auth.user.id,auth.user.id,"view_database",JSON.stringify({resource:"database",section:requested}),Date.now()).run()}catch(error){console.warn("[admin/database] view audit unavailable",String(error?.message||error).slice(0,120))}
 const names=requested==="all"?["overview","tables","recent"]:[requested],pairs=await Promise.all(names.map(async name=>[name,await runCached(name,refresh,()=>name==="overview"?readOverview(env):name==="tables"?readTables(env):readRecent(env))]));
 return json({updated_at:Date.now(),sections:Object.fromEntries(pairs)});
}
