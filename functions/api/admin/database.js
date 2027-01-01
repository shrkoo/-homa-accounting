import { requireFounderAdmin } from "../_shared/admin-auth.js";

const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
const DATABASE_LIMIT_BYTES=500*1024*1024;
const MAX_TABLES=60;
const CACHE_TTL_MS=60_000;
let cachedResult=null,cachedAt=0;

function quoteIdentifier(value){return '"'+String(value).replace(/"/g,'""')+'"'}
function firstValue(result,key){if(result&&typeof result==="object"&&Object.prototype.hasOwnProperty.call(result,key))return result[key];const row=result?.results?.[0];return row?.[key]??null}

async function readDatabase(env){
 const safePragma=async sql=>{try{return await env.DB.prepare(sql).first()}catch(error){return {__error:String(error?.message||"PRAGMA unavailable").slice(0,160)}}};
 const [pageCountResult,pageSizeResult,tableResult,tableCountResult]=await Promise.all([
  safePragma("PRAGMA page_count"),
  safePragma("PRAGMA page_size"),
  env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name LIMIT 61").all(),
  env.DB.prepare("SELECT COUNT(*) AS count FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").first()
 ]);
 const allNames=(tableResult?.results||[]).map(row=>String(row.name||"")).filter(Boolean);
 const truncated=allNames.length>MAX_TABLES;
 const names=allNames.slice(0,MAX_TABLES);
 const infoResults=await Promise.all(names.map(async name=>{
  try{const result=await env.DB.prepare("PRAGMA table_info("+quoteIdentifier(name)+")").all();return {name,columns:(result.results||[]).map(row=>({name:String(row.name||""),type:String(row.type||"")}))}}
  catch(error){return {name,columns:[],columns_error:String(error?.message||"Column metadata unavailable").slice(0,160)}}
 }));
 const infoByName=new Map(infoResults.map(item=>[item.name,item]));
 const statements=names.map(name=>{
  const columns=infoByName.get(name)?.columns||[];
  const created=columns.some(col=>col.name==="created_at"),updated=columns.some(col=>col.name==="updated_at");
  let newest="NULL";
  if(created&&updated)newest='(SELECT MAX(COALESCE("created_at","updated_at")) FROM '+quoteIdentifier(name)+')';
  else if(created)newest='(SELECT MAX("created_at") FROM '+quoteIdentifier(name)+')';
  else if(updated)newest='(SELECT MAX("updated_at") FROM '+quoteIdentifier(name)+')';
  return env.DB.prepare("SELECT COUNT(*) AS row_count, "+newest+" AS newest_at FROM "+quoteIdentifier(name));
 });
 const countResults=statements.length?await env.DB.batch(statements):[];
 let totalRows=0;
 const tables=names.map((name,index)=>{
  const result=countResults[index],row=result?.results?.[0]||{};
  const rawCount=Number(row.row_count);
  const count=Number.isFinite(rawCount)&&rawCount>=0?rawCount:null;
  if(count!==null)totalRows+=count;
  const info=infoByName.get(name)||{columns:[],columns_error:"Column metadata unavailable"};
  return {name,row_count:count,newest_at:row.newest_at??null,columns:info.columns,columns_error:info.columns_error||null};
 }).sort((a,b)=>(b.row_count??-1)-(a.row_count??-1)||a.name.localeCompare(b.name));
 const pageCountRaw=firstValue(pageCountResult,"page_count"),pageSizeRaw=firstValue(pageSizeResult,"page_size");
 const pageCount=Number(pageCountRaw),pageSize=Number(pageSizeRaw);
 const sizeAvailable=pageCountRaw!==null&&pageCountRaw!==undefined&&pageSizeRaw!==null&&pageSizeRaw!==undefined&&Number.isFinite(pageCount)&&pageCount>=0&&Number.isFinite(pageSize)&&pageSize>0;
 return {
  database_size:sizeAvailable?{available:true,bytes:pageCount*pageSize,page_count:pageCount,page_size:pageSize,limit_bytes:DATABASE_LIMIT_BYTES}:{available:false,reason:pageCountResult?.__error||pageSizeResult?.__error||"PRAGMA page_count or page_size could not be read."},
  table_count:Number(firstValue(tableCountResult,"count")??allNames.length),total_rows:totalRows,biggest_table:tables[0]?.name||null,empty_tables:tables.filter(item=>item.row_count===0).length,
  tables,truncated,table_limit:MAX_TABLES,updated_at:Date.now()
 };
}

export async function onRequest({request,env}){
 const auth=await requireFounderAdmin(request,env);if(auth.response)return auth.response;
 if(request.method!=="GET")return json({error:"Method not allowed"},405);
 if(!env?.DB)return json({error:"Database binding unavailable"},503);
 const now=Date.now(),forceRefresh=new URL(request.url).searchParams.get("refresh")==="1";
 if(!forceRefresh&&cachedResult&&now-cachedAt<CACHE_TTL_MS)return json({...cachedResult,cached:true,updated_at:cachedAt});
 let timeoutId=null;
 try{
  const timeout=new Promise((_,reject)=>{timeoutId=setTimeout(()=>reject(new Error("DATABASE_METADATA_TIMEOUT")),8000)});
  const result=await Promise.race([readDatabase(env),timeout]);
  clearTimeout(timeoutId);cachedResult=result;cachedAt=Date.now();
  return json({...result,cached:false,updated_at:cachedAt});
 }catch(error){
  if(timeoutId!==null)clearTimeout(timeoutId);
  const timedOut=String(error?.message||error)==="DATABASE_METADATA_TIMEOUT";
  console.warn("[admin/database] metadata read failed",String(error?.message||error).slice(0,160));
  return json({error:timedOut?"Database metadata query timed out after 8 seconds":"Database metadata could not be read.",reason:String(error?.message||"Unavailable").slice(0,180)},timedOut?504:503);
 }
}
