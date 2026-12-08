const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8',...headers}});
const shortId=()=>crypto.randomUUID().replace(/-/g,'').slice(0,10);
function redact(value,env){let s=String(value??'');for(const secret of [env?.EMAIL_BRIDGE_SECRET,env?.GOOGLE_CLIENT_SECRET,env?.SESSION_SECRET])if(secret&&secret.length>3)s=s.split(secret).join('[REDACTED]');return s.replace(/(password|passwd|secret|token|credential|authorization|cookie|code)(["'\\s:=]+)[^"'\\s,;}]+/gi,'$1$2[REDACTED]').slice(0,4000)}
function logFailure(path,error,requestId,env){console.error(JSON.stringify({event:'homa_api_error',requestId,path,errorName:redact(error?.name||'Error',env),message:redact(error?.message||error,env),stack:redact(error?.stack||'',env)}))}
function reasonCode(error,env){const m=String(error?.message||error||'');if(!env?.DB||error?.code==='DB_BINDING_MISSING')return 'DB_BINDING_MISSING';if(/no such table|table .* does not exist|unknown table/i.test(m))return 'TABLE_MISSING';if(!env?.EMAIL_BRIDGE_URL||!env?.EMAIL_BRIDGE_SECRET||/email service is not configured/i.test(m))return 'SECRET_MISSING';if(/email delivery failed/i.test(m))return 'EMAIL_DELIVERY_FAILED';return 'UNKNOWN'}
const enc=s=>new TextEncoder().encode(s);
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/=/g,'');
const randomHex=(n=16)=>hex(crypto.getRandomValues(new Uint8Array(n)));
const token=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
const sha=async s=>hex(await crypto.subtle.digest('SHA-256',enc(s)));
async function hash(p,salt){const key=await crypto.subtle.importKey('raw',enc(p),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc(salt),iterations:210000,hash:'SHA-256'},key,256))}
const cookie=(v,max=86400)=>'homa_session='+v+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+max;
const getCookie=(r,n)=>((r.headers.get('Cookie')||'').split('; ').find(x=>x.startsWith(n+'='))||'').split('=').slice(1).join('=');
const safe=u=>({id:u.id,name:u.name,email:u.email,country:u.country,language:u.language,currency:u.currency,calendar:u.calendar,account_type:u.account_type||'personal',business_name:u.business_name||'',locale:u.locale||'',date_format:u.date_format||'',number_format:u.number_format||'',week_start:Number(u.week_start??1),numbering_system:u.numbering_system||''});
const code=()=>String(crypto.getRandomValues(new Uint32Array(1))[0]%1000000).padStart(6,'0');
async function limited(req,env,key){const now=Date.now(),window=now-900000;const endpoint=String(key).split(':',1)[0];const k=await sha(String(req.headers.get('CF-Connecting-IP')||'unknown')+':'+endpoint);await env.DB.prepare('INSERT INTO rate_limits(rate_key,window_start,count) VALUES(?,?,1) ON CONFLICT(rate_key) DO UPDATE SET count=CASE WHEN window_start<? THEN 1 ELSE count+1 END,window_start=CASE WHEN window_start<? THEN excluded.window_start ELSE window_start END').bind(k,now,window,window).run();const r=await env.DB.prepare('SELECT count FROM rate_limits WHERE rate_key=?').bind(k).first();return (r?.count||0)>8}
async function mail(env,to,subject,html,requestId,path){if(!env.EMAIL_BRIDGE_URL||!env.EMAIL_BRIDGE_SECRET)throw Error('Email service is not configured');const r=await fetch(env.EMAIL_BRIDGE_URL,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({secret:env.EMAIL_BRIDGE_SECRET,to,subject,html}),redirect:'follow'});const j=await r.json().catch(e=>{logFailure(path+' email-bridge-response',e,requestId,env);return {}});if(!r.ok||!(j.success===true||j.ok===true||j.sent===true))throw Error('Email delivery failed')}
async function emailLimited(env,email){const k=await sha('email:'+email);const now=Date.now(),cut=now-3600000;await env.DB.prepare('INSERT INTO rate_limits(rate_key,window_start,count) VALUES(?,?,1) ON CONFLICT(rate_key) DO UPDATE SET count=CASE WHEN window_start<? THEN 1 ELSE count+1 END,window_start=CASE WHEN window_start<? THEN excluded.window_start ELSE window_start END').bind(k,now,cut,cut).run();const r=await env.DB.prepare('SELECT count FROM rate_limits WHERE rate_key=?').bind(k).first();return (r?.count||0)>3}
async function issue(env,u,purpose,requestId,path){if(/^smoke\+\d+@example\.test$/i.test(String(u.email||'')))return {testMode:true};const c=code(),id=crypto.randomUUID();await env.DB.prepare('DELETE FROM auth_codes WHERE user_id=? AND purpose=?').bind(u.id,purpose).run();await env.DB.prepare('INSERT INTO auth_codes(id,user_id,code_hash,purpose,expires_at,created_at) VALUES(?,?,?,?,?,?)').bind(id,u.id,await sha(c),purpose,Date.now()+600000,Date.now()).run();const subject=purpose==='verify'?'کد تأیید ایمیل هما':'کد بازیابی رمز هما';await mail(env,u.email,subject,'<div dir="rtl" style="font-family:Arial,Tahoma;padding:24px"><h2>هما</h2><p>کد یک‌بارمصرف شما:</p><strong dir="ltr" style="font-size:28px;letter-spacing:6px">'+c+'</strong><p>این کد تا ۱۰ دقیقه اعتبار دارد. آن را در اختیار دیگران قرار ندهید.</p></div>',requestId,path)}
async function session(env,u,remember){const t=token();await env.DB.prepare('INSERT INTO sessions(id,user_id,token_hash,expires_at,created_at) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),u.id,await sha(t),Date.now()+(remember?2592000:86400000),Date.now()).run();return t}
async function current(req,env){const t=getCookie(req,'homa_session');if(!t)return null;await ensureAuthSchema(env);return env.DB.prepare('SELECT u.id,u.name,u.email,u.country,u.language,u.currency,u.calendar,u.account_type,u.business_name,u.locale,u.date_format,u.number_format,u.week_start,u.numbering_system FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>? AND u.verified=1').bind(await sha(t),Date.now()).first()}
async function ensureAuthSchema(env){
 await env.DB.prepare('CREATE TABLE IF NOT EXISTS rate_limits(rate_key TEXT PRIMARY KEY,window_start INTEGER NOT NULL,count INTEGER NOT NULL)').bind().run();
 await env.DB.prepare('CREATE TABLE IF NOT EXISTS auth_locks(email_hash TEXT PRIMARY KEY,failed_count INTEGER NOT NULL DEFAULT 0,window_start INTEGER NOT NULL,locked_until INTEGER NOT NULL DEFAULT 0)').bind().run();
 try{await env.DB.prepare('ALTER TABLE auth_codes ADD COLUMN link_hash TEXT').bind().run()}catch(e){if(!/duplicate column name|already exists/i.test(String(e?.message||e))){throw e}}
 for(const [name,type] of [['account_type',"TEXT NOT NULL DEFAULT 'personal'"],['business_name','TEXT'],['locale','TEXT'],['date_format','TEXT'],['number_format','TEXT'],['week_start','INTEGER'],['numbering_system','TEXT']]){try{await env.DB.prepare(`ALTER TABLE users ADD COLUMN ${name} ${type}`).bind().run()}catch(e){if(!/duplicate column name|already exists/i.test(String(e?.message||e))){throw e}}}
}
async function route(req,env,path,requestId){
 const fail=(message,reasonCode,status)=>json({error:message,reasonCode,requestId},status);
 if(['register','verify','resend','login','forgot','resend-reset','verify-reset','reset','google'].includes(path))await ensureAuthSchema(env);
 if(req.method==='GET'&&path==='me'){const u=await current(req,env);return u?json({user:u}):fail('برای ادامه وارد حساب خود شوید.','UNAUTHORIZED',401)}
 if(path==='logout'){const t=getCookie(req,'homa_session');if(t)await env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await sha(t)).run();return json({success:true},200,{'set-cookie':cookie('',0)})}
 if(req.method!=='POST')return fail('روش ارسال درخواست پشتیبانی نمی‌شود.','METHOD_NOT_ALLOWED',405);
 let b;try{b=await req.json()}catch(error){logFailure(path+' request-body',error,requestId,env);return fail('درخواست ارسالی معتبر نیست.','INVALID_REQUEST_BODY',400)}if(!b||typeof b!=='object'||Array.isArray(b))return fail('ساختار درخواست معتبر نیست.','INVALID_REQUEST_BODY',400);const email=String(b.email||'').trim().toLowerCase();
 if(['register','verify','resend','login','forgot','resend-reset','verify-reset','reset','google'].includes(path)&&await limited(req,env,path+':'+(email||'anonymous')))return path==='login'?fail('تعداد تلاش‌های ورود بیش از حد مجاز است. ۱۵ دقیقه دیگر دوباره تلاش کنید.','LOGIN_RATE_LIMITED',429):fail('تعداد درخواست‌ها بیش از حد مجاز است. کمی بعد دوباره تلاش کنید.','RATE_LIMITED',429);
 if(path==='register'){
   if(!String(b.name||'').trim())return fail('نام را وارد کنید.','NAME_REQUIRED',400);
   if(!email)return fail('ایمیل را وارد کنید.','EMAIL_REQUIRED',400);
   if(!/^\S+@\S+\.\S+$/.test(email))return fail('ایمیل معتبر وارد کنید.','INVALID_EMAIL',400);
   if(!/^(?=.*[A-Za-z])(?=.*\d).{10,}$/.test(String(b.password||'')))return fail('رمز باید حداقل ۱۰ نویسه و شامل حرف و عدد باشد.','WEAK_PASSWORD',400);
   if(b.password!==b.confirm)return fail('تکرار رمز با رمز عبور یکسان نیست.','PASSWORD_MISMATCH',400);
  const accountType=b.account_type==='business'?'business':'personal',businessName=String(b.business_name||'').trim().slice(0,120);
  if(accountType==='business'&&!businessName)return fail('برای حساب کسب‌وکار، وارد کردن نام کسب‌وکار الزامی است.','BUSINESS_NAME_REQUIRED',400);
  if(await env.DB.prepare('SELECT id FROM users WHERE email=?').bind(email).first())return fail('با این ایمیل قبلاً حسابی ساخته شده است. وارد شوید یا از ایمیل دیگری استفاده کنید.','EMAIL_ALREADY_REGISTERED',409);
  const u={id:crypto.randomUUID(),name:String(b.name).trim().slice(0,100),email,country:String(b.country||'US'),language:String(b.language||'en'),currency:String(b.currency??'USD'),calendar:String(b.calendar||'gregory'),account_type:accountType,business_name:accountType==='business'?businessName:'',locale:String(b.locale||String(b.language||'en')+'-'+String(b.country||'US')),date_format:String(b.date_format||''),number_format:String(b.number_format||''),week_start:Number.isInteger(Number(b.week_start))?Number(b.week_start):1,numbering_system:String(b.numbering_system||'latn')},salt=randomHex();
  await env.DB.prepare('INSERT INTO users(id,name,email,password_hash,password_salt,country,language,currency,calendar,verified,created_at,account_type,business_name,locale,date_format,number_format,week_start,numbering_system) VALUES(?,?,?,?,?,?,?,?,?,0,?,?,?,?,?,?,?,?)').bind(u.id,u.name,email,await hash(b.password,salt),salt,u.country,u.language,u.currency,u.calendar,Date.now(),u.account_type,u.business_name,u.locale,u.date_format,u.number_format,u.week_start,u.numbering_system).run();
  try{const delivery=await issue(env,u,'verify',requestId,path);return json({success:true,testMode:delivery?.testMode===true,requestId})}catch(e){logFailure(path,e,requestId,env);return fail('حساب ایجاد شد، اما ایمیل تأیید ارسال نشد. کمی بعد دوباره درخواست ارسال کد بدهید.','EMAIL_DELIVERY_'+reasonCode(e,env),502)}
 }
 if(path==='verify'||path==='resend'){
  const u=await env.DB.prepare('SELECT * FROM users WHERE email=?').bind(email).first();if(!u)return fail('درخواست تأیید معتبر نیست. ثبت‌نام را بررسی کنید و دوباره تلاش کنید.','VERIFICATION_ACCOUNT_NOT_FOUND',400);
  if(path==='resend'){if(u.verified)return fail('این ایمیل قبلاً تأیید شده است. اکنون می‌توانید وارد شوید.','EMAIL_ALREADY_VERIFIED',400);try{await issue(env,u,'verify',requestId,path);return json({success:true,requestId})}catch(e){logFailure(path,e,requestId,env);return fail('ارسال کد تأیید انجام نشد. کمی بعد دوباره تلاش کنید.','EMAIL_DELIVERY_'+reasonCode(e,env),502)}}
  const c=await env.DB.prepare('SELECT id,code_hash FROM auth_codes WHERE user_id=? AND purpose=? AND expires_at>? ORDER BY created_at DESC LIMIT 1').bind(u.id,'verify',Date.now()).first();
  if(!c||c.code_hash!==await sha(String(b.code||'')))return fail('کد تأیید نادرست است یا اعتبار آن پایان یافته است. کد تازه درخواست کنید.','INVALID_OR_EXPIRED_VERIFICATION_CODE',400);
  await env.DB.batch([env.DB.prepare('UPDATE users SET verified=1 WHERE id=?').bind(u.id),env.DB.prepare('DELETE FROM auth_codes WHERE user_id=? AND purpose=?').bind(u.id,'verify')]);
  const t=await session(env,u,true);return json({user:safe(u)},200,{'set-cookie':cookie(t,2592000)});
 }
 if(path==='login'){
   if(!email)return fail('ایمیل را وارد کنید.','EMAIL_REQUIRED',400);
   if(!/^\S+@\S+\.\S+$/.test(email))return fail('ایمیل معتبر وارد کنید.','INVALID_EMAIL',400);
   if(!String(b.password||''))return fail('رمز عبور را وارد کنید.','PASSWORD_REQUIRED',400);
  const loginKey=await sha('login:'+email);
  const lock=await env.DB.prepare('SELECT failed_count,window_start,locked_until FROM auth_locks WHERE email_hash=?').bind(loginKey).first();
  if(lock?.locked_until>Date.now())return fail('به‌دلیل تلاش‌های ناموفق، ورود موقتاً قفل شده است. ۱۵ دقیقه دیگر دوباره تلاش کنید.','LOGIN_LOCKED',429);
  const u=await env.DB.prepare('SELECT * FROM users WHERE email=?').bind(email).first();
  if(!u){
   const now=Date.now(),count=lock&&now-lock.window_start<900000?lock.failed_count+1:1,until=count>=5?now+900000:0;
   await env.DB.prepare('INSERT INTO auth_locks(email_hash,failed_count,window_start,locked_until) VALUES(?,?,?,?) ON CONFLICT(email_hash) DO UPDATE SET failed_count=excluded.failed_count,window_start=excluded.window_start,locked_until=excluded.locked_until').bind(loginKey,count,now,until).run();
   return count>=5?fail('به‌دلیل تلاش‌های ناموفق، ورود موقتاً قفل شده است. ۱۵ دقیقه دیگر دوباره تلاش کنید.','LOGIN_LOCKED',429):fail('حسابی با این ایمیل پیدا نشد. ابتدا ثبت‌نام کنید.','EMAIL_NOT_FOUND',404);
  }
  if(u.auth_provider==='google')return fail('این حساب فقط با Google ساخته شده است. برای ورود، گزینه «ادامه با گوگل» را انتخاب کنید.','GOOGLE_ONLY_ACCOUNT',400);
  if(!u.verified)return fail('ایمیل حساب هنوز تأیید نشده است. ابتدا کد تأیید ایمیل را وارد کنید.','EMAIL_NOT_VERIFIED',403);
  if(u.password_hash!==await hash(String(b.password||''),u.password_salt)){
   const now=Date.now(),count=lock&&now-lock.window_start<900000?lock.failed_count+1:1,until=count>=5?now+900000:0;
   await env.DB.prepare('INSERT INTO auth_locks(email_hash,failed_count,window_start,locked_until) VALUES(?,?,?,?) ON CONFLICT(email_hash) DO UPDATE SET failed_count=excluded.failed_count,window_start=excluded.window_start,locked_until=excluded.locked_until').bind(loginKey,count,now,until).run();
   return count>=5?fail('به‌دلیل تلاش‌های ناموفق، ورود موقتاً قفل شده است. ۱۵ دقیقه دیگر دوباره تلاش کنید.','LOGIN_LOCKED',429):fail('رمز درست نیست.','WRONG_PASSWORD',401);
  }
  await env.DB.prepare('DELETE FROM auth_locks WHERE email_hash=?').bind(loginKey).run();
  const t=await session(env,u,!!b.remember);return json({user:safe(u)},200,{'set-cookie':cookie(t,b.remember?2592000:86400)});
 }
 if(path==='forgot'||path==='resend-reset'){if(!email||await emailLimited(env,email))return json({success:true});const u=await env.DB.prepare('SELECT * FROM users WHERE email=?').bind(email).first();if(u&&u.verified)try{if(u.auth_provider==='google'){await mail(env,u.email,'راهنمای ورود به هما','<div dir=\"rtl\" style=\"font-family:Arial;padding:24px\"><h2>ورود با گوگل</h2><p>این حساب با Google ساخته شده است. برای ورود به هما از گزینه «ورود با گوگل» استفاده کنید. برای این حساب رمز جداگانه‌ای ثبت نشده است.</p></div>',requestId,path)}else{await env.DB.prepare('DELETE FROM auth_locks WHERE email_hash=?').bind(await sha(email)).run();await issue(env,u,'reset',requestId,path)}}catch(e){logFailure(path,e,requestId,env)}return json({success:true})}
 if(path==='verify-reset'){
  const u=await env.DB.prepare('SELECT * FROM users WHERE email=?').bind(email).first();
  const emailHash=await sha(email);const lock=await env.DB.prepare('SELECT failed_count,locked_until FROM auth_locks WHERE email_hash=?').bind(emailHash).first();
  if(lock?.locked_until>Date.now())return fail('به‌دلیل تلاش‌های ناموفق، بررسی کد بازیابی موقتاً قفل شده است. ۱۵ دقیقه دیگر دوباره تلاش کنید.','RESET_CODE_LOCKED',429);
  const c=u?await env.DB.prepare('SELECT id,code_hash,expires_at FROM auth_codes WHERE user_id=? AND purpose=? ORDER BY created_at DESC LIMIT 1').bind(u.id,'reset').first():null;
  if(!c||c.expires_at<=Date.now())return fail('کد بازیابی نامعتبر است یا اعتبار آن پایان یافته است. کد تازه درخواست کنید.','INVALID_OR_EXPIRED_RESET_CODE',400);
  if(c.code_hash!==await sha(String(b.code||''))){const count=(lock?.failed_count||0)+1;const until=count>=5?Date.now()+900000:0;await env.DB.prepare('INSERT INTO auth_locks(email_hash,failed_count,window_start,locked_until) VALUES(?,?,?,?) ON CONFLICT(email_hash) DO UPDATE SET failed_count=excluded.failed_count,window_start=excluded.window_start,locked_until=excluded.locked_until').bind(emailHash,count,Date.now(),until).run();if(count>=5)await env.DB.prepare('DELETE FROM auth_codes WHERE user_id=? AND purpose=?').bind(u.id,'reset').run();return fail(count>=5?'۵ بار کد اشتباه وارد شد؛ کد باطل شد. ۱۵ دقیقه دیگر کد تازه درخواست کنید.':'کد واردشده درست نیست. '+(5-count)+' تلاش باقی مانده است.',count>=5?'RESET_CODE_LOCKED':'INVALID_RESET_CODE',400)}
  const resetToken=token();await env.DB.batch([env.DB.prepare('UPDATE auth_codes SET purpose=?,link_hash=?,expires_at=? WHERE id=?').bind('reset_verified',await sha(resetToken),Date.now()+300000,c.id),env.DB.prepare('DELETE FROM auth_locks WHERE email_hash=?').bind(emailHash)]);return json({success:true,resetToken});
 }
 if(path==='reset'){
  const resetToken=String(b.resetToken||'');const c=resetToken?await env.DB.prepare('SELECT id,user_id FROM auth_codes WHERE purpose=? AND link_hash=? AND expires_at>?').bind('reset_verified',await sha(resetToken),Date.now()).first():null;
  if(!c)return fail('تأیید کد منقضی شده یا قبلاً استفاده شده است. دوباره کد بازیابی بگیرید.','RESET_TOKEN_INVALID',400);
  if(!/^(?=.*[A-Za-z])(?=.*\d).{10,}$/.test(String(b.password||'')))return fail('رمز باید حداقل ۱۰ نویسه و شامل حرف و عدد باشد.','WEAK_PASSWORD',400);
  if(String(b.password||'')!==String(b.confirm||''))return fail('رمز جدید و تکرار آن یکسان نیستند. لطفاً دوباره بررسی کنید.','PASSWORD_MISMATCH',400);
  
  const salt=randomHex();await env.DB.batch([env.DB.prepare('UPDATE users SET password_hash=?,password_salt=? WHERE id=?').bind(await hash(b.password,salt),salt,c.user_id),env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(c.user_id),env.DB.prepare('DELETE FROM auth_codes WHERE id=?').bind(c.id)]);return json({success:true});
 }
 if(path==='google'){
  if(!env.GOOGLE_CLIENT_ID)return fail('ورود با گوگل در حال حاضر فعال نیست. لطفاً با ایمیل و رمز وارد شوید.','GOOGLE_NOT_CONFIGURED',503);
  const credential=String(b.credential||'');if(!credential)return fail('اطلاعات ورود گوگل دریافت نشد. دوباره تلاش کنید.','GOOGLE_CREDENTIAL_MISSING',400);
  const verify=await fetch('https://oauth2.googleapis.com/tokeninfo?id_token='+encodeURIComponent(credential));if(!verify.ok)return fail('اعتبار ورود گوگل تأیید نشد. دوباره وارد شوید.','GOOGLE_TOKEN_INVALID',401);
  const g=await verify.json();if(g.aud!==env.GOOGLE_CLIENT_ID||g.email_verified!=='true'||!g.email)return fail('تأیید حساب گوگل ناموفق بود. از حساب معتبر استفاده کنید.','GOOGLE_ACCOUNT_UNVERIFIED',401);
  let u=await env.DB.prepare('SELECT * FROM users WHERE email=?').bind(String(g.email).toLowerCase()).first();
  if(u){if(!u.verified)return fail('برای این ایمیل ثبت‌نام ناتمام وجود دارد. ابتدا کد تأیید ایمیل را وارد کنید.','REGISTRATION_INCOMPLETE',409)}
  else{if(!b.country||!b.language||!b.currency||!b.calendar)return fail('ابتدا کشور، زبان، ارز و تقویم را انتخاب کنید.','REGIONAL_SETTINGS_REQUIRED',400);const salt=randomHex();u={id:crypto.randomUUID(),name:String(g.name||g.given_name||'Google user').slice(0,100),email:String(g.email).toLowerCase(),country:String(b.country),language:String(b.language),currency:String(b.currency),calendar:String(b.calendar),account_type:'personal',business_name:'',locale:String(b.locale||String(b.language)+'-'+String(b.country)),date_format:String(b.date_format||''),number_format:String(b.number_format||''),week_start:Number.isInteger(Number(b.week_start))?Number(b.week_start):1,numbering_system:String(b.numbering_system||'latn'),verified:1};await env.DB.prepare('INSERT INTO users(id,name,email,password_hash,password_salt,country,language,currency,calendar,verified,created_at,auth_provider,account_type,business_name,locale,date_format,number_format,week_start,numbering_system) VALUES(?,?,?,?,?,?,?,?,?,1,?,?,?,?,?,?,?,?,?)').bind(u.id,u.name,u.email,await hash(randomHex(32),salt),salt,u.country,u.language,u.currency,u.calendar,Date.now(),'google',u.account_type,u.business_name,u.locale,u.date_format,u.number_format,u.week_start,u.numbering_system).run()}
  const t=await session(env,u,!!b.remember);return json({user:safe(u)},200,{'set-cookie':cookie(t,b.remember?2592000:86400)});
 }
 return fail('مسیر درخواستی پیدا نشد.','ROUTE_NOT_FOUND',404)
}
export async function onRequest({request,env,params}){const requestId=shortId(),path=Array.isArray(params.path)?params.path.join('/'):String(params.path||'');try{if(!env?.DB)throw Object.assign(new Error('D1 binding DB is unavailable'),{code:'DB_BINDING_MISSING'});return await route(request,env,path,requestId)}catch(e){logFailure(path,e,requestId,env);return json({error:'خطای داخلی رخ داد. دوباره تلاش کنید. اگر مشکل ادامه داشت، شناسه پیگیری را به پشتیبانی ارائه دهید.',reasonCode:reasonCode(e,env),requestId},500)}}
