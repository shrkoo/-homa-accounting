(function(){try{
"use strict";
if(window.HomaWatchdog)return;
var messages={
fa:["مشکلی پیش آمده","صفحه به‌درستی بارگذاری نشد. برای تلاش دوباره، صفحه را بارگذاری کنید.","بارگذاری مجدد"],
en:["Something went wrong","The page could not load correctly. Reload to try again.","Reload"],
ckb:["کێشەیەک ڕوویدا","پەڕەکە بە دروستی بار نەبوو. بۆ هەوڵدانەوە دووبارە باربکەرەوە.","دووبارە بارکردن"],
ar:["حدث خطأ ما","تعذر تحميل الصفحة بشكل صحيح. أعد التحميل للمحاولة مرة أخرى.","إعادة التحميل"],
tr:["Bir şeyler ters gitti","Sayfa düzgün yüklenemedi. Yeniden denemek için sayfayı yenileyin.","Yenile"],
es:["Algo salió mal","La página no se pudo cargar correctamente. Recarga para intentarlo de nuevo.","Recargar"],
fr:["Une erreur s’est produite","La page n’a pas pu se charger correctement. Rechargez pour réessayer.","Recharger"],
de:["Etwas ist schiefgelaufen","Die Seite konnte nicht richtig geladen werden. Lade sie erneut.","Neu laden"]
};
var card=null,loadTimer=0,errorTimer=0,observer=null;
function language(){try{var raw=String(document.documentElement.lang||navigator.language||"en").toLowerCase();if(raw.indexOf("ckb")===0||raw.indexOf("ku")===0)return "ckb";var key=raw.slice(0,2);return messages[key]?key:"en"}catch{return "en"}}
function textLength(){try{var value=String(document.body&&document.body.innerText||"");document.querySelectorAll("[data-homa-health-toast],#homa-health-panel").forEach(function(node){value=value.replace(String(node.innerText||""),"")});if(card&&card.isConnected)value=value.replace(String(card.innerText||""),"");return value.replace(/\s/g,"").length}catch{return 0}}
function removeCard(){try{if(observer){observer.disconnect();observer=null}if(card){card.remove();card=null}}catch{}}
function show(){try{if(card||textLength()>=12||!document.body)return;var m=messages[language()];card=document.createElement("section");card.setAttribute("data-no-i18n","1");card.setAttribute("role","alert");card.style.cssText="position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;box-sizing:border-box;padding:20px;background:#F4FAF6;color:#24312B;font:15px/1.7 system-ui,sans-serif;pointer-events:auto";
var box=document.createElement("div");box.style.cssText="width:min(100%,390px);box-sizing:border-box;padding:24px;border:1px solid #DCECE2;border-radius:20px;background:#fff;text-align:center;box-shadow:0 8px 32px #143b2820";
var title=document.createElement("h2");title.textContent=m[0];title.style.cssText="margin:0 0 10px;font-size:19px;font-weight:800";
var message=document.createElement("p");message.textContent=m[1];message.style.cssText="margin:0 0 20px;color:#62736A;font-size:13px";
var button=document.createElement("button");button.type="button";button.textContent=m[2];button.style.cssText="min-height:46px;padding:0 24px;border:0;border-radius:13px;background:#146B4B;color:#fff;font:700 14px system-ui,sans-serif";
button.addEventListener("click",reload);box.appendChild(title);box.appendChild(message);box.appendChild(button);card.appendChild(box);document.body.appendChild(card);
try{observer=new MutationObserver(function(){try{if(textLength()>=12)removeCard()}catch{}});observer.observe(document.body,{childList:true,subtree:true,characterData:true})}catch{}
}catch(error){try{console.warn("[HomaWatchdog] fallback",error)}catch{}}}
async function reload(){try{var jobs=[];try{if(navigator.serviceWorker&&navigator.serviceWorker.getRegistrations)jobs.push(navigator.serviceWorker.getRegistrations().then(function(registrations){return Promise.allSettled(registrations.map(function(registration){return registration.unregister()}))}))}catch{}try{if(window.caches&&caches.keys)jobs.push(caches.keys().then(function(keys){return Promise.allSettled(keys.map(function(key){return caches.delete(key)}))}))}catch{}await Promise.allSettled(jobs)}catch{}try{location.reload()}catch{}}
function scheduleError(){try{clearTimeout(errorTimer);errorTimer=setTimeout(show,1200)}catch{}}
window.HomaWatchdog={show:show,reload:reload};
try{window.addEventListener("error",scheduleError,true);window.addEventListener("unhandledrejection",scheduleError)}catch{}
try{if(document.readyState==="complete")loadTimer=setTimeout(show,7000);else window.addEventListener("load",function(){loadTimer=setTimeout(show,7000)},{once:true})}catch{}
}catch(error){try{console.warn("[HomaWatchdog] initialization failed",error)}catch{}}})();