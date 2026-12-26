const ISO_639_1=new Set("aa ab ae af ak am an ar as av ay az ba be bg bh bi bm bn bo br bs ca ce ch co cr cs cu cv cy da de dv dz ee el en eo es et eu fa ff fi fj fo fr fy ga gd gl gn gu gv ha he hi ho hr ht hu hy hz ia id ie ig ii ik io is it iu ja jv ka kg ki kj kk kl km kn ko kr ks ku kv kw ky la lb lg li ln lo lt lu lv mg mh mi mk ml mn mr ms mt my na nb nd ne ng nl nn no nr nv ny oc oj om or os pa pi pl ps pt qu rm rn ro ru rw sa sc sd se sg si sk sl sm sn so sq sr ss st su sv sw ta te tg th ti tk tl tn to tr ts tt tw ty ug uk ur uz ve vi vo wa wo xh yi yo za zh zu".split(" "));
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
const normalize=value=>String(value??"").trim().replace(/[\\s\\u00a0]+/g," ").replace(/[\\u200c\\u200d]/g,"");
async function hash(value){const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));return [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,"0")).join("")}
function flatten(value,prefix="",out=[]){for(const [key,item] of Object.entries(value||{})){if(key==="_meta")continue;const path=prefix?prefix+"."+key:key;if(typeof item==="string")out.push({path,source:normalize(item)});else if(item&&typeof item==="object")flatten(item,path,out)}return out}
function languageTarget(lang){const names={en:"english",fr:"french",ar:"arabic",es:"spanish",tr:"turkish",de:"german",ckb:"kurdish"};if(names[lang])return names[lang];try{return new Intl.DisplayNames(["en"],{type:"language"}).of(lang).toLowerCase()}catch{return lang}}
async function translateOne(source,lang,env){if(!env.AI)return null;const tokens=[];const protectedText=source.replace(/\\{[^}]+\\}/g,token=>{const marker="HOMATOKEN"+tokens.length+"X";tokens.push(token);return marker});try{const result=await env.AI.run("@cf/meta/m2m100-1.2b",{text:protectedText,source_lang:"persian",target_lang:languageTarget(lang)});let translated=result?.translated_text||result?.translation||result?.response;if(typeof translated!=="string"||!translated.trim())return null;tokens.forEach((token,index)=>{translated=translated.replaceAll("HOMATOKEN"+index+"X",token)});return translated.trim()}catch{return null}}
export async function onRequestGet({request,env,params}){
 try{
  const lang=String(params?.lang||"").toLowerCase();if(!ISO_639_1.has(lang)||lang==="fa")return json({ok:false,error:"Unsupported language"},400);
  const url=new URL(request.url),offset=Math.max(0,Number(url.searchParams.get("offset"))||0),limit=Math.min(30,Math.max(1,Number(url.searchParams.get("limit"))||20));
  const asset=env.ASSETS;if(!asset?.fetch||!env.DB)return json({ok:false,ready:false,translations:{}},503);
  const response=await asset.fetch(new Request(new URL("/i18n/fa.json",url.origin)));if(!response.ok)return json({ok:false,ready:false,translations:{}},503);
  const catalog=flatten(await response.json()),chunk=catalog.slice(offset,offset+limit),translations={};
  if(!chunk.length)return json({ok:true,ready:true,lang,translations,nextOffset:offset,complete:true,total:catalog.length});
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS i18n_cache (lang TEXT NOT NULL, src_hash TEXT NOT NULL, src TEXT NOT NULL, dst TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (lang, src_hash))").run();
  const hashes=await Promise.all(chunk.map(item=>hash(item.source))),marks=hashes.map(()=>"?").join(",");
  const cached=await env.DB.prepare("SELECT src_hash,dst FROM i18n_cache WHERE lang = ? AND src_hash IN ("+marks+")").bind(lang,...hashes).all();
  const map=new Map((cached.results||[]).map(row=>[row.src_hash,row.dst]));
  for(let i=0;i<chunk.length;i++){
   let value=map.get(hashes[i]);
   if(!value){value=await translateOne(chunk[i].source,lang,env);if(value){try{await env.DB.prepare("INSERT OR IGNORE INTO i18n_cache (lang,src_hash,src,dst,created_at) VALUES (?,?,?,?,?)").bind(lang,hashes[i],chunk[i].source,value,Date.now()).run()}catch{}}}
   if(value)translations[chunk[i].path]=value;
  }
  const nextOffset=offset+chunk.length;
  return json({ok:true,ready:true,lang,translations,nextOffset,complete:nextOffset>=catalog.length,total:catalog.length});
 }catch{return json({ok:false,ready:false,translations:{}},500)}
}
