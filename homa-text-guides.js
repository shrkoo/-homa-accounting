(()=>{"use strict";try{
 if(window.__HomaTextGuidesInstalled)return;window.__HomaTextGuidesInstalled=true;
 const topics=["auth-register","auth-forgot","auth-security","core-home","core-accounts","core-activities","core-expense","core-income","money-transfer","money-documents","money-budget","money-goals","money-forecast","money-reminders","more-stats","more-assistant","more-settings"];
 const tours={"core-home":"home","core-accounts":"accounts","core-activities":"activity","core-expense":"record","core-income":"record","money-transfer":"transfer","money-documents":"checks","money-budget":"budget","money-goals":"goals","money-forecast":"forecast","money-reminders":"reminders","more-stats":"stats","more-assistant":"assistant","more-settings":"settings"};
 const lang=()=>String(document.documentElement.lang||"fa").split("-")[0].toLowerCase();
 const tr=key=>{try{const e=window.HomaUiI18nKeys?.[key];if(e)return e[lang()]||e.en||e.fa||key;const v=window.HomaI18n?.t?.(key,lang());return typeof v==="string"&&v!==key?v:key}catch{return key}};
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const digits=n=>{try{return window.HomaRegional?.formatDigits?.(String(n),window.HomaRegional.preferences)||new Intl.NumberFormat(lang()).format(n)}catch{return String(n)}};
 const loadCss=()=>{try{if(document.querySelector("link[data-homa-textguides-css]"))return;const l=document.createElement("link");l.rel="stylesheet";l.href="/homa-text-guides.css?v=textguide-render-20261228a";l.dataset.homaTextguidesCss="1";document.head.appendChild(l)}catch{}};
 const removeAiGuides=()=>{try{
  const roots=document.querySelectorAll(".finance-help-overlay,.finance-guide-modal-overlay,.finance-stats-help-overlay,.finance-goals-form-guide-overlay,.finance-transfer-guide-overlay,.fr-guide-overlay,.ff-guide-overlay,.finance-goals-help-sheet,.homa-more-info-page");
  const selectors=".finance-guide-ai-button,.finance-help-ask-assistant,.fr-guide-ai,.ff-guide-ai,.finance-goals-help-ai,.homa-help-ask-button,.homa-help-about-card,[data-help-about-us],[data-help-ai-guide]";
  roots.forEach(root=>{
   root.querySelectorAll(selectors).forEach(node=>node.remove());
   root.querySelectorAll("button,a,[role='button']").forEach(node=>{
    if(node.classList.contains("finance-tour-popup-start")||node.classList.contains("homa-help-ai-answer"))return;
    const label=String(node.textContent||"").trim().toLowerCase();
    if(/^(راهنمای هوش مصنوعی|ai guide|ai assistant guide|دليل الذكاء الاصطناعي|ڕێنمایی زیرەکی دەستکرد|yapay zeka rehberi|guía de ia|guide ia|ki-anleitung)$/i.test(label))node.remove();
   });
  });
 }catch(error){console.warn("[HomaTextGuides] remove AI guide fallback",error)}};
 const topicCard=id=>{
  const steps=[1,2,3,4].map(n=>'<li class="homa-textguide-step"><span>'+esc(digits(n))+'</span><p>'+esc(tr("textguide."+id+".step"+n))+'</p></li>').join("");
  const tour=tours[id],exists=tour&&window.HomaTour?.list?.().some(x=>x.id===tour);
  return '<article class="homa-textguide-card" data-textguide-card data-topic="'+esc(id)+'"><button type="button" class="homa-textguide-trigger" data-textguide-accordion aria-expanded="false"><span class="homa-textguide-title-wrap"><b>'+esc(tr("textguide."+id+".title"))+'</b><small>'+esc(tr("textguide."+id+".description"))+'</small></span><span class="homa-textguide-arrow" aria-hidden="true">⌄</span></button><div class="homa-textguide-body" hidden><ol class="homa-textguide-steps">'+steps+'</ol><div class="homa-textguide-example"><b>'+esc(tr("textguide.exampleLabel"))+'</b> '+esc(tr("textguide."+id+".example"))+'</div><div class="homa-textguide-note"><b>'+esc(tr("textguide.noteLabel"))+'</b> '+esc(tr("textguide."+id+".note"))+'</div>'+(exists?'<button type="button" class="homa-textguide-tour" data-textguide-tour="'+esc(tour)+'">'+esc(tr("textguide.tourButton"))+'</button>':"")+'</div></article>';
 };
 const filter=page=>{try{
  const content=page.querySelector("[data-help-page-content]"),input=content?.querySelector("[data-help-search]");if(!content||!input)return;
  const q=String(input.value||"").trim().toLocaleLowerCase(lang());
  content.querySelectorAll("[data-textguide-card]").forEach(card=>{card.hidden=!!q&&!card.textContent.toLocaleLowerCase(lang()).includes(q)});
  const faq=content.querySelector(".homa-textguide-faq"),results=content.querySelector("[data-help-results]");
  if(faq)faq.hidden=!!q&&!String(results?.textContent||"").toLocaleLowerCase(lang()).includes(q);
  const support=content.querySelector(".homa-textguide-support");if(support)support.hidden=!!q&&!support.textContent.toLocaleLowerCase(lang()).includes(q);
 }catch(error){console.warn("[HomaTextGuides] search fallback",error)}};
 const render=page=>{try{
  if(!page?.isConnected)return false;loadCss();
  const content=page.querySelector("[data-help-page-content]");if(!content)return false;
  const results=content.querySelector("[data-help-results],.homa-help-results");if(!results)return false;
  const existing=content.querySelector(".homa-textguide-layout");
  if(existing&&existing.dataset.lang===lang()){removeAiGuides();return true}
  content.querySelectorAll(".homa-help-about-card,.homa-help-ask-button,[data-help-about-us],[data-help-ai-guide]").forEach(n=>n.remove());
  const label=content.querySelector(".homa-help-search-label");if(label)label.textContent=tr("textguide.searchLabel");
  const input=content.querySelector("[data-help-search]");if(input)input.placeholder=tr("textguide.searchPlaceholder");
  const header=page.querySelector(".homa-more-info-header h1,.homa-more-info-header h2,.homa-more-info-title");if(header)header.textContent=tr("textguide.helpTitle");
  const layout=document.createElement("div");layout.className="homa-textguide-layout";layout.dataset.lang=lang();
  const list=document.createElement("section");list.className="homa-textguide-list";
  list.innerHTML=topics.map(topicCard).join("");
  const faq=document.createElement("section");faq.className="homa-textguide-faq";
  faq.innerHTML='<h2>'+esc(tr("textguide.faqTitle"))+'</h2>';
  faq.appendChild(results);
  const support=document.createElement("section");support.className="homa-textguide-support";
  support.innerHTML='<div><b>'+esc(tr("textguide.supportTitle"))+'</b><p>'+esc(tr("textguide.supportBody"))+'</p></div><a href="mailto:homaaiteam@gmail.com">'+esc(tr("textguide.supportEmail"))+'</a>';
  layout.append(list,faq,support);
  if(existing)existing.replaceWith(layout);else content.appendChild(layout);
  if(!page.dataset.textGuideEvents){
   page.dataset.textGuideEvents="1";
   page.addEventListener("click",event=>{try{
    const toggle=event.target?.closest?.("[data-textguide-accordion]");
    if(toggle&&page.contains(toggle)){const card=toggle.closest("[data-textguide-card]"),body=card?.querySelector(".homa-textguide-body"),open=toggle.getAttribute("aria-expanded")!=="true";toggle.setAttribute("aria-expanded",String(open));card?.classList.toggle("is-open",open);if(body)body.hidden=!open;return}
    const start=event.target?.closest?.("[data-textguide-tour]");
    if(start&&page.contains(start)){event.preventDefault();event.stopPropagation();void window.HomaTour?.start?.(start.dataset.textguideTour)}
   }catch(error){console.warn("[HomaTextGuides] interaction fallback",error)}});
   page.addEventListener("input",event=>{if(event.target?.matches?.("[data-help-search]"))requestAnimationFrame(()=>filter(page))});
  }
  filter(page);removeAiGuides();return true;
 }catch(error){console.warn("[HomaTextGuides] page render fallback",error);return false}};
 const pageSelector=".homa-more-info-page.homa-help-center-page";
 const run=()=>{try{document.querySelectorAll(pageSelector).forEach(render)}catch(error){console.warn("[HomaTextGuides] refresh fallback",error)}};
 let observerFrame=0;const pendingPages=new Set();
 const observer=new MutationObserver(records=>{try{for(const record of records){const target=record.target instanceof Element?record.target:null;const owner=target?.closest(pageSelector);if(owner)pendingPages.add(owner);for(const node of record.addedNodes){if(!(node instanceof Element))continue;if(node.matches(pageSelector))pendingPages.add(node);node.querySelectorAll?.(pageSelector).forEach(page=>pendingPages.add(page));const parent=node.closest?.(pageSelector);if(parent)pendingPages.add(parent)}}if(pendingPages.size&&!observerFrame)observerFrame=requestAnimationFrame(()=>{observerFrame=0;const pages=[...pendingPages];pendingPages.clear();pages.forEach(render)})}catch(error){console.warn("[HomaTextGuides] scoped observer fallback",error)}});
 observer.observe(document.body,{childList:true,subtree:true});
 window.addEventListener("homa:language-change",run);window.addEventListener("homa:language-prepared",run);
 window.HomaTextGuides={mount:render,refresh:run};
 run();
}catch(error){try{console.warn("[HomaTextGuides] startup fallback",error)}catch{}}})();