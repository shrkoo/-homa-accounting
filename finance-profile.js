(()=>{
"use strict";
try{
 if(window.__homaProfileFeatureInstalled)return;
 window.__homaProfileFeatureInstalled=true;
 let observer=null,infoPage=null,lastSummaryPage=null;
 const body=()=>document.body;
 const isActive=()=>body().classList.contains("homa-settings-page-active")||body().classList.contains("homa-more-page-active");
 function removePortalNav(){try{body().querySelectorAll(":scope > [data-homa-profile-portal-nav]").forEach(node=>node.remove())}catch{}}
 function stopObserver(){try{if(observer)observer.disconnect()}catch{}observer=null;try{window.__homaProfilePortalObserver=null}catch{}}
 function cleanup(){try{body().querySelectorAll(":scope > .homa-settings-page,:scope > .homa-more-page").forEach(node=>node.remove());removePortalNav();lastSummaryPage=null}catch{}}
 async function refreshNotificationSummary(){
  try{
   const node=document.querySelector('[data-homa-settings-value="notifications"]');
   if(!node)return;
   const permission=("Notification"in window)?Notification.permission:"unsupported";
   if(permission==="denied"){node.textContent="مسدود در مرورگر";return}
   let preferred=false;try{preferred=localStorage.getItem("homa-push-enabled")==="1"}catch{}
   if(permission!=="granted"||!preferred){node.textContent="غیرفعال";return}
   let endpoint=null;
   try{if(!navigator.serviceWorker||!("PushManager"in window)){node.textContent="نیازمند فعال‌سازی";return}const registration=await navigator.serviceWorker.ready,subscription=await registration.pushManager.getSubscription();endpoint=subscription?.endpoint||null}catch{}
   if(!endpoint){node.textContent="نیازمند فعال‌سازی";return}
   const response=await fetch("/api/finance/push/status",{method:"POST",credentials:"include",headers:{"content-type":"application/json"},body:JSON.stringify({endpoint})});
   const data=await response.json().catch(()=>({}));
   node.textContent=response.ok&&data.subscribed?"فعال":"نیازمند فعال‌سازی";
  }catch{try{const node=document.querySelector('[data-homa-settings-value="notifications"]');if(node)node.textContent="غیرفعال"}catch{}}
 }
 function sync(){
  try{
   if(!isActive()){cleanup();stopObserver();return}
   if(!observer){observer=new MutationObserver(()=>sync());observer.observe(body(),{childList:true,subtree:true,attributes:true,attributeFilter:["class"]});window.__homaProfilePortalObserver=observer}
   const settingsActive=body().classList.contains("homa-settings-page-active"),selector=settingsActive?".homa-settings-page":".homa-more-page",root=document.getElementById("finance-app-root");
   const page=root?.querySelector(selector)||body().querySelector(":scope > "+selector);
   body().querySelectorAll(":scope > .homa-settings-page,:scope > .homa-more-page").forEach(node=>{if(node!==page)node.remove()});
   if(!page)return;
   if(page.parentNode!==body())body().appendChild(page);
   const rootNav=root?.querySelector(".finance-nav,.homa-personal-nav");
   if(rootNav){removePortalNav();rootNav.dataset.homaProfilePortalNav="1";body().appendChild(rootNav)}
   else if(body().classList.contains("homa-more-page-active")){
    const source=document.getElementById("homa-personal-shadow-host")?.shadowRoot?.querySelector(".homa-personal-nav");
    if(source){const existing=body().querySelector(":scope > [data-homa-profile-portal-nav]");if(!existing||existing.outerHTML!==source.outerHTML){removePortalNav();const clone=source.cloneNode(true);clone.dataset.homaProfilePortalNav="1";body().appendChild(clone)}}
   }
   if(settingsActive&&lastSummaryPage!==page){lastSummaryPage=page;void refreshNotificationSummary()}
  }catch{}
 }
 function closeInfoPage(){try{infoPage?.remove();infoPage=null;body().classList.remove("homa-more-info-active")}catch{}}
 function openInfoPage(title,content,kind){
  try{
   closeInfoPage();
   const page=document.createElement("main");page.className="homa-more-info-page "+(kind||"");page.dir="rtl";
   page.innerHTML='<header class="homa-more-info-topbar"><button type="button" class="homa-more-back" data-homa-info-back aria-label="بازگشت">‹</button><h1>'+title+'</h1><span></span></header><div class="homa-more-info-scroll">'+content+'</div>';
   body().appendChild(page);infoPage=page;body().classList.add("homa-more-info-active");return page;
  }catch{return null}
 }
 function openSupport(){
  try{
   const content='<section class="homa-support-faq" aria-label="پرسش‌های متداول">'+
    '<details><summary>چطور تراکنش ثبت کنم؟</summary><p>از «ثبت سریع» یا دکمهٔ افزودن، هزینه یا درآمد را انتخاب کنید. حساب، مبلغ، تاریخ و دسته‌بندی را وارد کنید و سپس ثبت را بزنید.</p></details>'+
    '<details><summary>چطور حساب اضافه کنم؟</summary><p>در صفحهٔ «بیشتر» گزینهٔ «افزودن حساب» را انتخاب کنید. نام، نوع حساب، ارز و موجودی اولیه را وارد و ذخیره کنید.</p></details>'+
    '<details><summary>یادآوری‌ها چطور کار می‌کنند؟</summary><p>در صفحهٔ «یادآوری‌ها» مورد جدید بسازید و تاریخ، ساعت و در صورت نیاز تکرار آن را تعیین کنید. اعلان بیرون از برنامه به اجازهٔ مرورگر و اشتراک اعلان فعال نیاز دارد.</p></details>'+
    '<details><summary>بودجه‌بندی چیست؟</summary><p>در صفحهٔ بودجه‌ها می‌توانید برای هزینه‌ها سقف تعیین کنید. هما هزینه‌های ثبت‌شده را با بودجهٔ انتخابی مقایسه می‌کند تا روند مصرف را ببینید.</p></details>'+
    '<details><summary>چطور اعلان‌ها را فعال کنم؟</summary><p>از پروفایل، «تنظیمات اعلان‌ها» را باز و کلید فعال‌سازی را روشن کنید. سپس اجازهٔ اعلان مرورگر را تأیید کنید تا اشتراک این دستگاه ثبت شود.</p></details>'+
    '<details><summary>چطور از حساب خارج شوم؟</summary><p>از پروفایل به پایین صفحه بروید و «خروج از حساب» را بزنید. پس از تأیید، برای ورود دوباره به ایمیل و رمز عبور نیاز دارید.</p></details>'+
    '</section><button type="button" class="homa-support-assistant" data-action="homa-assistant">دستیار هوشمند HomaAi</button><p class="homa-support-contact">پشتیبانی: <a href="mailto:homaaiteam@gmail.com" dir="ltr">homaaiteam@gmail.com</a></p>';
   return openInfoPage("راهنما و پشتیبانی",content,"homa-support-page");
  }catch{return null}
 }
 async function openAbout(){
  try{
   let version="—";
   try{const response=await fetch("/sw.js",{cache:"no-store"});if(response.ok){const source=await response.text(),match=source.match(/const CACHE=["']homa-shell-v(\d+)/);if(match)version=new Intl.NumberFormat("fa-IR").format(Number(match[1]))}}catch{}
   const content='<section class="homa-about-card"><img src="/homa-icon.svg" alt="نشان HomaAi"><h2>HomaAi</h2><p>دستیار مالی هوشمند شما</p><div class="homa-about-version">نسخه <b>'+version+'</b></div></section>';
   return openInfoPage("درباره هما",content,"homa-about-page");
  }catch{return null}
 }
 document.addEventListener("click",event=>{
  try{
   const target=event.target instanceof Element?event.target:null;
   if(target?.closest("[data-homa-info-back]")){event.preventDefault();event.stopPropagation();closeInfoPage();return}
   if(target?.closest("[data-homa-profile-portal-nav]"))closeInfoPage();
   if(target?.closest('.homa-more-info-page [data-action="homa-assistant"]'))closeInfoPage();
  }catch{}
 },true);
 document.addEventListener("change",event=>{if(event.target?.id==="homa-push-toggle")setTimeout(()=>{void refreshNotificationSummary()},250)});
 window.addEventListener("focus",()=>{if(body().classList.contains("homa-settings-page-active"))void refreshNotificationSummary()});
 window.HomaProfileFeature={sync,openSupport,openAbout,refreshNotificationSummary};
 sync();
}catch{}
})();