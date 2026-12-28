(()=>{"use strict";
try{
 if(window.HomaTour)return;
 const WORDS=()=>window.HomaI18n;
 const lang=()=>String(document.documentElement.lang||"fa").split("-")[0].toLowerCase();
 const tr=(key)=>{try{const v=WORDS()?.t?.(key,lang());if(typeof v==="string"&&v.trim()&&v!==key)return v;const entry=window.HomaUiI18nKeys?.[key]||{};return entry[lang()]||entry.en||entry.fa||key}catch{return key}};
 const loadCss=()=>{try{if(document.querySelector("link[data-homa-tour-v2-css]"))return;const l=document.createElement("link");l.rel="stylesheet";l.href="/finance-tour.css?v=tour-engine-20261228a";l.dataset.homaTourV2Css="1";document.head.appendChild(l)}catch{}};
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const number=v=>{try{return window.HomaRegional?.formatDigits?.(String(v),window.HomaRegional.preferences)||new Intl.NumberFormat(lang()).format(v)}catch{return String(v)}};
 const navSelector=id=>'.homa-personal-nav [data-action="'+String(id).replace(/["\\]/g,"")+'"]';
 const currentPage=()=>document.querySelector(".homa-personal-nav button.on")?.dataset.action||"settings";
 const navigate=id=>{try{const node=document.querySelector(navSelector(id));if(node){node.click();return true}return false}catch{return false}};
 const tours=[{id:"home",titleKey:"tour.home.title",icon:"⌂",descriptionKey:"tour.home.description",steps:[
  {page:"home",target:'[data-tour="home-balance-eye"]',titleKey:"tour.home.step1.title",bodyKey:"tour.home.step1.body"},
  {page:"home",target:'[data-tour="home-stats"]',titleKey:"tour.home.step2.title",bodyKey:"tour.home.step2.body"},
  {page:"home",target:'[data-tour="home-actions"]',titleKey:"tour.home.step3.title",bodyKey:"tour.home.step3.body"},
  {page:"home",target:'[data-tour="home-assistant"]',titleKey:"tour.home.step4.title",bodyKey:"tour.home.step4.body"}
 ]}];
 let active=null;
 const userId=()=>{const u=window.HomaCurrentUser||{};return String(u.id||u.user_id||u.email||"guest")};
 const storageKey=()=>"homa-tour-done:"+userId();
 const doneMap=()=>{try{const v=JSON.parse(localStorage.getItem(storageKey())||"{}");return v&&typeof v==="object"&&!Array.isArray(v)?v:{}}catch{return {}}};
 const saveDone=id=>{try{const v=doneMap();v[id]=Date.now();localStorage.setItem(storageKey(),JSON.stringify(v));return true}catch{return false}};
 const isDone=id=>!!doneMap()[id];
 const waitTarget=selector=>new Promise(resolve=>{
  let settled=false,observer=null,timer=0;
  const finish=node=>{if(settled)return;settled=true;try{observer?.disconnect()}catch{}clearTimeout(timer);resolve(node||null)};
  try{
   const find=()=>{try{return document.querySelector(selector)}catch{return null}};
   const first=find();if(first){finish(first);return}
   observer=new MutationObserver(()=>{const found=find();if(found)finish(found)});
   observer.observe(document.body||document.documentElement,{childList:true,subtree:true,attributes:true});
   timer=setTimeout(()=>finish(find()),3000);
  }catch{finish(null)}
 });
 const closeHub=()=>{try{window.HomaTourHubClose?.()}catch{}};
 const showToast=()=>{try{if(typeof window.HomaToast==="function")window.HomaToast(tr("tour.stopped"));else console.warn(tr("tour.stopped"))}catch{}};
 function makeLayer(){
  loadCss();
  const root=document.createElement("div");root.className="homa-tour-v2-layer";root.dir=document.documentElement.dir||"rtl";
  root.innerHTML='<div class="homa-tour-v2-shield" data-tour-shield></div><div class="homa-tour-v2-spotlight" data-tour-spotlight aria-hidden="true"></div><section class="homa-tour-v2-card" role="dialog" aria-modal="true" aria-live="polite" data-tour-card></section>';
  document.body.appendChild(root);return root;
 }
 function place(root,target){
  try{
   const spotlight=root.querySelector("[data-tour-spotlight]"),card=root.querySelector("[data-tour-card]");
   if(!target||!target.isConnected){spotlight.hidden=true;card.style.top="50%";card.style.bottom="auto";card.style.transform="translateY(-50%)";card.classList.add("is-centered");return}
   const r=target.getBoundingClientRect(),pad=8,cs=getComputedStyle(target),radius=Math.max(12,parseFloat(cs.borderTopLeftRadius)||12)+pad;
   spotlight.hidden=false;spotlight.style.left=Math.max(0,r.left-pad)+"px";spotlight.style.top=Math.max(0,r.top-pad)+"px";spotlight.style.width=Math.max(0,Math.min(innerWidth,r.width+pad*2))+"px";spotlight.style.height=Math.max(0,Math.min(innerHeight,r.height+pad*2))+"px";spotlight.style.borderRadius=radius+"px";
   card.classList.remove("is-centered");card.style.transform="translateY(0)";
   const box=card.getBoundingClientRect(),safeTop=12,safeBottom=12+(parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--safe-area-inset-bottom"))||0);
   const below=innerHeight-(r.bottom+pad),above=r.top-pad;
   if(below>=box.height+safeBottom+8){card.style.top="auto";card.style.bottom="calc(12px + env(safe-area-inset-bottom))"}
   else if(above>=box.height+safeTop+8){card.style.top="calc(12px + env(safe-area-inset-top))";card.style.bottom="auto"}
   else if(r.top>innerHeight/2){card.style.top="calc(12px + env(safe-area-inset-top))";card.style.bottom="auto"}
   else{card.style.top="auto";card.style.bottom="calc(12px + env(safe-area-inset-bottom))"}
  }catch(error){console.warn("[HomaTour] spotlight fallback",error);try{root.querySelector("[data-tour-spotlight]").hidden=true;root.querySelector("[data-tour-card]").classList.add("is-centered")}catch{}}
 }
 function draw(){
  try{
   if(!active)return;
   const tour=tours.find(x=>x.id===active.id);if(!tour)return stop();
   const step=tour.steps[active.index],target=active.target,card=active.root.querySelector("[data-tour-card]");
   card.dir=document.documentElement.dir||"rtl";
   card.innerHTML='<div class="homa-tour-v2-head"><button type="button" class="homa-tour-v2-close" data-tour-stop aria-label="'+esc(tr("tour.close"))+'">×</button><span class="homa-tour-v2-chip"><i>'+esc(tour.icon)+'</i>'+esc(tr(tour.titleKey))+'</span><small>'+esc(tr("tour.step"))+' '+number(active.index+1)+' '+esc(tr("tour.of"))+' '+number(tour.steps.length)+'</small></div><h2>'+esc(tr(step.titleKey))+'</h2><p>'+esc(tr(step.bodyKey))+'</p><div class="homa-tour-v2-progress"><span style="width:'+((active.index+1)/tour.steps.length*100)+'%"></span></div><div class="homa-tour-v2-actions">'+(active.index?'<button type="button" class="homa-tour-v2-prev" data-tour-prev>'+esc(tr("tour.previous"))+'</button>':"")+'<button type="button" class="homa-tour-v2-next" data-tour-next>'+(active.index===tour.steps.length-1?esc(tr("tour.understood")):esc(tr("tour.next")))+'</button><button type="button" class="homa-tour-v2-skip" data-tour-stop>'+esc(tr("tour.skip"))+'</button></div>';
   place(active.root,target);
  }catch(error){console.warn("[HomaTour] card fallback",error);showToast();stop()}
 }
 function updatePosition(){if(!active)return;try{if(active.frame)return;active.frame=requestAnimationFrame(()=>{if(!active)return;active.frame=0;place(active.root,active.target)})}catch{}}
 async function showStep(){
  if(!active)return;
  const tour=tours.find(x=>x.id===active.id);if(!tour)return stop();
  const step=tour.steps[active.index];
  try{
   if(step.page&&currentPage()!==step.page)navigate(step.page);
   active.target=await waitTarget(step.target);
   if(!active)return;
   if(active.target)try{active.resizeObserver?.observe(active.target)}catch{}
   if(active.target)try{active.target.scrollIntoView({block:"center",inline:"nearest",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"})}catch{}
   draw();updatePosition();
  }catch(error){console.warn("[HomaTour] step fallback",error);active.target=null;draw()}
 }
 function stop(fromBack){
  if(!active)return;
  const a=active;active=null;
  try{
   window.removeEventListener("resize",a.reposition);window.removeEventListener("orientationchange",a.reposition);window.removeEventListener("scroll",a.reposition,true);window.removeEventListener("keydown",a.keydown);window.removeEventListener("popstate",a.popstate);
   try{a.resizeObserver?.disconnect()}catch{}
   if(a.frame)cancelAnimationFrame(a.frame);
   a.root?.remove();
   if(a.originalPage)navigate(a.originalPage);
   if(a.historyPushed&&!fromBack&&history.state?.homaTourV2)history.back();
  }catch(error){console.warn("[HomaTour] stop fallback",error)}
 }
 async function start(id){
  try{
   const tour=tours.find(x=>x.id===id);if(!tour)return false;
   if(active)stop();
   const originalPage=currentPage();closeHub();
   active={id,index:0,originalPage,root:makeLayer(),target:null,frame:0,historyPushed:false};
   const a=active;
   a.reposition=()=>updatePosition();
   a.keydown=e=>{if(e.key==="Escape"||e.key==="Backspace"){e.preventDefault();stop()}};
   a.popstate=()=>{if(active===a)stop(true)};
   window.addEventListener("resize",a.reposition,{passive:true});window.addEventListener("orientationchange",a.reposition,{passive:true});window.addEventListener("scroll",a.reposition,true);window.addEventListener("keydown",a.keydown);window.addEventListener("popstate",a.popstate);
   try{a.resizeObserver=new ResizeObserver(a.reposition);a.resizeObserver.observe(document.documentElement)}catch{}
   try{history.pushState({...history.state,homaTourV2:true},"",location.href);a.historyPushed=true}catch{}
   a.root.querySelector("[data-tour-shield]")?.addEventListener("click",e=>{e.preventDefault();e.stopPropagation()});
   await showStep();return true;
  }catch(error){console.warn("[HomaTour] start fallback",error);showToast();stop();return false}
 }
 function next(){try{if(!active)return false;const tour=tours.find(x=>x.id===active.id);if(active.index<tour.steps.length-1){active.index++;void showStep();return true}saveDone(active.id);stop();return true}catch(error){console.warn("[HomaTour] next fallback",error);showToast();stop();return false}}
 function previous(){try{if(!active)return false;active.index=Math.max(0,active.index-1);void showStep();return true}catch(error){console.warn("[HomaTour] previous fallback",error);showToast();stop();return false}}
 document.addEventListener("click",event=>{try{const node=event.target?.closest?.("[data-tour-next],[data-tour-prev],[data-tour-stop]");if(!node||!active||!active.root.contains(node))return;event.preventDefault();event.stopPropagation();if(node.hasAttribute("data-tour-next"))next();else if(node.hasAttribute("data-tour-prev"))previous();else stop()}catch(error){console.warn("[HomaTour] click fallback",error);showToast();stop()}},true);
 const api={start,stop:()=>stop(),list:()=>tours.map(x=>({id:x.id,titleKey:x.titleKey,descriptionKey:x.descriptionKey,icon:x.icon,steps:x.steps.slice()})),isDone,reset:id=>{try{const map=doneMap();if(id)delete map[id];else Object.keys(map).forEach(k=>delete map[k]);localStorage.setItem(storageKey(),JSON.stringify(map));return true}catch{return false}}};
 window.HomaTour=api;
 window.HomaFinanceTour={start,mount:page=>{try{return page||null}catch{return null}},list:api.list,isDone,reset:api.reset};
 window.addEventListener("homa:language-change",()=>{try{if(active)draw()}catch{}});
 window.addEventListener("homa:language-prepared",()=>{try{if(active)draw()}catch{}});
 window.__homaTourLoad=Promise.resolve(window.HomaFinanceTour);
}catch(error){try{console.warn("[HomaTour] engine startup fallback",error);if(typeof window.HomaToast==="function")window.HomaToast("آموزش متوقف شد")}catch{}}
try{if(!window.__homaStepTourLoad){window.__homaStepTourLoad=new Promise(resolve=>{const x=document.createElement("script");x.src="/homa-step-tour.js?v=step-tour-r2-20261228";x.async=true;x.onload=()=>resolve(window.HomaStepTour||null);x.onerror=()=>resolve(null);document.head.appendChild(x)})}}catch(e){console.warn("[HomaTour] optional step tour load",e)}})();