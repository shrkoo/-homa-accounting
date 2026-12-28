(()=>{"use strict";
try{
 if(window.__homaHelpPagesInstalled)return;
 window.__homaHelpPagesInstalled=true;
 const lang=()=>String(document.documentElement.lang||"fa").split("-")[0].toLowerCase();
 const t=key=>{try{return window.HomaI18n?.t?.(key,lang())||window.HomaUiI18nKeys?.[key]?.[lang()]||window.HomaUiI18nKeys?.[key]?.en||key}catch{return key}};
 const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const dir=()=>document.documentElement.dir==="ltr"?"ltr":"rtl";
 let legacyGuide=null,faqObserver=null,faqPage=null;
 function loadStyle(){try{if(document.querySelector('link[data-homa-help-pages-css]'))return;const link=document.createElement("link");link.rel="stylesheet";link.href="/homa-help-pages.css?v=help-pages-r1-20261228";link.dataset.homaHelpPagesCss="1";document.head.appendChild(link)}catch{}}
 function closePage(){try{document.querySelectorAll("body > .homa-help-page").forEach(node=>node.remove());document.body.classList.remove("homa-help-page-active");}catch{}}
 function shell(title,content,kind){try{closePage();const page=document.createElement("main");page.className="homa-help-page homa-help-"+kind+"-page";page.dir=dir();page.innerHTML='<header class="homa-help-page-topbar"><button type="button" class="homa-help-page-back" data-homa-help-back aria-label="'+esc(t("helpPages.back"))+'">‹</button><h1>'+esc(title)+'</h1><span></span></header><div class="homa-help-page-scroll">'+content+'</div>';document.body.appendChild(page);document.body.classList.add("homa-help-page-active");return page}catch(error){console.warn("[Homa help pages] page fallback",error);return null}}
 function browserName(){try{const ua=navigator.userAgent||"";if(/Edg\//.test(ua))return"Microsoft Edge";if(/OPR\//.test(ua))return"Opera";if(/SamsungBrowser\//.test(ua))return"Samsung Internet";if(/Firefox\//.test(ua))return"Firefox";if(/Chrome\//.test(ua))return"Chrome";if(/Safari\//.test(ua))return"Safari";return"Unknown"}catch{return"Unknown"}}
 async function appVersion(){try{const response=await fetch("/sw.js",{cache:"no-store"});if(response.ok){const source=await response.text(),match=source.match(/const CACHE\s*=\s*["']homa-shell-v?([^-"']+)/);if(match)return match[1]}}catch{}return"1.0"}
 function openSupport(){try{
  const subject=encodeURIComponent(t("helpPages.emailSubject"));
  const bodyFor=version=>encodeURIComponent(t("helpPages.appVersion")+": "+version+"\n"+t("helpPages.language")+": "+lang()+"\n"+t("helpPages.browser")+": "+browserName());
  const page=shell(t("helpPages.support"),'<section class="homa-help-support-card"><h2>'+esc(t("helpPages.contact"))+'</h2><p>'+esc(t("helpPages.contactSub"))+'</p><a class="homa-help-email" href="mailto:homaaiteam@gmail.com">homaaiteam@gmail.com</a></section><section class="homa-help-support-card"><h2>'+esc(t("helpPages.report"))+'</h2><p>'+esc(t("helpPages.reportSub"))+'</p><a data-homa-report-link href="mailto:homaaiteam@gmail.com?subject='+subject+'&body='+bodyFor("1.0")+'">'+esc(t("helpPages.report"))+'</a></section><section class="homa-help-support-card"><h2>'+esc(t("helpPages.feature"))+'</h2><p>'+esc(t("helpPages.featureSub"))+'</p><a href="mailto:homaaiteam@gmail.com?subject='+encodeURIComponent(t("helpPages.feature"))+'">'+esc(t("helpPages.feature"))+'</a></section><a class="homa-help-support-guide" href="#" data-homa-open-guide><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.6 9a2.5 2.5 0 1 1 4.6 1.4c-.9 1.1-2.2 1.4-2.2 3.1M12 17.5v.1"/></svg><span>'+esc(t("helpPages.openGuide"))+'</span></a>',"support");
  if(page)void appVersion().then(version=>{try{const link=page.querySelector("[data-homa-report-link]");if(link&&link.isConnected)link.href="mailto:homaaiteam@gmail.com?subject="+subject+"&body="+bodyFor(version)}catch{}});
  return page
 }catch(error){console.warn("[Homa help pages] support fallback",error);return null}}
 function openAbout(){try{
  const page=shell(t("helpPages.about"),'<section class="homa-help-about-hero"><img src="/homa-icon.svg" alt="HomaAi"><h2>HomaAi</h2><p>'+esc(t("helpPages.tagline"))+'</p><div class="homa-help-about-version">'+esc(t("helpPages.version"))+' <b data-homa-app-version>1.0</b></div></section><a class="homa-help-about-link" href="/privacy.html">'+esc(t("helpPages.privacy"))+'</a><a class="homa-help-about-link" href="/terms.html">'+esc(t("helpPages.terms"))+'</a>',"about");
  if(page)void appVersion().then(version=>{try{const node=page.querySelector("[data-homa-app-version]");if(node&&node.isConnected){const value=window.HomaRegional?.formatDigits?.(version,window.HomaRegional.preferences)||version;node.textContent=value}}catch{}});
  return page
 }catch(error){console.warn("[Homa help pages] about fallback",error);return null}}
 function decorateFaq(page){try{
  if(!page?.isConnected)return;
  faqPage=page;
  const clean=()=>{try{page.querySelector(".homa-help-about-card")?.remove();page.querySelector(".homa-help-ask-button")?.remove();page.querySelectorAll(".homa-help-answer[aria-hidden='false']").forEach(answer=>{if(answer.querySelector(".homa-help-ai-answer"))return;const p=answer.querySelector("p");if(!p)return;const button=document.createElement("button");button.type="button";button.className="homa-help-ai-answer";button.dataset.action="finance-guide-ai";button.dataset.helpQuestion=p.textContent||"";button.textContent=t("helpPages.aiGuide");answer.appendChild(button)})}catch(error){console.warn("[Homa help pages] FAQ render fallback",error)}};
  clean();faqObserver?.disconnect();faqObserver=new MutationObserver(()=>{if(!page.isConnected){faqObserver?.disconnect();faqObserver=null;return}clean()});
  const results=page.querySelector("[data-help-results]")||page.querySelector(".homa-help-results");if(results)faqObserver.observe(results,{childList:true,subtree:true,attributes:true,attributeFilter:["aria-hidden","class"]});
 }catch(error){console.warn("[Homa help pages] FAQ observer fallback",error)}}
 function openGuide(){try{const page=legacyGuide?.();if(page){const apply=()=>decorateFaq(page);apply();let tries=0;const timer=setInterval(()=>{if(!page.isConnected||++tries>60){clearInterval(timer);return}if(page.querySelector("[data-help-results]"))apply()},100)}return page||null}catch(error){console.warn("[Homa help pages] guide fallback",error);return null}}
 function menuRow(kind,icon){return '<button type="button" class="homa-help-menu-row" data-homa-help-page="'+kind+'"><span class="homa-help-menu-icon"><svg viewBox="0 0 24 24" aria-hidden="true">'+icon+'</svg></span><span class="homa-help-menu-copy"><b>'+esc(t("helpPages."+kind))+'</b><small>'+esc(t("helpPages."+kind+"Sub"))+'</small></span><svg class="homa-help-menu-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button>'}
 function patchMoreMarkup(){try{
  const original=window.HomaMorePageMarkup;if(typeof original!=="function"||original.__homaHelpWrapped)return;
  const wrapped=function(){try{const html=original.apply(this,arguments);const template=document.createElement("template");template.innerHTML=html;const root=template.content.querySelector(".homa-more-page");if(!root)return html;root.querySelectorAll('[data-action="homa-support"],[data-action="homa-guide"],[data-action="homa-about"]').forEach(node=>node.remove());const hero=root.querySelector(".homa-profile-hero");if(hero){const card=document.createElement("section");card.className="homa-help-menu-card";card.innerHTML='<div data-homa-training-slot aria-hidden="true"></div>'+menuRow("guide",'<circle cx="12" cy="12" r="9"/><path d="M9.6 9a2.5 2.5 0 1 1 4.6 1.4c-.9 1.1-2.2 1.4-2.2 3.1M12 17.5v.1"/>')+menuRow("support",'<path d="M4 13v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="12" width="4" height="7" rx="2"/><rect x="17" y="12" width="4" height="7" rx="2"/>')+menuRow("about",'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>');hero.after(card)}return template.innerHTML}catch(error){console.warn("[Homa help pages] More menu fallback",error);return original.apply(this,arguments)}};
  wrapped.__homaHelpWrapped=true;window.HomaMorePageMarkup=wrapped
 }catch(error){console.warn("[Homa help pages] menu hook fallback",error)}}
 function install(){try{
  loadStyle();const profile=window.HomaProfileFeature;if(profile){legacyGuide=profile.openGuide;profile.openGuide=openGuide;profile.openSupport=openGuide;profile.openAbout=openAbout}
  patchMoreMarkup();
 }catch(error){console.warn("[Homa help pages] install fallback",error)}}
 document.addEventListener("click",event=>{try{
  const target=event.target instanceof Element?event.target:null;if(!target)return;
  const back=target.closest("[data-homa-help-back]");if(back){event.preventDefault();event.stopPropagation();closePage();return}
  const menu=target.closest("[data-homa-help-page]");if(menu){event.preventDefault();event.stopPropagation();if(menu.dataset.homaHelpPage==="guide")openGuide();else if(menu.dataset.homaHelpPage==="support")openSupport();else if(menu.dataset.homaHelpPage==="about")openAbout();return}
  const guide=target.closest("[data-homa-open-guide]");if(guide){event.preventDefault();event.stopPropagation();closePage();openGuide();return}
  const item=target.closest(".homa-help-center-page [data-help-item-index]");if(item){const page=item.closest(".homa-help-center-page");if(!page)return;event.preventDefault();event.stopImmediatePropagation();const index=Number(item.dataset.helpItemIndex);page._helpOpenIndex=page._helpOpenIndex===index?-1:index;page.querySelectorAll(".homa-help-question").forEach(article=>{const button=article.querySelector("[data-help-item-index]"),answer=article.querySelector(".homa-help-answer"),open=Number(button?.dataset.helpItemIndex)===page._helpOpenIndex;article.classList.toggle("is-open",open);button?.setAttribute("aria-expanded",String(open));answer?.setAttribute("aria-hidden",String(!open))});decorateFaq(page);return}
  const oldRoute=target.closest('[data-action="homa-support"]');if(oldRoute){event.preventDefault();event.stopImmediatePropagation();openGuide();return}
 }catch(error){console.warn("[Homa help pages] interaction fallback",error)}},true);
 window.addEventListener("popstate",()=>{try{closePage();if(faqPage&&!faqPage.isConnected){faqObserver?.disconnect();faqObserver=null;faqPage=null}}catch{}});
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",install,{once:true});else install();
}catch(error){try{console.warn("[Homa help pages] startup fallback",error)}catch{}}})();
