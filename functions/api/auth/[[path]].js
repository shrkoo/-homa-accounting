import localeManifest from "../../../i18n/manifest.json";
const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8",...headers}});
const enc=s=>new TextEncoder().encode(s),hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");
const randomHex=(n=16)=>hex(crypto.getRandomValues(new Uint8Array(n))),token=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
const sha=async s=>hex(await crypto.subtle.digest("SHA-256",enc(s)));
const PASSWORD_HASH_ITERATIONS=100000;
const normalizePinDigits=value=>String(value??"").replace(/[۰-۹٠-٩]/g,d=>{const code=d.charCodeAt(0);return String(code>=0x6f0&&code<=0x6f9?code-0x6f0:code-0x660)});
const isFourDigitPin=value=>/^\d{4}$/.test(normalizePinDigits(value));
function decodeB64Url(value){const raw=String(value||"").replace(/-/g,"+").replace(/_/g,"/");const padded=raw+"=".repeat((4-raw.length%4)%4);const binary=atob(padded);return Uint8Array.from(binary,c=>c.charCodeAt(0))}
async function derivePasswordBits(password,salt,iterations){const key=await crypto.subtle.importKey("raw",enc(password),"PBKDF2",false,["deriveBits"]);return new Uint8Array(await crypto.subtle.deriveBits({name:"PBKDF2",salt,iterations,hash:"SHA-256"},key,256))}
function equalBytes(a,b){if(a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a[i]^b[i];return diff===0}
function readCbor(data,state={offset:0}){
 const first=data[state.offset++];if(first===undefined)throw new Error("WEBAUTHN_CBOR_TRUNCATED");
 const major=first>>5,ai=first&31;let length;
 if(ai<24)length=ai;else if(ai===24)length=data[state.offset++];else if(ai===25){length=(data[state.offset++]<<8)|data[state.offset++]}else if(ai===26){length=(data[state.offset++]<<24)|(data[state.offset++]<<16)|(data[state.offset++]<<8)|data[state.offset++]}else throw new Error("WEBAUTHN_CBOR_LENGTH");
 if(major===0)return length;
 if(major===1)return -1-length;
 if(major===2){const out=data.slice(state.offset,state.offset+length);state.offset+=length;return out}
 if(major===3){const out=new TextDecoder().decode(data.slice(state.offset,state.offset+length));state.offset+=length;return out}
 if(major===4){const out=[];for(let i=0;i<length;i++)out.push(readCbor(data,state));return out}
 if(major===5){const out=new Map();for(let i=0;i<length;i++){const k=readCbor(data,state),v=readCbor(data,state);out.set(k,v)}return out}
 if(major===6)return readCbor(data,state);
 if(major===7){if(ai===20)return false;if(ai===21)return true;if(ai===22)return null}
 throw new Error("WEBAUTHN_CBOR_TYPE");
}
function derEcdsaToRaw(signature){
 const b=signature instanceof Uint8Array?signature:new Uint8Array(signature);if(b.length===64)return b;
 let i=0;if(b[i++]!==0x30)throw new Error("WEBAUTHN_SIGNATURE_FORMAT");let seqLen=b[i++];if(seqLen&0x80){const n=seqLen&0x7f;seqLen=0;for(let j=0;j<n;j++)seqLen=(seqLen<<8)|b[i++]}
 if(b[i++]!==0x02)throw new Error("WEBAUTHN_SIGNATURE_FORMAT");let rl=b[i++];if(rl&0x80){const n=rl&0x7f;rl=0;for(let j=0;j<n;j++)rl=(rl<<8)|b[i++]};let r=b.slice(i,i+rl);i+=rl;
 if(b[i++]!==0x02)throw new Error("WEBAUTHN_SIGNATURE_FORMAT");let sl=b[i++];if(sl&0x80){const n=sl&0x7f;sl=0;for(let j=0;j<n;j++)sl=(sl<<8)|b[i++]};let ss=b.slice(i,i+sl);
 while(r.length>32&&r[0]===0)r=r.slice(1);while(ss.length>32&&ss[0]===0)ss=ss.slice(1);
 if(r.length>32||ss.length>32)throw new Error("WEBAUTHN_SIGNATURE_FORMAT");
 const out=new Uint8Array(64);out.set(r,32-r.length);out.set(ss,64-ss.length);return out;
}
async function issueWebauthnChallenge(env,userId,purpose){
 const value=token(),now=Date.now(),id=crypto.randomUUID();
 await env.DB.prepare("DELETE FROM user_webauthn_challenges WHERE expires_at<? OR user_id=?").bind(now,userId).run();
 await env.DB.prepare("INSERT INTO user_webauthn_challenges(id,user_id,purpose,challenge_hash,expires_at,created_at) VALUES(?,?,?,?,?,?)").bind(id,userId,purpose,await sha(value),now+300000,now).run();
 return value;
}
async function hasWebauthnChallenge(env,userId,purpose,value){
 return env.DB.prepare("SELECT id FROM user_webauthn_challenges WHERE user_id=? AND purpose=? AND challenge_hash=? AND expires_at>?").bind(userId,purpose,await sha(value),Date.now()).first();
}
async function consumeWebauthnChallenge(env,id){await env.DB.prepare("DELETE FROM user_webauthn_challenges WHERE id=?").bind(id).run()}
function validWebauthnClientData(encoded,type,challenge,origin){
 let raw,data;try{raw=decodeB64Url(encoded);data=JSON.parse(new TextDecoder().decode(raw))}catch{return null}
 if(data.type!==type||data.challenge!==challenge||data.origin!==origin||data.crossOrigin===true)return null;
 return raw;
}
function webauthnAuthData(bytes,rpId,requireAttested=false){
 if(!(bytes instanceof Uint8Array)||bytes.length<37)return null;
 const expected=crypto.subtle.digest("SHA-256",enc(rpId));
 return expected.then(hash=>{
  if(!equalBytes(bytes.slice(0,32),new Uint8Array(hash)))return null;
  const flags=bytes[32],counter=((bytes[33]<<24)|(bytes[34]<<16)|(bytes[35]<<8)|bytes[36])>>>0;
  if((flags&1)===0||(flags&4)===0||(requireAttested&&(flags&0x40)===0))return null;
  return {flags,counter};
 });
}
async function hashPassword(password){const salt=crypto.getRandomValues(new Uint8Array(16));const derived=await derivePasswordBits(password,salt,PASSWORD_HASH_ITERATIONS);const saltText=b64(salt),hashText=b64(derived);return {passwordHash:"pbkdf2$"+PASSWORD_HASH_ITERATIONS+"$"+saltText+"$"+hashText,passwordSalt:saltText}}
async function verifyPassword(password,user){
 const stored=String(user?.password_hash||"");
 if(stored.startsWith("pbkdf2$")){
  const parts=stored.split("$");
  if(parts.length!==4||parts[0]!=="pbkdf2")return {valid:false,needsUpgrade:false};
  const iterations=Number(parts[1]);
  if(!Number.isSafeInteger(iterations)||iterations<1||iterations>1000000)return {valid:false,needsUpgrade:false};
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
const safe=u=>({id:u.id,name:u.name,email:u.email,created_at:u.created_at||null,country:u.country,language:u.language,currency:u.currency,currency_unit:u.currency_unit||"standard",calendar:u.calendar,timezone:u.timezone||"UTC",week_start:u.week_start??1,date_locale:u.date_locale||u.language||"en",number_locale:u.number_locale||u.language||"en",numbering_system:u.numbering_system||"latn",settings_updated_at:u.settings_updated_at||null,account_type:u.account_type||"personal",business_name:u.business_name||null});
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
 // Login throttling is identity+IP scoped below. Keep only a very high IP flood ceiling here.
 const ipKey=await sha("ip-flood:"+ip+":"+path);
 const result=await env.DB.prepare("INSERT INTO rate_limits(rate_key,window_start,count) VALUES(?,?,1) ON CONFLICT(rate_key) DO UPDATE SET count=CASE WHEN window_start<? THEN 1 ELSE count+1 END,window_start=CASE WHEN window_start<? THEN excluded.window_start ELSE window_start END RETURNING count").bind(ipKey,now,windowStart,windowStart).first();
 const ceiling=path==="login"?1000:200;
 return Number(result?.count||0)>ceiling;
}
function validHumanForm(b,minWait=2500){const started=Number(b.startedAt||0);return !String(b.website||"").trim()&&Number.isFinite(started)&&started>0&&Date.now()-started>=minWait&&Date.now()-started<86400000}
async function loginLockKey(email,ip){return sha("login-lock:"+email+":"+ip)}
async function loginLocked(env,email,ip){const key=await loginLockKey(email,ip),row=await env.DB.prepare("SELECT locked_until FROM auth_locks WHERE email_hash=?").bind(key).first();return Number(row?.locked_until||0)>Date.now()}
async function failedLogin(env,email,ip){const key=await loginLockKey(email,ip),now=Date.now(),windowStart=now-900000;await env.DB.prepare("INSERT INTO auth_locks(email_hash,failed_count,window_start,locked_until) VALUES(?,1,?,0) ON CONFLICT(email_hash) DO UPDATE SET failed_count=CASE WHEN window_start<? THEN 1 ELSE failed_count+1 END,window_start=CASE WHEN window_start<? THEN excluded.window_start ELSE window_start END,locked_until=CASE WHEN (CASE WHEN window_start<? THEN 1 ELSE failed_count+1 END)>=5 THEN ? ELSE locked_until END").bind(key,now,windowStart,windowStart,windowStart,now+900000).run()}
async function clearLoginFailures(env,email,ip){await env.DB.prepare("DELETE FROM auth_locks WHERE email_hash=?").bind(await loginLockKey(email,ip)).run()}
async function mail(env,to,subject,html){if(env.TEST_EMAIL_CAPTURE==="1"){const match=String(html).match(/<strong[^>]*>(\d{6})<\/strong>/);const href=String(html).match(/href="([^"]+)"/)?.[1]||"";let linkToken=null;try{linkToken=new URL(href).searchParams.get("token")}catch{}if(!match&&!linkToken)throw Error("EMAIL_CAPTURE_FAILED");await env.DB.prepare("INSERT INTO test_mailbox(id,recipient,code,link_token,created_at) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),to,match?.[1]||"000000",linkToken,Date.now()).run();return}const bridgeUrl=String(env.EMAIL_BRIDGE_URL||"").trim();if(!bridgeUrl||!env.EMAIL_BRIDGE_SECRET)throw Error("EMAIL_NOT_CONFIGURED");let target;try{target=new URL(bridgeUrl)}catch{throw Error("EMAIL_BRIDGE_URL_INVALID")}if(target.protocol!=="https:")throw Error("EMAIL_BRIDGE_URL_INVALID");const r=await fetch(target.href,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({secret:env.EMAIL_BRIDGE_SECRET,to,subject,html}),redirect:"follow"});const j=await r.json().catch(()=>({}));if(!r.ok||j.success!==true)throw Error("EMAIL_DELIVERY_FAILED")}
function resetLinkEmail(tokenValue){
 const base="https://homa-accounting-4as.pages.dev/email/";
 const href="https://homa-accounting-4as.pages.dev/reset-password?token="+encodeURIComponent(tokenValue);
 const socials=[
  ["Instagram","instagram.png","https://www.instagram.com/homaai2026"],
  ["LinkedIn","linkedin.png","https://www.linkedin.com/in/shirko-alizadeh-a95001447"],
  ["X","x.png","https://x.com/HomaAi2026"],
  ["TikTok","tiktok.png","https://www.tiktok.com/@homaai8"],
  ["YouTube","youtube.png","https://www.youtube.com/@homaai2026"]
 ];
 const socialCells=socials.map(([name,file,url])=>'<td align="center" valign="middle" style="padding:0 14px"><a href="'+url+'" target="_blank" rel="noopener" aria-label="'+name+'" style="display:inline-block;text-decoration:none;line-height:0"><img src="'+base+'social-mono/'+file+'" width="40" alt="'+name+'" style="display:block;width:40px;height:auto;max-width:40px;border:0;outline:none;text-decoration:none"></a></td>').join("");
 const html=`<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark light"><meta name="supported-color-schemes" content="dark light"><title>Homa AI | بازیابی رمز عبور</title></head>
 <body style="margin:0;padding:0;background:#030806;color:#f5faf5;font-family:'Vazirmatn',Tahoma,Arial,sans-serif;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%">
 <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;mso-hide:all">هوشمندی در تصمیم مالی؛ برای بازگشت امن به حساب Homa AI رمز تازه‌ای تعیین کنید.</div>
 <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#030806" style="width:100%;background:#030806;border-collapse:collapse"><tr><td align="center" style="padding:34px 12px 30px">
 <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;border-collapse:collapse">
 <tr><td style="padding:2px 5px 24px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse"><tr>
   <td align="right" valign="middle">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse"><tr>
     <td width="48" height="48" align="center" valign="middle" style="width:48px;height:48px;padding:0"><img src="${base}logo.png" width="48" height="48" alt="لوگوی ستاره‌ای Homa AI" style="display:block;width:48px;height:48px;border:0;outline:none;text-decoration:none"></td>
     <td style="padding-right:13px"><div style="font-family:Arial,Tahoma,sans-serif;font-size:22px;line-height:1.35;font-weight:800;letter-spacing:-.4px;color:#f5faf5">Homa AI</div><div style="padding-top:5px;font-size:11px;line-height:1.9;color:#a8bcae">هوشمندی در تصمیم مالی</div></td>
    </tr></table>
   </td>
   <td align="left" valign="middle"><span style="display:inline-block;padding:8px 12px;border:1px solid #31583a;border-radius:30px;background:#0a2417;color:#bef264;font-size:9px;line-height:1.4;font-weight:700;letter-spacing:.6px">SECURE ACCOUNT</span></td>
  </tr></table>
 </td></tr>
 <tr><td style="border:1px solid #244832;border-radius:24px;background:#07130c;overflow:hidden">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse">
   <tr><td align="center" style="padding:0;background:#030806"><img src="${base}header.png" width="600" height="300" alt="درخشش سبز و لوگوی ستاره‌ای Homa AI" style="display:block;width:100%;max-width:600px;height:auto;border:0;outline:none;text-decoration:none"></td></tr>
   <tr><td align="center" style="padding:30px 28px 8px">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate"><tr><td width="82" height="82" align="center" valign="middle" bgcolor="#030806" style="width:82px;height:82px;border:1px solid #527c4c;border-radius:22px;background:#030806"><img src="${base}logo.png" width="72" height="72" alt="لوگوی ستاره‌ای Homa AI" style="display:block;width:72px;height:72px;border:0;outline:none;text-decoration:none"></td></tr></table>
    <div style="padding-top:18px;color:#bef264;font-size:10px;line-height:1.9;font-weight:700;letter-spacing:1.1px">HOMA AI · ACCOUNT PROTECTION</div>
    <h1 style="margin:12px 0 8px;color:#f5faf5;font-family:'Vazirmatn',Tahoma,Arial,sans-serif;font-size:25px;line-height:1.9;font-weight:800">آینده مالی شما، از همین‌جا ادامه پیدا می‌کند.</h1>
    <p style="margin:0;color:#bdcbbf;font-family:'Vazirmatn',Tahoma,Arial,sans-serif;font-size:14px;line-height:2.05">درخواستی برای بازیابی رمز عبور حساب Homa AI شما ثبت شده است. برای بازگشت امن به فضای کاری خود، رمز عبور تازه‌ای انتخاب کنید.</p>
   </td></tr>
   <tr><td align="center" style="padding:24px 24px 10px">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate"><tr><td align="center" bgcolor="#22c55e" style="border-radius:13px;background:#22c55e;background-image:linear-gradient(90deg,#22c55e 0%,#bef264 100%);box-shadow:0 9px 26px #22c55e33">
     <a href="${href}" target="_blank" rel="noopener" style="display:inline-block;padding:17px 34px;border:1px solid #d9ff9d;border-radius:13px;background:#bef264;color:#102014;text-decoration:none;font-family:'Vazirmatn',Tahoma,Arial,sans-serif;font-size:14px;line-height:1.8;font-weight:800">بازگشت امن به Homa AI</a>
    </td></tr></table>
   </td></tr>
   <tr><td align="center" style="padding:13px 26px 26px">
    <div style="color:#c6d4c8;font-size:12px;line-height:2">این پیوند امنیتی فقط یک‌بار قابل استفاده است و تا <strong style="color:#d8f6b1">۳۰ دقیقه</strong> اعتبار دارد.</div>
    <div style="padding-top:13px;color:#9bad9f;font-size:11px;line-height:1.9">اگر دکمه باز نشد، این پیوند را در مرورگر خود باز کنید:<br><a href="${href}" style="display:inline-block;max-width:100%;color:#bef264;text-decoration:underline;word-break:break-all;overflow-wrap:anywhere;line-height:1.8">${href}</a></div>
   </td></tr>
   <tr><td style="padding:0 25px"><div style="height:1px;background:#244832;font-size:0;line-height:0">&nbsp;</div></td></tr>
   <tr><td style="padding:22px 24px 18px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse"><tr>
     <td width="34%" align="center" valign="middle" style="width:34%;padding:8px 4px;border-left:1px solid #244832"><div style="color:#bef264;font-size:12px;line-height:1.9;font-weight:700">لینک یک‌بار مصرف</div></td>
     <td width="33.333%" align="center" valign="middle" style="width:33.333%;padding:8px 4px;border-left:1px solid #244832"><div style="color:#bef264;font-size:12px;line-height:1.9;font-weight:700">اعتبار ۳۰ دقیقه</div></td>
     <td width="33%" align="center" valign="middle" style="width:33%;padding:8px 4px"><div style="color:#bef264;font-size:12px;line-height:1.9;font-weight:700">امنیت حساب</div></td>
    </tr></table>
   </td></tr>
   <tr><td style="padding:0 25px"><div style="height:1px;background:#244832;font-size:0;line-height:0">&nbsp;</div></td></tr>
   <tr><td style="padding:22px 28px 28px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse"><tr>
     <td width="30" valign="top" style="width:30px;padding-left:9px;color:#bef264;font-size:18px;line-height:1.8">◈</td>
     <td valign="top"><div style="color:#e6efe7;font-size:12px;line-height:1.9;font-weight:700">درخواست از طرف شما نبوده است؟</div><div style="padding-top:5px;color:#a8b9ab;font-size:11px;line-height:2">هیچ اقدامی لازم نیست. رمز عبور شما بدون اقدام شما تغییر نخواهد کرد؛ کافی است این ایمیل را نادیده بگیرید.</div></td>
    </tr></table>
   </td></tr>
  </table>
 </td></tr>
 <tr><td align="center" style="padding:28px 4px 0">
  <div style="color:#e7f0e8;font-family:Arial,Tahoma,sans-serif;font-size:17px;line-height:1.7;font-weight:800">Homa AI</div>
  <div style="padding-top:5px;color:#a5b9a8;font-size:14px;line-height:1.9;font-weight:600">هوشمندی در تصمیم مالی</div>
  <div style="padding:19px 0 13px;color:#829486;font-size:10px;line-height:1.8">ما را دنبال کنید</div>
  <table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;border-collapse:collapse"><tr>${socialCells}</tr></table>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;margin-top:22px"><tr><td style="padding:0 25px"><div style="height:1px;background:#244832;font-size:0;line-height:0">&nbsp;</div></td></tr></table>
  <div style="padding-top:17px;color:#a8b9ab;font-size:11px;line-height:2">این پیام به درخواست بازیابی رمز عبور حساب شما ارسال شده است.</div>
  <div style="padding-top:5px;color:#748879;font-family:Arial,Tahoma,sans-serif;font-size:10px;line-height:1.9">Homa AI · Smart decisions for your finances · © Homa AI</div>
 </td></tr>
 </table></td></tr></table></body></html>`;
 return {subject:"Homa AI | بازیابی امن رمز عبور شما",html};
}
async function issueResetLink(env,u){const raw=token(),tokenHash=await sha(raw),id=crypto.randomUUID(),now=Date.now();await env.DB.prepare("DELETE FROM auth_codes WHERE user_id=? AND purpose IN ('reset','reset_verified','reset_link','reset_consumed')").bind(u.id).run();await env.DB.prepare("INSERT INTO auth_codes(id,user_id,code_hash,purpose,expires_at,created_at,link_hash) VALUES(?,?,?,'reset_link',?,?,?)").bind(id,u.id,tokenHash,now+1800000,now,tokenHash).run();const copy=resetLinkEmail(raw);try{await mail(env,u.email,copy.subject,copy.html)}catch(e){await env.DB.prepare("DELETE FROM auth_codes WHERE id=?").bind(id).run();throw e}}
async function session(env,u,remember){const t=token();await env.DB.prepare("INSERT INTO sessions(id,user_id,token_hash,expires_at,created_at) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),u.id,await sha(t),Date.now()+(remember?2592000000:86400000),Date.now()).run();return t}
async function current(req,env){const t=getCookie(req,"homa_session");if(!t)return null;const now=Date.now(),u=await env.DB.prepare("SELECT u.id,u.name,u.email,u.country,u.language,u.currency,u.currency_unit,u.calendar,u.timezone,u.week_start,u.date_locale,u.number_locale,u.numbering_system,u.settings_updated_at,u.account_type,u.business_name,u.security_disabled,u.created_at FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>? AND COALESCE(u.status,'active')<>'blocked' ").bind(await sha(t),now).first();if(u)await env.DB.prepare("UPDATE users SET last_seen_at=? WHERE id=? AND (last_seen_at IS NULL OR last_seen_at<=?)").bind(now,u.id,now-300000).run();return u}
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
function validRegional(b){const country=String(b.country||"");const language=String(b.language||"en");const currency=String(b.currency||"");const calendar=String(b.calendar||"gregory");const timezone=String(b.timezone||"UTC");const week=Number(b.week_start);const dateLocale=String(b.date_locale||language);const numberLocale=String(b.number_locale||language);const numbering=String(b.numbering_system||"latn");if(!ISO_REGIONS.has(country)&&country!=="KU")return {error:"کشور معتبر انتخاب نشده است.",field:"country"};if(!SUPPORTED_LOCALES.has(language)||!validLocale(language))return {error:"زبان برنامه معتبر نیست.",field:"language"};if(!validCurrency(currency))return {error:"واحد پول معتبر نیست.",field:"currency"};if(!["gregory","persian","islamic-umalqura","islamic"].includes(calendar))return {error:"تقویم انتخاب‌شده معتبر نیست.",field:"calendar"};if(b.currency_unit==="IRT"&&(country!=="IR"||currency!=="IRR"))return {error:"تومان فقط همراه با ریال ایران قابل استفاده است.",field:"currency_unit"};if(!validTimezone(timezone))return {error:"منطقه زمانی معتبر نیست.",field:"timezone"};if(!Number.isInteger(week)||week<0||week>6)return {error:"روز آغاز هفته معتبر نیست.",field:"week_start"};if(!validLocale(dateLocale)||!validLocale(numberLocale))return {error:"قالب زبان و اعداد معتبر نیست.",field:"locale"};if(!validNumbering(numberLocale,numbering))return {error:"سیستم ارقام معتبر نیست.",field:"numbering_system"};return null}
async function route(req,env,path,ctx){
 let diagnosticStage="route";
 try{
 if(req.method==="GET"&&path==="config")return json({emailEnabled:env.TEST_EMAIL_CAPTURE==="1"||!!(env.EMAIL_BRIDGE_URL&&env.EMAIL_BRIDGE_SECRET),googleEnabled:!!env.GOOGLE_CLIENT_ID,googleClientId:env.GOOGLE_CLIENT_ID||""});
 if(req.method==="GET"&&path==="test-mailbox"&&env.TEST_EMAIL_CAPTURE==="1"){const recipient=new URL(req.url).searchParams.get("email")||"";const row=await env.DB.prepare("SELECT code,link_token FROM test_mailbox WHERE recipient=? ORDER BY created_at DESC LIMIT 1").bind(recipient).first();return json(row||{})}
 if(req.method==="GET"&&path==="test-password-hash-cap"&&env.TEST_EMAIL_CAPTURE==="1"){
  const probe=async iterations=>{try{const key=await crypto.subtle.importKey("raw",enc("Workers probe password"),"PBKDF2",false,["deriveBits"]);await crypto.subtle.deriveBits({name:"PBKDF2",salt:new Uint8Array(16),iterations,hash:"SHA-256"},key,256);return {ok:true}}catch(error){return {ok:false,name:String(error?.name||"Error"),message:String(error?.message||"")}}};
  return json({iterations100000:await probe(100000),iterations210000:await probe(210000)});
 }
 if(req.method==="GET"&&path==="reset-link"){const linkToken=new URL(req.url).searchParams.get("token")||"";if(!/^[A-Za-z0-9_-]{30,}$/.test(linkToken))return json({valid:false},400);const row=await env.DB.prepare("SELECT id FROM auth_codes WHERE purpose=? AND link_hash=? AND expires_at>?").bind("reset_link",await sha(linkToken),Date.now()).first();return json({valid:!!row},row?200:400)}
 if(req.method==="GET"&&path==="me"){const u=await current(req,env);return u?json({user:safe(u)}):fail("برای ادامه وارد حساب خود شوید.",401)}
 if(path==="security"&&req.method==="GET"){
 const u=await current(req,env);if(!u)return fail("برای ادامه وارد حساب شوید.",401);
 const state=await env.DB.prepare("SELECT method,onboarding_complete,pin_length FROM user_security WHERE user_id=?").bind(u.id).first();
 const credential=await env.DB.prepare("SELECT credential_id FROM user_webauthn_credentials WHERE user_id=? LIMIT 1").bind(u.id).first();
 const disabled=Number(u.security_disabled||0)===1,configured=disabled||!!(state&&Number(state.onboarding_complete)===1);
 return json({configured,method:disabled?"none":configured?state.method:null,accountType:u.account_type||"personal",businessName:u.business_name||"",biometricEnabled:!!credential,pinLength:state?Number(state.pin_length||6):4});
}
if(path==="logout"&&req.method==="POST"){const t=getCookie(req,"homa_session");if(t)await env.DB.prepare("DELETE FROM sessions WHERE token_hash=?").bind(await sha(t)).run();return json({success:true},200,{"set-cookie":cookie("",0)})}
 if(req.method!=="POST")return fail("روش ارسال درخواست معتبر نیست.",405);
 diagnosticStage="request_parse";
 const b=await req.json().catch(()=>null);if(!b)return fail("اطلاعات ارسالی معتبر نیست.");
 const email=String(b.email||"").trim().toLowerCase();
 diagnosticStage="rate_limit";
 if(["register","check-email","login","forgot","reset","google"].includes(path)&&await enforceRate(req,env,path,email||"anonymous")){const requestId=crypto.randomUUID();console.warn("auth_diagnostic",JSON.stringify({requestId,path,reason:"ip_rate_limit",stage:"rate_limit"}));return json({error:"تلاش زیاد است. لطفاً کمی صبر کنید و دوباره تلاش کنید.",errorCode:"TOO_MANY_ATTEMPTS",retryAfter:900},429,{"retry-after":"900"})}
 if(path==="security"){
 const u=await current(req,env);if(!u)return fail("برای ادامه وارد حساب شوید.",401);
 const action=String(b.action||"");
 const now=Date.now();
 if(action==="enable-pin"){
  const secret=normalizePinDigits(b.secret),confirm=normalizePinDigits(b.confirm);
  if(!isFourDigitPin(secret))return fail("رمز عددی باید دقیقاً چهار رقم باشد.",400,"secret");
  if(secret!==confirm)return fail("تکرار رمز عددی یکسان نیست.",400,"confirm");
  const state=await env.DB.prepare("SELECT method,onboarding_complete FROM user_security WHERE user_id=?").bind(u.id).first();
  const pinActive=Number(u.security_disabled||0)!==1&&!!(state&&state.method==="pin"&&Number(state.onboarding_complete)===1);
  if(pinActive)return fail("رمز عددی قبلاً فعال است.",409,"alreadyEnabled");
  const record=await hashPassword(secret);
  const writes=await env.DB.batch([
   env.DB.prepare("INSERT INTO user_security(user_id,method,secret_salt,secret_hash,pin_length,failed_count,locked_until,onboarding_complete,created_at,updated_at) VALUES(?,'pin',?,?,4,0,0,1,?,?) ON CONFLICT(user_id) DO UPDATE SET method='pin',secret_salt=excluded.secret_salt,secret_hash=excluded.secret_hash,pin_length=4,failed_count=0,locked_until=0,onboarding_complete=1,updated_at=excluded.updated_at WHERE (SELECT security_disabled FROM users WHERE id=excluded.user_id)=1 OR user_security.method!='pin' OR user_security.onboarding_complete!=1").bind(u.id,record.passwordSalt,record.passwordHash,now,now),
   env.DB.prepare("UPDATE users SET security_disabled=0 WHERE id=?").bind(u.id)
  ]);
  if(!Number(writes?.[0]?.meta?.changes||0))return fail("رمز عددی قبلاً فعال است.",409,"alreadyEnabled");
  return json({success:true,configured:true,method:"pin",pinLength:4});
 }
 if(action==="disable-pin"){
  const secret=normalizePinDigits(b.secret);
  const state=await env.DB.prepare("SELECT method,secret_salt,secret_hash,failed_count,locked_until,onboarding_complete,pin_length FROM user_security WHERE user_id=?").bind(u.id).first();
  if(!state||state.method!=="pin"||Number(state.onboarding_complete)!==1||Number(u.security_disabled||0)===1)return fail("رمز عددی برای این حساب فعال نیست.",409,"pinNotConfigured");
  const pinLength=Number(state.pin_length)===6?6:4;
  if(!new RegExp("^\\d{"+pinLength+"}$").test(secret))return fail("رمز عددی فعلی باید "+pinLength+" رقم باشد.",400,"secret");
  if(Number(state.locked_until||0)>now)return fail("به‌دلیل تلاش‌های ناموفق، قفل موقتاً بسته است.",429,"rateLimit");
  const check=await verifyPassword(secret,{password_hash:state.secret_hash,password_salt:state.secret_salt});
  if(!check.valid){
   const failures=Number(state.failed_count||0)+1,lockedUntil=failures>=5?now+300000:0;
   await env.DB.prepare("UPDATE user_security SET failed_count=?,locked_until=?,updated_at=? WHERE user_id=? AND method='pin' AND onboarding_complete=1").bind(failures,lockedUntil,now,u.id).run();
   return fail("رمز عددی فعلی صحیح نیست.",401,"invalidPin");
  }
  await env.DB.batch([
   env.DB.prepare("DELETE FROM user_webauthn_credentials WHERE user_id=?").bind(u.id),
   env.DB.prepare("UPDATE users SET security_disabled=1 WHERE id=?").bind(u.id),
   env.DB.prepare("UPDATE user_security SET failed_count=0,locked_until=0,updated_at=? WHERE user_id=?").bind(now,u.id)
  ]);
  return json({success:true,configured:true,method:"none",biometricEnabled:false});
 }
if(action==="legacy-pin-setup"){
  const secret=normalizePinDigits(b.secret),confirm=normalizePinDigits(b.confirm);
  if(!isFourDigitPin(secret))return fail("رمز عددی باید دقیقاً چهار رقم باشد.",400,"secret");
  if(secret!==confirm)return fail("تکرار رمز عددی یکسان نیست.",400,"confirm");
  const prior=await env.DB.prepare("SELECT onboarding_complete FROM user_security WHERE user_id=?").bind(u.id).first();
  if(prior?.onboarding_complete||Number(u.security_disabled||0)===1)return fail("امنیت این حساب قبلاً تنظیم شده است.",409,"alreadyConfigured");
  const record=await hashPassword(secret);
  if(prior){await env.DB.prepare("UPDATE user_security SET method='pin',secret_salt=?,secret_hash=?,pin_length=4,failed_count=0,locked_until=0,onboarding_complete=1,updated_at=? WHERE user_id=? AND onboarding_complete=0").bind(record.passwordSalt,record.passwordHash,now,u.id).run()}else{await env.DB.prepare("INSERT INTO user_security(user_id,method,secret_salt,secret_hash,pin_length,failed_count,locked_until,onboarding_complete,created_at,updated_at) VALUES(?,'pin',?,?,4,0,0,1,?,?)").bind(u.id,record.passwordSalt,record.passwordHash,now,now).run();}
  return json({success:true,configured:true,method:"pin",pinLength:4,accountType:u.account_type||"personal",businessName:u.business_name||""});
 }
 if(action==="setup"){
  const method=String(b.method||""),secret=normalizePinDigits(b.secret),confirm=normalizePinDigits(b.confirm);
  const accountType=String(b.account_type||"personal"),businessName=String(b.business_name||"").trim().slice(0,160);
  if(!["pin","none"].includes(method))return fail("روش قفل معتبر نیست.",400,"method");
  if(method!=="none"&&secret!==confirm)return fail("تکرار قفل یکسان نیست.",400,"confirm");
  if(method==="pin"&&!isFourDigitPin(secret))return fail("رمز عددی باید دقیقاً ۴ رقم باشد.",400,"secret");
  
  if(!["personal","business"].includes(accountType))return fail("نوع حساب معتبر نیست.",400,"account_type");
  if(accountType==="business"&&!businessName)return fail("نام کسب‌وکار را وارد کنید.",400,"business_name");
  const prior=await env.DB.prepare("SELECT onboarding_complete FROM user_security WHERE user_id=?").bind(u.id).first();
  if(prior?.onboarding_complete||Number(u.security_disabled||0)===1)return fail("راه‌اندازی امنیتی قبلاً انجام شده است.",409,"alreadyConfigured");
  if(method==="none"){await env.DB.prepare("UPDATE users SET account_type=?,business_name=?,security_disabled=1 WHERE id=?").bind(accountType,accountType==="business"?businessName:null,u.id).run();return json({success:true,configured:true,method:"none",accountType,businessName:accountType==="business"?businessName:""});}
  const record=await hashPassword(secret);
  await env.DB.batch([
   env.DB.prepare("INSERT INTO user_security(user_id,method,secret_salt,secret_hash,pin_length,failed_count,locked_until,onboarding_complete,created_at,updated_at) VALUES(?,?,?,?,?,0,0,1,?,?) ON CONFLICT(user_id) DO UPDATE SET method=excluded.method,secret_salt=excluded.secret_salt,secret_hash=excluded.secret_hash,pin_length=excluded.pin_length,failed_count=0,locked_until=0,onboarding_complete=1,updated_at=excluded.updated_at").bind(u.id,method,record.passwordSalt,record.passwordHash,method==="pin"?secret.length:4,now,now),
   env.DB.prepare("UPDATE users SET account_type=?,business_name=?,security_disabled=0 WHERE id=?").bind(accountType,accountType==="business"?businessName:null,u.id)
  ]);
  return json({success:true,configured:true,method,accountType,businessName:accountType==="business"?businessName:"",pinLength:method==="pin"?secret.length:4});
 }
 if(action==="migrate-pattern"){
  const sessionToken=getCookie(req,"homa_session");
  const authSession=await env.DB.prepare("SELECT password_verified_at FROM sessions WHERE token_hash=? AND user_id=? AND expires_at>?").bind(await sha(sessionToken||""),u.id,now).first();
  if(!authSession?.password_verified_at||now-Number(authSession.password_verified_at)>300000)return fail("برای ادامه دوباره با ایمیل و رمز عبور وارد شوید.",401);
  const state=await env.DB.prepare("SELECT method,onboarding_complete FROM user_security WHERE user_id=?").bind(u.id).first();
  if(!state||state.method!=="pattern"||Number(state.onboarding_complete)!==1)return fail("این حساب نیاز به مهاجرت قفل الگو ندارد.",409);
  const secret=normalizePinDigits(b.secret),confirm=normalizePinDigits(b.confirm);
  if(!/^\d{4}$/.test(secret))return fail("رمز عددی باید دقیقاً ۴ رقم باشد.",400,"secret");
  if(secret!==confirm)return fail("تکرار رمز عددی یکسان نیست.",400,"confirm");
  const record=await hashPassword(secret);
  const updated=await env.DB.prepare("UPDATE user_security SET method='pin',secret_salt=?,secret_hash=?,pin_length=4,failed_count=0,locked_until=0,updated_at=? WHERE user_id=? AND method='pattern' AND onboarding_complete=1").bind(record.passwordSalt,record.passwordHash,now,u.id).run();
  if(!updated.meta?.changes)return fail("مهاجرت قفل انجام نشد؛ دوباره تلاش کنید.",409);
  await env.DB.prepare("UPDATE users SET security_disabled=0 WHERE id=?").bind(u.id).run();
  const biometric=await env.DB.prepare("SELECT credential_id FROM user_webauthn_credentials WHERE user_id=? LIMIT 1").bind(u.id).first();
  return json({success:true,configured:true,method:"pin",pinLength:4,biometricEnabled:!!biometric});
 }
 if(action==="test-clear-legacy-settings"&&env.TEST_EMAIL_CAPTURE==="1"){
  await env.DB.prepare("UPDATE users SET settings_updated_at=NULL,created_at=created_at-2592000000 WHERE id=?").bind(u.id).run();
  return json({success:true});
 }
 if(action==="test-cleanup"&&env.TEST_EMAIL_CAPTURE==="1"){
  await env.DB.batch([
   env.DB.prepare("DELETE FROM user_webauthn_credentials WHERE user_id=?").bind(u.id),
   env.DB.prepare("DELETE FROM user_security WHERE user_id=?").bind(u.id),
   env.DB.prepare("DELETE FROM sessions WHERE user_id=?").bind(u.id),
   env.DB.prepare("DELETE FROM users WHERE id=?").bind(u.id)
  ]);
  return json({success:true});
 }
 if(action==="seed-legacy-pattern"&&env.TEST_EMAIL_CAPTURE==="1"){
  const record=await hashPassword("1-2-3-6");
  await env.DB.prepare("INSERT INTO user_security(user_id,method,secret_salt,secret_hash,pin_length,failed_count,locked_until,onboarding_complete,created_at,updated_at) VALUES(?,'pattern',?,?,4,0,0,1,?,?) ON CONFLICT(user_id) DO UPDATE SET method='pattern',secret_salt=excluded.secret_salt,secret_hash=excluded.secret_hash,pin_length=4,failed_count=0,locked_until=0,onboarding_complete=1,updated_at=excluded.updated_at").bind(u.id,record.passwordSalt,record.passwordHash,now,now).run();
  await env.DB.prepare("UPDATE sessions SET created_at=?,password_verified_at=NULL WHERE user_id=?").bind(now-600000,u.id).run();
  return json({success:true,method:"pattern"});
 }
 if(action==="biometric-register-options"){
  const state=await env.DB.prepare("SELECT method,onboarding_complete FROM user_security WHERE user_id=?").bind(u.id).first();
  if(!state||Number(state.onboarding_complete)!==1||state.method!=="pin")return fail("ابتدا رمز عددی را فعال کنید.",409);
  const challenge=await issueWebauthnChallenge(env,u.id,"register"),rpId=new URL(req.url).hostname;
  const existing=await env.DB.prepare("SELECT credential_id FROM user_webauthn_credentials WHERE user_id=?").bind(u.id).all();
  return json({publicKey:{challenge,rp:{id:rpId,name:"Homa AI"},user:{id:b64(enc(u.id)),name:u.email,displayName:u.name},pubKeyCredParams:[{type:"public-key",alg:-7}],timeout:60000,attestation:"none",authenticatorSelection:{authenticatorAttachment:"platform",residentKey:"discouraged",userVerification:"required"},excludeCredentials:(existing.results||[]).map(x=>({type:"public-key",id:x.credential_id}))}});
 }
 if(action==="biometric-register-verify"){
  const challenge=String(b.challenge||""),credentialId=String(b.credentialId||"");
  if(!/^[A-Za-z0-9_-]{20,}$/.test(credentialId)||!challenge)return fail("اطلاعات ثبت بیومتریک معتبر نیست.",400);
  const challengeRow=await hasWebauthnChallenge(env,u.id,"register",challenge);if(!challengeRow)return fail("درخواست ثبت بیومتریک منقضی یا نامعتبر است.",400);
  const client=validWebauthnClientData(b.clientDataJSON,"webauthn.create",challenge,new URL(req.url).origin);
  if(!client)return fail("مبدأ یا درخواست WebAuthn معتبر نیست.",400);
  let attestation,authData;
  try{attestation=readCbor(decodeB64Url(b.attestationObject));authData=attestation.get("authData");if(attestation.get("fmt")!=="none"||!(attestation.get("attStmt") instanceof Map)||attestation.get("attStmt").size!==0)return fail("نوع گواهی WebAuthn پشتیبانی نمی‌شود.",400)}catch{return fail("داده ثبت WebAuthn قابل خواندن نیست.",400)}
  const rpId=new URL(req.url).hostname,auth=await webauthnAuthData(authData,rpId,true);
  if(!auth)return fail("تأیید هویت دستگاه یا دامنه انجام نشد.",401);
  const credentialLength=(authData[53]<<8)|authData[54],idStart=55,idEnd=idStart+credentialLength;
  if(credentialLength<16||idEnd>=authData.length)return fail("شناسه اعتبارنامه WebAuthn معتبر نیست.",400);
  const rawId=authData.slice(idStart,idEnd);
  if(b64(rawId)!==credentialId)return fail("شناسه اعتبارنامه با دستگاه یکسان نیست.",400);
  let cose;try{cose=readCbor(authData.slice(idEnd))}catch{return fail("کلید عمومی WebAuthn قابل خواندن نیست.",400)}
  if(!(cose instanceof Map)||cose.get(1)!==2||cose.get(3)!==-7||cose.get(-1)!==1)return fail("این دستگاه از کلید ES256 پشتیبانی نمی‌کند.",400);
  const x=cose.get(-2),y=cose.get(-3);if(!(x instanceof Uint8Array)||!(y instanceof Uint8Array)||x.length!==32||y.length!==32)return fail("کلید عمومی WebAuthn ناقص است.",400);
  const priorCredential=await env.DB.prepare("SELECT user_id FROM user_webauthn_credentials WHERE credential_id=?").bind(credentialId).first();if(priorCredential)return fail("این اعتبارنامه قبلاً به یک حساب متصل شده است.",409);
  const publicKey=JSON.stringify({kty:"EC",crv:"P-256",x:b64(x),y:b64(y)});
  await env.DB.prepare("INSERT INTO user_webauthn_credentials(credential_id,user_id,public_key,sign_count,transports,created_at,last_used_at) VALUES(?,?,?,?,?,?,?)").bind(credentialId,u.id,publicKey,auth.counter,JSON.stringify(Array.isArray(b.transports)?b.transports:[]),now,now).run();
  await consumeWebauthnChallenge(env,challengeRow.id);
  return json({success:true,biometricEnabled:true});
 }
 if(action==="biometric-auth-options"){
  const security=await env.DB.prepare("SELECT method,onboarding_complete FROM user_security WHERE user_id=?").bind(u.id).first();if(!security||security.method!=="pin"||Number(security.onboarding_complete)!==1)return fail("اثر انگشت فقط با رمز عددی فعال می‌شود.",409);
  const rows=await env.DB.prepare("SELECT credential_id FROM user_webauthn_credentials WHERE user_id=?").bind(u.id).all();
  if(!rows.results?.length)return fail("برای این حساب اثر انگشتی ثبت نشده است.",404);
  const challenge=await issueWebauthnChallenge(env,u.id,"authenticate");
  return json({publicKey:{challenge,rpId:new URL(req.url).hostname,timeout:60000,userVerification:"required",allowCredentials:rows.results.map(x=>({type:"public-key",id:x.credential_id}))}});
 }
 if(action==="biometric-auth-verify"){
  const security=await env.DB.prepare("SELECT method,onboarding_complete FROM user_security WHERE user_id=?").bind(u.id).first();if(!security||security.method!=="pin"||Number(security.onboarding_complete)!==1)return fail("اثر انگشت فقط با رمز عددی فعال می‌شود.",409);
  const challenge=String(b.challenge||""),credentialId=String(b.credentialId||"");
  const challengeRow=await hasWebauthnChallenge(env,u.id,"authenticate",challenge);
  if(!challengeRow)return fail("درخواست تأیید بیومتریک منقضی یا نامعتبر است.",400);
  const credential=await env.DB.prepare("SELECT public_key,sign_count FROM user_webauthn_credentials WHERE user_id=? AND credential_id=?").bind(u.id,credentialId).first();
  if(!credential)return fail("اعتبارنامه این دستگاه ثبت نشده است.",404);
  const client=validWebauthnClientData(b.clientDataJSON,"webauthn.get",challenge,new URL(req.url).origin);
  if(!client)return fail("مبدأ یا درخواست WebAuthn معتبر نیست.",400);
  await consumeWebauthnChallenge(env,challengeRow.id);
  let authData,signature;
  try{authData=decodeB64Url(b.authenticatorData);signature=decodeB64Url(b.signature)}catch{return fail("داده تأیید WebAuthn ناقص است.",400)}
  const auth=await webauthnAuthData(authData,new URL(req.url).hostname,false);
  if(!auth)return fail("تأیید حضور و هویت دستگاه انجام نشد.",401);
  const prior=Number(credential.sign_count||0);if(auth.counter>0&&prior>0&&auth.counter<=prior)return fail("شمارنده اعتبارنامه WebAuthn معتبر نیست.",401);
  let jwk;try{jwk=JSON.parse(credential.public_key)}catch{return fail("کلید عمومی ثبت‌شده معتبر نیست.",500)}
  let key;try{key=await crypto.subtle.importKey("jwk",jwk,{name:"ECDSA",namedCurve:"P-256"},false,["verify"])}catch{return fail("کلید عمومی دستگاه قابل استفاده نیست.",500)}
  const clientHash=new Uint8Array(await crypto.subtle.digest("SHA-256",client)),signedData=new Uint8Array(authData.length+clientHash.length);signedData.set(authData);signedData.set(clientHash,authData.length);
  let verified=false;try{verified=await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},key,derEcdsaToRaw(signature),signedData)}catch{}
  if(!verified)return fail("امضای WebAuthn معتبر نیست.",401);
  await env.DB.batch([
   env.DB.prepare("UPDATE user_webauthn_credentials SET sign_count=?,last_used_at=? WHERE user_id=? AND credential_id=?").bind(Math.max(auth.counter,prior),now,u.id,credentialId),
   env.DB.prepare("UPDATE user_security SET failed_count=0,locked_until=0,updated_at=? WHERE user_id=?").bind(now,u.id)
  ]);
  return json({unlocked:true,biometricVerified:true});
 }
 if(action==="biometric-remove"){
  await env.DB.prepare("DELETE FROM user_webauthn_credentials WHERE user_id=?").bind(u.id).run();
  return json({success:true,biometricEnabled:false});
 }
 if(action==="reset-pin"){
  const ip=String(req.headers.get("CF-Connecting-IP")||"unknown");
  if(await loginLocked(env,u.email,ip))return fail("به‌دلیل تلاش‌های ناموفق، ورود موقتاً قفل شده است.",429,"rateLimit");
  const password=String(b.password||""),newPin=normalizePinDigits(b.newPin),confirmPin=normalizePinDigits(b.confirmPin);
  if(!password)return fail("رمز عبور حساب را وارد کنید.",400,"password");
  if(!isFourDigitPin(newPin))return fail("رمز عددی جدید باید دقیقاً چهار رقم باشد.",400,"pin");
  if(newPin!==confirmPin)return fail("تکرار رمز عددی یکسان نیست.",400,"confirm");
  const state=await env.DB.prepare("SELECT method,onboarding_complete FROM user_security WHERE user_id=?").bind(u.id).first();
  if(!state||state.method!=="pin"||Number(state.onboarding_complete)!==1)return fail("رمز عددی برای این حساب فعال نیست.",409,"pinNotConfigured");
  const account=await env.DB.prepare("SELECT password_hash,password_salt FROM users WHERE id=?").bind(u.id).first();
  const verified=await verifyPassword(password,account||{});
  if(!verified.valid){await failedLogin(env,u.email,ip);return fail("رمز عبور حساب نادرست است.",401,"invalidPassword");}
  await env.DB.prepare("DELETE FROM auth_locks WHERE email_hash=?").bind(await loginLockKey(u.email,ip)).run();
  const record=await hashPassword(newPin);
  const updated=await env.DB.prepare("UPDATE user_security SET secret_salt=?,secret_hash=?,pin_length=4,failed_count=0,locked_until=0,updated_at=? WHERE user_id=? AND method='pin' AND onboarding_complete=1").bind(record.passwordSalt,record.passwordHash,now,u.id).run();
  if(!Number(updated?.meta?.changes||0))return fail("تغییر رمز عددی انجام نشد؛ دوباره تلاش کنید.",409,"pinResetFailed");
  return json({success:true,changed:true,pinLength:4});
 }
 if(action==="change-pin"){
  const oldPin=normalizePinDigits(b.oldPin),newPin=normalizePinDigits(b.newPin),confirmPin=normalizePinDigits(b.confirmPin);
  if(!isFourDigitPin(newPin))return fail("رمز عددی جدید باید دقیقاً چهار رقم باشد.",400,"pin");
  if(newPin!==confirmPin)return fail("تکرار رمز عددی یکسان نیست.",400,"confirm");
  if(oldPin===newPin)return fail("رمز عددی جدید باید با رمز عددی فعلی متفاوت باشد.",400,"samePin");
  const state=await env.DB.prepare("SELECT method,secret_salt,secret_hash,failed_count,locked_until,onboarding_complete,pin_length FROM user_security WHERE user_id=?").bind(u.id).first();
  if(!state||state.method!=="pin"||Number(state.onboarding_complete)!==1)return fail("رمز عددی برای این حساب فعال نیست.",409);
  const oldPinLength=Number(state.pin_length)===6?6:4;if(!new RegExp("^\\d{"+oldPinLength+"}$").test(oldPin))return fail("رمز عددی فعلی باید "+oldPinLength+" رقم باشد.",400,"oldPin");
  if(Number(state.locked_until||0)>now)return fail("به‌دلیل تلاش‌های ناموفق، قفل موقتاً بسته است.",429);
  const check=await verifyPassword(oldPin,{password_hash:state.secret_hash,password_salt:state.secret_salt});
  if(!check.valid){const failures=Number(state.failed_count||0)+1,lockedUntil=failures>=5?now+300000:0;await env.DB.prepare("UPDATE user_security SET failed_count=?,locked_until=?,updated_at=? WHERE user_id=?").bind(failures,lockedUntil,now,u.id).run();return fail("رمز عددی فعلی صحیح نیست.",401);}
  const record=await hashPassword(newPin);
  await env.DB.prepare("UPDATE user_security SET secret_salt=?,secret_hash=?,pin_length=4,failed_count=0,locked_until=0,updated_at=? WHERE user_id=? AND method='pin' AND onboarding_complete=1").bind(record.passwordSalt,record.passwordHash,now,u.id).run();
  return json({success:true,changed:true});
 }
 if(action==="verify"){
  const state=await env.DB.prepare("SELECT method,secret_salt,secret_hash,failed_count,locked_until,onboarding_complete,pin_length FROM user_security WHERE user_id=?").bind(u.id).first();
  if(!state||Number(state.onboarding_complete)!==1||state.method!=="pin")return fail("قفل رمز عددی تنظیم نشده است.",409);
  if(Number(state.locked_until||0)>now)return fail("به‌دلیل تلاش‌های ناموفق، قفل موقتاً بسته است.",429);
  const suppliedPin=normalizePinDigits(b.secret),expectedPinLength=Number(state.pin_length)===6?6:4;
  if(!new RegExp("^\\d{"+expectedPinLength+"}$").test(suppliedPin))return fail("رمز عددی باید دقیقاً "+expectedPinLength+" رقم باشد.",400,"secret");
  const check=await verifyPassword(suppliedPin,{password_hash:state.secret_hash,password_salt:state.secret_salt});
  if(!check.valid){
   const failures=Number(state.failed_count||0)+1,lockedUntil=failures>=5?now+300000:0;
   await env.DB.prepare("UPDATE user_security SET failed_count=?,locked_until=?,updated_at=? WHERE user_id=?").bind(failures,lockedUntil,now,u.id).run();
   return fail("قفل واردشده صحیح نیست.",401);
  }
  await env.DB.prepare("UPDATE user_security SET failed_count=0,locked_until=0,updated_at=? WHERE user_id=?").bind(now,u.id).run();
  return json({unlocked:true});
 }
 return fail("عملیات امنیتی معتبر نیست.",400);
}
if(path==="check-email"){
  if(!EMAIL.test(email))return fail("آدرس ایمیل معتبر وارد کنید.",400,"email");
  const existing=await env.DB.prepare("SELECT id FROM users WHERE email=? LIMIT 1").bind(email).first();
  return json({available:!existing});
 }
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
  const now=Date.now();
    diagnosticStage="register_atomic_insert";
  const result=await env.DB.prepare("INSERT INTO users(id,name,email,password_hash,password_salt,country,language,currency,currency_unit,calendar,timezone,week_start,date_locale,number_locale,numbering_system,auth_provider,account_type,business_name,settings_updated_at,verified,created_at) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,? WHERE NOT EXISTS (SELECT 1 FROM users WHERE email=?)").bind(u.id,u.name,email,passwordRecord.passwordHash,passwordRecord.passwordSalt,u.country,u.language,u.currency,u.currency_unit,u.calendar,u.timezone,u.week_start,u.date_locale,u.number_locale,u.numbering_system,"password",u.account_type,u.business_name,now,now,email).run();
  if(Number(result?.meta?.changes||0)!==1)return fail("این ایمیل قبلاً ثبت شده است؛ وارد حساب شوید یا رمز خود را بازیابی کنید.",409,"email");
  const created=await env.DB.prepare("SELECT * FROM users WHERE id=?").bind(u.id).first();
  const t=await session(env,created,true);
  return json({success:true,user:safe(created)},200,{"set-cookie":cookie(t,2592000)});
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
  const ip=String(req.headers.get("CF-Connecting-IP")||"unknown"),requestId=crypto.randomUUID();
  if(await loginLocked(env,email,ip)){console.warn("auth_diagnostic",JSON.stringify({requestId,path:"login",reason:"email_ip_lock",stage:"login_lock"}));return json({error:"تلاش زیاد است. لطفاً ۱۵ دقیقه صبر کنید.",errorCode:"TOO_MANY_ATTEMPTS",retryAfter:900},429,{"retry-after":"900"})}
  const u=await env.DB.prepare("SELECT * FROM users WHERE email=?").bind(email).first();
  if(u&&String(u.status||"active")==="blocked")return fail("این حساب مسدود شده است. برای راهنمایی با پشتیبانی تماس بگیرید.",403,"account_blocked");
  diagnosticStage="login_password_verify";
  const verification=await verifyPassword(String(b.password),u||{password_hash:"pbkdf2$100000$MDEyMzQ1Njc4OWFiY2RlZg$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",password_salt:""});
  if(!u||!verification.valid){await failedLogin(env,email,ip);console.warn("auth_diagnostic",JSON.stringify({requestId,path:"login",reason:u?"password_mismatch":"user_not_found",stage:diagnosticStage}));if(await loginLocked(env,email,ip))return json({error:"تلاش زیاد است. لطفاً ۱۵ دقیقه صبر کنید.",errorCode:"TOO_MANY_ATTEMPTS",retryAfter:900},429,{"retry-after":"900"});return fail("ایمیل یا رمز عبور صحیح نیست.",401);}
  if(verification.needsUpgrade){
   diagnosticStage="login_password_upgrade";
   const upgraded=await hashPassword(String(b.password));
   await env.DB.prepare("UPDATE users SET password_hash=?,password_salt=? WHERE id=?").bind(upgraded.passwordHash,upgraded.passwordSalt,u.id).run();
   u.password_hash=upgraded.passwordHash;u.password_salt=upgraded.passwordSalt;
  }
  await clearLoginFailures(env,email,ip);
  const t=await session(env,u,!!b.remember);await env.DB.prepare("UPDATE sessions SET password_verified_at=? WHERE token_hash=?").bind(Date.now(),await sha(t)).run();return json({user:safe(u)},200,{"set-cookie":cookie(t,b.remember?2592000:86400)});
 }
 if(path==="forgot"){
  if(!EMAIL.test(email))return fail("آدرس ایمیل معتبر وارد کنید.",400,"email");
  if(!validHumanForm(b))return fail("فرم معتبر نیست. صفحه را تازه‌سازی کنید و دوباره تلاش کنید.",400);
  const u=await env.DB.prepare("SELECT * FROM users WHERE email=?").bind(email).first();
  if(u&&u.auth_provider!=="google"){
   try{await issueResetLink(env,u)}
   catch(e){console.error("Password recovery email delivery failed",JSON.stringify({reason:String(e?.message||"EMAIL_DELIVERY_FAILED")}))}
  }
  return json({success:true});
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
  await env.DB.batch([env.DB.prepare("UPDATE users SET password_hash=?,password_salt=? WHERE id=?").bind(passwordRecord.passwordHash,passwordRecord.passwordSalt,claimed.user_id),env.DB.prepare("DELETE FROM sessions WHERE user_id=?").bind(claimed.user_id),env.DB.prepare("DELETE FROM auth_codes WHERE user_id=? AND purpose IN ('reset','reset_link','reset_verified','reset_consumed')").bind(claimed.user_id)]);
  return json({success:true});
 }
 if(path==="profile"&&req.method==="POST"){
  const u=await current(req,env);if(!u)return fail("برای تغییر نام ابتدا وارد حساب شوید.",401);
  if(Object.prototype.hasOwnProperty.call(b,"email"))return fail("ایمیل حساب از این مسیر قابل تغییر نیست.",400,"email_readonly");
  const name=String(b.name||"").trim();if(!name)return fail("نام را وارد کنید.",400,"name");if(name.length>100)return fail("نام نباید بیشتر از ۱۰۰ نویسه باشد.",400,"name");
  await env.DB.prepare("UPDATE users SET name=? WHERE id=?").bind(name,u.id).run();
  const updated=await env.DB.prepare("SELECT * FROM users WHERE id=?").bind(u.id).first();
  return json({success:true,user:safe(updated)});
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