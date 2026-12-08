import localeManifest from "../../../i18n/manifest.json";
import i18n_fa from "../../../i18n/fa.json";
import i18n_prs from "../../../i18n/prs.json";
import i18n_en from "../../../i18n/en.json";
import i18n_ar from "../../../i18n/ar.json";
import i18n_ckb from "../../../i18n/ckb.json";
import i18n_kmr from "../../../i18n/kmr.json";
import i18n_tr from "../../../i18n/tr.json";
import i18n_az from "../../../i18n/az.json";
import i18n_ur from "../../../i18n/ur.json";
import i18n_ps from "../../../i18n/ps.json";
import i18n_he from "../../../i18n/he.json";
import i18n_ru from "../../../i18n/ru.json";
import i18n_de from "../../../i18n/de.json";
import i18n_fr from "../../../i18n/fr.json";
import i18n_es from "../../../i18n/es.json";
import i18n_pt from "../../../i18n/pt.json";
import i18n_it from "../../../i18n/it.json";
import i18n_zh from "../../../i18n/zh.json";
import i18n_ja from "../../../i18n/ja.json";
import i18n_ko from "../../../i18n/ko.json";
import i18n_hi from "../../../i18n/hi.json";
import i18n_bn from "../../../i18n/bn.json";
import i18n_id from "../../../i18n/id.json";
import i18n_ms from "../../../i18n/ms.json";
import i18n_nl from "../../../i18n/nl.json";
import i18n_pl from "../../../i18n/pl.json";
import i18n_uk from "../../../i18n/uk.json";
import i18n_sv from "../../../i18n/sv.json";
import i18n_th from "../../../i18n/th.json";
import i18n_vi from "../../../i18n/vi.json";
const EMAIL_LOCALES={fa:i18n_fa,prs:i18n_prs,en:i18n_en,ar:i18n_ar,ckb:i18n_ckb,kmr:i18n_kmr,tr:i18n_tr,az:i18n_az,ur:i18n_ur,ps:i18n_ps,he:i18n_he,ru:i18n_ru,de:i18n_de,fr:i18n_fr,es:i18n_es,pt:i18n_pt,it:i18n_it,zh:i18n_zh,ja:i18n_ja,ko:i18n_ko,hi:i18n_hi,bn:i18n_bn,id:i18n_id,ms:i18n_ms,nl:i18n_nl,pl:i18n_pl,uk:i18n_uk,sv:i18n_sv,th:i18n_th,vi:i18n_vi};
const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8",...headers}});
const enc=s=>new TextEncoder().encode(s),hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");
const randomHex=(n=16)=>hex(crypto.getRandomValues(new Uint8Array(n))),token=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
const sha=async s=>hex(await crypto.subtle.digest("SHA-256",enc(s)));
const PASSWORD_HASH_ITERATIONS=100000;
function decodeB64Url(value){const raw=String(value||"").replace(/-/g,"+").replace(/_/g,"/");const padded=raw+"=".repeat((4-raw.length%4)%4);const binary=atob(padded);return Uint8Array.from(binary,c=>c.charCodeAt(0))}
async function derivePasswordBits(password,salt,iterations){const key=await crypto.subtle.importKey("raw",enc(password),"PBKDF2",false,["deriveBits"]);return new Uint8Array(await crypto.subtle.deriveBits({name:"PBKDF2",salt,iterations,hash:"SHA-256"},key,256))}
function equalBytes(a,b){if(a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a[i]^b[i];return diff===0}
async function hashPassword(password){const salt=crypto.getRandomValues(new Uint8Array(16));const derived=await derivePasswordBits(password,salt,PASSWORD_HASH_ITERATIONS);const saltText=b64(salt),hashText=b64(derived);return {passwordHash:"pbkdf2$"+PASSWORD_HASH_ITERATIONS+"$"+saltText+"$"+hashText,passwordSalt:saltText}}
async function verifyPassword(password,user){
 const stored=String(user?.password_hash||"");
 if(stored.startsWith("pbkdf2$")){
  const parts=stored.split("$");
  if(parts.length!==4||parts[0]!=="pbkdf2")return {valid:false,needsUpgrade:false};
  const iterations=Number(parts[1]);
  if(!Number.isInteger(iterations)||iterations<1||iterations>PASSWORD_HASH_ITERATIONS)return {valid:false,needsUpgrade:false};
  let salt,expected;
  try{salt=decodeB64Url(parts[2]);expected=decodeB64Url(parts[3])}catch{return {valid:false,needsUpgrade:false}}
  if(salt.length!==16||expected.length!==32)return {valid:false,needsUpgrade:false};
  const actual=await derivePasswordBits(password,salt,iterations);
  return {valid:equalBytes(actual,expected),needsUpgrade:iterations!==PASSWORD_HASH_ITERATIONS};
 }
 // Backward compatibility: legacy records stored a 32-character hex salt and a hex PBKDF2-SHA256 digest.
 const legacySalt=String(user?.password_salt||"");
 if(!/^[a-f0-9]{32}$/i.test(legacySalt)||!/^[a-f0-9]{64}$/i.test(stored))return {valid:false,needsUpgrade:false};
 let actual;
 try{actual=hex(await derivePasswordBits(password,enc(legacySalt),210000))}
 catch(error){if(error?.name==="NotSupportedError")throw new Error("PASSWORD_HASH_LEGACY_UNSUPPORTED");throw error}
 const actualBytes=Uint8Array.from(actual.match(/.{2}/g)||[],part=>parseInt(part,16));
 const expected=Uint8Array.from(stored.match(/.{2}/g)||[],part=>parseInt(part,16));
 return {valid:equalBytes(actualBytes,expected),needsUpgrade:true};
}
const cookie=(v,max=86400)=>"homa_session="+v+"; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age="+max;
const getCookie=(r,n)=>((r.headers.get("Cookie")||"").split("; ").find(x=>x.startsWith(n+"="))||"").split("=").slice(1).join("=");
const safe=u=>({id:u.id,name:u.name,email:u.email,country:u.country,language:u.language,currency:u.currency,currency_unit:u.currency_unit||"standard",calendar:u.calendar,timezone:u.timezone||"UTC",week_start:u.week_start??1,date_locale:u.date_locale||u.language||"en",number_locale:u.number_locale||u.language||"en",numbering_system:u.numbering_system||"latn",settings_updated_at:u.settings_updated_at||null});
const code=()=>String(crypto.getRandomValues(new Uint32Array(1))[0]%1000000).padStart(6,"0");
const EMAIL=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD=/^(?=.*\p{L})(?=.*\p{N}).{10,}$/u;
const SUPPORTED_LOCALES=new Set(localeManifest.supportedLocales);
const ISO_REGIONS=new Set("AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW".split(" "));
function validCurrency(v){try{new Intl.NumberFormat("en",{style:"currency",currency:v}).format(1);return /^[A-Z]{3}$/.test(v)}catch{return false}}
function validLocale(v){try{const a=Intl.getCanonicalLocales(v);new Intl.NumberFormat(a[0]);return !!a.length}catch{return false}}
function validTimezone(v){try{new Intl.DateTimeFormat("en",{timeZone:v});return true}catch{return false}}
function validNumbering(locale,system){try{return new Intl.NumberFormat(locale,{numberingSystem:system}).resolvedOptions().numberingSystem===system&&/^[a-z0-9]{3,8}$/i.test(system)}catch{return false}}
async function enforceRate(req,env,path,email){
 const ip=String(req.headers.get("CF-Connecting-IP")||"unknown"),now=Date.now(),windowStart=now-900000;
 const [ipKey,emailKey]=await Promise.all([sha("ip:"+ip+":"+path),sha("email:"+email+":"+path)]);
 const results=await env.DB.batch([
  env.DB.prepare("INSERT INTO rate_limits(rate_key,window_start,count) VALUES(?,?,1) ON CONFLICT(rate_key) DO UPDATE SET count=CASE WHEN window_start<? THEN 1 ELSE count+1 END,window_start=CASE WHEN window_start<? THEN excluded.window_start ELSE window_start END").bind(ipKey,now,windowStart,windowStart),
  env.DB.prepare("INSERT INTO rate_limits(rate_key,window_start,count) VALUES(?,?,1) ON CONFLICT(rate_key) DO UPDATE SET count=CASE WHEN window_start<? THEN 1 ELSE count+1 END,window_start=CASE WHEN window_start<? THEN excluded.window_start ELSE window_start END").bind(emailKey,now,windowStart,windowStart),
  env.DB.prepare("SELECT rate_key,count FROM rate_limits WHERE rate_key IN (?,?)").bind(ipKey,emailKey)
 ]);
 const rows=results[2]?.results||[];
 const ipCount=Number(rows.find(row=>row.rate_key===ipKey)?.count||0),emailCount=Number(rows.find(row=>row.rate_key===emailKey)?.count||0);
 return ipCount>20||emailCount>8;
}
function validHumanForm(b,minWait=2500){const started=Number(b.startedAt||0);return !String(b.website||"").trim()&&Number.isFinite(started)&&started>0&&Date.now()-started>=minWait&&Date.now()-started<86400000}
async function cleanupPending(env){const cutoff=Date.now()-86400000;await env.DB.batch([env.DB.prepare("DELETE FROM auth_codes WHERE user_id IN (SELECT id FROM users WHERE verified=0 AND created_at<?)").bind(cutoff),env.DB.prepare("DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE verified=0 AND created_at<?)").bind(cutoff),env.DB.prepare("DELETE FROM users WHERE verified=0 AND created_at<?").bind(cutoff)])}
async function loginLocked(env,email){const key=await sha("login-lock:"+email),row=await env.DB.prepare("SELECT locked_until FROM auth_locks WHERE email_hash=?").bind(key).first();return Number(row?.locked_until||0)>Date.now()}
async function failedLogin(env,email){const key=await sha("login-lock:"+email),now=Date.now(),windowStart=now-900000;await env.DB.prepare("INSERT INTO auth_locks(email_hash,failed_count,window_start,locked_until) VALUES(?,1,?,0) ON CONFLICT(email_hash) DO UPDATE SET failed_count=CASE WHEN window_start<? THEN 1 ELSE failed_count+1 END,window_start=CASE WHEN window_start<? THEN excluded.window_start ELSE window_start END,locked_until=CASE WHEN (CASE WHEN window_start<? THEN 1 ELSE failed_count+1 END)>=5 THEN ? ELSE locked_until END").bind(key,now,windowStart,windowStart,windowStart,now+900000).run()}
async function clearLoginFailures(env,email){await env.DB.prepare("DELETE FROM auth_locks WHERE email_hash=?").bind(await sha("login-lock:"+email)).run()}
async function mail(env,to,subject,html){if(env.TEST_EMAIL_CAPTURE==="1"){const match=String(html).match(/<strong[^>]*>(\d{6})<\/strong>/);const href=String(html).match(/href="([^"]+)"/)?.[1]||"";let linkToken=null;try{linkToken=new URL(href).searchParams.get("token")}catch{}if(!match&&!linkToken)throw Error("EMAIL_CAPTURE_FAILED");await env.DB.prepare("INSERT INTO test_mailbox(id,recipient,code,link_token,created_at) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),to,match?.[1]||"000000",linkToken,Date.now()).run();return}if(!env.EMAIL_BRIDGE_URL||!env.EMAIL_BRIDGE_SECRET)throw Error("EMAIL_NOT_CONFIGURED");const r=await fetch(env.EMAIL_BRIDGE_URL,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({secret:env.EMAIL_BRIDGE_SECRET,to,subject,html}),redirect:"follow"});const j=await r.json().catch(()=>({}));if(!r.ok||j.success!==true)throw Error("EMAIL_DELIVERY_FAILED")}
function emailCopy(locale,purpose,c){const lang=String(locale||localeManifest.defaultLocale).split("-")[0];const d=EMAIL_LOCALES[lang]||EMAIL_LOCALES[localeManifest.defaultLocale];const verify=purpose==="verify";const title=verify?d.verify.title:d.forgot.title;const codeLabel=verify?d.verify.code:d.reset.code;const resetDescriptions={fa:"کد شش‌رقمی را در صفحهٔ بازیابی رمز وارد کنید.",prs:"کد شش‌رقمی را در صفحهٔ بازیابی رمز وارد کنید.",en:"Enter this six-digit code on the password recovery page.",ar:"أدخل هذا الرمز المكوّن من ستة أرقام في صفحة استعادة كلمة المرور.",tr:"Bu altı haneli kodu parola kurtarma sayfasına girin."};const description=verify?d.verify.description:(resetDescriptions[lang]||"Enter this six-digit code on the password recovery page.");return {subject:title,html:'<div dir="'+d._meta.direction+'" style="font-family:Arial,sans-serif;padding:24px;color:#18213b"><h2>HomaAi</h2><h3>'+title+'</h3><p>'+codeLabel+':</p><strong style="font-size:30px;letter-spacing:7px">'+c+'</strong><p>'+description+'</p></div>'}}
async function issue(env,u,purpose){const c=code(),id=crypto.randomUUID(),now=Date.now();await env.DB.prepare("DELETE FROM auth_codes WHERE user_id=? AND purpose IN (?,?)").bind(u.id,purpose,purpose==="reset"?"reset_verified":"__none__").run();await env.DB.prepare("INSERT INTO auth_codes(id,user_id,code_hash,purpose,expires_at,created_at,link_hash) VALUES(?,?,?,?,?,?,NULL)").bind(id,u.id,await sha(c),purpose,now+600000,now).run();const copy=emailCopy(u.language,purpose,c);try{await mail(env,u.email,copy.subject,copy.html)}catch(e){await env.DB.prepare("DELETE FROM auth_codes WHERE id=?").bind(id).run();throw e}}
function resetLinkEmail(tokenValue){const href="https://homa-accounting-4as.pages.dev/reset-password?token="+encodeURIComponent(tokenValue);return {subject:"لینک بازیابی رمز عبور HomaAi",html:'<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;max-width:560px;margin:24px auto;padding:32px;background:#10251b;color:#f2f7f2;border:1px solid #284b38;border-radius:18px"><h2 style="margin:0 0 20px;color:#d9f3df">HomaAi</h2><h3 style="margin:0 0 14px">بازیابی رمز عبور</h3><p style="line-height:1.9">برای تعیین رمز جدید حساب خود، روی دکمهٔ زیر بزنید. این لینک فقط یک‌بار و تا ۳۰ دقیقه معتبر است.</p><p style="margin:28px 0"><a href="'+href+'" style="display:inline-block;background:#2e6a49;color:#fff;text-decoration:none;padding:14px 26px;border-radius:10px;font-weight:bold">تعیین رمز جدید</a></p><p style="color:#b8cdbd;font-size:12px;line-height:1.8">اگر این درخواست از طرف شما نبوده است، این ایمیل را نادیده بگیرید.</p></div>'}}
async function issueResetLink(env,u){const raw=token(),tokenHash=await sha(raw),id=crypto.randomUUID(),now=Date.now();await env.DB.prepare("DELETE FROM auth_codes WHERE user_id=? AND purpose IN ('reset','reset_verified','reset_link','reset_consumed')").bind(u.id).run();await env.DB.prepare("INSERT INTO auth_codes(id,user_id,code_hash,purpose,expires_at,created_at,link_hash) VALUES(?,?,?,'reset_link',?,?,?)").bind(id,u.id,tokenHash,now+1800000,now,tokenHash).run();const copy=resetLinkEmail(raw);try{await mail(env,u.email,copy.subject,copy.html)}catch(e){await env.DB.prepare("DELETE FROM auth_codes WHERE id=?").bind(id).run();throw e}}
async function googleOnlyEmail(env,u){const html='<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;padding:28px;background:#10251b;color:#f2f7f2;border-radius:16px"><h2>HomaAi</h2><h3>ورود به حساب</h3><p>این حساب با Google ساخته شده است. برای ورود، از گزینهٔ «ورود با Google» استفاده کنید. برای این حساب نیازی به رمز جداگانه نیست.</p></div>';await mail(env,u.email,"راهنمای ورود به HomaAi",html)}
async function session(env,u,remember){const t=token();await env.DB.prepare("INSERT INTO sessions(id,user_id,token_hash,expires_at,created_at) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),u.id,await sha(t),Date.now()+(remember?2592000000:86400000),Date.now()).run();return t}
async function current(req,env){const t=getCookie(req,"homa_session");if(!t)return null;return env.DB.prepare("SELECT u.id,u.name,u.email,u.country,u.language,u.currency,u.currency_unit,u.calendar,u.timezone,u.week_start,u.date_locale,u.number_locale,u.numbering_system,u.settings_updated_at FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>? AND u.verified=1").bind(await sha(t),Date.now()).first()}
const fail=(error,status=400,field,errorCode)=>{const requestId=crypto.randomUUID();return json({error,field,errorCode,requestId,reasonCode:errorCode||`HTTP_${status}`},status)};
let googleJwksCache=null,googleJwksExpires=0;
function decodeJwtPart(part){const normalized=part.replace(/-/g,"+").replace(/_/g,"/");const binary=atob(normalized+"=".repeat((4-normalized.length%4)%4));return Uint8Array.from(binary,c=>c.charCodeAt(0))}
function parseJwtPart(part){try{return JSON.parse(new TextDecoder().decode(decodeJwtPart(part)))}catch{throw Error("INVALID_GOOGLE_TOKEN")}}
async function verifyGoogleCredential(credential,clientId){
 const parts=credential.split(".");
 if(parts.length!==3)throw Error("INVALID_GOOGLE_TOKEN");
 const header=parseJwtPart(parts[0]),claims=parseJwtPart(parts[1]);
 if(header.alg!=="RS256"||!header.kid)throw Error("INVALID_GOOGLE_TOKEN");
 if(!googleJwksCache||Date.now()>=googleJwksExpires){
  let response;try{response=await fetch("https://www.googleapis.com/oauth2/v3/certs",{headers:{accept:"application/json"},redirect:"follow"})}catch{throw Error("GOOGLE_KEYS_UNAVAILABLE")}
  if(!response.ok)throw Error("GOOGLE_KEYS_UNAVAILABLE");
  let data;try{data=await response.json()}catch{throw Error("GOOGLE_KEYS_UNAVAILABLE")}
  if(!Array.isArray(data.keys)||!data.keys.length)throw Error("GOOGLE_KEYS_UNAVAILABLE");
  googleJwksCache=data.keys;
  const cacheControl=response.headers.get("cache-control")||"";
  const maxAge=Number(cacheControl.match(/max-age=(\d+)/i)?.[1]||"300");
  googleJwksExpires=Date.now()+Math.min(Math.max(maxAge,60),3600)*1000;
 }
 let jwk=googleJwksCache.find(k=>k.kid===header.kid&&k.kty==="RSA"&&(!k.alg||k.alg==="RS256"));
 // Refresh once if Google rotated its signing key while this isolate held a cached JWKS.
 if(!jwk){
  googleJwksCache=null;googleJwksExpires=0;
  let response;try{response=await fetch("https://www.googleapis.com/oauth2/v3/certs",{headers:{accept:"application/json"},redirect:"follow"})}catch{throw Error("GOOGLE_KEYS_UNAVAILABLE")}
  if(!response.ok)throw Error("GOOGLE_KEYS_UNAVAILABLE");
  let data;try{data=await response.json()}catch{throw Error("GOOGLE_KEYS_UNAVAILABLE")}
  if(!Array.isArray(data.keys)||!data.keys.length)throw Error("GOOGLE_KEYS_UNAVAILABLE");
  googleJwksCache=data.keys;
  const cacheControl=response.headers.get("cache-control")||"";
  const maxAge=Number(cacheControl.match(/max-age=(\d+)/i)?.[1]||"300");
  googleJwksExpires=Date.now()+Math.min(Math.max(maxAge,60),3600)*1000;
  jwk=googleJwksCache.find(k=>k.kid===header.kid&&k.kty==="RSA"&&(!k.alg||k.alg==="RS256"));
 }
 if(!jwk)throw Error("GOOGLE_SIGNING_KEY_NOT_FOUND");
 let key;try{key=await crypto.subtle.importKey("jwk",jwk,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"])}catch{throw Error("GOOGLE_SIGNING_KEY_INVALID")}
 let valid;try{valid=await crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,decodeJwtPart(parts[2]),new TextEncoder().encode(parts[0]+"."+parts[1]))}catch{throw Error("INVALID_GOOGLE_SIGNATURE")}
 if(!valid)throw Error("INVALID_GOOGLE_SIGNATURE");
 const now=Math.floor(Date.now()/1000),aud=claims.aud;
 if(!(aud===clientId||(Array.isArray(aud)&&aud.includes(clientId)))||
  !["accounts.google.com","https://accounts.google.com"].includes(claims.iss)||
  !Number.isFinite(Number(claims.exp))||Number(claims.exp)<=now||
  !Number.isFinite(Number(claims.iat))||Number(claims.iat)>now+300||
  !(claims.email_verified===true||claims.email_verified==="true")||
  !claims.sub||!EMAIL.test(String(claims.email||"")))throw Error("INVALID_GOOGLE_CLAIMS");
 return claims;
}
function validRegional(b){const country=String(b.country||"");const language=String(b.language||"en");const currency=String(b.currency||"");const calendar=String(b.calendar||"gregory");const timezone=String(b.timezone||"UTC");const week=Number(b.week_start);const dateLocale=String(b.date_locale||language);const numberLocale=String(b.number_locale||language);const numbering=String(b.numbering_system||"latn");if(!ISO_REGIONS.has(country))return {error:"کشور معتبر انتخاب نشده است.",field:"country"};if(!SUPPORTED_LOCALES.has(language)||!validLocale(language))return {error:"زبان برنامه معتبر نیست.",field:"language"};if(!validCurrency(currency))return {error:"واحد پول معتبر نیست.",field:"currency"};if(!["gregory","persian","islamic-umalqura","islamic"].includes(calendar))return {error:"تقویم انتخاب‌شده معتبر نیست.",field:"calendar"};if(b.currency_unit==="IRT"&&(country!=="IR"||currency!=="IRR"))return {error:"تومان فقط همراه با ریال ایران قابل استفاده است.",field:"currency_unit"};if(!validTimezone(timezone))return {error:"منطقه زمانی معتبر نیست.",field:"timezone"};if(!Number.isInteger(week)||week<0||week>6)return {error:"روز آغاز هفته معتبر نیست.",field:"week_start"};if(!validLocale(dateLocale)||!validLocale(numberLocale))return {error:"قالب زبان و اعداد معتبر نیست.",field:"locale"};if(!validNumbering(numberLocale,numbering))return {error:"سیستم ارقام معتبر نیست.",field:"numbering_system"};return null}
let lastPendingCleanupAt=Date.now();
function schedulePendingCleanup(env,ctx){
 const now=Date.now();
 if(!ctx?.waitUntil||now-lastPendingCleanupAt<900000)return;
 lastPendingCleanupAt=now;
 ctx.waitUntil(cleanupPending(env).catch(error=>console.error("AUTH_PENDING_CLEANUP_FAILED",String(error?.message||error))));
}
async function route(req,env,path,ctx){
 let diagnosticStage="route";
 try{
 if(req.method==="GET"&&path==="config")return json({emailEnabled:env.TEST_EMAIL_CAPTURE==="1"||!!(env.EMAIL_BRIDGE_URL&&env.EMAIL_BRIDGE_SECRET),googleEnabled:!!env.GOOGLE_CLIENT_ID,googleClientId:env.GOOGLE_CLIENT_ID||""});
 if(req.method==="GET"&&path==="test-mailbox"&&env.TEST_EMAIL_CAPTURE==="1"){const recipient=new URL(req.url).searchParams.get("email")||"";const row=await env.DB.prepare("SELECT code,link_token FROM test_mailbox WHERE recipient=? ORDER BY created_at DESC LIMIT 1").bind(recipient).first();return json(row||{})}
 if(req.method==="GET"&&path==="runtime-diagnostic"){
  const probe=async iterations=>{try{if(!crypto?.subtle)throw new Error("CRYPTO_SUBTLE_UNAVAILABLE");const key=await crypto.subtle.importKey("raw",enc("HomaAi runtime diagnostic"),"PBKDF2",false,["deriveBits"]);await crypto.subtle.deriveBits({name:"PBKDF2",salt:new Uint8Array(16),iterations,hash:"SHA-256"},key,256);return {ok:true}}catch(error){return {ok:false,name:String(error?.name||"Error"),message:String(error?.message||"")}}};
  return json({cryptoSubtle:!!crypto?.subtle,iterations100000:await probe(100000),iterations210000:await probe(210000)});
 }
 if(req.method==="GET"&&path==="test-password-hash-cap"&&env.TEST_EMAIL_CAPTURE==="1"){
  const probe=async iterations=>{try{const key=await crypto.subtle.importKey("raw",enc("Workers probe password"),"PBKDF2",false,["deriveBits"]);await crypto.subtle.deriveBits({name:"PBKDF2",salt:new Uint8Array(16),iterations,hash:"SHA-256"},key,256);return {ok:true}}catch(error){return {ok:false,name:String(error?.name||"Error"),message:String(error?.message||"")}}};
  return json({iterations100000:await probe(100000),iterations210000:await probe(210000)});
 }
 if(req.method==="GET"&&path==="reset-link"){const linkToken=new URL(req.url).searchParams.get("token")||"";if(!/^[A-Za-z0-9_-]{30,}$/.test(linkToken))return json({valid:false},400);const row=await env.DB.prepare("SELECT id FROM auth_codes WHERE purpose=? AND link_hash=? AND expires_at>?").bind("reset_link",await sha(linkToken),Date.now()).first();return json({valid:!!row},row?200:400)}
 if(req.method==="GET"&&path==="me"){const u=await current(req,env);return u?json({user:safe(u)}):fail("برای ادامه وارد حساب خود شوید.",401)}
 if(path==="logout"&&req.method==="POST"){const t=getCookie(req,"homa_session");if(t)await env.DB.prepare("DELETE FROM sessions WHERE token_hash=?").bind(await sha(t)).run();return json({success:true},200,{"set-cookie":cookie("",0)})}
 if(req.method!=="POST")return fail("روش ارسال درخواست معتبر نیست.",405);
 diagnosticStage="request_parse";
 const b=await req.json().catch(()=>null);if(!b)return fail("اطلاعات ارسالی معتبر نیست.");
 const email=String(b.email||"").trim().toLowerCase();
 diagnosticStage="pending_cleanup";
 schedulePendingCleanup(env,ctx);
 diagnosticStage="rate_limit";
 if(["register","verify","resend","login","forgot","resend-reset","verify-reset","reset","google"].includes(path)&&await enforceRate(req,env,path,email||"anonymous"))return fail("تعداد درخواست‌ها بیش از حد مجاز است. ۱۵ دقیقه دیگر دوباره تلاش کنید.",429);
 if(path==="register"){
  diagnosticStage="register_human_validation";
  if(!validHumanForm(b))return fail("فرم معتبر نیست. صفحه را تازه‌سازی کنید و دوباره تلاش کنید.",400);
  if(!String(b.name||"").trim())return fail("نام کامل را وارد کنید.",400,"name");
  const accountType=String(b.account_type||"personal"),businessName=String(b.business_name||"").trim().slice(0,160);
  if(!["personal","business"].includes(accountType))return fail("نوع حساب معتبر نیست.",400,"account_type");
  if(accountType==="business"&&!businessName)return fail("نام کسب‌وکار را وارد کنید.",400,"business_name");
  if(!EMAIL.test(email))return fail("آدرس ایمیل معتبر وارد کنید.",400,"email");
  if(!PASSWORD.test(String(b.password||"")))return fail("رمز عبور باید حداقل ۱۰ نویسه و شامل حرف و عدد باشد.",400,"password");
  if(b.password!==b.confirm)return fail("تکرار رمز عبور با رمز اصلی یکسان نیست.",400,"confirm");
  diagnosticStage="register_regional_validation";
  const regional=validRegional(b);if(regional)return fail(regional.error,400,regional.field);
  const u={id:crypto.randomUUID(),name:String(b.name).trim().slice(0,100),email,country:b.country,language:b.language,currency:b.currency,currency_unit:b.currency_unit||"standard",calendar:b.calendar,timezone:b.timezone,week_start:Number(b.week_start),date_locale:b.date_locale,number_locale:b.number_locale,numbering_system:b.numbering_system||"latn",account_type:accountType,business_name:accountType==="business"?businessName:null};
  diagnosticStage="register_password_hash";
  const passwordRecord=await hashPassword(b.password);
  diagnosticStage="register_verification_prepare";
  const verificationCode=code(),authCodeId=crypto.randomUUID(),now=Date.now(),verificationHash=await sha(verificationCode);
  const copy=emailCopy(u.language,"verify",verificationCode);
  diagnosticStage="register_atomic_insert";
  const results=await env.DB.batch([
   env.DB.prepare("INSERT INTO users(id,name,email,password_hash,password_salt,country,language,currency,currency_unit,calendar,timezone,week_start,date_locale,number_locale,numbering_system,auth_provider,account_type,business_name,settings_updated_at,verified,created_at) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,? WHERE NOT EXISTS (SELECT 1 FROM users WHERE email=?)").bind(u.id,u.name,email,passwordRecord.passwordHash,passwordRecord.passwordSalt,u.country,u.language,u.currency,u.currency_unit,u.calendar,u.timezone,u.week_start,u.date_locale,u.number_locale,u.numbering_system,"password",u.account_type,u.business_name,now,now,email),
   env.DB.prepare("DELETE FROM auth_codes WHERE user_id=? AND purpose IN ('verify','__none__')").bind(u.id),
   env.DB.prepare("INSERT INTO auth_codes(id,user_id,code_hash,purpose,expires_at,created_at,link_hash) SELECT ?,?,?,?, ?,?,NULL WHERE EXISTS (SELECT 1 FROM users WHERE id=?)").bind(authCodeId,u.id,verificationHash,"verify",now+600000,now,u.id)
  ]);
  if(Number(results[0]?.meta?.changes||0)!==1)return fail("با این ایمیل قبلاً حساب ساخته شده است. وارد شوید یا رمز را بازیابی کنید.",409,"email");
  diagnosticStage="register_email_schedule";
  const delivery=mail(env,u.email,copy.subject,copy.html).catch(async error=>{
   console.error("AUTH_EMAIL_BACKGROUND_FAILURE",JSON.stringify({stage:"register_verify",reason:String(error?.message||"EMAIL_DELIVERY_FAILED")}));
   await env.DB.prepare("DELETE FROM auth_codes WHERE id=?").bind(authCodeId).run().catch(cleanupError=>console.error("AUTH_EMAIL_CODE_CLEANUP_FAILED",String(cleanupError?.message||cleanupError)));
  });
  if(ctx?.waitUntil)ctx.waitUntil(delivery);else await delivery;
  return json({success:true});
 }
 if(path==="verify"||path==="resend"){
  if(!EMAIL.test(email))return fail("ایمیل معتبر وارد کنید.",400,"email");
  if(!validHumanForm(b))return fail("فرم معتبر نیست. صفحه را تازه‌سازی کنید و دوباره تلاش کنید.",400);
  const u=await env.DB.prepare("SELECT * FROM users WHERE email=?").bind(email).first();if(!u)return fail("حسابی با این ایمیل پیدا نشد.",404);
  if(path==="resend"){if(!validHumanForm(b))return fail("فرم معتبر نیست. صفحه را تازه‌سازی کنید و دوباره تلاش کنید.",400);if(u.verified)return fail("ایمیل این حساب قبلاً تأیید شده است.");try{await issue(env,u,"verify");return json({success:true})}catch(e){return fail(e.message==="EMAIL_NOT_CONFIGURED"?"سرویس ایمیل پیکربندی نشده است: EMAIL_BRIDGE_URL و EMAIL_BRIDGE_SECRET.":"ارسال ایمیل انجام نشد. تنظیمات ایمیل را بررسی کنید و دوباره تلاش کنید.",502,null,e.message==="EMAIL_NOT_CONFIGURED"?"emailConfig":"emailFailed")}}
  const c=await env.DB.prepare("SELECT id,code_hash FROM auth_codes WHERE user_id=? AND purpose=? AND expires_at>? ORDER BY created_at DESC LIMIT 1").bind(u.id,"verify",Date.now()).first();
  if(!c||c.code_hash!==await sha(String(b.code||"")))return fail("کد تأیید اشتباه است یا اعتبار آن تمام شده است.");
  await env.DB.batch([env.DB.prepare("UPDATE users SET verified=1 WHERE id=?").bind(u.id),env.DB.prepare("DELETE FROM auth_codes WHERE user_id=? AND purpose=?").bind(u.id,"verify")]);
  const t=await session(env,u,true);return json({user:safe(u)},200,{"set-cookie":cookie(t,2592000)});
 }
 if(path==="google"){
  const credential=String(b.credential||"");
  if(credential.length<100||credential.length>12000)return fail("اطلاعات ورود گوگل معتبر نیست.",400);
  if(!env.GOOGLE_CLIENT_ID)return fail("متغیر GOOGLE_CLIENT_ID در تنظیمات Cloudflare Pages موجود نیست.",503,"google","googleConfig");
  let claims;
  try{claims=await verifyGoogleCredential(credential,env.GOOGLE_CLIENT_ID)}
  catch(e){
   if(e.message==="GOOGLE_KEYS_UNAVAILABLE")return fail("دریافت کلیدهای رسمی تأیید گوگل ممکن نشد. اتصال گوگل را بررسی کنید.",502,null,"GOOGLE_KEYS_UNAVAILABLE");
   const diagnostic=["INVALID_GOOGLE_TOKEN","GOOGLE_SIGNING_KEY_NOT_FOUND","GOOGLE_SIGNING_KEY_INVALID","INVALID_GOOGLE_SIGNATURE","INVALID_GOOGLE_CLAIMS"].includes(e.message)?e.message:"GOOGLE_VERIFICATION_FAILED";
   return fail("توکن ورود گوگل معتبر نیست یا امضای آن تأیید نشد. دوباره تلاش کنید.",401,null,diagnostic);
  }
  const googleEmail=String(claims.email).trim().toLowerCase();
  let u=await env.DB.prepare("SELECT * FROM users WHERE email=?").bind(googleEmail).first();
  let isNewUser=false;
  if(!u){
   isNewUser=true;
   const id=crypto.randomUUID(),generatedPassword=token()+token(),language=SUPPORTED_LOCALES.has(String(claims.locale||"").split("-")[0])?String(claims.locale).split("-")[0]:"en",name=String(claims.name||googleEmail.split("@")[0]).trim().slice(0,100),passwordRecord=await hashPassword(generatedPassword);
   await env.DB.prepare("INSERT INTO users(id,name,email,password_hash,password_salt,country,language,currency,currency_unit,calendar,timezone,week_start,date_locale,number_locale,numbering_system,auth_provider,settings_updated_at,verified,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?)").bind(id,name,googleEmail,passwordRecord.passwordHash,passwordRecord.passwordSalt,"US",language,"USD","standard","gregory","UTC",1,language,language,"latn","google",null,Date.now()).run();
   u=await env.DB.prepare("SELECT * FROM users WHERE id=?").bind(id).first();
  }else if(!u.verified){
   await env.DB.prepare("UPDATE users SET verified=1 WHERE id=?").bind(u.id).run();
   u=await env.DB.prepare("SELECT * FROM users WHERE id=?").bind(u.id).first();
  }
  if(!u.settings_updated_at)isNewUser=true;
  const t=await session(env,u,true);
  return json({user:safe(u),isNewUser},200,{"set-cookie":cookie(t,2592000)});
 }
 if(path==="login"){
  if(!EMAIL.test(email))return fail("آدرس ایمیل معتبر وارد کنید.",400,"email");
  if(!String(b.password||""))return fail("رمز عبور را وارد کنید.",400,"password");
  if(!validHumanForm(b,0))return fail("فرم معتبر نیست. صفحه را تازه‌سازی کنید و دوباره تلاش کنید.",400);
  if(await loginLocked(env,email))return fail("ورود موقتاً محدود شده است. کمی بعد دوباره تلاش کنید.",429);
  const u=await env.DB.prepare("SELECT * FROM users WHERE email=?").bind(email).first();
  diagnosticStage="login_password_verify";
  const verification=await verifyPassword(String(b.password),u||{password_hash:"pbkdf2$100000$MDEyMzQ1Njc4OWFiY2RlZg$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",password_salt:""});
  if(!u||!verification.valid){await failedLogin(env,email);return fail("ایمیل یا رمز عبور صحیح نیست.",401);}
  if(verification.needsUpgrade){
   diagnosticStage="login_password_upgrade";
   const upgraded=await hashPassword(String(b.password));
   await env.DB.prepare("UPDATE users SET password_hash=?,password_salt=? WHERE id=?").bind(upgraded.passwordHash,upgraded.passwordSalt,u.id).run();
   u.password_hash=upgraded.passwordHash;u.password_salt=upgraded.passwordSalt;
  }
  await clearLoginFailures(env,email);
  if(!u.verified)return fail("ابتدا ایمیل خود را تأیید کنید. در صورت نیاز کد را دوباره ارسال کنید.",403);
  const t=await session(env,u,!!b.remember);return json({user:safe(u)},200,{"set-cookie":cookie(t,b.remember?2592000:86400)});
 }
 if(path==="forgot"||path==="resend-reset"){
  if(!EMAIL.test(email))return fail("آدرس ایمیل معتبر وارد کنید.",400,"email");
  if(path==="forgot"&&!validHumanForm(b))return fail("فرم معتبر نیست. صفحه را تازه‌سازی کنید و دوباره تلاش کنید.",400);
  const u=await env.DB.prepare("SELECT * FROM users WHERE email=? AND verified=1").bind(email).first();
  if(u){
   const lock=await env.DB.prepare("SELECT locked_until FROM auth_locks WHERE email_hash=?").bind(await sha("reset-code:"+email)).first();
   if(Number(lock?.locked_until||0)>Date.now())return json({success:true});
   try{if(u.auth_provider==="google")await googleOnlyEmail(env,u);else await issueResetLink(env,u)}catch(e){console.error("Password recovery email delivery failed",e?.message)}
  }
  return json({success:true});
 }
 if(path==="verify-reset"){
  if(!EMAIL.test(email))return fail("کد یا ایمیل معتبر نیست.");
  const emailHash=await sha("reset-code:"+email);
  const lock=await env.DB.prepare("SELECT failed_count,window_start,locked_until FROM auth_locks WHERE email_hash=?").bind(emailHash).first();
  if(Number(lock?.locked_until||0)>Date.now())return fail("۵ تلاش ناموفق انجام شده است. ۱۵ دقیقه دیگر دوباره تلاش کنید.",429);
  const u=await env.DB.prepare("SELECT id FROM users WHERE email=? AND verified=1").bind(email).first();
  const c=u?await env.DB.prepare("SELECT id,code_hash,expires_at FROM auth_codes WHERE user_id=? AND purpose='reset' ORDER BY created_at DESC LIMIT 1").bind(u.id).first():null;
  const supplied=String(b.code||"");
  if(!c||Number(c.expires_at)<=Date.now()||!/^\d{6}$/.test(supplied)||c.code_hash!==await sha(supplied)){
   const now=Date.now(),windowStart=now-900000;
   await env.DB.prepare("INSERT INTO auth_locks(email_hash,failed_count,window_start,locked_until) VALUES(?,1,?,0) ON CONFLICT(email_hash) DO UPDATE SET failed_count=CASE WHEN window_start<? THEN 1 ELSE failed_count+1 END,window_start=CASE WHEN window_start<? THEN excluded.window_start ELSE window_start END,locked_until=CASE WHEN (CASE WHEN window_start<? THEN 1 ELSE failed_count+1 END)>=5 THEN ? ELSE locked_until END").bind(emailHash,now,windowStart,windowStart,windowStart,now+900000).run();
   const state=await env.DB.prepare("SELECT failed_count,locked_until FROM auth_locks WHERE email_hash=?").bind(emailHash).first();
   const attempts=Number(state?.failed_count||1);
   if(attempts>=5){if(u)await env.DB.prepare("DELETE FROM auth_codes WHERE user_id=? AND purpose='reset'").bind(u.id).run();return fail("۵ بار کد اشتباه وارد شد؛ بازیابی برای ۱۵ دقیقه قفل شد.",429)}
   return fail("کد واردشده درست نیست یا اعتبار آن تمام شده است. "+(5-attempts)+" تلاش باقی مانده.");
  }
  const resetToken=token(),tokenHash=await sha(resetToken);
  const promoted=await env.DB.prepare("UPDATE auth_codes SET purpose='reset_verified',link_hash=?,expires_at=? WHERE id=? AND purpose='reset' AND expires_at>? RETURNING id").bind(tokenHash,Date.now()+300000,c.id,Date.now()).first();
  if(!promoted)return fail("کد بازیابی منقضی شده است. کد تازه درخواست کنید.");
  await env.DB.prepare("DELETE FROM auth_locks WHERE email_hash=?").bind(emailHash).run();
  return json({success:true,resetToken});
 }
 if(path==="reset"){
  const resetToken=String(b.token||b.resetToken||"");
  if(!/^[A-Za-z0-9_-]{30,}$/.test(resetToken))return fail("لینک بازیابی معتبر نیست. لینک تازه درخواست کنید.");
  if(!validHumanForm(b))return fail("فرم معتبر نیست. صفحه را تازه‌سازی کنید و دوباره تلاش کنید.",400);
  if(!PASSWORD.test(String(b.password||"")))return fail("رمز جدید باید حداقل ۱۰ نویسه و شامل حرف و عدد باشد.",400,"password");
  if(b.password!==b.confirm)return fail("تکرار رمز عبور با رمز اصلی یکسان نیست.",400,"confirm");
  const tokenHash=await sha(resetToken);
  const claimed=await env.DB.prepare("UPDATE auth_codes SET purpose='reset_consumed' WHERE purpose IN ('reset_link','reset_verified') AND link_hash=? AND expires_at>? RETURNING id,user_id").bind(tokenHash,Date.now()).first();
  if(!claimed)return fail("لینک بازیابی منقضی یا قبلاً استفاده شده است. لینک تازه درخواست کنید.");
  diagnosticStage="reset_password_hash";
  const passwordRecord=await hashPassword(b.password);
  await env.DB.batch([env.DB.prepare("UPDATE users SET password_hash=?,password_salt=? WHERE id=? AND verified=1").bind(passwordRecord.passwordHash,passwordRecord.passwordSalt,claimed.user_id),env.DB.prepare("DELETE FROM sessions WHERE user_id=?").bind(claimed.user_id),env.DB.prepare("DELETE FROM auth_codes WHERE user_id=? AND purpose IN ('reset','reset_link','reset_verified','reset_consumed')").bind(claimed.user_id)]);
  return json({success:true});
 }
 if(path==="settings"){
  const t=getCookie(req,"homa_session");if(!t)return fail("برای تغییر تنظیمات ابتدا وارد حساب شوید.",401);
  const u=await current(req,env);if(!u)return fail("نشست شما منقضی شده است؛ دوباره وارد شوید.",401);
  const data={country:String(b.country||u.country||"US"),language:String(b.language||u.language||"en"),currency:String(b.currency||u.currency||"USD"),currency_unit:String(b.currency_unit||u.currency_unit||"standard"),calendar:String(b.calendar||u.calendar||"gregory"),timezone:String(b.timezone||u.timezone||"UTC"),week_start:b.week_start??u.week_start??1,date_locale:String(b.date_locale||u.date_locale||b.language||u.language||"en"),number_locale:String(b.number_locale||u.number_locale||b.language||u.language||"en"),numbering_system:String(b.numbering_system||u.numbering_system||"latn")};
  const regional=validRegional(data);if(regional)return fail(regional.error,400,regional.field);
  await env.DB.prepare("UPDATE users SET country=?,language=?,currency=?,currency_unit=?,calendar=?,timezone=?,week_start=?,date_locale=?,number_locale=?,numbering_system=?,settings_updated_at=? WHERE id=?").bind(data.country,data.language,data.currency,data.currency_unit,data.calendar,data.timezone,Number(data.week_start),data.date_locale,data.number_locale,data.numbering_system,Date.now(),u.id).run();
  const updated=await env.DB.prepare("SELECT id,name,email,country,language,currency,currency_unit,calendar,timezone,week_start,date_locale,number_locale,numbering_system,settings_updated_at FROM users WHERE id=?").bind(u.id).first();return json({user:safe(updated)});
 }
 return fail("این مسیر در سامانه وجود ندارد.",404);
 }catch(error){try{error.authStage=diagnosticStage}catch{}throw error}
}
export async function onRequest(context){const {request,env,params}=context;const path=Array.isArray(params.path)?params.path.join("/"):String(params.path||"");try{return await route(request,env,path,context)}catch(error){const raw=String(error?.message||"");const databaseError=/D1|SQLITE|database|no such table|no such column|constraint failed/i.test(raw);const requestId=crypto.randomUUID();const stage=String(error?.authStage||"unknown");const classified=/PASSWORD_HASH_LEGACY_UNSUPPORTED/i.test(raw)?"PASSWORD_HASH_LEGACY_UNSUPPORTED":/NotSupportedError/i.test(String(error?.name||"")+" "+raw)?"PASSWORD_HASH_NOT_SUPPORTED":/no such table/i.test(raw)?"D1_TABLE_MISSING":/no such column/i.test(raw)?"D1_COLUMN_MISSING":/constraint failed/i.test(raw)?"D1_CONSTRAINT":/database is locked|database busy/i.test(raw)?"D1_BUSY":/EMAIL_NOT_CONFIGURED|email.*not configured/i.test(raw)?"EMAIL_BRIDGE_CONFIG":/EMAIL_SEND_FAILED|email.*delivery/i.test(raw)?"EMAIL_BRIDGE_FAILURE":databaseError?"D1_ERROR":"AUTH_INTERNAL";const reasonCode=path==="register"?"REGISTER_"+stage.replace(/[^a-z0-9]+/gi,"_").toUpperCase():classified;const errorCode=databaseError?"databaseUnavailable":"generic";const safeDetail=raw.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}/gi,"[email]").slice(0,240);console.error("AUTH_HANDLER_ERROR",JSON.stringify({requestId,path,reasonCode,stage,errorName:String(error?.name||"Error"),detail:safeDetail}));return json({error:databaseError?"پایگاه داده موقتاً در دسترس نیست. وضعیت اتصال و ساختار داده را بررسی کنید.":"خطای داخلی سامانه رخ داد. کمی بعد دوباره تلاش کنید.",errorCode,requestId,reasonCode,diagnosticStage:stage},500)}}