const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8",...headers}});
const enc=s=>new TextEncoder().encode(s),hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/=/g,"");
const randomHex=(n=16)=>hex(crypto.getRandomValues(new Uint8Array(n))),token=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
const sha=async s=>hex(await crypto.subtle.digest("SHA-256",enc(s)));
async function hash(p,salt){const key=await crypto.subtle.importKey("raw",enc(p),"PBKDF2",false,["deriveBits"]);return hex(await crypto.subtle.deriveBits({name:"PBKDF2",salt:enc(salt),iterations:210000,hash:"SHA-256"},key,256))}
const cookie=(v,max=86400)=>"homa_session="+v+"; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age="+max;
const getCookie=(r,n)=>((r.headers.get("Cookie")||"").split("; ").find(x=>x.startsWith(n+"="))||"").split("=").slice(1).join("=");
const safe=u=>({id:u.id,name:u.name,email:u.email,country:u.country,language:u.language,currency:u.currency,currency_unit:u.currency_unit||"standard",calendar:u.calendar,timezone:u.timezone||"UTC",week_start:u.week_start??1,date_locale:u.date_locale||u.language||"en",number_locale:u.number_locale||u.language||"en",settings_updated_at:u.settings_updated_at||null});
const code=()=>String(crypto.getRandomValues(new Uint32Array(1))[0]%1000000).padStart(6,"0");
const EMAIL=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD=/^(?=.*[A-Za-z])(?=.*\d).{10,}$/;
function validCurrency(v){try{new Intl.NumberFormat("en",{style:"currency",currency:v}).format(1);return /^[A-Z]{3}$/.test(v)}catch{return false}}
function validLocale(v){try{const a=Intl.getCanonicalLocales(v);new Intl.NumberFormat(a[0]);return !!a.length}catch{return false}}
function validTimezone(v){try{new Intl.DateTimeFormat("en",{timeZone:v});return true}catch{return false}}
async function limited(req,env,key){const now=Date.now(),window=now-900000,k=await sha(String(req.headers.get("CF-Connecting-IP")||"unknown")+":"+key);await env.DB.prepare("INSERT INTO rate_limits(rate_key,window_start,count) VALUES(?,?,1) ON CONFLICT(rate_key) DO UPDATE SET count=CASE WHEN window_start<? THEN 1 ELSE count+1 END,window_start=CASE WHEN window_start<? THEN excluded.window_start ELSE window_start END").bind(k,now,window,window).run();const r=await env.DB.prepare("SELECT count FROM rate_limits WHERE rate_key=?").bind(k).first();return (r?.count||0)>8}
async function verifyHuman(req,env,b){if(!env.TURNSTILE_SECRET_KEY||!env.TURNSTILE_SITE_KEY)return {ok:true,disabled:true};const response=String(b.turnstileToken||"");if(!response)return {ok:false,error:"لطفاً تأیید کنید که ربات نیستید."};const form=new FormData();form.set("secret",env.TURNSTILE_SECRET_KEY);form.set("response",response);const ip=req.headers.get("CF-Connecting-IP");if(ip)form.set("remoteip",ip);try{const r=await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify",{method:"POST",body:form});const result=await r.json();return {ok:!!result.success,error:"تأیید امنیتی ناموفق بود. دوباره تلاش کنید."}}catch{return {ok:false,error:"سرویس تأیید امنیتی موقتاً در دسترس نیست."}}}
async function mail(env,to,subject,html){if(!env.EMAIL_BRIDGE_URL||!env.EMAIL_BRIDGE_SECRET)throw Error("EMAIL_NOT_CONFIGURED");const r=await fetch(env.EMAIL_BRIDGE_URL,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({secret:env.EMAIL_BRIDGE_SECRET,to,subject,html}),redirect:"follow"});const j=await r.json().catch(()=>({}));if(!r.ok||j.success!==true)throw Error("EMAIL_DELIVERY_FAILED")}
async function issue(env,u,purpose){const c=code(),id=crypto.randomUUID(),now=Date.now();await env.DB.prepare("DELETE FROM auth_codes WHERE user_id=? AND purpose=?").bind(u.id,purpose).run();await env.DB.prepare("INSERT INTO auth_codes(id,user_id,code_hash,purpose,expires_at,created_at) VALUES(?,?,?,?,?,?)").bind(id,u.id,await sha(c),purpose,now+600000,now).run();const subject=purpose==="verify"?"تأیید ایمیل حساب هما":"بازیابی رمز عبور هما";const html='<div dir="rtl" style="font-family:Tahoma,Arial;padding:24px;color:#18213b"><h2>هما | هوشمندی در تصمیم مالی</h2><p>کد یک‌بارمصرف شما:</p><strong style="font-size:30px;letter-spacing:7px">'+c+'</strong><p>این کد تا ۱۰ دقیقه معتبر است.</p><p>اگر این درخواست از طرف شما نبوده، این پیام را نادیده بگیرید.</p></div>';try{await mail(env,u.email,subject,html)}catch(e){await env.DB.prepare("DELETE FROM auth_codes WHERE id=?").bind(id).run();throw e}}
async function session(env,u,remember){const t=token();await env.DB.prepare("INSERT INTO sessions(id,user_id,token_hash,expires_at,created_at) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),u.id,await sha(t),Date.now()+(remember?2592000000:86400000),Date.now()).run();return t}
async function current(req,env){const t=getCookie(req,"homa_session");if(!t)return null;return env.DB.prepare("SELECT u.id,u.name,u.email,u.country,u.language,u.currency,u.currency_unit,u.calendar,u.timezone,u.week_start,u.date_locale,u.number_locale,u.settings_updated_at FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>? AND u.verified=1").bind(await sha(t),Date.now()).first()}
const fail=(error,status=400,field)=>json({error,field},status);
async function route(req,env,path){
 if(req.method==="GET"&&path==="config")return json({turnstileSiteKey:env.TURNSTILE_SITE_KEY||""});
 if(req.method==="GET"&&path==="me"){const u=await current(req,env);return u?json({user:safe(u)}):fail("برای ادامه وارد حساب خود شوید.",401)}
 if(path==="logout"&&req.method==="POST"){const t=getCookie(req,"homa_session");if(t)await env.DB.prepare("DELETE FROM sessions WHERE token_hash=?").bind(await sha(t)).run();return json({success:true},200,{"set-cookie":cookie("",0)})}
 if(req.method!=="POST")return fail("روش ارسال درخواست معتبر نیست.",405);
 const b=await req.json().catch(()=>null);if(!b)return fail("اطلاعات ارسالی معتبر نیست.");
 const email=String(b.email||"").trim().toLowerCase();
 if(["register","verify","resend","login","forgot","reset"].includes(path)&&await limited(req,env,path+":"+(email||"anonymous")))return fail("تعداد تلاش‌ها بیش از حد مجاز است. ۱۵ دقیقه دیگر دوباره تلاش کنید.",429);
 if(path==="register"){
  if(!String(b.name||"").trim())return fail("نام کامل را وارد کنید.",400,"name");
  if(!EMAIL.test(email))return fail("آدرس ایمیل معتبر وارد کنید.",400,"email");
  if(!PASSWORD.test(String(b.password||"")))return fail("رمز عبور باید حداقل ۱۰ نویسه و شامل حروف انگلیسی و عدد باشد.",400,"password");
  if(b.password!==b.confirm)return fail("تکرار رمز عبور با رمز اصلی یکسان نیست.",400,"confirm");
  if(!/^[A-Z]{2}$/.test(String(b.country||"")))return fail("کشور معتبر انتخاب نشده است.",400,"country");
  if(!["fa","en"].includes(String(b.language||"en")))return fail("زبان برنامه معتبر نیست.",400,"language");
  if(!validCurrency(String(b.currency||"")))return fail("واحد پول معتبر نیست.",400,"currency");
  if(!["gregory","persian","islamic-umalqura","islamic"].includes(String(b.calendar||"gregory")))return fail("تقویم انتخاب‌شده معتبر نیست.",400,"calendar");
  if(b.currency_unit==="IRT"&&(b.country!=="IR"||b.currency!=="IRR"))return fail("تومان فقط همراه با ریال ایران قابل استفاده است.",400,"currency_unit");
  if(!validTimezone(String(b.timezone||"UTC")))return fail("منطقه زمانی کشور معتبر نیست.",400,"timezone");
  if(!Number.isInteger(Number(b.week_start))||Number(b.week_start)<0||Number(b.week_start)>6)return fail("روز آغاز هفته معتبر نیست.",400,"week_start");
  if(!validLocale(String(b.date_locale||b.language||"en"))||!validLocale(String(b.number_locale||b.language||"en")))return fail("قالب زبان و اعداد معتبر نیست.",400,"locale");
  const human=await verifyHuman(req,env,b);if(!human.ok)return fail(human.error,403,"turnstile");
  if(await env.DB.prepare("SELECT id FROM users WHERE email=?").bind(email).first())return fail("با این ایمیل قبلاً حساب ساخته شده است. وارد شوید یا رمز را بازیابی کنید.",409,"email");
  const u={id:crypto.randomUUID(),name:String(b.name).trim().slice(0,100),email,country:b.country,language:String(b.language||"en"),currency:String(b.currency||"USD"),currency_unit:String(b.currency_unit||"standard"),calendar:String(b.calendar||"gregory"),timezone:String(b.timezone||"UTC"),week_start:Number.isInteger(Number(b.week_start))?Number(b.week_start):1,date_locale:String(b.date_locale||b.language||"en"),number_locale:String(b.number_locale||b.language||"en")};
  const salt=randomHex();
  await env.DB.prepare("INSERT INTO users(id,name,email,password_hash,password_salt,country,language,currency,currency_unit,calendar,timezone,week_start,date_locale,number_locale,settings_updated_at,verified,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,?)").bind(u.id,u.name,email,await hash(b.password,salt),salt,u.country,u.language,u.currency,u.currency_unit,u.calendar,u.timezone,u.week_start,u.date_locale,u.number_locale,Date.now(),Date.now()).run();
  try{await issue(env,u,"verify")}catch(e){await env.DB.batch([env.DB.prepare("DELETE FROM auth_codes WHERE user_id=?").bind(u.id),env.DB.prepare("DELETE FROM users WHERE id=?").bind(u.id)]);return fail(e.message==="EMAIL_NOT_CONFIGURED"?"سامانه ارسال ایمیل هنوز پیکربندی نشده است؛ حساب ساخته نشد.": "ارسال ایمیل تأیید ناموفق بود؛ حساب موقت پاک‌سازی شد. کمی بعد دوباره تلاش کنید.",502)}
  return json({success:true});
 }
 if(path==="verify"||path==="resend"){
  if(!EMAIL.test(email))return fail("ایمیل معتبر وارد کنید.",400,"email");
  const u=await env.DB.prepare("SELECT * FROM users WHERE email=?").bind(email).first();if(!u)return fail("حسابی با این ایمیل پیدا نشد.",404);
  if(path==="resend"){if(u.verified)return fail("ایمیل این حساب قبلاً تأیید شده است.");try{await issue(env,u,"verify");return json({success:true})}catch{return fail("ارسال ایمیل انجام نشد. تنظیمات ایمیل را بررسی کنید و دوباره تلاش کنید.",502)}}
  const c=await env.DB.prepare("SELECT id,code_hash FROM auth_codes WHERE user_id=? AND purpose=? AND expires_at>? ORDER BY created_at DESC LIMIT 1").bind(u.id,"verify",Date.now()).first();
  if(!c||c.code_hash!==await sha(String(b.code||"")))return fail("کد تأیید اشتباه است یا اعتبار آن تمام شده است.");
  await env.DB.batch([env.DB.prepare("UPDATE users SET verified=1 WHERE id=?").bind(u.id),env.DB.prepare("DELETE FROM auth_codes WHERE user_id=? AND purpose=?").bind(u.id,"verify")]);
  const t=await session(env,u,true);return json({user:safe(u)},200,{"set-cookie":cookie(t,2592000)});
 }
 if(path==="login"){
  if(!EMAIL.test(email))return fail("آدرس ایمیل معتبر وارد کنید.",400,"email");
  if(!String(b.password||""))return fail("رمز عبور را وارد کنید.",400,"password");
  const human=await verifyHuman(req,env,b);if(!human.ok)return fail(human.error,403,"turnstile");
  const u=await env.DB.prepare("SELECT * FROM users WHERE email=?").bind(email).first();
  if(!u||u.password_hash!==await hash(String(b.password),u.password_salt))return fail("ایمیل یا رمز عبور صحیح نیست.",401);
  if(!u.verified)return fail("ابتدا ایمیل خود را تأیید کنید. در صورت نیاز کد را دوباره ارسال کنید.",403);
  const t=await session(env,u,!!b.remember);return json({user:safe(u)},200,{"set-cookie":cookie(t,b.remember?2592000:86400)});
 }
 if(path==="forgot"){
  if(!EMAIL.test(email))return fail("آدرس ایمیل معتبر وارد کنید.",400,"email");
  const human=await verifyHuman(req,env,b);if(!human.ok)return fail(human.error,403,"turnstile");
  const u=await env.DB.prepare("SELECT * FROM users WHERE email=?").bind(email).first();
  if(u&&u.verified){try{await issue(env,u,"reset")}catch{return fail("ارسال ایمیل بازیابی انجام نشد. تنظیمات ارسال ایمیل را بررسی کنید.",502)}}
  return json({success:true});
 }
 if(path==="reset"){
  if(!EMAIL.test(email))return fail("آدرس ایمیل معتبر وارد کنید.",400,"email");
  if(!/^\d{6}$/.test(String(b.code||"")))return fail("کد بازیابی باید شش رقم باشد.",400,"code");
  if(!PASSWORD.test(String(b.password||"")))return fail("رمز جدید باید حداقل ۱۰ نویسه و شامل حروف انگلیسی و عدد باشد.",400,"password");
  const u=await env.DB.prepare("SELECT * FROM users WHERE email=?").bind(email).first();if(!u)return fail("کد بازیابی معتبر نیست یا منقضی شده است.");
  const c=await env.DB.prepare("SELECT id,code_hash FROM auth_codes WHERE user_id=? AND purpose=? AND expires_at>? ORDER BY created_at DESC LIMIT 1").bind(u.id,"reset",Date.now()).first();
  if(!c||c.code_hash!==await sha(String(b.code)))return fail("کد بازیابی اشتباه است یا اعتبار آن تمام شده است.");
  const salt=randomHex();await env.DB.batch([env.DB.prepare("UPDATE users SET password_hash=?,password_salt=? WHERE id=?").bind(await hash(b.password,salt),salt,u.id),env.DB.prepare("DELETE FROM sessions WHERE user_id=?").bind(u.id),env.DB.prepare("DELETE FROM auth_codes WHERE user_id=? AND purpose=?").bind(u.id,"reset")]);return json({success:true});
 }
 if(path==="settings"){
  const t=getCookie(req,"homa_session");if(!t)return fail("برای تغییر تنظیمات ابتدا وارد حساب شوید.",401);
  const u=await current(req,env);if(!u)return fail("نشست شما منقضی شده است؛ دوباره وارد شوید.",401);
  const language=String(b.language||u.language||"en"),currency=String(b.currency||u.currency||"USD"),calendar=String(b.calendar||u.calendar||"gregory");
  const country=String(b.country||u.country||"US"),currencyUnit=String(b.currency_unit||u.currency_unit||"standard");
  const timezone=String(b.timezone||u.timezone||"UTC"),week=Number.isInteger(Number(b.week_start))?Number(b.week_start):Number(u.week_start??1);
  const dateLocale=String(b.date_locale||u.date_locale||language),numberLocale=String(b.number_locale||u.number_locale||language);
  if(!/^[A-Z]{2}$/.test(country)||!validCurrency(currency)||!["fa","en"].includes(language)||!["gregory","persian","islamic-umalqura","islamic"].includes(calendar)||week<0||week>6||!validTimezone(timezone)||!validLocale(dateLocale)||!validLocale(numberLocale))return fail("یکی از تنظیمات انتخاب‌شده معتبر نیست.");
  if(currencyUnit==="IRT"&&(country!=="IR"||currency!=="IRR"))return fail("تومان فقط همراه با ریال ایران قابل انتخاب است.");
  await env.DB.prepare("UPDATE users SET country=?,language=?,currency=?,currency_unit=?,calendar=?,timezone=?,week_start=?,date_locale=?,number_locale=?,settings_updated_at=? WHERE id=?").bind(country,language,currency,currencyUnit,calendar,timezone,week,dateLocale,numberLocale,Date.now(),u.id).run();
  const updated=await env.DB.prepare("SELECT id,name,email,country,language,currency,currency_unit,calendar,timezone,week_start,date_locale,number_locale,settings_updated_at FROM users WHERE id=?").bind(u.id).first();return json({user:safe(updated)});
 }
 return fail("این مسیر در سامانه وجود ندارد.",404);
}
export async function onRequest({request,env,params}){try{return await route(request,env,Array.isArray(params.path)?params.path.join("/"):String(params.path||""))}catch(e){return json({error:"خطای داخلی سامانه رخ داد. کمی بعد دوباره تلاش کنید."},500)}}
