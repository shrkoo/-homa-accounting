(()=>{try{"use strict";
let timer=0;
const visible=el=>{try{if(!el||!el.isConnected||el.hidden||el.getAttribute("aria-hidden")==="true")return false;const s=getComputedStyle(el),r=el.getBoundingClientRect();return s.display!=="none"&&s.visibility!=="hidden"&&Number(s.opacity)!==0&&r.width>0&&r.height>0}catch{return false}};
function unlock(){try{
if(document.body?.dataset.appState==="locked")return;
const lock=document.getElementById("security-lock-overlay");if(lock){lock.classList.add("hidden");lock.setAttribute("aria-hidden","true");lock.style.removeProperty("pointer-events")}
document.querySelectorAll(".homa-tour-v2-layer,.homa-tour-overlay,.homa-tour-hub,.homa-tour-offer,.homa-tour-unavailable-toast").forEach(node=>node.remove());
for(const el of [document.documentElement,document.body]){if(!el)continue;for(const prop of ["overflow","overflow-y","position","touch-action","pointer-events"])try{el.style.removeProperty(prop)}catch{}}
for(const el of [document.documentElement,document.body])el?.classList.remove("modal-open","sheet-open","homa-settings-modal-open","finance-sheet-open","homa-account-action-sheet-open","homa-transfer-sheet-open","homa-tour-hub-open");
document.querySelectorAll('[class*="overlay"],[id*="overlay"],[class*="backdrop"]').forEach(el=>{try{if(el.id==="security-lock-overlay")return;const style=getComputedStyle(el),rect=el.getBoundingClientRect();if((style.position==="fixed"||style.position==="absolute")&&rect.width>0&&rect.height>0){const hasVisibleContent=[...el.children].some(child=>visible(child));if(!hasVisibleContent)el.remove()}}catch{}});
}catch(error){try{console.warn("[HomaUnlock] safe fallback",error)}catch{}}}
function schedule(){try{clearTimeout(timer);timer=setTimeout(unlock,2000)}catch{}}
if(document.readyState==="complete")schedule();else window.addEventListener("load",schedule,{once:true});
["popstate","hashchange","homa:route-change","homa:app-state-change"].forEach(name=>window.addEventListener(name,schedule,{passive:true}));
document.addEventListener("click",event=>{try{if(event.target?.closest?.(".homa-personal-nav button,.homa-home-nav button,.finance-nav button,[data-route],[data-nav]"))schedule()}catch{}},true);
try{["pushState","replaceState"].forEach(name=>{const original=history[name];if(typeof original!=="function"||original.__homaUnlockWrapped)return;const wrapped=function(){const result=original.apply(this,arguments);schedule();return result};wrapped.__homaUnlockWrapped=true;history[name]=wrapped})}catch{}
}catch(error){try{console.warn("[HomaUnlock] initialization fallback",error)}catch{}}})();