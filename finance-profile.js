(()=>{
"use strict";
try{
 if(window.__homaProfileFeatureInstalled)return;
 window.__homaProfileFeatureInstalled=true;
 let infoPage=null,lastSummaryPage=null;
 const body=()=>document.body;
 const isActive=()=>body().classList.contains("homa-settings-page-active")||body().classList.contains("homa-more-page-active");
 function removePortalNav(){try{body().querySelectorAll(":scope > [data-homa-profile-portal-nav]").forEach(node=>node.remove())}catch{}}
 function cleanup(){try{body().querySelectorAll(":scope > .homa-settings-page,:scope > .homa-more-page").forEach(node=>node.remove());removePortalNav();lastSummaryPage=null}catch{}}
 function setProfileNotificationStatus(node,value){if(!node)return;node.textContent=value;window.HomaI18nApply?.translateRendered?.(node)}
 async function refreshNotificationSummary(){
  try{
   const node=document.querySelector('[data-homa-settings-value="notifications"]');
   if(!node)return;
   const permission=("Notification"in window)?Notification.permission:"unsupported";
   if(permission==="denied"){setProfileNotificationStatus(node,"مسدود در مرورگر");return}
   let preferred=false;try{preferred=localStorage.getItem("homa-push-enabled")==="1"}catch{}
   if(permission!=="granted"||!preferred){setProfileNotificationStatus(node,"غیرفعال");return}
   let endpoint=null;
   try{if(!navigator.serviceWorker||!("PushManager"in window)){setProfileNotificationStatus(node,"نیازمند فعال‌سازی");return}const registration=await navigator.serviceWorker.ready,subscription=await registration.pushManager.getSubscription();endpoint=subscription?.endpoint||null}catch{}
   if(!endpoint){node.textContent="نیازمند فعال‌سازی";return}
   const response=await fetch("/api/finance/push/status",{method:"POST",credentials:"include",headers:{"content-type":"application/json"},body:JSON.stringify({endpoint})});
   const data=await response.json().catch(()=>({}));
   setProfileNotificationStatus(node,response.ok&&data.subscribed?"فعال":"نیازمند فعال‌سازی");
  }catch{try{const node=document.querySelector('[data-homa-settings-value="notifications"]');if(node)setProfileNotificationStatus(node,"غیرفعال")}catch{}}
 }
 function sync(){
  try{
   if(!isActive()){cleanup();return}
   const settingsActive=body().classList.contains("homa-settings-page-active"),selector=settingsActive?".homa-settings-page":".homa-more-page",root=document.getElementById("finance-app-root");
   const page=root?.querySelector(selector)||body().querySelector(":scope > "+selector);
   body().querySelectorAll(":scope > .homa-settings-page,:scope > .homa-more-page").forEach(node=>{if(node!==page)node.remove()});
   if(!page)return;
   if(page.parentNode!==body())body().appendChild(page);window.HomaI18nApply?.translateRendered?.(page);
   const rootNav=root?.querySelector(".finance-nav,.homa-personal-nav");
   if(rootNav){removePortalNav();rootNav.dataset.homaProfilePortalNav="1";body().appendChild(rootNav)}
   else if(body().classList.contains("homa-more-page-active")){
    const source=document.getElementById("homa-personal-shadow-host")?.shadowRoot?.querySelector(".homa-personal-nav");
    if(source){const existing=body().querySelector(":scope > [data-homa-profile-portal-nav]");if(!existing||existing.outerHTML!==source.outerHTML){removePortalNav();const clone=source.cloneNode(true);clone.dataset.homaProfilePortalNav="1";body().appendChild(clone)}}
   }
   if(settingsActive&&lastSummaryPage!==page){lastSummaryPage=page;void refreshNotificationSummary()}
  }catch{}
 }
 window.HomaMorePageMarkup=function(){
  try{
   const user=window.HomaCurrentUser||{},name=String(user.name||"").trim()||"نام ثبت نشده",email=String(user.email||"").trim()||"ایمیل ثبت نشده",avatar=typeof window.HomaProfileAvatarMarkup==="function"?window.HomaProfileAvatarMarkup():(()=>{const key=String(user.id||user.email||"").trim().toLowerCase();let photo="";try{photo=localStorage.getItem("homa-profile-photo:"+key)||""}catch{}return photo?'<img src="'+photo.replace(/&/g,"&amp;").replace(/"/g,"&quot;")+'" alt="">':'<span>'+Array.from(name)[0]+'</span>'})();
   const row=(attrs,label,path)=>'<button type="button" class="homa-profile-menu-row" '+attrs+'><span class="homa-profile-menu-icon"><svg viewBox="0 0 24 24" aria-hidden="true">'+path+'</svg></span><span class="homa-profile-menu-label">'+label+'</span><svg class="homa-profile-menu-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button>';
   const card=(title,rows)=>'<section class="homa-profile-menu-card">'+(title?'<h2>'+title+'</h2>':"")+rows+'</section>';
   const edit=row('data-homa-settings="edit-profile"',"ویرایش پروفایل",'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/><path d="M15 5l4 4"/>');
   const accounts=row('data-homa-settings="accounts"',"مدیریت حساب‌ها",'<rect x="2.8" y="5" width="18.4" height="14" rx="2.5"/><path d="M3 9.5h18M7 15h4"/>');
   const notifications=row('data-homa-settings="notifications"',"تنظیمات اعلان‌ها",'<path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/>');
   const memory=row('data-action="homa-memory"',"حافظه مالی",'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 13h8M8 17h4"/>');
   const goals=row('data-action="homa-life-map"',"نقشه زندگی مالی",'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c4 4 4 14 0 18"/>');
   const reminders=row('data-action="reminders"',"یادآوری‌ها",'<path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/>');
   const settings=row('data-action="settings"',"تنظیمات",'<circle cx="12" cy="12" r="3"/><path d="M19 13.5a7 7 0 0 0 0-3l2-1.5-2-3-2.3 1a7 7 0 0 0-2.6-1.5L13.8 3h-3.6l-.3 2.5A7 7 0 0 0 7.3 7L5 6 3 9l2 1.5a7 7 0 0 0 0 3L3 15l2 3 2.3-1a7 7 0 0 0 2.6 1.5l.3 2.5h3.6l.3-2.5a7 7 0 0 0 2.6-1.5L19 18l2-3z"/>');
   const support=row('data-action="homa-support"',"پشتیبانی",'<path d="M4 13v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="12" width="4" height="7" rx="2"/><rect x="17" y="12" width="4" height="7" rx="2"/>');
   const guide=row('data-action="homa-guide"',"راهنما",'<circle cx="12" cy="12" r="9"/><path d="M9.6 9a2.5 2.5 0 1 1 4.6 1.4c-.9 1.1-2.2 1.4-2.2 3.1M12 17.5v.1"/>');
   const about=row('data-action="homa-about"',"درباره ما",'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>');
   const quick=row('data-action="plus-menu"',"ثبت سریع",'<path d="m13 2-9 12h7l-1 8 10-13h-7z"/>');
   const addAccount=row('data-action="new-account"',"افزودن حساب",'<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>');
   const checks=row('data-action="checks"',"مدیریت چک‌ها",'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 14l2.5 2.5L16 11"/>');
   const exportRow=row('data-action="export-csv"',"خروجی گزارش",'<path d="M12 3v12m-5-5 5 5 5-5M4 17v3h16v-3"/>');
   return '<main class="homa-more-page homa-profile-page" dir="rtl"><header class="homa-more-topbar"><button type="button" class="homa-more-back" data-action="home" aria-label="بازگشت">‹</button><h1>پروفایل</h1><span></span></header><div class="homa-more-scroll homa-profile-scroll"><section class="homa-profile-hero"><button type="button" class="homa-profile-photo" data-homa-settings="edit-profile" aria-label="تغییر عکس پروفایل">'+avatar+'</button><b data-homa-profile-display-name data-no-i18n="1">'+name+'</b><small dir="ltr" data-no-i18n="1">'+email+'</small></section>'+card("",edit+accounts+notifications)+card("",memory+goals+reminders)+card("",settings+support+guide+about)+card("ابزارها",quick+addAccount+checks+exportRow)+'<button type="button" class="homa-profile-logout" data-homa-settings="logout"><span class="homa-profile-logout-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/></svg></span><b>خروج از حساب</b></button></div></main>';
  }catch{return '<main class="homa-more-page homa-profile-page" dir="rtl"><header class="homa-more-topbar"><button type="button" class="homa-more-back" data-action="home">‹</button><h1>پروفایل</h1><span></span></header><div class="homa-more-scroll">پروفایل موقتاً در دسترس نیست.</div></main>'}
 };
 function closeInfoPage(){try{infoPage?.remove();infoPage=null;body().classList.remove("homa-more-info-active")}catch{}}
 function openInfoPage(title,content,kind){
  try{
   closeInfoPage();
   const page=document.createElement("main");page.className="homa-more-info-page "+(kind||"");page.dir="rtl";
   page.innerHTML='<header class="homa-more-info-topbar"><button type="button" class="homa-more-back" data-homa-info-back aria-label="بازگشت">‹</button><h1>'+title+'</h1><span></span></header><div class="homa-more-info-scroll">'+content+'</div>';
   body().appendChild(page);infoPage=page;body().classList.add("homa-more-info-active");window.HomaI18nApply?.translateRendered?.(page);return page;
  }catch{return null}
 }
 function openSupport(){
  try{
   const content='<section class="homa-support-faq" aria-label="پرسش‌های متداول">'+
    '<details><summary>چطور تراکنش ثبت کنم؟</summary><p>از «ثبت سریع» یا دکمهٔ افزودن، هزینه یا درآمد را انتخاب کنید. حساب، مبلغ، تاریخ و دسته‌بندی را وارد کنید و سپس ثبت را بزنید.</p></details>'+
    '<details><summary>چطور حساب اضافه کنم؟</summary><p>در تنظیمات، «مدیریت حساب‌ها» را باز و دکمهٔ «افزودن حساب» را بزنید. نام، نوع حساب، ارز و موجودی اولیه را وارد و ذخیره کنید.</p></details>'+
    '<details><summary>یادآوری‌ها چطور کار می‌کنند؟</summary><p>در صفحهٔ «یادآوری‌ها» مورد جدید بسازید و تاریخ، ساعت و در صورت نیاز تکرار آن را تعیین کنید. اعلان بیرون از برنامه به اجازهٔ مرورگر و اشتراک اعلان فعال نیاز دارد.</p></details>'+
    '<details><summary>بودجه‌بندی چیست؟</summary><p>در صفحهٔ بودجه‌ها می‌توانید برای هزینه‌ها سقف تعیین کنید. هما هزینه‌های ثبت‌شده را با بودجهٔ انتخابی مقایسه می‌کند تا روند مصرف را ببینید.</p></details>'+
    '<details><summary>چطور اعلان‌ها را فعال کنم؟</summary><p>از تنظیمات، «تنظیمات اعلان‌ها» را باز و کلید فعال‌سازی را روشن کنید. سپس اجازهٔ اعلان مرورگر را تأیید کنید تا اشتراک این دستگاه ثبت شود.</p></details>'+
    '<details><summary>چطور از حساب خارج شوم؟</summary><p>در تنظیمات، «خروج از حساب» را بزنید. پس از تأیید، برای ورود دوباره به ایمیل و رمز عبور نیاز دارید.</p></details>'+
    '</section><button type="button" class="homa-support-assistant" data-action="homa-assistant">دستیار هوشمند HomaAi</button><p class="homa-support-contact">پشتیبانی: <a href="mailto:homaaiteam@gmail.com" dir="ltr">homaaiteam@gmail.com</a></p>';
   return openInfoPage("راهنما و پشتیبانی",content,"homa-support-page");
  }catch{return null}
 }
 function openGuide(){
  try{
   const content='<section class="homa-support-faq"><h2>شروع کار با هما</h2><ol><li><b>حساب‌ها:</b> از افزودن حساب، حساب بانکی یا نقدی خود را بسازید.</li><li><b>ثبت سریع:</b> هزینه، درآمد یا انتقال را ثبت کنید و حساب مربوط را انتخاب کنید.</li><li><b>فعالیت‌ها:</b> همهٔ تراکنش‌ها، یادداشت‌ها و فیلترهای تاریخ و حساب را ببینید.</li><li><b>اهداف و نقشه زندگی مالی:</b> هدف، مبلغ موردنیاز و مهلت را تعیین و پیشرفت را پیگیری کنید.</li><li><b>یادآوری‌ها:</b> برای پرداخت‌ها و کارهای مالی یادآوری بسازید.</li><li><b>هوش مصنوعی:</b> دربارهٔ وضعیت مالی خود سؤال بپرسید؛ پاسخ‌ها به داده‌های ثبت‌شده و سرویس هوشمند متصل‌اند.</li></ol></section>';
   return openInfoPage("راهنمای هما",content,"homa-guide-page");
  }catch{return null}
 }

 async function openAbout(){
  try{
   let version=(document.documentElement.lang||"fa")==="fa"?"۱٫۰":(window.HomaRegional?.formatDigits?.("1.0",window.HomaRegional.preferences)||"1.0");
   if(new URLSearchParams(location.search).get("debug")==="1"){try{const response=await fetch("/sw.js",{cache:"no-store"});if(response.ok){const source=await response.text(),match=source.match(/const CACHE=["']([^"']+)/);if(match)version=match[1]}}catch{}}
   const content='<section class="homa-about-card"><img src="/homa-icon.svg" alt="نشان HomaAi"><h2>HomaAi</h2><p>دستیار مالی هوشمند شما</p><div class="homa-about-version">نسخه <b>'+version+'</b></div></section>';
   return openInfoPage("درباره ما",content,"homa-about-page");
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
 window.HomaProfileFeature={sync,openSupport,openGuide,openAbout,refreshNotificationSummary};
 window.addEventListener("homa:app-state-change",sync);
 sync();
}catch{}
})();