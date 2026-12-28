(()=>{"use strict";try{
 if(window.__HomaTourHooksInstalled)return;window.__HomaTourHooksInstalled=true;
 const hooks=[
  ['#finance-activity-search','activity-search'],
  ['.finance-activity-sheet .finance-filter-group, .finance-activity-sheet .finance-category-chips, .finance-activity-sheet .finance-filter','activity-filters'],
  ['.finance-activity-sheet .finance-tx-row','activity-row'],
  ['.finance-activity-sheet [data-action="new-transaction"]','activity-add'],
  ['#finance-accounts-view:not(.ff-root) .homa-accounts-total','accounts-total'],
  ['#finance-accounts-view:not(.ff-root) .homa-accounts-list-card','accounts-list'],
  ['#finance-accounts-view:not(.ff-root) .homa-account-menu-trigger','accounts-menu'],
  ['#finance-accounts-view:not(.ff-root) .homa-accounts-add','accounts-add'],
  ['#finance-transaction-form .finance-kind-switch','record-type'],
  ['#finance-transaction-form .finance-amount-field','record-amount'],
  ['#finance-transaction-form .finance-account-field','record-account'],
  ['#finance-transaction-form [data-testid="transaction-submit"]','record-save'],
  ['#finance-transfer-form .finance-form-grid','transfer-accounts'],
  ['#finance-transfer-form [data-testid="transfer-amount"]','transfer-amount'],
  ['#finance-transfer-form [data-amount-words]','transfer-words'],
  ['#finance-transfer-form [data-testid="transfer-submit"]','transfer-save'],
  ['#finance-stats-view .finance-stats-period','stats-period'],
  ['#finance-stats-view .finance-stats-chart-section','stats-chart'],
  ['#finance-stats-view .finance-stats-trend-card','stats-trend'],
  ['.finance-budget-page .finance-budget-overview, .finance-budget-page .finance-budget-empty','budget-overview'],
  ['.finance-budget-page .finance-budget-categories','budget-categories'],
  ['.finance-budget-page .finance-budget-manage','budget-manage'],
  ['.finance-goals-page .finance-goals-content','goals-overview'],
  ['.finance-goals-page .finance-goals-others-list, .finance-goals-page .finance-goals-hero','goals-list'],
  ['.finance-goals-page .finance-goals-add','goals-add'],
  ['.ff-root .ff-ranges, .ff-root .ff-title-row','forecast-ranges'],
  ['.ff-root .ff-chart-card, .ff-root .ff-empty','forecast-chart'],
  ['.ff-root .ff-goals','forecast-goals'],
  ['#finance-reminders-view .fr-tabs','reminders-tabs'],
  ['#finance-reminders-view .fr-list, #finance-reminders-view .fr-empty','reminders-list'],
  ['#finance-reminders-view .fr-add','reminders-add'],
  ['#fr-overlay .fr-date-time-row, #fr-overlay .fr-form-body','reminder-form-date'],
  ['.homa-settings-page .homa-settings-profile-hero','settings-profile'],
  ['.homa-settings-native-list [data-homa-settings="notifications"]','settings-notifications'],
  ['.homa-settings-native-list [data-homa-settings="financial"]','settings-financial'],
  ['.homa-settings-native-list [data-homa-settings="language"]','settings-language'],
  ['#finance-sheet-root .finance-chat-prompts','assistant-prompts'],
  ['#finance-assistant-form input[name="question"]','assistant-question'],
  ['#finance-assistant-form button[type="submit"]','assistant-send'],
  ['#finance-check-form .finance-doc-type-switch','checks-type'],
  ['#finance-check-form [name="amount"], #finance-promissory-form [name="amount"]','checks-amount'],
  ['#finance-check-form [name="due_date"], #finance-promissory-form [name="due_date"]','checks-due'],
  ['#finance-check-form [data-check-submit], #finance-promissory-form button[type="submit"]','checks-save']
 ];
 const mark=()=>{try{for(const [selector,name] of hooks){let node=null;try{node=document.querySelector(selector)}catch{}if(node&&node.getAttribute("data-tour")!==name)node.setAttribute("data-tour",name)}}catch(error){console.warn("[HomaTour] hook fallback",error)}};
 const pageTour=()=>{try{
  const candidates=[
   [".finance-stats-help-overlay","stats"],[".ff-guide-overlay","forecast"],[".fr-guide-overlay","reminders"],[".finance-goals-form-guide-overlay","goals"],[".finance-transfer-guide-overlay","transfer"],["#finance-transfer-form","transfer"],
   ["#finance-check-form","checks"],["#finance-promissory-form","checks"],["#finance-transaction-form","record"],["#finance-assistant-form","assistant"],
   [".finance-budget-page","budget"],[".finance-goals-page","goals"],[".ff-root","forecast"],["#finance-reminders-view","reminders"],
   ["#finance-stats-view","stats"],["#finance-accounts-view:not(.ff-root)","accounts"],[".finance-activity-sheet:not(.finance-home-transactions)","activity"],[".homa-personal-home","home"],[".homa-settings-page","settings"]
  ];
  for(const [selector,id] of candidates)if(document.querySelector(selector))return id;
 }catch{}return ""};
 const popupRoots=".finance-help-overlay,.finance-guide-modal-overlay,.finance-stats-help-overlay,.finance-goals-form-guide-overlay,.finance-transfer-guide-overlay,.fr-guide-overlay,.ff-guide-overlay,.finance-goals-help-sheet";
 const injectPopups=()=>{try{
  if(!window.HomaTour)return;
  document.querySelectorAll(popupRoots).forEach(root=>{
   const dialog=root.querySelector(".finance-help-sheet,.finance-guide-modal,.fr-guide-modal,.ff-guide-modal,[role='dialog']")||root;
   if(!dialog)return;
   const existing=dialog.querySelector("[data-tour-popup-start]");if(existing){const language=String(document.documentElement.lang||"fa").split("-")[0],entry=window.HomaUiI18nKeys?.["tour.popupButton"]||{};existing.textContent=entry[language]||entry.en||entry.fa||"Step-by-step tutorial";return}
   const kind=String(root.dataset.guideKind||dialog.dataset.guideKind||"").toLowerCase();
   const known={home:"home",accounts:"accounts",activity:"activity",stats:"stats",budget:"budget",goals:"goals",forecast:"forecast",reminders:"reminders",settings:"settings",profile:"settings",notifications:"settings",expense:"record",income:"record",transfer:"transfer",checks:"checks",promissory:"checks",assistant:"assistant"};
   const id=known[kind]||pageTour();
   if(!id||!window.HomaTour.list().some(t=>t.id===id))return;
   const button=document.createElement("button");button.type="button";button.className="finance-tour-popup-start";button.dataset.tourPopupStart=id;
   const language=String(document.documentElement.lang||"fa").split("-")[0],entry=window.HomaUiI18nKeys?.["tour.popupButton"]||{};
   button.textContent=entry[language]||entry.en||entry.fa||"Step-by-step tutorial";
   button.addEventListener("click",event=>{try{event.preventDefault();event.stopPropagation();void window.HomaTour.start(id)}catch(error){console.warn("[HomaTour] popup start fallback",error)}});
   const anchor=dialog.querySelector(".finance-guide-steps,.finance-guide-ai-button,.finance-help-ask-assistant,.fr-guide-ai,.ff-guide-ai,.finance-goals-help-ai")||dialog.querySelector("button");
   if(anchor)anchor.insertAdjacentElement("beforebegin",button);else dialog.appendChild(button);
  });
 }catch(error){console.warn("[HomaTour] guide popup fallback",error)}};
 const run=()=>{mark();injectPopups()};run();
 const observer=new MutationObserver(run);observer.observe(document.body,{childList:true,subtree:true});
 window.addEventListener("homa:language-change",run);window.addEventListener("homa:language-prepared",run);
}catch(error){try{console.warn("[HomaTour] hook startup fallback",error)}catch{}}})();