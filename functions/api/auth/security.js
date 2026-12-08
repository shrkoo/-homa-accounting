const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8",...headers}});
const enc=s=>new TextEncoder().encode(s);
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");
const from64=s=>{const x=String(s||"").replace(/-/g,"+").replace(/_/g,"/");return Uint8Array.from(atob(x+"=".repeat((4-x.length%4)%4)),c=>c.charCodeAt(0))};
const sha=async s=>new Uint8Array(await crypto.subtle.digest("SHA-256",enc(s)));
const equal=(a,b)=>{if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a[i]^b[i];return d===0};
const cookie=(r,n)=>((r.headers.get("Cookie")||"").split("; ").find(x=>x.startsWith(n+"="))||"").slice(n.length+1);
async function hashSecret(secret,salt){const key=await crypto.subtle.importKey("raw",enc(secret),"PBKDF2",false,["deriveBits"]);return b64(await crypto.subtle.deriveBits({name:"PBKDF2",salt,iterations:100000,hash:"SHA-256"},key,256))}
async function userFor(req,env){const token=cookie(req,"homa_session");if(!token)return null;const row=await env.DB.prepare("SELECT u.id,u.email,u.account_type,u.business_name FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?").bind(Array.from(await sha(token),x=>x.toString(16).padStart(2,"0")).join(""),Date.now()).first();return row||null}
function validSecret(method,value){if(method==="pin")return /^\d{6,12}$/.test(value);if(method==="pattern"){const p=value.split("-");return p.length>=4&&p.length<=9&&p.every(x=>/^[1-9]$/.test(x))&&new Set(p).size===p.length}return false}
export async function onRequest({request,env}){try{
 const u=await userFor(request,env);if(!u)return json({error:"برای ادامه وارد حساب شوید."},401);
 if(request.method==="GET"){const row=await env.DB.prepare("SELECT method,created_at,locked_until FROM user_security WHERE user_id=?").bind(u.id).first();return json({configured:!!row,method:row?.method||null,locked:!!row&&Number(row.locked_until||0)>Date.now(),accountType:u.account_type||"personal",businessName:u.business_name||""})}
 if(request.method!=="POST")return json({error:"روش درخواست معتبر نیست."},405);
 const origin=request.headers.get("Origin");if(origin&&origin!==new URL(request.url).origin)return json({error:"درخواست نامعتبر است."},403);
 const b=await request.json().catch(()=>null);if(!b)return json({error:"اطلاعات ارسالی معتبر نیست."},400);
 const now=Date.now(),existing=await env.DB.prepare("SELECT * FROM user_security WHERE user_id=?").bind(u.id).first();
 if(b.action==="setup"){
  const method=String(b.method||""),secret=String(b.secret||""),confirm=String(b.confirm||"");
  const accountType=String(b.account_type||"personal"),businessName=String(b.business_name||"").trim().slice(0,160);
  if(!["personal","business"].includes(accountType))return json({error:"نوع حساب معتبر نیست."},400);
  if(accountType==="business"&&!businessName)return json({error:"نام کسب‌وکار را وارد کنید."},400);
  if(!validSecret(method,secret))return json({error:method==="pin"?"رمز عددی باید ۶ تا ۱۲ رقم باشد.":"الگو باید دست‌کم ۴ نقطهٔ متفاوت داشته باشد."},400);
  if(secret!==confirm)return json({error:"تأیید قفل با مقدار اول یکسان نیست."},400);
  if(existing&&b.replace!==true)return json({error:"قفل امنیتی قبلاً تنظیم شده است."},409);
  const salt=crypto.getRandomValues(new Uint8Array(16)),digest=await hashSecret(secret,salt),saltText=b64(salt);
  await env.DB.batch([
   env.DB.prepare("UPDATE users SET account_type=?,business_name=? WHERE id=?").bind(accountType,accountType==="business"?businessName:null,u.id),
   env.DB.prepare("INSERT INTO user_security(user_id,method,secret_salt,secret_hash,failed_count,locked_until,onboarding_complete,created_at,updated_at) VALUES(?,?,?,?,0,0,1,?,?) ON CONFLICT(user_id) DO UPDATE SET method=excluded.method,secret_salt=excluded.secret_salt,secret_hash=excluded.secret_hash,failed_count=0,locked_until=0,onboarding_complete=1,updated_at=excluded.updated_at").bind(u.id,method,saltText,digest,now,now)
  ]);
  return json({success:true,configured:true,accountType,businessName:accountType==="business"?businessName:null});
 }
 if(b.action==="verify"){
  if(!existing)return json({error:"ابتدا قفل امنیتی را تنظیم کنید."},409);
  if(Number(existing.locked_until||0)>now)return json({error:"به‌دلیل تلاش‌های ناموفق، قفل موقتاً بسته است."},429,{ "retry-after":String(Math.ceil((Number(existing.locked_until)-now)/1000))});
  const secret=String(b.secret||"");if(!validSecret(existing.method,secret))return json({error:"قفل واردشده معتبر نیست."},400);
  const actual=from64(await hashSecret(secret,from64(existing.secret_salt))),expected=from64(existing.secret_hash);
  if(!equal(actual,expected)){
   const count=Number(existing.failed_count||0)+1,locked=count>=5?now+900000:0;
   await env.DB.prepare("UPDATE user_security SET failed_count=?,locked_until=?,updated_at=? WHERE user_id=?").bind(locked?0:count,locked,now,u.id).run();
   return json({error:locked?"۵ تلاش ناموفق؛ قفل برای ۱۵ دقیقه بسته شد.":"قفل صحیح نیست. دوباره تلاش کنید.",remaining:Math.max(0,5-count)},locked?429:401,locked?{"retry-after":"900"}:{});
  }
  await env.DB.prepare("UPDATE user_security SET failed_count=0,locked_until=0,updated_at=? WHERE user_id=?").bind(now,u.id).run();
  return json({success:true,unlocked:true});
 }
 return json({error:"عملیات امنیتی ناشناخته است."},400);
 }catch(error){console.error("SECURITY_ENDPOINT_ERROR",String(error?.message||"unknown").slice(0,160));return json({error:"خطای داخلی در تنظیم امنیت حساب رخ داد."},500)}}
