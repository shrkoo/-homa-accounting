import { ACCOUNT_BALANCE_SQL } from "./ledger.mjs";
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"}});
const fail=(message,status=400,code="FINANCE_INVALID")=>json({error:message,code},status);
const enc=s=>new TextEncoder().encode(s);
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");
const sha=async s=>hex(await crypto.subtle.digest("SHA-256",enc(s)));
const cookie=(req,name)=>((req.headers.get("Cookie")||"").split("; ").find(x=>x.startsWith(name+"="))||"").split("=").slice(1).join("=");
const now=()=>Date.now();
const isoDate=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s+"T00:00:00Z"))&&new Date(s+"T00:00:00Z").toISOString().slice(0,10)===s;
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const text=(v,max)=>typeof v==="string"&&v.trim().length>0&&v.trim().length<=max;
const currencyExponent=code=>{try{if(!/^[A-Z]{3}$/.test(code))return null;return new Intl.NumberFormat("en",{style:"currency",currency:code}).resolvedOptions().maximumFractionDigits}catch{return null}};
const defaults=[
 ["salary","income","حقوق و دستمزد","Salary","مووچە","الراتب","Maaş","Salario","Salaire","Gehalt"],
 ["business","income","درآمد کسب‌وکار","Business income","داهاتی بازرگانی","دخل الأعمال","İşletme geliri","Ingresos del negocio","Revenus d’entreprise","Geschäftseinnahmen"],
 ["gift","income","هدیه","Gift","دیاری","هدية","Hediye","Regalo","Cadeau","Geschenk"],
 ["other_income","income","سایر درآمدها","Other income","داهاتی تر","دخل آخر","Diğer gelir","Otros ingresos","Autres revenus","Sonstige Einnahmen"],
 ["food","expense","خوراک و مواد غذایی","Food & groceries","خواردن و پێداویستی","الطعام والبقالة","Yiyecek ve market","Alimentación y supermercado","Alimentation et courses","Lebensmittel"],
 ["housing","expense","مسکن","Housing","نیشتەجێبوون","السكن","Konut","Vivienda","Logement","Wohnen"],
 ["transport","expense","حمل‌ونقل","Transport","گواستنەوە","النقل","Ulaşım","Transporte","Transport","Verkehr"],
 ["health","expense","سلامت و درمان","Health","تەندروستی","الصحة","Sağlık","Salud","Santé","Gesundheit"],
 ["shopping","expense","خرید","Shopping","کڕین","التسوق","Alışveriş","Compras","Achats","Einkaufen"],
 ["bills","expense","قبوض و خدمات","Bills & utilities","پسولە و خزمەتگوزاری","الفواتير والخدمات","Faturalar ve hizmetler","Facturas y servicios","Factures et services","Rechnungen und Versorger"],
 ["education","expense","آموزش","Education","خوێندن","التعليم","Eğitim","Educación","Éducation","Bildung"],
 ["other_expense","expense","سایر هزینه‌ها","Other expenses","خەرجی تر","مصروفات أخرى","Diğer giderler","Otros gastos","Autres dépenses","Sonstige Ausgaben"]
];
async function currentUser(req,env){
 const raw=cookie(req,"homa_session");if(!raw)return null;
 return env.DB.prepare("SELECT u.id,u.country,u.currency,u.currency_unit,u.language,u.calendar,u.week_start FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?").bind(await sha(raw),now()).first();
}

const utf8=s=>new TextEncoder().encode(s);
const hexBytes=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");
const hmac=async(key,data)=>new Uint8Array(await crypto.subtle.sign("HMAC",await crypto.subtle.importKey("raw",key,{name:"HMAC",hash:"SHA-256"},false,["sign"]),typeof data==="string"?utf8(data):data));
const awsEncode=s=>encodeURIComponent(s).replace(/[!'()*]/g,c=>"%"+c.charCodeAt(0).toString(16).toUpperCase());
async function yeapRequest(env,method,key,body,mime){
 const endpoint=String(env.YEAP_S3_ENDPOINT||"").replace(/\/+$/,""),bucket=String(env.YEAP_S3_BUCKET||""),region=String(env.YEAP_S3_REGION||"slc1"),access=String(env.YEAP_S3_ACCESS_KEY_ID||""),secret=String(env.YEAP_S3_SECRET_ACCESS_KEY||"");
 if(!endpoint||!bucket||!access||!secret)throw new Error("RECEIPT_STORAGE_UNAVAILABLE");
 const objectPath="/"+awsEncode(bucket)+"/"+key.split("/").map(awsEncode).join("/"),url=new URL(new URL(endpoint).origin+objectPath),payloadHash=hexBytes(await crypto.subtle.digest("SHA-256",body||new Uint8Array())),date=new Date().toISOString().replace(/[:-]|\.\d{3}/g,""),day=date.slice(0,8);
 const headers={"x-amz-content-sha256":payloadHash,"x-amz-date":date};
 if(mime)headers["content-type"]=mime;
 if(method==="PUT")headers["cache-control"]="private, no-store";
 const names=[...Object.keys(headers),"host"].sort(),canonicalHeaders=names.map(n=>n+":"+(n==="host"?url.host:String(headers[n]).trim())+"\n").join(""),signedHeaders=names.join(";"),canonicalRequest=[method,url.pathname,"",canonicalHeaders,signedHeaders,payloadHash].join("\n"),scope=day+"/"+region+"/s3/aws4_request",toSign=["AWS4-HMAC-SHA256",date,scope,hexBytes(await crypto.subtle.digest("SHA-256",utf8(canonicalRequest)))].join("\n");
 const kDate=await hmac(utf8("AWS4"+secret),day),kRegion=await hmac(kDate,region),kService=await hmac(kRegion,"s3"),kSigning=await hmac(kService,"aws4_request"),signature=hexBytes(await hmac(kSigning,toSign));
 headers.authorization="AWS4-HMAC-SHA256 Credential="+access+"/"+scope+", SignedHeaders="+signedHeaders+", Signature="+signature;
 const response=await fetch(url.toString(),{method,headers,body:method==="PUT"?body:undefined,redirect:"error"});
 if(method==="GET"&&response.status===404)return null;
 if(!response.ok)throw new Error("YEAP_S3_"+method+"_HTTP_"+response.status);
 return method==="GET"?{body:response.body}:true;
}
async function putReceipt(env,key,bytes,options){if(env.YEAP_S3_ENDPOINT)return yeapRequest(env,"PUT",key,bytes,options?.httpMetadata?.contentType);if(env.RECEIPTS)return env.RECEIPTS.put(key,bytes,options);throw new Error("RECEIPT_STORAGE_UNAVAILABLE")}
async function getReceipt(env,key){if(env.YEAP_S3_ENDPOINT)return yeapRequest(env,"GET",key);if(env.RECEIPTS)return env.RECEIPTS.get(key);throw new Error("RECEIPT_STORAGE_UNAVAILABLE")}
async function deleteReceipt(env,key){if(env.YEAP_S3_ENDPOINT)return yeapRequest(env,"DELETE",key);if(env.RECEIPTS)return env.RECEIPTS.delete(key);throw new Error("RECEIPT_STORAGE_UNAVAILABLE")}

async function account(env,userId,id,includeArchived=false){
 return env.DB.prepare("SELECT * FROM financial_accounts WHERE id=? AND user_id=? "+(includeArchived?"":"AND archived_at IS NULL")).bind(id,userId).first();
}
async function category(env,userId,id){
 return env.DB.prepare("SELECT * FROM financial_categories WHERE id=? AND user_id=? AND archived_at IS NULL").bind(id,userId).first();
}
function pageParams(url){const limit=Math.min(100,Math.max(1,Number(url.searchParams.get("limit"))||25));const offset=Math.max(0,Math.min(100000,Number(url.searchParams.get("offset"))||0));return {limit,offset};}
async function rows(env,sql,params){const r=await env.DB.prepare(sql).bind(...params).all();return r.results||[];}
const notificationCopy=(language,kind)=>{const maps={fa:{title:"تراکنش جدید",body:kind==="income"?"درآمد جدید ثبت شد.":kind==="transfer"?"انتقال بین حساب‌ها ثبت شد.":"هزینه جدید ثبت شد."},en:{title:"New transaction",body:kind==="income"?"A new income was recorded.":kind==="transfer"?"An account transfer was recorded.":"A new expense was recorded."},ckb:{title:"مامەڵەی نوێ",body:kind==="income"?"داهاتی نوێ تۆمار کرا.":kind==="transfer"?"گواستنەوەی نێوان هەژمارەکان تۆمار کرا.":"خەرجی نوێ تۆمار کرا."},ar:{title:"معاملة جديدة",body:kind==="income"?"تم تسجيل دخل جديد.":kind==="transfer"?"تم تسجيل تحويل بين الحسابات.":"تم تسجيل مصروف جديد."},tr:{title:"Yeni işlem",body:kind==="income"?"Yeni gelir kaydedildi.":kind==="transfer"?"Hesaplar arası transfer kaydedildi.":"Yeni gider kaydedildi."},es:{title:"Nueva transacción",body:kind==="income"?"Se registró un nuevo ingreso.":kind==="transfer"?"Se registró una transferencia.":"Se registró un nuevo gasto."},fr:{title:"Nouvelle transaction",body:kind==="income"?"Un nouveau revenu a été enregistré.":kind==="transfer"?"Un transfert a été enregistré.":"Une nouvelle dépense a été enregistrée."},de:{title:"Neue Transaktion",body:kind==="income"?"Eine neue Einnahme wurde erfasst.":kind==="transfer"?"Eine Überweisung wurde erfasst.":"Eine neue Ausgabe wurde erfasst."}};return maps[language]||maps.en};
async function notifyUser(env,user,kind,t){const copy=notificationCopy(user.language,kind);await env.DB.prepare("INSERT INTO user_notifications(id,user_id,title,body,created_at) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),user.id,copy.title,copy.body,t).run();}
async function seedCategories(env,userId){
 const existing=await env.DB.prepare("SELECT COUNT(*) AS n FROM financial_categories WHERE user_id=?").bind(userId).first();
 if(Number(existing?.n||0)>0)return;
 const t=now();
 await env.DB.batch(defaults.map(([key,kind,fa,en,ku,ar,tr,es,fr,de])=>env.DB.prepare("INSERT OR IGNORE INTO financial_categories(id,user_id,category_key,kind,name_fa,name_en,name_ku,name_ar,name_tr,name_es,name_fr,name_de,is_default,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,1,?,?)").bind(crypto.randomUUID(),userId,key,kind,fa,en,ku,ar,tr,es,fr,de,t,t)));
}
async function validAccountRef(env,userId,id){
 const a=await account(env,userId,id);return a;
}
async function validateCategory(env,userId,id,kind){
 if(!id)return null;
 const c=await category(env,userId,id);if(!c||c.kind!==kind)return false;return c;
}
async function listAccounts(env,userId,limit,offset){
 return rows(env,`SELECT a.*, ${ACCOUNT_BALANCE_SQL} AS balance_minor
 FROM financial_accounts a WHERE a.user_id=? AND a.archived_at IS NULL ORDER BY a.created_at DESC LIMIT ? OFFSET ?`,[userId,limit,offset]);
}
const POPULAR_RATE_ASSETS=["BTC","ETH","BNB","XRP","SOL","DOGE","ADA","TRX","AVAX","LINK","DOT","MATIC","LTC","BCH","ATOM","UNI","ETC","XLM","FIL","APT","NEAR","OP","ARB","SUI","ICP","AAVE","MKR","SHIB","PEPE","TON","XMR","EOS","ALGO","VET","FTM","SAND","MANA","AXS","GALA","CHZ","CRV","COMP","SNX","DYDX","INJ","TIA","SEI","WLD","RUNE"];
const FRANKFURTER_METALS=new Set(["XAU","XAG","XPT","XPD"]);
const FRANKFURTER_CRYPTO=new Set(["BTC","ETH","SOL","XRP","USDT","USDC"]);
async function publicFrankfurterRates(req){
 const cacheKey=new Request(new URL("/_internal/cache/frankfurter-rates",req.url).toString()),cache=globalThis.caches?.default;
 try{
  if(cache){const hit=await cache.match(cacheKey);if(hit){const cached=await hit.json();if(Number(cached.fetchedAt)>0&&Date.now()-Number(cached.fetchedAt)<21600000)return cached}}
  const endpoint="https://api.frankfurter.dev/v2/rates?base=USD",response=await fetch(endpoint,{method:"GET",headers:{accept:"application/json"},cache:"no-store",signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw new Error("HTTP_"+response.status);
  const data=await response.json();if(!Array.isArray(data))throw new Error("INVALID_FRANKFURTER_RESPONSE");
  const rates=data.filter(row=>row&&typeof row.quote==="string"&&Number.isFinite(Number(row.rate))&&Number(row.rate)>0).map(row=>{
   const rawQuote=String(row.quote).toUpperCase(),base=String(row.base||"USD").toUpperCase(),symbol=rawQuote.endsWith(base)&&rawQuote.length>base.length?rawQuote.slice(0,-base.length):rawQuote,metal=FRANKFURTER_METALS.has(symbol),crypto=FRANKFURTER_CRYPTO.has(symbol),asset=metal||crypto;
   return {symbol,name:symbol,category:metal?"metal":crypto?"crypto":"currency",display_base:asset?symbol:"USD",display_quote:asset?"USD":symbol,display_rate:asset?1/Number(row.rate):Number(row.rate),date:String(row.date||""),source:"Frankfurter"};
  });
  const payload={available:rates.length>0,rates,source:"Frankfurter",fetchedAt:Date.now()};
  if(cache){try{await cache.put(cacheKey,new Response(JSON.stringify(payload),{headers:{"content-type":"application/json; charset=utf-8","cache-control":"public, max-age=21600"}}))}catch{}}
  return payload;
 }catch(error){console.error("FRANKFURTER_RATES_UNAVAILABLE",String(error?.message||error));return {available:false,rates:[],source:"Frankfurter",fetchedAt:0,error:"FRANKFURTER_UNAVAILABLE"}}
}
async function withFrankfurterRates(payload,req){const global=await publicFrankfurterRates(req);return {...payload,globalRates:global.rates,globalSource:global.source,globalFetchedAt:global.fetchedAt,globalDate:global.rates[0]?.date||"",globalAvailable:global.available}}

async function publicCryptoRates(req){
 const cacheKey=new Request(new URL("/_internal/cache/crypto-rates",req.url).toString()),cache=globalThis.caches?.default;let cached=null;
 try{if(cache){const hit=await cache.match(cacheKey);if(hit)cached=await hit.json()}}catch{}
 const current=Date.now();if(cached&&Number(cached.fetchedAt)>0&&current-Number(cached.fetchedAt)<30000)return json(await withFrankfurterRates({...cached,stale:false},req));
 const providers=[];
 try{
  const endpoint="https://api.wallex.ir/v1/markets",response=await fetch(endpoint,{method:"GET",headers:{accept:"application/json"},cache:"no-store",signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw new Error("HTTP_"+response.status);
  const data=await response.json(),symbols=data?.result?.symbols,usdtMarket=symbols?.USDTTMN,usdtToman=Number(usdtMarket?.stats?.lastPrice);
  if(data?.success!==true||usdtMarket?.quoteAsset!=="TMN"||!Number.isFinite(usdtToman)||usdtToman<=0)throw new Error("INVALID_USDTTMN_RESPONSE");
  const rates=[{symbol:"USDT",name:"Tether",price_toman:usdtToman}];
  for(const asset of POPULAR_RATE_ASSETS){
   const direct=symbols?.[asset+"TMN"],pair=symbols?.[asset+"USDT"],directPrice=Number(direct?.stats?.lastPrice),pairPrice=Number(pair?.stats?.lastPrice);
   const price=direct?.quoteAsset==="TMN"&&Number.isFinite(directPrice)&&directPrice>0?directPrice:pair?.quoteAsset==="USDT"&&Number.isFinite(pairPrice)&&pairPrice>0?pairPrice*usdtToman:null;
   if(Number.isFinite(price)&&price>0)rates.push({symbol:asset,name:pair?.faBaseAsset||direct?.faBaseAsset||asset,price_toman:price});
  }
  const order=["USDT","BTC","ETH"],ranked=rates.slice(1).sort((a,b)=>POPULAR_RATE_ASSETS.indexOf(a.symbol)-POPULAR_RATE_ASSETS.indexOf(b.symbol));
  const ordered=[...order.map(x=>rates.find(r=>r.symbol===x)).filter(Boolean),...ranked.filter(r=>!order.includes(r.symbol))].slice(0,50);
  if(!ordered.some(rate=>rate.symbol==="USDT"&&Number.isFinite(rate.price_toman)&&rate.price_toman>0))throw new Error("WALLEX_MISSING_USDT_MARKET");
  const payload=await withFrankfurterRates({available:true,rates:ordered,source:"Wallex",sourceUrl:endpoint,fetchedAt:current,stale:false,providers:[{name:"Wallex",endpoint,status:response.status,reason:"OK"}]},req);
  if(!payload.available)throw new Error("WALLEX_NO_VALID_RATES");
  if(cache){try{await cache.put(cacheKey,new Response(JSON.stringify(payload),{headers:{"content-type":"application/json; charset=utf-8","cache-control":"public, max-age=30"}}))}catch{}}
  return json(payload);
 }catch(error){providers.push({name:"Wallex",endpoint:"https://api.wallex.ir/v1/markets",status:Number(String(error?.message||"").match(/HTTP_(\d+)/)?.[1])||0,reason:String(error?.message||"UPSTREAM_ERROR").slice(0,100)})}
 try{
  const endpoint="https://apiv2.nobitex.ir/v3/orderbook/all",response=await fetch(endpoint,{method:"GET",headers:{accept:"application/json"},cache:"no-store",signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw new Error("HTTP_"+response.status);
  const data=await response.json();if(data?.status!=="ok")throw new Error("INVALID_ORDERBOOK_RESPONSE");
  const rates=[];for(const asset of ["USDT",...POPULAR_RATE_ASSETS]){const market=data?.[asset+"IRT"],rial=Number(market?.lastTradePrice),toman=rial/10;if(Number.isFinite(toman)&&toman>0)rates.push({symbol:asset,name:asset,price_toman:toman})}
  const order=["USDT","BTC","ETH"],ordered=[...order.map(x=>rates.find(r=>r.symbol===x)).filter(Boolean),...rates.filter(r=>!order.includes(r.symbol))].slice(0,50);
  if(!ordered.some(x=>x.symbol==="USDT"&&Number.isFinite(x.price_toman)&&x.price_toman>0))throw new Error("NOBITEX_MISSING_USDT_MARKET");
  const payload=await withFrankfurterRates({available:true,rates:ordered,source:"Nobitex",sourceUrl:endpoint,fetchedAt:current,stale:false,providers:[...providers,{name:"Nobitex",endpoint,status:response.status,reason:"OK"}]},req);
  if(cache){try{await cache.put(cacheKey,new Response(JSON.stringify(payload),{headers:{"content-type":"application/json; charset=utf-8","cache-control":"public, max-age=30"}}))}catch{}}
  return json(payload);
 }catch(error){providers.push({name:"Nobitex",endpoint:"https://apiv2.nobitex.ir/v3/orderbook/all",status:Number(String(error?.message||"").match(/HTTP_(\d+)/)?.[1])||0,reason:String(error?.message||"UPSTREAM_ERROR").slice(0,100)})}
  if(cached&&Number(cached.fetchedAt)>0&&current-Number(cached.fetchedAt)<300000)return json(await withFrankfurterRates({...cached,stale:true,providers},req));
  console.error("CRYPTO_RATES_UNAVAILABLE",JSON.stringify(providers));
  return json(await withFrankfurterRates({available:false,rates:[],source:"",fetchedAt:0,stale:false,error:"RATE_UNAVAILABLE",providers},req),503);
}
async function publicUsdtTomanRate(req){const response=await publicCryptoRates(req),data=await response.json(),usdt=(data.rates||[]).find(x=>x.symbol==="USDT");return json(data.available&&usdt?{available:true,symbol:"USDT",price_toman:usdt.price_toman,unit:"TMN",source:data.source,sourceUrl:data.sourceUrl,fetchedAt:data.fetchedAt,stale:data.stale,providers:data.providers}:data,response.status)}

async function route(req,env,path){
 if((path==="rates"||path==="rates/usdt")&&req.method.toUpperCase()==="GET")return path==="rates"?publicCryptoRates(req):publicUsdtTomanRate(req);
 if(!env.DB)return fail("پایگاه داده در دسترس نیست.",503,"FINANCE_DB_UNAVAILABLE");
 // Financial reads and writes must observe the latest committed ledger state.
 // Start on D1 primary and keep all statements in this request in one sequential session.
 if(typeof env.DB.withSession==="function")env={...env,DB:env.DB.withSession("first-primary")};
 const user=await currentUser(req,env);if(!user)return fail("برای ادامه وارد حساب خود شوید.",401,"AUTH_REQUIRED");
 const parts=path.split("/").filter(Boolean),resource=parts[0]||"",id=parts[1]||"",url=new URL(req.url),method=req.method.toUpperCase(),t=now();
 if(resource==="receipts"){
  if(!env.RECEIPTS&&!env.YEAP_S3_ENDPOINT)return fail("فضای ذخیره‌سازی رسید هنوز پیکربندی نشده است.",503,"RECEIPT_STORAGE_UNAVAILABLE");
  if(method==="POST"){
   const form=await req.formData(),file=form.get("file");
   if(!(file instanceof File)||!file.size||file.size>8*1024*1024)return fail("تصویر رسید باید حداکثر ۸ مگابایت باشد.",413,"RECEIPT_SIZE_INVALID");
   if(!["image/jpeg","image/png","image/webp"].includes(file.type))return fail("فقط تصویر JPG، PNG یا WebP پذیرفته می‌شود.",415,"RECEIPT_TYPE_INVALID");
   const bytes=await file.arrayBuffer(),head=new Uint8Array(bytes.slice(0,12));
   const jpeg=head[0]===0xff&&head[1]===0xd8&&head[2]===0xff,png=head[0]===0x89&&head[1]===0x50&&head[2]===0x4e&&head[3]===0x47,webp=head[0]===0x52&&head[1]===0x49&&head[2]===0x46&&head[3]===0x46&&head[8]===0x57&&head[9]===0x45&&head[10]===0x42&&head[11]===0x50;
   if(!(jpeg||png||webp))return fail("محتوای فایل با فرمت تصویر اعلام‌شده مطابقت ندارد.",415,"RECEIPT_SIGNATURE_INVALID");
   const receiptId=crypto.randomUUID(),ext=jpeg?"jpg":png?"png":"webp",key="users/"+user.id+"/receipts/"+receiptId+"."+ext;
   await putReceipt(env,key,bytes,{httpMetadata:{contentType:file.type,cacheControl:"private, no-store"},customMetadata:{ownerId:user.id,receiptId}});
   try{await env.DB.prepare("INSERT INTO financial_receipts(id,user_id,object_key,mime_type,size_bytes,created_at) VALUES(?,?,?,?,?,?)").bind(receiptId,user.id,key,file.type,file.size,t).run()}
   catch(error){await deleteReceipt(env,key);throw error}
   return json({success:true,receipt:{id:receiptId,mime_type:file.type,size_bytes:file.size,created_at:t}},201);
  }
  if(method==="GET"&&id){
   const item=await env.DB.prepare("SELECT object_key,mime_type FROM financial_receipts WHERE id=? AND user_id=?").bind(id,user.id).first();if(!item)return fail("رسید پیدا نشد.",404,"RECEIPT_NOT_FOUND");
   const object=await getReceipt(env,item.object_key);if(!object)return fail("فایل رسید در فضای ذخیره‌سازی پیدا نشد.",404,"RECEIPT_OBJECT_MISSING");
   return new Response(object.body,{headers:{"content-type":item.mime_type,"cache-control":"private, no-store","content-disposition":"inline","x-content-type-options":"nosniff","vary":"Cookie"}});
  }
  if(method==="DELETE"&&id){
   const item=await env.DB.prepare("SELECT object_key FROM financial_receipts WHERE id=? AND user_id=?").bind(id,user.id).first();if(!item)return fail("رسید پیدا نشد.",404,"RECEIPT_NOT_FOUND");
   await deleteReceipt(env,item.object_key);await env.DB.prepare("DELETE FROM financial_receipts WHERE id=? AND user_id=?").bind(id,user.id).run();return json({success:true});
  }
  return fail("درخواست رسید معتبر نیست.",405,"RECEIPT_METHOD_INVALID");
 }
 let body={};if(["POST","PUT","PATCH"].includes(method)){try{body=await req.json()}catch{return fail("بدنه درخواست معتبر نیست.",400,"INVALID_JSON")}}
 const {limit,offset}=pageParams(url);
 if(resource==="checks"){
  if(method==="GET"){
   const filters=["user_id=?","deleted_at IS NULL"],params=[user.id],status=url.searchParams.get("status");
   if(status){if(!["pending","collected","paid","bounced","cancelled"].includes(status))return fail("وضعیت چک معتبر نیست.");filters.push("status=?");params.push(status)}
   const items=await rows(env,"SELECT * FROM financial_checks WHERE "+filters.join(" AND ")+" ORDER BY CASE WHEN status='pending' THEN 0 ELSE 1 END,due_date ASC,created_at DESC LIMIT ?",[...params,Math.min(limit,200)]);
   return json({items,limit:Math.min(limit,200)});
  }
  if(method==="POST"){
   const accountId=String(body.account_id||""),a=await validAccountRef(env,user.id,accountId),direction=String(body.direction||""),amount=body.amount_minor,issueDate=String(body.issue_date||""),dueDate=String(body.due_date||""),checkNumber=typeof body.check_number==="string"?body.check_number.trim().slice(0,100):null,counterparty=typeof body.counterparty==="string"?body.counterparty.trim().slice(0,120):null,note=typeof body.note==="string"?body.note.trim().slice(0,1000):null;
   if(!a||!["incoming","outgoing"].includes(direction)||!int(amount,1,9007199254740991)||!isoDate(issueDate)||!isoDate(dueDate)||dueDate<issueDate)return fail("حساب، جهت، مبلغ یا تاریخ چک معتبر نیست.");
   const checkId=crypto.randomUUID();
   await env.DB.prepare("INSERT INTO financial_checks(id,user_id,account_id,direction,amount_minor,currency,check_number,counterparty,issue_date,due_date,status,settled_on,note,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,'pending',NULL,?,?,?)").bind(checkId,user.id,accountId,direction,amount,a.currency,checkNumber,counterparty,issueDate,dueDate,note,t,t).run();
   return json({item:await env.DB.prepare("SELECT * FROM financial_checks WHERE id=? AND user_id=?").bind(checkId,user.id).first()},201);
  }
  if(!id)return fail("شناسه چک لازم است.");
  const old=await env.DB.prepare("SELECT * FROM financial_checks WHERE id=? AND user_id=? AND deleted_at IS NULL").bind(id,user.id).first();if(!old)return fail("چک پیدا نشد.",404,"CHECK_NOT_FOUND");
  if(method==="PATCH"||method==="PUT"){
   const status=String(body.status??old.status),settledOn=["collected","paid"].includes(status)?String(body.settled_on||new Date(t).toISOString().slice(0,10)):null;
   if(!["pending","collected","paid","bounced","cancelled"].includes(status))return fail("وضعیت چک معتبر نیست.");
   if(old.direction==="incoming"&&status==="paid"||old.direction==="outgoing"&&status==="collected")return fail("وضعیت وصول یا پرداخت با جهت چک سازگار نیست.");
   if(settledOn&&(!isoDate(settledOn)||settledOn>new Date(t).toISOString().slice(0,10)))return fail("تاریخ وصول یا پرداخت نمی‌تواند در آینده باشد.");if(settledOn&&String(old.due_date)>new Date(t).toISOString().slice(0,10))return fail("چک تا رسیدن سررسید اثری بر موجودی ندارد و هنوز قابل وصول یا پرداخت نیست.",409,"CHECK_NOT_DUE");
   await env.DB.prepare("UPDATE financial_checks SET status=?,settled_on=?,updated_at=? WHERE id=? AND user_id=? AND deleted_at IS NULL").bind(status,settledOn,t,id,user.id).run();
   return json({item:await env.DB.prepare("SELECT * FROM financial_checks WHERE id=? AND user_id=?").bind(id,user.id).first()});
  }
  if(method==="DELETE"){await env.DB.prepare("UPDATE financial_checks SET deleted_at=?,updated_at=? WHERE id=? AND user_id=? AND deleted_at IS NULL").bind(t,t,id,user.id).run();return json({success:true})}
 }
 if(resource==="profile"){
  if(method==="GET"){const item=await env.DB.prepare("SELECT avatar_data FROM users WHERE id=?").bind(user.id).first();return json({avatar:item?.avatar_data||null})}
  if(method==="PUT"){const avatar=body.avatar;if(typeof avatar!=="string"||avatar.length>280000||!/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(avatar))return fail("عکس پروفایل معتبر نیست یا بیش از حد بزرگ است.",413,"AVATAR_INVALID");const raw=avatar.slice(avatar.indexOf(",")+1);if(Math.floor(raw.length*3/4)>210000)return fail("حجم عکس باید حداکثر ۲۰۰ کیلوبایت باشد.",413,"AVATAR_TOO_LARGE");await env.DB.prepare("UPDATE users SET avatar_data=? WHERE id=?").bind(avatar,user.id).run();return json({success:true,avatar})}
  if(method==="DELETE"){await env.DB.prepare("UPDATE users SET avatar_data=NULL WHERE id=?").bind(user.id).run();return json({success:true})}
 }
 if(resource==="notifications"){
  if(method==="GET"){const items=await rows(env,"SELECT id,title,body,created_at,read_at FROM user_notifications WHERE user_id=? ORDER BY created_at DESC LIMIT ?",[user.id,Math.min(limit,100)]);return json({items,unreadCount:items.filter(x=>!x.read_at).length})}
  if(method==="PATCH"){await env.DB.prepare("UPDATE user_notifications SET read_at=? WHERE user_id=? AND read_at IS NULL").bind(t,user.id).run();return json({success:true})}
 }
 if(resource==="accounts"){
  if(method==="GET"){
   if(id){const a=await account(env,user.id,id);if(!a)return fail("حساب پیدا نشد.",404,"NOT_FOUND");const list=await listAccounts(env,user.id,100,0);return json({item:list.find(x=>x.id===id)||a})}
   return json({items:await listAccounts(env,user.id,limit,offset),limit,offset});
  }
  if(method==="POST"){
   const name=String(body.name||"").trim(),type=String(body.account_type||"cash"),currency=String(body.currency||user.currency||"USD").toUpperCase(),exponent=currencyExponent(currency);
   if(!text(name,100))return fail("نام حساب باید بین ۱ تا ۱۰۰ نویسه باشد.");
   if(!["cash","bank","credit","investment","other"].includes(type))return fail("نوع حساب معتبر نیست.");
   if(exponent===null)return fail("واحد پول معتبر نیست.");
   const opening=body.opening_balance_minor??0;if(!int(opening,-9007199254740991,9007199254740991))return fail("موجودی اولیه باید عدد صحیح دقیق باشد.");
   const accountId=crypto.randomUUID();await env.DB.prepare("INSERT INTO financial_accounts(id,user_id,name,account_type,currency,currency_exponent,opening_balance_minor,note,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)").bind(accountId,user.id,name,type,currency,exponent,opening,typeof body.note==="string"?body.note.trim().slice(0,500):null,t,t).run();
   return json({item:(await listAccounts(env,user.id,100,0)).find(x=>x.id===accountId)},201);
  }
  if(!id)return fail("شناسه حساب لازم است.",400);
  const old=await account(env,user.id,id);if(!old)return fail("حساب پیدا نشد.",404,"NOT_FOUND");
  if(method==="PATCH"||method==="PUT"){
   const name=body.name===undefined?old.name:String(body.name).trim(),type=body.account_type===undefined?old.account_type:String(body.account_type),currency=body.currency===undefined?old.currency:String(body.currency).toUpperCase(),exponent=currencyExponent(currency),opening=body.opening_balance_minor===undefined?old.opening_balance_minor:body.opening_balance_minor;
   if(!text(name,100)||!["cash","bank","credit","investment","other"].includes(type)||exponent===null||!int(opening,-9007199254740991,9007199254740991))return fail("اطلاعات حساب معتبر نیست.");
   const relabelToToman=body.confirm_currency_relabel===true&&user.country==="IR"&&old.currency==="EUR"&&currency==="IRR";
   if(currency!==old.currency&&!relabelToToman){const used=await env.DB.prepare("SELECT (SELECT COUNT(*) FROM financial_transactions WHERE user_id=? AND account_id=? AND deleted_at IS NULL)+(SELECT COUNT(*) FROM financial_transfers WHERE user_id=? AND (from_account_id=? OR to_account_id=?) AND deleted_at IS NULL)+(SELECT COUNT(*) FROM financial_checks WHERE user_id=? AND account_id=? AND deleted_at IS NULL) AS n").bind(user.id,id,user.id,id,id,user.id,id).first();if(Number(used?.n||0)>0)return fail("ارز حسابی که تراکنش دارد قابل تغییر نیست.",409,"ACCOUNT_CURRENCY_IN_USE")}
   if(relabelToToman){
    const linked=await env.DB.prepare("SELECT COUNT(*) AS n FROM financial_transfers WHERE user_id=? AND (from_account_id=? OR to_account_id=?) AND deleted_at IS NULL").bind(user.id,id,id).first();
    if(Number(linked?.n||0)>0)return fail("این حساب انتقال بین‌حسابی دارد؛ برای جلوگیری از ناهماهنگی، تغییر واحد خودکار انجام نشد.",409,"ACCOUNT_CURRENCY_RELABEL_HAS_TRANSFERS");
    await env.DB.batch([
     env.DB.prepare("UPDATE financial_transactions SET currency='IRR',updated_at=? WHERE user_id=? AND account_id=? AND deleted_at IS NULL").bind(t,user.id,id),
     env.DB.prepare("UPDATE financial_checks SET currency='IRR',updated_at=? WHERE user_id=? AND account_id=? AND deleted_at IS NULL").bind(t,user.id,id),
     env.DB.prepare("UPDATE financial_accounts SET name=?,account_type=?,currency='IRR',currency_exponent=0,opening_balance_minor=?,note=?,updated_at=? WHERE id=? AND user_id=? AND archived_at IS NULL").bind(name,type,opening,typeof body.note==="string"?body.note.trim().slice(0,500):old.note,t,id,user.id),
     env.DB.prepare("UPDATE users SET currency='IRR',currency_unit='IRT',settings_updated_at=? WHERE id=? AND country='IR'").bind(t,user.id),
     env.DB.prepare("UPDATE financial_settings SET default_currency='IRR',updated_at=? WHERE user_id=? AND default_currency='EUR'").bind(t,user.id)
    ]);
    return json({item:(await listAccounts(env,user.id,100,0)).find(x=>x.id===id),currencyRelabeled:true,amountsConverted:false});
   }
   await env.DB.prepare("UPDATE financial_accounts SET name=?,account_type=?,currency=?,currency_exponent=?,opening_balance_minor=?,note=?,updated_at=? WHERE id=? AND user_id=? AND archived_at IS NULL").bind(name,type,currency,exponent,opening,typeof body.note==="string"?body.note.trim().slice(0,500):old.note,t,id,user.id).run();
   return json({item:(await listAccounts(env,user.id,100,0)).find(x=>x.id===id)});
  }
  if(method==="DELETE"){await env.DB.prepare("UPDATE financial_accounts SET archived_at=?,updated_at=? WHERE id=? AND user_id=? AND archived_at IS NULL").bind(t,t,id,user.id).run();return json({success:true})}
 }
 if(resource==="categories"){
  if(method==="GET"){
   await seedCategories(env,user.id);
   if(id){const c=await category(env,user.id,id);return c?json({item:c}):fail("دسته پیدا نشد.",404,"NOT_FOUND")}
   const kind=url.searchParams.get("kind");if(kind&&!["income","expense"].includes(kind))return fail("نوع دسته معتبر نیست.");
   const sql="SELECT * FROM financial_categories WHERE user_id=? AND archived_at IS NULL"+(kind?" AND kind=?":"")+" ORDER BY is_default DESC,created_at ASC LIMIT ? OFFSET ?";
   return json({items:await rows(env,sql,kind?[user.id,kind,limit,offset]:[user.id,limit,offset]),limit,offset});
  }
  if(method==="POST"){
   const kind=String(body.kind||""),fa=String(body.name_fa||"").trim(),en=String(body.name_en||"").trim(),ku=String(body.name_ku||"").trim(),ar=String(body.name_ar||en).trim(),tr=String(body.name_tr||en).trim(),es=String(body.name_es||en).trim(),fr=String(body.name_fr||en).trim(),de=String(body.name_de||en).trim();
   if(!["income","expense"].includes(kind)||!text(fa,80)||!text(en,80)||!text(ku,80)||![ar,tr,es,fr,de].every(x=>text(x,80)))return fail("نوع و نام دسته در زبان‌های پشتیبانی‌شده معتبر نیست.");
   const categoryId=crypto.randomUUID(),key="custom_"+categoryId.replace(/-/g,"");await env.DB.prepare("INSERT INTO financial_categories(id,user_id,category_key,kind,name_fa,name_en,name_ku,name_ar,name_tr,name_es,name_fr,name_de,is_default,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,0,?,?)").bind(categoryId,user.id,key,kind,fa,en,ku,ar,tr,es,fr,de,t,t).run();return json({item:await category(env,user.id,categoryId)},201);
  }
  if(!id)return fail("شناسه دسته لازم است.");
  const old=await category(env,user.id,id);if(!old)return fail("دسته پیدا نشد.",404,"NOT_FOUND");
  if(method==="PATCH"||method==="PUT"){
   const kind=body.kind===undefined?old.kind:String(body.kind),fa=body.name_fa===undefined?old.name_fa:String(body.name_fa).trim(),en=body.name_en===undefined?old.name_en:String(body.name_en).trim(),ku=body.name_ku===undefined?old.name_ku:String(body.name_ku).trim(),ar=body.name_ar===undefined?(old.name_ar||en):String(body.name_ar).trim(),tr=body.name_tr===undefined?(old.name_tr||en):String(body.name_tr).trim(),es=body.name_es===undefined?(old.name_es||en):String(body.name_es).trim(),fr=body.name_fr===undefined?(old.name_fr||en):String(body.name_fr).trim(),de=body.name_de===undefined?(old.name_de||en):String(body.name_de).trim();
   if(!["income","expense"].includes(kind)||!text(fa,80)||!text(en,80)||!text(ku,80)||![ar,tr,es,fr,de].every(x=>text(x,80)))return fail("اطلاعات دسته معتبر نیست.");
   if(kind!==old.kind){const used=await env.DB.prepare("SELECT COUNT(*) AS n FROM financial_transactions WHERE user_id=? AND category_id=? AND deleted_at IS NULL").bind(user.id,id).first();if(Number(used?.n||0)>0)return fail("نوع دسته‌ای که تراکنش دارد قابل تغییر نیست.",409)}
   await env.DB.prepare("UPDATE financial_categories SET kind=?,name_fa=?,name_en=?,name_ku=?,name_ar=?,name_tr=?,name_es=?,name_fr=?,name_de=?,updated_at=? WHERE id=? AND user_id=? AND archived_at IS NULL").bind(kind,fa,en,ku,ar,tr,es,fr,de,t,id,user.id).run();return json({item:await category(env,user.id,id)});
  }
  if(method==="DELETE"){await env.DB.prepare("UPDATE financial_categories SET archived_at=?,updated_at=? WHERE id=? AND user_id=? AND archived_at IS NULL").bind(t,t,id,user.id).run();return json({success:true})}
 }
 if(resource==="transactions"){
  if(method==="GET"){
   if(id){const item=await env.DB.prepare("SELECT * FROM financial_transactions WHERE id=? AND user_id=? AND deleted_at IS NULL").bind(id,user.id).first();return item?json({item}):fail("تراکنش پیدا نشد.",404,"NOT_FOUND")}
   const filters=["user_id=?","deleted_at IS NULL"],params=[user.id];for(const [q,col] of [["kind","kind"],["account_id","account_id"],["category_id","category_id"],["from","occurred_on"],["to","occurred_on"]]){const v=url.searchParams.get(q);if(v){if(q==="kind"&&!["income","expense"].includes(v))return fail("نوع تراکنش معتبر نیست.");filters.push(col+(q==="from"?">=":q==="to"?"<=":"=")+"?");params.push(v)}}
   const total=await env.DB.prepare("SELECT COUNT(*) AS n FROM financial_transactions WHERE "+filters.join(" AND ")).bind(...params).first();
   return json({items:await rows(env,"SELECT * FROM financial_transactions WHERE "+filters.join(" AND ")+" ORDER BY occurred_on DESC,created_at DESC LIMIT ? OFFSET ?",[...params,limit,offset]),total:Number(total?.n||0),limit,offset});
  }
  if(method==="POST"||method==="PATCH"||method==="PUT"){
   const old=id?await env.DB.prepare("SELECT * FROM financial_transactions WHERE id=? AND user_id=? AND deleted_at IS NULL").bind(id,user.id).first():null;if(id&&!old)return fail("تراکنش پیدا نشد.",404,"NOT_FOUND");
   const kind=String(body.kind??old?.kind??""),accountId=String(body.account_id??old?.account_id??""),a=await validAccountRef(env,user.id,accountId),amount=body.amount_minor??old?.amount_minor,date=String(body.occurred_on??old?.occurred_on??""),categoryId=body.category_id===undefined?(old?.category_id||null):(body.category_id||null),c=await validateCategory(env,user.id,categoryId,kind),source=String(body.source??old?.source??"manual"),note=body.note===undefined?(old?.note||null):(typeof body.note==="string"?body.note.trim().slice(0,1000):null);
   if(!["income","expense"].includes(kind)||!a||!int(amount,1,9007199254740991)||!isoDate(date)||!["manual","voice","receipt","import","assistant"].includes(source)||c===false)return fail("اطلاعات تراکنش معتبر نیست.");
   if(body.category_id&&c===null)return fail("دسته معتبر نیست.",404,"CATEGORY_NOT_FOUND");
   const receiptId=body.receipt_id===undefined?null:(body.receipt_id||null);if(receiptId){const receipt=await env.DB.prepare("SELECT id,transaction_id FROM financial_receipts WHERE id=? AND user_id=?").bind(receiptId,user.id).first();if(!receipt||receipt.transaction_id&&receipt.transaction_id!==id)return fail("رسید انتخاب‌شده معتبر نیست.",404,"RECEIPT_NOT_FOUND")}
   const transactionId=id||crypto.randomUUID();
   if(id)await env.DB.prepare("UPDATE financial_transactions SET account_id=?,category_id=?,kind=?,amount_minor=?,currency=?,occurred_on=?,note=?,source=?,updated_at=? WHERE id=? AND user_id=? AND deleted_at IS NULL").bind(accountId,categoryId,kind,amount,a.currency,date,note,source,t,id,user.id).run();
   else await env.DB.prepare("INSERT INTO financial_transactions(id,user_id,account_id,category_id,kind,amount_minor,currency,occurred_on,note,source,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)").bind(transactionId,user.id,accountId,categoryId,kind,amount,a.currency,date,note,source,t,t).run();
   if(receiptId)await env.DB.prepare("UPDATE financial_receipts SET transaction_id=? WHERE id=? AND user_id=?").bind(transactionId,receiptId,user.id).run();if(!id)await notifyUser(env,user,kind,t);   const item=await env.DB.prepare("SELECT * FROM financial_transactions WHERE id=? AND user_id=?").bind(transactionId,user.id).first();return json({item,receipt_id:receiptId},id?200:201);
  }
  if(method==="DELETE"&&id){const r=await env.DB.prepare("UPDATE financial_transactions SET deleted_at=?,updated_at=? WHERE id=? AND user_id=? AND deleted_at IS NULL").bind(t,t,id,user.id).run();if(!r.meta?.changes)return fail("تراکنش پیدا نشد.",404,"NOT_FOUND");return json({success:true})}
 }
 if(resource==="transfers"){
  if(method==="GET"){if(id){const item=await env.DB.prepare("SELECT * FROM financial_transfers WHERE id=? AND user_id=? AND deleted_at IS NULL").bind(id,user.id).first();return item?json({item}):fail("انتقال پیدا نشد.",404,"NOT_FOUND")}return json({items:await rows(env,"SELECT * FROM financial_transfers WHERE user_id=? AND deleted_at IS NULL ORDER BY occurred_on DESC,created_at DESC LIMIT ? OFFSET ?",[user.id,limit,offset]),limit,offset})}
  if(method==="POST"){
   const from=String(body.from_account_id||""),to=String(body.to_account_id||""),a=await validAccountRef(env,user.id,from),b=await validAccountRef(env,user.id,to),amount=body.amount_minor,date=String(body.occurred_on||""),note=typeof body.note==="string"?body.note.trim().slice(0,1000):null,requestId=String(body.request_id||"");
   if(!a||!b||from===to||a.currency!==b.currency||!int(amount,1,9007199254740991)||!isoDate(date))return fail("حساب‌ها، ارز، مبلغ یا تاریخ انتقال معتبر نیست.");
   if(requestId&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId))return fail("شناسه یکتای درخواست معتبر نیست.");
   const transferId=requestId||crypto.randomUUID(),same=x=>x&&x.from_account_id===from&&x.to_account_id===to&&Number(x.amount_minor)===amount&&x.currency===a.currency&&x.occurred_on===date&&(x.note||"")===(note||"");
   if(requestId){const existing=await env.DB.prepare("SELECT * FROM financial_transfers WHERE id=? AND user_id=?").bind(transferId,user.id).first();if(existing)return same(existing)?json({item:existing,replayed:true}):fail("این شناسه قبلاً برای انتقال دیگری استفاده شده است.",409,"IDEMPOTENCY_KEY_REUSED")}
   try{await env.DB.prepare("INSERT INTO financial_transfers(id,user_id,from_account_id,to_account_id,amount_minor,currency,occurred_on,note,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)").bind(transferId,user.id,from,to,amount,a.currency,date,note,t,t).run()}
   catch(error){if(requestId){const existing=await env.DB.prepare("SELECT * FROM financial_transfers WHERE id=? AND user_id=?").bind(transferId,user.id).first();if(same(existing))return json({item:existing,replayed:true})}throw error}
   await notifyUser(env,user,"transfer",t);   return json({item:await env.DB.prepare("SELECT * FROM financial_transfers WHERE id=? AND user_id=?").bind(transferId,user.id).first()},201);
  }
  if((method==="PATCH"||method==="PUT")&&id){
   const old=await env.DB.prepare("SELECT * FROM financial_transfers WHERE id=? AND user_id=? AND deleted_at IS NULL").bind(id,user.id).first();if(!old)return fail("انتقال پیدا نشد.",404,"NOT_FOUND");
   const from=String(body.from_account_id??old.from_account_id),to=String(body.to_account_id??old.to_account_id),a=await validAccountRef(env,user.id,from),b=await validAccountRef(env,user.id,to),amount=body.amount_minor??old.amount_minor,date=String(body.occurred_on??old.occurred_on),note=body.note===undefined?(old.note||null):(typeof body.note==="string"?body.note.trim().slice(0,1000):null);
   if(!a||!b||from===to||a.currency!==b.currency||!int(amount,1,9007199254740991)||!isoDate(date))return fail("حساب‌ها، ارز، مبلغ یا تاریخ انتقال معتبر نیست.");
   await env.DB.prepare("UPDATE financial_transfers SET from_account_id=?,to_account_id=?,amount_minor=?,currency=?,occurred_on=?,note=?,updated_at=? WHERE id=? AND user_id=? AND deleted_at IS NULL").bind(from,to,amount,a.currency,date,note,t,id,user.id).run();
   return json({item:await env.DB.prepare("SELECT * FROM financial_transfers WHERE id=? AND user_id=?").bind(id,user.id).first()});
  }
  if(method==="DELETE"&&id){const r=await env.DB.prepare("UPDATE financial_transfers SET deleted_at=?,updated_at=? WHERE id=? AND user_id=? AND deleted_at IS NULL").bind(t,t,id,user.id).run();if(!r.meta?.changes)return fail("انتقال پیدا نشد.",404,"NOT_FOUND");return json({success:true})}
 }
 if(resource==="settings"){
  if(method==="GET"){await env.DB.prepare("INSERT OR IGNORE INTO financial_settings(user_id,default_currency,week_start,calendar,locale,created_at,updated_at) VALUES(?,?,?,?,?,?,?)").bind(user.id,user.currency||"USD",Number(user.week_start??1),user.calendar||"gregory",user.language||"en",t,t).run();return json({item:await env.DB.prepare("SELECT * FROM financial_settings WHERE user_id=?").bind(user.id).first()})}
  if(method==="PATCH"||method==="PUT"){
   const currency=String(body.default_currency||user.currency||"USD").toUpperCase(),exponent=currencyExponent(currency),week=body.week_start??Number(user.week_start??1),calendar=String(body.calendar||user.calendar||"gregory"),locale=String(body.locale||user.language||"en");
   if(exponent===null||!int(week,0,6)||!["gregory","persian","islamic","islamic-umalqura"].includes(calendar)||!["fa","en","ckb","ar","tr","es","fr","de"].includes(locale))return fail("تنظیمات مالی معتبر نیست.");
   await env.DB.prepare("INSERT INTO financial_settings(user_id,default_currency,week_start,calendar,locale,created_at,updated_at) VALUES(?,?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET default_currency=excluded.default_currency,week_start=excluded.week_start,calendar=excluded.calendar,locale=excluded.locale,updated_at=excluded.updated_at").bind(user.id,currency,week,calendar,locale,t,t).run();return json({item:await env.DB.prepare("SELECT * FROM financial_settings WHERE user_id=?").bind(user.id).first()});
  }
 }
 return fail("مسیر مالی پیدا نشد.",404,"NOT_FOUND");
}
export async function onRequest({request,env,params}){try{const path=Array.isArray(params.path)?params.path.join("/"):String(params.path||"");return await route(request,env,path)}catch(error){const requestId=crypto.randomUUID();console.error("FINANCE_API_ERROR",JSON.stringify({requestId,reason:String(error?.message||"FINANCE_INTERNAL").slice(0,180)}));return json({error:"خطای داخلی سامانه مالی رخ داد.",code:"FINANCE_INTERNAL",requestId},500)}}
