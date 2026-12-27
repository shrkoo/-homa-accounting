(()=>{try{"use strict";
const locales=["fa","en","ckb","ar","tr","es","fr","de"],debugLocales=new Set(locales),arabic=/[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff]/;
const missing=window.__missingI18n instanceof Set?window.__missingI18n:new Set(),missingByLocale={},warned=new Set(),extra={};
window.__missingI18n=missing;
const normalize=s=>String(s??"").normalize("NFKC").replace(/[\u200c\u200d\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,"").replace(/\u00a0/g," ").replace(/ـ/g,"").replace(/[يى]/g,"ی").replace(/ك/g,"ک").replace(/\s+/g," ").trim();
const isKeyPath=value=>/^[a-z][a-z0-9_-]*(?:\.[a-z][a-z0-9_-]*)+$/i.test(String(value||""));
function note(key,locale){const id=locale+"::"+key;missing.add(key);(missingByLocale[locale]||(missingByLocale[locale]=new Set())).add(key);if(!warned.has(id)){warned.add(id);try{console.warn("[Homa i18n] Missing translation",locale,key)}catch{}}}
function resolve(original,locale,entry){const key=normalize(original),lang=String(locale||document.documentElement.lang||"fa").toLowerCase(),added=extra[key]||entry||{};if(typeof added[lang]==="string"&&added[lang].trim())return added[lang];if(typeof added.en==="string"&&added.en.trim())return added.en;if(isKeyPath(key)){const value=window.HomaI18n?.t?.(key,lang);if(typeof value==="string"&&value.trim()&&value!==key)return value;note(key,lang);return ""}if(typeof added.fa==="string"&&added.fa.trim())return added.fa;note(key,lang);return original}
window.__HomaI18nFallback=resolve;window.__HomaI18nMissing=(key,locale)=>note(normalize(key),String(locale||document.documentElement.lang||"fa").toLowerCase());
const seed={
"سلام،":{fa:"سلام،",en:"Hello,",ckb:"سڵاو،",ar:"مرحبًا،",tr:"Merhaba,",es:"Hola,",fr:"Bonjour,",de:"Hallo,"},
"هزینه این ماه":{fa:"هزینه این ماه",en:"Expenses this month",ckb:"خەرجییەکانی ئەم مانگە",ar:"مصروفات هذا الشهر",tr:"Bu ayki giderler",es:"Gastos de este mes",fr:"Dépenses ce mois-ci",de:"Ausgaben in diesem Monat"},
"درآمد این ماه":{fa:"درآمد این ماه",en:"Income this month",ckb:"داهاتی ئەم مانگە",ar:"دخل هذا الشهر",tr:"Bu ayki gelirler",es:"Ingresos de este mes",fr:"Revenus ce mois-ci",de:"Einnahmen in diesem Monat"}
};
function add(map){try{if(!map||typeof map!=="object")return false;for(const [key,value] of Object.entries(map)){if(!value||typeof value!=="object")continue;const normalized=normalize(key);extra[normalized]={...(extra[normalized]||{}),...value}}window.HomaI18nApply?.setCatalog?.(extra);return true}catch(error){try{console.warn("[Homa i18n] add failed",error)}catch{}return false}}
add(seed);
let lastLocale="",hasApplied=false,inFlight=null,inFlightLocale="";

function audit(){const result={};for(const locale of locales)result[locale]=[...(missingByLocale[locale]||[])].sort();return result}
function debugScan(){
 try{
  const enabled=new URLSearchParams(location.search).get("i18n")==="debug",locale=String(document.documentElement.lang||"fa");
  let panel=document.getElementById("homa-i18n-debug-counter");
  if(!enabled||!debugLocales.has(locale)){
   document.querySelectorAll(".homa-i18n-leak-outline").forEach(el=>el.classList.remove("homa-i18n-leak-outline"));
   panel?.remove();document.getElementById("homa-i18n-debug-style")?.remove();return;
  }
  let style=document.getElementById("homa-i18n-debug-style");
  if(!style){style=document.createElement("style");style.id="homa-i18n-debug-style";style.textContent=".homa-i18n-leak-outline{outline:2px solid #f00!important;outline-offset:1px!important}";document.head.append(style)}
  const found=new Set(),rtlArabic=locale==="ar",sorani=locale==="ckb";
  const sourceKeys=new Set([...Object.keys(extra),...Object.values(window.HomaUiI18nKeys||{}).map(entry=>normalize(entry?.source||"")).filter(Boolean)]);
  const hidden=el=>{if(!el)return true;const cs=getComputedStyle(el);return cs.display==="none"||cs.visibility==="hidden"||cs.opacity==="0"||!el.getClientRects().length};
  const excluded=el=>!el||el.closest("[data-no-i18n],[data-user-data],[data-user-content],[data-user-value],[data-user-text],[contenteditable],script,style,noscript,[hidden],[aria-hidden=true]");
  const inspect=(raw,el,attribute=false)=>{
   const value=String(raw||"").replace(/\\s+/g," ").trim();
   if(!value||locale==="fa"||excluded(el)||hidden(el))return;
   if(!attribute&&el.closest("svg,textarea,input,select,option"))return;
   if(attribute&&el.closest("script,style,noscript,textarea,select"))return;
   const key=normalize(value),known=sourceKeys.has(key),persianOnly=/[پچژگ]/.test(value);
   const persianLexicon=/(?:^|[\\s:،؛])(?:باقی‌?مانده|مصرف‌شده|بودجه|پیش‌بینی|یادآوری|هزینه|درآمد|تراکنش|تومان|ریال|قیمت|ذخیره|ویرایش|دسته|سررسید|چک|سفته|راهنما|پشتیبانی|متصل|قطع|مجوز|اشتراک|زبان|هفته|امروز|فردا|آینده|رسید|انتقال|حساب|پیوست|انتخاب|تصویر|عنوان|ساعت|فعال|غیرفعال|نامشخص|در انتظار)(?=$|[\\s:،؛])/.test(value);
   const leakedKey=/^[a-z][a-z0-9_-]*(?:\\.[a-z][a-z0-9_-]*)+$/i.test(value),repeatedText=/(?:Text){2,}|Text unavailable/i.test(value);
   const likely=(rtlArabic?(known||persianOnly||persianLexicon):sorani?(known||persianLexicon):arabic.test(value))||leakedKey||repeatedText;
   if(!likely)return;
   const translated=window.HomaI18nApply?.translate?.(value,locale),entry=extra[key],hasLocale=typeof entry?.[locale]==="string"&&entry[locale].trim()&&normalize(entry[locale])!==key;
   if(!leakedKey&&!repeatedText&&((translated&&translated!==value)||hasLocale))return;
   const target=el.closest("button,a,label,p,span,small,strong,b,h1,h2,h3,h4,li,td,th,div,input,textarea,select")||el;
   target.classList.add("homa-i18n-leak-outline");found.add(target);
  };
  const walker=document.createTreeWalker(document.body||document.documentElement,NodeFilter.SHOW_TEXT);
  let node;while((node=walker.nextNode()))inspect(node.nodeValue,node.parentElement,false);
  const attrs=["placeholder","aria-label","title","alt"],selector=attrs.map(name=>"["+name+"]").join(",");
  document.querySelectorAll(selector).forEach(el=>{for(const name of attrs){const value=el.getAttribute(name);if(value)inspect(value,el,true)}});
  document.querySelectorAll(".homa-i18n-leak-outline").forEach(el=>{if(!found.has(el))el.classList.remove("homa-i18n-leak-outline")});
  if(!panel){panel=document.createElement("aside");panel.id="homa-i18n-debug-counter";panel.dataset.noI18n="1";panel.style.cssText="position:fixed;z-index:100001;bottom:calc(88px + env(safe-area-inset-bottom));inset-inline-start:10px;padding:6px 10px;border:1px solid #f00;border-radius:9px;background:#fff;color:#900;font:700 12px sans-serif;direction:ltr"}
  const host=document.getElementById("finance-app-root")||document.body;if(panel.parentElement!==host)host.append(panel);
  panel.textContent=found.size+" untranslated";
 }catch(error){try{console.warn("[Homa i18n] debug scan failed",error)}catch{}}
}
function installTextTrace(){try{if(new URLSearchParams(location.search).get("i18n")!=="debug"||window.__homaI18nTextTraceInstalled)return;window.__homaI18nTextTraceInstalled=true;const report=(value,source)=>{if(new URLSearchParams(location.search).get("i18n")!=="debug")return;const text=typeof value==="string"?value:String(value?.textContent||"");if(/(?:Text){2,}|Text unavailable|dialog[.]amount/i.test(text))console.warn("[Homa i18n debug write]",source,text.slice(0,180),new Error().stack)};const append=Node.prototype.appendChild;Node.prototype.appendChild=function(node){try{report(node?.nodeType===3?node.nodeValue:node?.textContent,"appendChild")}catch{}return append.call(this,node)};const before=Node.prototype.insertBefore;Node.prototype.insertBefore=function(node,reference){try{report(node?.nodeType===3?node.nodeValue:node?.textContent,"insertBefore")}catch{}return before.call(this,node,reference)};const wrapAppend=(proto,name)=>{const original=proto?.[name];if(typeof original==="function")proto[name]=function(...items){items.forEach(item=>{try{report(item?.textContent??item,"append")}catch{}});return original.apply(this,items)}};wrapAppend(Element.prototype,"append");wrapAppend(Document.prototype,"append");wrapAppend(DocumentFragment.prototype,"append");const insert=Element.prototype.insertAdjacentHTML;Element.prototype.insertAdjacentHTML=function(position,html){report(html,"insertAdjacentHTML");return insert.call(this,position,html)};const html=Object.getOwnPropertyDescriptor(Element.prototype,"innerHTML");if(html?.set)Object.defineProperty(Element.prototype,"innerHTML",{...html,set(value){report(value,"innerHTML");return html.set.call(this,value)}});const text=Object.getOwnPropertyDescriptor(Node.prototype,"textContent");if(text?.set)Object.defineProperty(Node.prototype,"textContent",{...text,set(value){report(value,"textContent");return text.set.call(this,value)}});const data=Object.getOwnPropertyDescriptor(CharacterData.prototype,"data");if(data?.set)Object.defineProperty(CharacterData.prototype,"data",{...data,set(value){report(value,"characterData.data");return data.set.call(this,value)}})}catch(error){console.warn("[Homa i18n debug trace unavailable]",error)}}
function bindDebugUrl(){try{if(window.__homaI18nDebugUrlBound)return;window.__homaI18nDebugUrlBound=true;const scan=()=>debugScan(),push=history.pushState,replace=history.replaceState;history.pushState=function(...args){const result=push.apply(this,args);scan();return result};history.replaceState=function(...args){const result=replace.apply(this,args);scan();return result};window.addEventListener("popstate",scan);window.addEventListener("hashchange",scan);window.addEventListener("pageshow",scan)}catch{}}
function install(){try{bindDebugUrl();const api=window.HomaI18n;if(api&&!api.__coreWrapped){const originalT=api.t.bind(api);api.t=(path,locale)=>{const value=originalT(path,locale);if(typeof value==="string"&&value.trim()&&value!==path)return value;const source=String(path??""),lang=String(locale||document.documentElement.lang||"fa").toLowerCase(),entry=window.HomaUiI18nKeys?.[source]||extra[normalize(source)]||{},fallback=[entry[lang],entry.en,entry.fa].find(item=>typeof item==="string"&&item.trim());if(fallback)return fallback;note(source,lang);return isKeyPath(source)?"":source};const original=api.apply.bind(api);api.apply=async locale=>{const target=String(locale||api.defaultLocale||"fa").toLowerCase();if(inFlight&&inFlightLocale===target)return inFlight;if(hasApplied&&target===lastLocale&&document.documentElement.lang===target)return api.ready;inFlightLocale=target;inFlight=(async()=>{try{const result=await original(target);lastLocale=target;hasApplied=true;debugScan();return result}catch(error){try{console.error("[Homa i18n] language apply failed",error)}catch{}throw error}finally{inFlight=null;inFlightLocale=""}})();return inFlight};api.add=add;api.audit=audit;api.__coreWrapped=true}
const layer=window.HomaI18nApply;if(layer&&!layer.__coreWrapped){const original=layer.apply.bind(layer);layer.apply=locale=>{const target=String(locale||document.documentElement.lang||"fa").toLowerCase();if(target===lastLocale&&hasApplied)return target;const result=original(target);lastLocale=target;hasApplied=true;return result};const translate=layer.translate.bind(layer);layer.translate=(value,locale)=>{const source=String(value??""),result=translate(source,locale);return result&&result!==source?result:resolve(source,locale,extra[normalize(source)])};layer.__coreWrapped=true}
debugScan();installTextTrace()}catch(error){try{console.warn("[Homa i18n] core install deferred",error)}catch{}}}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",install,{once:true});else install();

window.HomaI18nCore={add,audit,debugScan,resolve,version:"2"};
}catch(error){try{console.error("[Homa i18n] core safely disabled",error)}catch{}}})();