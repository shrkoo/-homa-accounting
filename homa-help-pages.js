(()=>{"use strict";
try{
 if(window.__homaHelpPagesInstalled)return;
 window.__homaHelpPagesInstalled=true;
 const lang=()=>String(document.documentElement.lang||"fa").split("-")[0].toLowerCase();
 const t=key=>{try{return window.HomaI18n?.t?.(key,lang())||window.HomaUiI18nKeys?.[key]?.[lang()]||window.HomaUiI18nKeys?.[key]?.en||key}catch{return key}};
 const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const dir=()=>document.documentElement.dir==="ltr"?"ltr":"rtl";
 let legacyGuide=null,settingsFrame=0;
 function loadStyle(){try{if(document.querySelector('link[data-homa-help-pages-css]'))return;const link=document.createElement("link");link.rel="stylesheet";link.href="/homa-help-pages.css?v=about-screen-i18n-r1-20261230";link.dataset.homaHelpPagesCss="1";document.head.appendChild(link)}catch{}}
 function closePage(){try{document.querySelectorAll("body > .homa-help-page").forEach(node=>node.remove());document.body.classList.remove("homa-help-page-active");}catch{}}
 function shell(title,content,kind){try{closePage();const page=document.createElement("main");page.className="homa-help-page homa-help-"+kind+"-page";page.dir=dir();page.innerHTML='<header class="homa-help-page-topbar"><button type="button" class="homa-help-page-back" data-homa-help-back aria-label="'+esc(t("helpPages.back"))+'">‹</button><h1>'+esc(title)+'</h1><span></span></header><div class="homa-help-page-scroll">'+content+'</div>';document.body.appendChild(page);document.body.classList.add("homa-help-page-active");return page}catch(error){console.warn("[Homa help pages] page fallback",error);return null}}
 function browserName(){try{const ua=navigator.userAgent||"";if(/Edg\//.test(ua))return"Microsoft Edge";if(/OPR\//.test(ua))return"Opera";if(/SamsungBrowser\//.test(ua))return"Samsung Internet";if(/Firefox\//.test(ua))return"Firefox";if(/Chrome\//.test(ua))return"Chrome";if(/Safari\//.test(ua))return"Safari";return"Unknown"}catch{return"Unknown"}}
 async function appVersion(){try{const response=await fetch("/sw.js",{cache:"no-store",signal:AbortSignal.timeout(8000)});if(response.ok){const source=await response.text(),match=source.match(/const CACHE\s*=\s*["']homa-shell-v?([^-"']+)/);if(match)return match[1]}}catch{}return"1.0"}
 function openSupport(){try{return openGuide()}catch(error){console.warn("[Homa help pages] support route fallback",error);return null}}
 function openAbout(){try{
  const language=lang(),dictionary=window.HomaAboutI18n||{},copy=dictionary[language]||dictionary.en||dictionary.fa||{};
  const version=window.HomaRegional?.formatDigits?.("1.0",window.HomaRegional.preferences)||"1.0";
  const paragraphs=items=>(Array.isArray(items)?items:[]).map(item=>'<p>'+esc(item)+'</p>').join("");
  const list=items=>'<ul>'+((Array.isArray(items)?items:[]).map(item=>'<li>'+esc(item)+'</li>').join(""))+'</ul>';
  const card=(title,body)=>'<section class="homa-help-about-section"><h3>'+esc(title)+'</h3>'+body+'</section>';
  const history=Array.isArray(copy.history)?copy.history.map(item=>'<li><b>'+esc(item[0])+'</b><span>'+esc(item[1])+'</span></li>').join(""):"";
  const support=Array.isArray(copy.support)&&copy.support.length?card(copy.supportTitle||"",list(copy.support)):"";
  const content='<section class="homa-help-about-hero"><div class="homa-help-about-logo" role="img" aria-label="'+esc(copy.logoAlt||"HomaAi")+'" dir="ltr">H</div><h2>'+esc(copy.appName||"HomaAi")+'</h2><p class="homa-help-about-subtitle">'+esc(copy.subtitle||"")+'</p><span class="homa-help-about-version">'+esc(copy.versionLabel||"Version")+' <b>'+esc(version)+'</b></span><small class="homa-help-about-build" data-homa-about-build>'+esc(copy.buildLabel||"Build")+': homa-shell-v521-about-router-layer-r2-20261230</small></section>'+
  card(copy.storyTitle,paragraphs(copy.story))+
  card(copy.featuresTitle,list(copy.features))+
  card(copy.regionTitle,paragraphs(copy.region))+
  card(copy.securityTitle,paragraphs(copy.security))+
  card(copy.historyTitle,'<ol class="homa-help-about-history">'+history+'</ol>')+
  support+
  card(copy.buildTitle,'<p class="homa-help-about-build-detail">'+esc(copy.versionLabel||"Version")+' <b>'+esc(version)+'</b></p><p class="homa-help-about-build-detail" data-homa-about-build-detail>homa-shell-v521-about-router-layer-r2-20261230</p>')+
  '<footer class="homa-help-about-footer"><p>'+esc(copy.made||"Made by the HomaAi team")+'</p><small>'+esc(copy.copyright||"© 2026 HomaAi")+'</small></footer>';
  const page=shell(copy.title||t("helpPages.about"),content,"about");if(page){page.style.zIndex="10010";const updateBuild=async()=>{try{const response=await fetch("/sw.js",{cache:"no-store"});if(!response.ok)return;const source=await response.text(),match=source.match(/const CACHE\\s*=\\s*["']([^"']+)/);if(!match)return;const value=match[1];page.querySelectorAll("[data-homa-about-build]").forEach(node=>node.textContent=(copy.buildLabel||"Build")+": "+value);const detail=page.querySelector("[data-homa-about-build-detail]");if(detail)detail.textContent=value}catch{}};void updateBuild()}return page
 }catch(error){console.warn("[Homa help pages] about fallback",error);return null}}
 window.HomaAbout=window.HomaAbout||{};window.HomaAbout.open=openAbout;
 function openGuide(){try{return typeof window.HomaSettingsHelpCenter==="function"?window.HomaSettingsHelpCenter():legacyGuide?.()||null}catch(error){console.warn("[Homa help pages] guide fallback",error);return null}}
 function menuRow(kind,icon){return '<button type="button" class="homa-help-menu-row" data-homa-help-page="'+kind+'"><span class="homa-help-menu-icon"><svg viewBox="0 0 24 24" aria-hidden="true">'+icon+'</svg></span><span class="homa-help-menu-copy"><b>'+esc(t("helpPages."+kind))+'</b><small>'+esc(t("helpPages."+kind+"Sub"))+'</small></span><svg class="homa-help-menu-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button>'}
 function patchMoreMarkup(){try{
  const original=window.HomaMorePageMarkup;if(typeof original!=="function"||original.__homaHelpWrapped)return;
  const wrapped=function(){try{const html=original.apply(this,arguments);const template=document.createElement("template");template.innerHTML=html;const root=template.content.querySelector(".homa-more-page");if(!root)return html;root.querySelectorAll('[data-action="homa-support"],[data-action="homa-guide"],[data-action="homa-about"]').forEach(node=>node.remove());const hero=root.querySelector(".homa-profile-hero");if(hero){const card=document.createElement("section");card.className="homa-help-menu-card";card.innerHTML=''+menuRow("guide",'<circle cx="12" cy="12" r="9"/><path d="M9.6 9a2.5 2.5 0 1 1 4.6 1.4c-.9 1.1-2.2 1.4-2.2 3.1M12 17.5v.1"/>')+menuRow("support",'<path d="M4 13v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="12" width="4" height="7" rx="2"/><rect x="17" y="12" width="4" height="7" rx="2"/>')+menuRow("about",'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>');hero.after(card)}return template.innerHTML}catch(error){console.warn("[Homa help pages] More menu fallback",error);return original.apply(this,arguments)}};
  wrapped.__homaHelpWrapped=true;window.HomaMorePageMarkup=wrapped
 }catch(error){console.warn("[Homa help pages] menu hook fallback",error)}}
 function install(){try{
  loadStyle();const profile=window.HomaProfileFeature;if(profile){legacyGuide=profile.openGuide;profile.openGuide=openGuide;profile.openSupport=openSupport;profile.openAbout=openAbout}
  const ensureAboutRow=()=>{try{const list=document.querySelector(".homa-settings-native-list");if(!list)return;let row=list.querySelector('[data-homa-settings="about"]');if(!row){row=document.createElement("button");row.type="button";row.className="homa-settings-native-row";row.dataset.homaSettings="about";row.innerHTML='<span class="finance-more-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg></span><span class="homa-settings-native-copy"><span class="finance-more-label">'+esc(t("helpPages.about"))+'</span><small class="homa-settings-native-value">'+esc(t("helpPages.aboutSub"))+'</small></span><svg class="finance-more-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';list.appendChild(row)}row.dir=dir();if(row.dataset.homaAboutClickBound!=="1"){row.dataset.homaAboutClickBound="1";row.addEventListener("click",event=>{event.preventDefault();event.stopPropagation();try{openAbout()}catch(error){console.warn("[Homa help pages] About row action failed",error)}})}}catch(error){console.warn("[Homa help pages] about row fallback",error)}};
  ensureAboutRow();const settingsObserver=new MutationObserver(records=>{try{let relevant=false;for(const record of records){const target=record.target instanceof Element?record.target:record.target?.parentElement;if(target?.closest(".homa-settings-native-list,.homa-help-center-page"))relevant=true;for(const node of record.addedNodes){if(!(node instanceof Element))continue;if(node.matches(".homa-settings-native-list,.homa-help-center-page")||node.querySelector(".homa-settings-native-list,.homa-help-center-page"))relevant=true;const owner=node.closest(".homa-settings-native-list,.homa-help-center-page");if(owner)relevant=true}}if(relevant&&!settingsFrame)settingsFrame=requestAnimationFrame(()=>{settingsFrame=0;ensureAboutRow()})}catch{}});settingsObserver.observe(document.body,{childList:true,subtree:true});window.addEventListener("homa:language-change",ensureAboutRow);window.addEventListener("homa:language-prepared",ensureAboutRow);
  patchMoreMarkup();
 }catch(error){console.warn("[Homa help pages] install fallback",error)}}
 document.addEventListener("click",event=>{try{
  const target=event.target instanceof Element?event.target:null;if(!target)return;
  const reportPending=target.closest("[data-homa-report-link][aria-disabled=true]");if(reportPending){event.preventDefault();return}
  
  const back=target.closest("[data-homa-help-back]");if(back){event.preventDefault();event.stopPropagation();closePage();return}
  const menu=target.closest("[data-homa-help-page]");if(menu){event.preventDefault();event.stopPropagation();if(menu.dataset.homaHelpPage==="guide")openGuide();else if(menu.dataset.homaHelpPage==="support")openSupport();else if(menu.dataset.homaHelpPage==="about")openAbout();return}
  const guide=target.closest("[data-homa-open-guide]");if(guide){event.preventDefault();event.stopPropagation();closePage();openGuide();return}
  const oldRoute=target.closest('[data-action="homa-support"]');if(oldRoute){event.preventDefault();event.stopImmediatePropagation();openSupport();return}
 }catch(error){console.warn("[Homa help pages] interaction fallback",error)}},true);
 window.addEventListener("popstate",()=>{try{closePage()}catch{}});
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",install,{once:true});else install();
}catch(error){try{console.warn("[Homa help pages] startup fallback",error)}catch{}}})();
