(()=>{"use strict";
try{
 if(window.__HomaTourHubInstalled)return;window.__HomaTourHubInstalled=true;
 const lang=()=>String(document.documentElement.lang||"fa").split("-")[0].toLowerCase();
 const t=k=>{try{const e=window.HomaUiI18nKeys?.[k];if(e)return e[lang()]||e.en||e.fa||k;const v=window.HomaI18n?.t?.(k,lang());return typeof v==="string"&&v.trim()&&v!==k?v:k}catch{return k}};
 const loadCss=()=>{try{if(document.querySelector("link[data-homa-tour-v2-css]"))return;const l=document.createElement("link");l.rel="stylesheet";l.href="/finance-tour.css?v=tour-engine-20261228a";l.dataset.homaTourV2Css="1";document.head.appendChild(l)}catch{}};
 const number=n=>{try{return window.HomaRegional?.formatDigits?.(String(n),window.HomaRegional.preferences)||new Intl.NumberFormat(lang()).format(n)}catch{return String(n)}};
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 let page=null;
 const close=()=>{try{page?.remove();page=null;document.body.classList.remove("homa-tour-hub-open")}catch{}};
 window.HomaTourHubClose=close;
 function open(){
  try{
   loadCss();close();
   const tours=window.HomaTour?.list?.()||[],done=tours.filter(x=>window.HomaTour.isDone(x.id)).length,total=tours.length;
   page=document.createElement("main");page.className="homa-tour-hub";page.dir=document.documentElement.dir||"rtl";
   const cards=tours.map(tour=>{const watched=window.HomaTour.isDone(tour.id),title=t(tour.titleKey),desc=t(tour.descriptionKey),steps=tour.steps.length;return '<article class="homa-tour-hub-card"><span class="homa-tour-hub-icon">'+esc(tour.icon)+'</span><div class="homa-tour-hub-copy"><b>'+esc(title)+'</b><p>'+esc(desc)+'</p><small>'+esc(number(steps))+' '+esc(t("tour.steps"))+'</small></div><div class="homa-tour-hub-action">'+(watched?'<span class="homa-tour-hub-done">'+esc(t("tour.watched"))+'</span><button type="button" class="homa-tour-hub-again" data-hub-start="'+esc(tour.id)+'">'+esc(t("tour.again"))+'</button>':'<button type="button" class="homa-tour-hub-start" data-hub-start="'+esc(tour.id)+'">'+esc(t("tour.start"))+'</button>')+'</div></article>'}).join("");
   page.innerHTML='<header class="homa-tour-hub-header"><button type="button" data-hub-close aria-label="'+esc(t("tour.close"))+'">‹</button><h1>'+esc(t("tour.hubTitle"))+'</h1><span></span></header><div class="homa-tour-hub-scroll"><section class="homa-tour-hub-progress"><b>'+esc(t("tour.progress").replace("{done}",String(done)).replace("{total}",String(total)))+'</b><div><span style="width:'+(total?done/total*100:0)+'%"></span></div></section><div class="homa-tour-hub-list">'+cards+'</div></div>';
   document.body.appendChild(page);document.body.classList.add("homa-tour-hub-open");return page;
  }catch(error){console.warn("[HomaTour] hub fallback",error);close();return null}
 }
 const ensureRow=()=>{try{
  const list=document.querySelector(".homa-settings-native-list");if(!list)return;const existing=list.querySelector('[data-homa-settings="step-by-step-tour"]');if(existing){const label=existing.querySelector(".finance-more-label"),sub=existing.querySelector(".homa-settings-native-value");if(label)label.textContent=t("tour.settingsRow");if(sub)sub.textContent=t("tour.settingsSub");return}
  const row=document.createElement("button");row.type="button";row.className="homa-settings-native-row";row.dataset.homaSettings="step-by-step-tour";
  row.innerHTML='<span class="finance-more-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v14H4z"/><path d="m9 12 2 2 4-5"/></svg></span><span class="homa-settings-native-copy"><span class="finance-more-label">'+esc(t("tour.settingsRow"))+'</span><small class="homa-settings-native-value">'+esc(t("tour.settingsSub"))+'</small></span><svg class="finance-more-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';
  list.insertBefore(row,list.firstChild);
 }catch(error){console.warn("[HomaTour] settings row fallback",error)}};
 const observer=new MutationObserver(()=>ensureRow());observer.observe(document.body,{childList:true,subtree:true});
 ensureRow();
 document.addEventListener("click",event=>{try{
  const node=event.target?.closest?.("[data-homa-settings='step-by-step-tour'],[data-hub-close],[data-hub-start]");if(!node)return;
  if(node.hasAttribute("data-homa-settings")){event.preventDefault();event.stopImmediatePropagation();open();return}
  if(node.hasAttribute("data-hub-close")){event.preventDefault();close();return}
  if(node.hasAttribute("data-hub-start")){event.preventDefault();const id=node.dataset.hubStart;void window.HomaTour?.start?.(id)}
 }catch(error){console.warn("[HomaTour] hub interaction fallback",error)}},true);
 document.addEventListener("homa:language-change",()=>{try{if(page?.isConnected)open();ensureRow()}catch{}});document.addEventListener("homa:language-prepared",()=>{try{if(page?.isConnected)open();ensureRow()}catch{}});
}catch(error){try{console.warn("[HomaTour] hub install fallback",error)}catch{}}
})();