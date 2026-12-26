const LANGUAGES={en:"English",fr:"French",ar:"Arabic",es:"Spanish",tr:"Turkish",de:"German",ckb:"Central Kurdish (Sorani)"};
const ISO_639_1=new Set("aa ab ae af ak am an ar as av ay az ba be bg bh bi bm bn bo br bs ca ce ch co cr cs cu cv cy da de dv dz ee el en eo es et eu fa ff fi fj fo fr fy ga gd gl gn gu gv ha he hi ho hr ht hu hy hz ia id ie ig ii ik io is it iu ja jv ka kg ki kj kk kl km kn ko kr ks ku kv kw ky la lb lg li ln lo lt lu lv mg mh mi mk ml mn mr ms mt my na nb nd ne ng nl nn no nr nv ny oc oj om or os pa pi pl ps pt qu rm rn ro ru rw sa sc sd se sg si sk sl sm sn so sq sr ss st su sv sw ta te tg th ti tk tl tn to tr ts tt tw ty ug uk ur uz ve vi vo wa wo xh yi yo za zh zu".split(" "));
;
const ARABIC=/[\u0600-\u06FF]/;
function validLanguage(lang){return lang!=="fa"&&(ISO_639_1.has(lang)||lang==="ckb")}
function languageName(lang){if(LANGUAGES[lang])return LANGUAGES[lang];try{return new Intl.DisplayNames(["en"],{type:"language"}).of(lang)||lang}catch{return lang}}
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
const normalize=value=>String(value??"").trim().replace(/[\s\u00a0]+/g," ").replace(/[\u200c\u200d]/g,"").replace(/ي/g,"ی").replace(/ك/g,"ک");
async function sha256(value){const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));return [...new Uint8Array(digest)].map(byte=>byte.toString(16).padStart(2,"0")).join("")}
async function geminiTranslate(strings,lang,env){
 if(!strings.length||!env.GEMINI_API_KEY)return null;
 const prompt="You translate UI strings of a Persian personal-finance mobile app from Persian to "+languageName(lang)+" (ckb = Central Kurdish / Sorani in Arabic script). Return ONLY a JSON array of translated strings in the same order and same length as the input array. Keep it short, natural, UI-style (buttons and labels concise). Keep any token like {n} exactly unchanged. Keep numbers, emojis, currency codes and punctuation. Never add explanations.\n\n"+JSON.stringify(strings);
 const response=await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent",{method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":env.GEMINI_API_KEY},body:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{responseMimeType:"application/json",temperature:0}})});
 if(!response.ok)throw Error("Gemini HTTP "+response.status);
 const data=await response.json();let raw=data?.candidates?.[0]?.content?.parts?.map(part=>part.text||"").join("")||"";
 raw=raw.trim().replace(/^\x60{3}(?:json)?\s*/i,"").replace(/\s*\x60{3}$/i,"");
 const parsed=JSON.parse(raw);
 if(!Array.isArray(parsed)||parsed.length!==strings.length||parsed.some(value=>typeof value!=="string"||!value.trim()))throw Error("Invalid Gemini translation array");
 return parsed;
}
async function fallbackTranslate(strings,lang,env){
 if(!env.AI||lang==="ckb")return null;
 const target=languageName(lang).toLowerCase(),output=[];
 for(const text of strings){try{const result=await env.AI.run("@cf/meta/m2m100-1.2b",{text,source_lang:"persian",target_lang:target});const value=result?.translated_text||result?.translation||result?.response;output.push(typeof value==="string"&&value.trim()?value:null)}catch{output.push(null)}}
 return output;
}
export async function onRequestPost({request,env}){
 try{
  let body;try{body=await request.json()}catch{return json({ok:false,error:"Invalid JSON",translations:{}},400)}
  const lang=String(body?.lang||"").toLowerCase();if(!validLanguage(lang))return json({ok:false,error:"Unsupported language",translations:{}},400);
  if(!Array.isArray(body?.strings)||body.strings.length>60)return json({ok:false,error:"Maximum 60 strings",translations:{}},400);
  if(body.strings.some(value=>typeof value==="string"&&value.length>300))return json({ok:false,error:"Maximum 300 characters per string",translations:{}},400);
  const strings=[...new Set(body.strings.filter(value=>typeof value==="string").map(normalize).filter(value=>value&&ARABIC.test(value)))];
  if(!strings.length)return json({ok:true,lang,translations:{}});
  if(!env.DB)return json({ok:false,translations:{}});
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS i18n_cache (lang TEXT NOT NULL, src_hash TEXT NOT NULL, src TEXT NOT NULL, dst TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (lang, src_hash))").run();
  const hashes=await Promise.all(strings.map(sha256)),marks=hashes.map(()=>" ?").join(",").trim();
  const cached=await env.DB.prepare("SELECT src_hash,dst FROM i18n_cache WHERE lang = ? AND src_hash IN ("+marks+")").bind(lang,...hashes).all();
  const cacheMap=new Map((cached.results||[]).map(row=>[row.src_hash,row.dst])),misses=strings.filter((value,index)=>!cacheMap.has(hashes[index]));
  if(misses.length){
   let translated=null;try{translated=await geminiTranslate(misses,lang,env)}catch{}
   if(!translated)translated=await fallbackTranslate(misses,lang,env)||[];
   const inserts=[];
   for(let i=0;i<misses.length;i++){const dst=translated[i];if(typeof dst!=="string"||!dst.trim())continue;const hash=await sha256(misses[i]);inserts.push(env.DB.prepare("INSERT OR IGNORE INTO i18n_cache (lang,src_hash,src,dst,created_at) VALUES (?,?,?,?,?)").bind(lang,hash,misses[i],dst,Date.now()));cacheMap.set(hash,dst)}
   if(inserts.length)await env.DB.batch(inserts);
  }
  const translations={};strings.forEach((value,index)=>{const dst=cacheMap.get(hashes[index]);if(dst)translations[value]=dst});
  return json({ok:true,lang,translations});
 }catch{return json({ok:false,translations:{}})}
}
