(()=>{"use strict";try{
 if(window.__homaAboutRowCaptureInstalled)return;
 window.__homaAboutRowCaptureInstalled=true;
 const labels=new Set(["درباره ما","about us","دەربارەی ئێمە","من نحن","hakkımızda","acerca de nosotros","à propos de nous","über uns"]);
 const normalize=value=>String(value||"").replace(/\\s+/g," ").trim().toLocaleLowerCase();
 document.addEventListener("click",event=>{try{
  const target=event.target instanceof Element?event.target:null;if(!target)return;
  const row=target.closest(".homa-settings-native-list .homa-settings-native-row");if(!row)return;
  const action=String(row.getAttribute("data-homa-settings")||"").trim().toLowerCase();
  const label=normalize(row.querySelector(".finance-more-label")?.textContent||"");
  if(action!=="about"&&!labels.has(label))return;
  event.preventDefault();event.stopPropagation();
  const open=window.HomaAbout?.open||window.HomaProfileFeature?.openAbout;
  if(typeof open==="function")open.call(window.HomaAbout||window.HomaProfileFeature);
 }catch(error){try{console.warn("[Homa About row] click fallback",error)}catch{}}},true);
}catch(error){try{console.warn("[Homa About row] startup fallback",error)}catch{}}})();