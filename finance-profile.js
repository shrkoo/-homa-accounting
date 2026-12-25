(function(){
"use strict";
if(window.__homaProfileUiInstalled)return;
window.__homaProfileUiInstalled=true;
const safe=(value)=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const icon=(path)=>'<span class="homa-more-icon"><svg viewBox="0 0 24 24" aria-hidden="true">'+path+'</svg></span>';
const chevron='<svg class="homa-more-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';
function row(action,label,subtitle,path,extra=""){
 return '<button type="button" class="homa-more-row" '+(action?'data-action="'+action+'"':"")+' '+extra+'>'+icon(path)+'<span class="homa-more-row-copy"><b>'+label+'</b><small>'+subtitle+'</small></span>'+chevron+'</button>';
}
window.HomaMorePageMarkup=function(){
 try{
  return '<main class="homa-more-page" dir="rtl"><header class="homa-more-topbar"><button type="button" class="homa-more-back" data-homa-more-back aria-label="بازگشت">‹</button><h1>بیشتر</h1><button type="button" class="homa-more-guide" data-homa-more-open="help">راهنما و پشتیبانی</button></header><div class="homa-more-scroll"><section class="homa-more-card" aria-label="بخش‌های بیشتر">'+
   row("plus-menu","ثبت سریع","ثبت یک تراکنش جدید",'<path d="m13 2-9 12h7l-1 8 10-13h-7z"/>')+
   row("new-account","افزودن حساب","ساخت حساب نقدی یا بانکی",'<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>')+
   row("checks","مدیریت چک‌ها","چک‌های دریافتی و پرداختی",'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 14l2.5 2.5L16 11"/>')+
   row("export-csv","خروجی گزارش","دریافت گزارش مالی",'<path d="M12 3v12m-5-5 5 5 5-5M4 17v3h16v-3"/>')+
   row("settings","تنظیمات","تنظیمات مالی و حساب",'<circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 8.97 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 8.97a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34h0A1.7 1.7 0 0 0 9.97 3.09V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1.03 1.56 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l.06.06a1.7 1.7 0 0 0-.34 1.87v0a1.7 1.7 0 0 0 1.56 1.03H21a2 2 0 1 1 0 4h-.09A1.7 1.7 0 0 0 19.4 15z"/>')+
   row("settings","پروفایل","عکس، نام و اطلاعات حساب",'<circle cx="12" cy="8" r="4"/><path d="M4 21c1-9 15-9 16 0"/>','data-homa-profile-row="true"')+
   row("","یادآوری‌ها","مدیریت یادآوری‌های شما",'<path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/>','data-homa-more-route="reminders"')+
   row("","راهنما و پشتیبانی","پاسخ پرسش‌ها و راه ارتباطی",'<circle cx="12" cy="12" r="9"/><path d="M9.6 9a2.5 2.5 0 1 1 4.6 1.4c-.9 1.1-2.2 1.4-2.2 3.1M12 17.5v.1"/>','data-homa-more-open="help"')+
   row("","درباره هما","معرفی و نسخهٔ برنامه",'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.1"/>','data-homa-more-open="about"')+
   '</section></div></main>';
 }catch{return '<main class="homa-more-page" dir="rtl"><header class="homa-more-topbar"><h1>بیشتر</h1></header><div class="homa-more-scroll"><p>این بخش موقتاً در دسترس نیست.</p></div></main>'}
};
let mountedPage=null,mountedNav=null;
function syncPortal(){
 try{
  const body=document.body,active=body.classList.contains("homa-settings-page-active")||body.classList.contains("homa-more-page-active");
  if(!active){
   if(mountedPage?.isConnected)mountedPage.remove();
   if(mountedNav?.isConnected&&mountedNav.dataset.financePortal==="true")mountedNav.remove();
   mountedPage=null;mountedNav=null;body.classList.remove("homa-profile-portal-active");return;
  }
  const candidate=document.querySelector('#finance-app-root .homa-settings-page,#finance-app-root .homa-more-page');
  if(candidate){
   if(mountedPage&&mountedPage!==candidate&&mountedPage.isConnected)mountedPage.remove();
   mountedPage=candidate;
   if(candidate.parentNode!==body){candidate.dataset.homaProfilePortal="true";body.appendChild(candidate)}
  }
  const nav=document.querySelector('#finance-app-root .finance-nav,#finance-app-root .homa-personal-nav');
  if(nav){mountedNav=nav;nav.dataset.financePortal="true";if(nav.parentNode!==body)body.appendChild(nav)}
  body.classList.add("homa-profile-portal-active");
  if(body.classList.contains("homa-settings-page-active"))refreshNotificationSummary();
 }catch{}
}
const portalObserver=new MutationObserver(()=>{try{syncPortal()}catch{}});
portalObserver.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["class"]});
window.__homaProfilePortalObserver=portalObserver;
function refreshNotificationSummary(){
 try{
  const nodes=[...document.querySelectorAll('[data-homa-settings-value="notifications"]')].filter(node=>node.dataset.homaPushBadgeLoaded!=="1");
  if(!nodes.length)return;
  nodes.forEach(node=>node.dataset.homaPushBadgeLoaded="1");
  (async()=>{
   let permission="unsupported";try{permission=("Notification"in window)?Notification.permission:"unsupported"}catch{}
   let result="غیرفعال";
   if(permission==="denied")result="مسدود در مرورگر";
   else if(permission==="granted"){
    let endpoint=null;try{const registration=await navigator.serviceWorker.ready,subscription=await registration.pushManager.getSubscription();endpoint=subscription?.endpoint||null}catch{}
    try{
     const response=await fetch("/api/finance/push/status",{method:"POST",credentials:"include",headers:{"content-type":"application/json"},body:JSON.stringify({endpoint})});
     const data=await response.json().catch(()=>({}));
     if(!response.ok)throw Error("status");
     let enabled=false;try{enabled=localStorage.getItem("homa-push-enabled")==="1"}catch{}
     result=data.subscribed?(enabled?"فعال":"غیرفعال"):"نیازمند فعال‌سازی";
    }catch{result="وضعیت نامشخص"}
   }
   document.querySelectorAll('[data-homa-settings-value="notifications"]').forEach(node=>{node.textContent=result});
  })().catch(()=>{});
 }catch{}
}
function subpageMarkup(kind){
 if(kind==="help")return '<main class="homa-more-subpage" dir="rtl"><header class="homa-more-topbar"><button type="button" class="homa-more-back" data-homa-more-subpage-back aria-label="بازگشت">‹</button><h1>راهنما و پشتیبانی</h1><span></span></header><div class="homa-more-scroll"><section class="homa-more-card homa-faq-list">'+
  '<details><summary>چطور تراکنش ثبت کنم؟</summary><p>از دکمهٔ ثبت سریع یا علامت افزودن استفاده کنید، درآمد یا هزینه را انتخاب کنید و مبلغ، حساب و تاریخ را وارد کنید. سپس دکمهٔ ثبت را بزنید.</p></details>'+
  '<details><summary>چطور حساب اضافه کنم؟</summary><p>در صفحهٔ بیشتر گزینهٔ افزودن حساب را انتخاب کنید. نام، نوع حساب، ارز و موجودی اولیه را وارد کنید و ذخیره کنید.</p></details>'+
  '<details><summary>یادآوری‌ها چطور کار می‌کنند؟</summary><p>یادآوری را با عنوان و زمان دلخواه بسازید. اگر اعلان‌ها مجاز و فعال باشند، برنامه می‌تواند هنگام سررسید به شما اعلان بفرستد.</p></details>'+
  '<details><summary>بودجه‌بندی چیست؟</summary><p>بودجه به شما کمک می‌کند برای هزینه‌های یک ماه سقف تعیین کنید. هزینه‌های ثبت‌شده در دسته‌های مربوط با بودجه مقایسه می‌شوند.</p></details>'+
  '<details><summary>چطور اعلان‌ها را فعال کنم؟</summary><p>به پروفایل و سپس تنظیمات اعلان‌ها بروید و فعال‌سازی را روشن کنید. اجازهٔ اعلان را در تنظیمات مرورگر نیز تأیید کنید.</p></details>'+
  '<details><summary>چطور از حساب خارج شوم؟</summary><p>از صفحهٔ پروفایل گزینهٔ خروج از حساب را انتخاب کنید. پس از تأیید، از حساب خارج می‌شوید و برای ورود دوباره به اطلاعات ورود نیاز دارید.</p></details>'+
  '</section><button type="button" class="homa-more-assistant" data-homa-more-assistant>دستیار هوشمند HomaAi</button><p class="homa-more-contact">پشتیبانی: <a href="mailto:homaaiteam@gmail.com">homaaiteam@gmail.com</a></p></div></main>';
 return '<main class="homa-more-subpage homa-more-about" dir="rtl"><header class="homa-more-topbar"><button type="button" class="homa-more-back" data-homa-more-subpage-back aria-label="بازگشت">‹</button><h1>درباره هما</h1><span></span></header><div class="homa-more-scroll"><section class="homa-about-card"><img src="/homa-icon.svg" alt="HomaAi"><h2>HomaAi</h2><p>دستیار مالی هوشمند شما</p><b id="homa-about-version">در حال بررسی نسخه…</b></section></div></main>';
}
function openSubpage(kind){
 try{
  document.getElementById("homa-more-subpage-root")?.remove();
  const holder=document.createElement("div");holder.id="homa-more-subpage-root";holder.innerHTML=subpageMarkup(kind);
  const page=holder.firstElementChild;if(!page)throw Error("page");
  document.body.appendChild(page);document.body.classList.add("homa-more-subpage-open");
  if(kind==="about")updateAboutVersion();
 }catch{try{window.HomaToast?.("این بخش موقتاً در دسترس نیست.")}catch{}}
}
async function updateAboutVersion(){
 try{
  const keys=await caches.keys(),versions=keys.map(key=>{const match=key.match(/^homa-shell-v(\d+)/i);return match?Number(match[1]):0}).filter(Boolean),version=versions.length?Math.max(...versions):null,node=document.getElementById("homa-about-version");
  if(node)node.textContent=version?"نسخه "+new Intl.NumberFormat("fa-IR").format(version):"نسخهٔ فعلی";
 }catch{const node=document.getElementById("homa-about-version");if(node)node.textContent="نسخهٔ فعلی"}
}
function closeSubpage(){try{document.querySelector(".homa-more-subpage")?.remove();document.body.classList.remove("homa-more-subpage-open")}catch{}}
document.addEventListener("click",event=>{
 try{
  const target=event.target instanceof Element?event.target:null;if(!target)return;
  const open=target.closest("[data-homa-more-open]");
  if(open){event.preventDefault();event.stopImmediatePropagation();openSubpage(open.dataset.homaMoreOpen);return}
  if(target.closest("[data-homa-more-subpage-back]")){event.preventDefault();event.stopImmediatePropagation();closeSubpage();return}
  if(target.closest("[data-homa-more-back]")){event.preventDefault();event.stopImmediatePropagation();closeSubpage();if(typeof window.HomaNavigateFinanceTab==="function")window.HomaNavigateFinanceTab("home");return}
  const route=target.closest("[data-homa-more-route]");
  if(route){event.preventDefault();event.stopImmediatePropagation();if(typeof window.HomaNavigateFinanceTab==="function")window.HomaNavigateFinanceTab(route.dataset.homaMoreRoute);else closeSubpage();return}
  if(target.closest("[data-homa-more-assistant]")){event.preventDefault();event.stopImmediatePropagation();closeSubpage();if(typeof window.HomaOpenAssistant==="function")window.HomaOpenAssistant();else document.querySelector('[data-action="homa-assistant"]')?.click()}
 }catch{}
},true);
document.addEventListener("keydown",event=>{if(event.key==="Escape"&&document.querySelector(".homa-more-subpage"))closeSubpage()});
})();