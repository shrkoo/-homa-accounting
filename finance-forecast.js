(()=>{"use strict";
const $=s=>document.querySelector(s),esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let range=6,selected=-1,pointsCache=[],dragState=null;
const api=()=>window.HomaForecastBridge;
const parseDate=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(v||""));return m?new Date(+m[1],+m[2]-1,+m[3]):null};
const iso=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const monthAdd=(d,n)=>new Date(d.getFullYear(),d.getMonth()+n+1,0);
const clamp=(v,min,max)=>Math.max(min,Math.min(max,Number.isFinite(v)?v:0));
const dateLabel=d=>{try{return api().dateLabel(iso(d))}catch{return new Intl.DateTimeFormat("fa-IR",{month:"long",year:"numeric"}).format(d)}};
const monthName=d=>dateLabel(d).replace(/[0-9۰-۹٠-٩]/g,"").replace(/[،,]/g,"").trim();
const number=v=>{try{return api().digits(Math.round(v))}catch{return new Intl.NumberFormat("fa-IR-u-nu-arabext").format(Math.round(v))}};
function roundedMinor(v,e){const scale=Math.pow(10,Math.max(0,Number(e)||0));return Math.round(Number(v||0)/scale)*scale}
function amountParts(v,c,e){const rounded=roundedMinor(v,e);let raw="";try{raw=api().format(String(rounded),c,e)}catch{raw=number(rounded)+" "+String(c||"")};raw=raw.replace(/[.,٫]00(?=\s|$)/,"");const negative=/^\s*[-−]/.test(raw),numeric=raw.match(/[0-9۰-۹٠-٩][0-9۰-۹٠-٩٬,٫.]*/u),numberText=(negative?"−":"")+(numeric?numeric[0]:number(rounded)),unit=raw.replace(/^\s*[-−]/,"").replace(numeric?.[0]||"","").trim()||String(c||"");return {number:numberText,unit,text:numberText+" "+unit,rounded}}
const amount=(v,c,e)=>amountParts(v,c,e).text;
const shortAmount=(v,c,e)=>{const p=amountParts(v,c,e),scale=Math.pow(10,Math.max(0,Number(e)||0)),major=Math.abs(p.rounded/scale),sign=p.rounded<0?"−":"";if(major>=1e9)return sign+number(Math.round(major/1e9))+" میلیارد "+p.unit;if(major>=1e6)return sign+number(Math.round(major/1e6))+" میلیون "+p.unit;return p.text};
const words=(v,c,e)=>{try{return api().words(String(roundedMinor(v,e)),c,e)}catch{return ""}};
function transactionSign(t){const k=String(t.kind||t.type||t.record_type||"expense").toLowerCase();if(/transfer|انتقال/.test(k))return 0;if(["income","receivable","دریافت","درآمد"].includes(k))return 1;if(["expense","payment","هزینه","پرداخت"].includes(k))return -1;return 0}
function weekKey(d){const x=new Date(d.getFullYear(),d.getMonth(),d.getDate()),offset=(x.getDay()+6)%7;x.setDate(x.getDate()-offset);return iso(x)}
function compute(){
 const b=api()?.snapshot?.();if(!b)throw Error("snapshot unavailable");
 const currency=b.currency,exponent=b.exponent(currency),accounts=b.accounts.filter(a=>String(a.currency||"").toUpperCase()===currency);
 const start=clamp(accounts.reduce((n,a)=>n+Number(a.balance_minor||0),0),-9e15,9e15);
 const now=new Date(),today=new Date(now.getFullYear(),now.getMonth(),now.getDate());
 const tx=b.transactions.map(t=>({...t,_date:parseDate(t.occurred_on||t.transaction_date||t.date),_sign:transactionSign(t)})).filter(t=>t._date&&t._date<=today&&t._sign!==0&&String(t.currency||accounts.find(a=>String(a.id)===String(t.account_id))?.currency||"").toUpperCase()===currency);
 if(tx.length<2)return {empty:true,b,currency,exponent};
 const first=tx.reduce((d,t)=>!d||t._date<d?t._date:d,null),historyDays=Math.max(1,Math.floor((today-first)/86400000)+1);
 let monthlyNet=0,fullMonths=0;
 if(historyDays>=28){
  const firstFullMonth=new Date(first.getFullYear(),first.getMonth()+(first.getDate()===1?0:1),1),monthLimit=new Date(today.getFullYear(),today.getMonth(),1),monthMap=new Map();
  for(let d=new Date(firstFullMonth);d<monthLimit;d.setMonth(d.getMonth()+1))monthMap.set(iso(d).slice(0,7),0);
  for(const t of tx){const key=iso(t._date).slice(0,7);if(monthMap.has(key))monthMap.set(key,monthMap.get(key)+t._sign*Math.abs(Number(t.amount_minor||0)))}
  fullMonths=monthMap.size;
  if(fullMonths)monthlyNet=[...monthMap.values()].reduce((a,v)=>a+v,0)/fullMonths;
 }
 if(!fullMonths){
  const net=tx.reduce((n,t)=>n+t._sign*Math.abs(Number(t.amount_minor||0)),0);
  monthlyNet=net/historyDays*30;
  if(historyDays<28){const cap=Math.abs(start)*.5;monthlyNet=clamp(monthlyNet,-cap,cap)}
 }
 monthlyNet=clamp(Math.round(monthlyNet),-9e15,9e15);
 const weeks=new Map();
 for(const t of tx){const key=weekKey(t._date);weeks.set(key,(weeks.get(key)||0)+t._sign*Math.abs(Number(t.amount_minor||0)))}
 const recentWeeks=[...weeks.entries()].sort((a,b)=>a[0].localeCompare(b[0])).slice(-8);
 let success=null;
 if(recentWeeks.length>=4){let weightedGood=0,totalWeight=0;recentWeeks.forEach(([key,net],i)=>{const weight=i+1;totalWeight+=weight;if(net>=0)weightedGood+=weight});success=Math.round(weightedGood/totalWeight*100)}
 const points=[{date:today,value:start}];for(let i=1;i<=range;i++)points.push({date:monthAdd(today,i),value:clamp(Math.round(start+i*monthlyNet),-9e15,9e15)});
 const goals=(b.goals||[]).filter(g=>String(g.currency||currency).toUpperCase()===currency&&Number(g.target_minor||0)>Number(g.saved_minor||0)).slice(0,3);
 return {empty:false,b,currency,exponent,start,monthlyNet,historyDays,points,success,goals};
}
function ring(pct){const color=pct===null?"#DCE5DF":pct>=70?"#16845A":pct>=40?"#D98A1B":"#D63A41",end=pct===null?color:pct>=70?"#2E9E6F":pct>=40?"#E8A43D":"#E45A60",r=39,c=2*Math.PI*r,off=pct===null?c:c*(1-pct/100);return '<svg viewBox="0 0 100 100" aria-label="'+(pct===null?"":number(pct)+"٪")+'"><defs><linearGradient id="ffProbGradient" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="'+color+'"/><stop offset="100%" stop-color="'+end+'"/></linearGradient></defs><circle cx="50" cy="50" r="'+r+'" fill="none" stroke="#E7EDE9" stroke-width="10"/>'+(pct===null?"":'<circle cx="50" cy="50" r="'+r+'" fill="none" stroke="url(#ffProbGradient)" stroke-width="10" stroke-linecap="round" stroke-dasharray="'+c+'" stroke-dashoffset="'+off+'" transform="rotate(-90 50 50)"/>')+'</svg>'}
function chart(points,currency,exponent,start){
 const W=360,H=230,L=18,R=18,T=34,B=36,vals=points.map(p=>p.value),min=Math.min(...vals),max=Math.max(...vals),span=Math.max(1,max-min),pad=span*.16,y=v=>T+(max+pad-v)/(span+2*pad)*(H-T-B),x=i=>W-R-(W-L-R)*i/(points.length-1),coords=points.map((p,i)=>[x(i),y(p.value)]),chosen=selected<0?points.length-1:Math.min(selected,points.length-1),pt=coords[chosen],lineColor=points[points.length-1].value>=start?"#2E9E6F":"#D94A4A",fillColor=lineColor;
 let path="M "+coords[0][0]+" "+coords[0][1];
 for(let i=0;i<coords.length-1;i++){const p0=coords[Math.max(0,i-1)],p1=coords[i],p2=coords[i+1],p3=coords[Math.min(coords.length-1,i+2)],c1x=p1[0]+(p2[0]-p0[0])/6,c1y=p1[1]+(p2[1]-p0[1])/6,c2x=p2[0]-(p3[0]-p1[0])/6,c2y=p2[1]-(p3[1]-p1[1])/6;path+=" C "+c1x+" "+c1y+" "+c2x+" "+c2y+" "+p2[0]+" "+p2[1]}
 const area=path+" L "+coords[coords.length-1][0]+" "+(H-B)+" L "+coords[0][0]+" "+(H-B)+" Z";
 const grid=[0,1,2].map(i=>{const yy=T+i*(H-T-B)/2;return '<line x1="'+L+'" x2="'+(W-R)+'" y1="'+yy+'" y2="'+yy+'" stroke="#E9EFEB" stroke-width="1"/>'}).join("");
 const labels=points.map((p,i)=>{if(range===12&&i%2!==0)return "";return '<text x="'+x(i)+'" y="'+(H-10)+'" text-anchor="middle" fill="#89958E" font-size="11">'+esc(monthName(p.date))+'</text>'}).join("");
 const markers=coords.map((p,i)=>'<circle cx="'+p[0]+'" cy="'+p[1]+'" r="5" fill="#fff" stroke="'+lineColor+'" stroke-width="2.5" data-point="'+i+'"/>').join("");
 const tooltipText=monthName(points[chosen].date)+" · "+shortAmount(points[chosen].value,currency,exponent),tooltipX=clamp(pt[0],94,W-94),tooltipY=pt[1]>82?pt[1]-58:pt[1]+12;
 const tooltip='<g class="ff-tooltip"><rect x="'+(tooltipX-88)+'" y="'+tooltipY+'" width="176" height="38" rx="12" fill="#fff" filter="url(#ffShadow)"/><text x="'+tooltipX+'" y="'+(tooltipY+24)+'" text-anchor="middle" textLength="160" lengthAdjust="spacingAndGlyphs" fill="#17251E" font-size="11" font-weight="700">'+esc(tooltipText)+'</text></g>';
 const selectedLine='<line x1="'+pt[0]+'" x2="'+pt[0]+'" y1="'+T+'" y2="'+(H-B)+'" stroke="'+lineColor+'" stroke-opacity=".22" stroke-width="1.5"/>';
 return '<svg class="ff-chart" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" role="img" aria-label="نمودار پیش‌بینی موجودی"><defs><linearGradient id="ffArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+fillColor+'" stop-opacity=".24"/><stop offset="100%" stop-color="'+fillColor+'" stop-opacity=".015"/></linearGradient><filter id="ffShadow" x="-25%" y="-25%" width="150%" height="160%"><feDropShadow dx="0" dy="3" stdDeviation="4" flood-opacity=".14"/></filter></defs>'+grid+'<path d="'+area+'" fill="url(#ffArea)"/>'+selectedLine+'<path d="'+path+'" fill="none" stroke="'+lineColor+'" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>'+markers+tooltip+labels+'</svg>';
}
function goalIconSvg(value){const paths={trophy:'<path d="M8 4h8v3a4 4 0 0 1-8 0V4ZM8 6H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4M12 11v5m-4 4h8m-6-4h4l2 4H8l2-4Z"/>',travel:'<path d="m3 11 18-7-7 18-3-8-8-3Z"/><path d="m11 14 5-5"/>',phone:'<rect x="6" y="2.5" width="12" height="19" rx="2.2"/><path d="M10 18.5h4"/>',home:'<path d="m3 11 9-8 9 8v9a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',car:'<path d="m5 11 1.5-4A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11M3 11h18v7H3zM6 18v2m12-2v2M6 14h2m8 0h2"/>',gift:'<rect x="3" y="10" width="18" height="11" rx="1.5"/><path d="M12 10v11M2 7h20v3H2zM12 7H7.5a2.5 2.5 0 1 1 2.5-2.5V7Zm0 0h4.5A2.5 2.5 0 1 0 14 4.5V7Z"/>',ring:'<circle cx="12" cy="14" r="6"/><path d="m9 8 3-4 3 4M9 8h6"/>',school:'<path d="m2 9 10-5 10 5-10 5L2 9Z"/><path d="M6 11v5c3 3 9 3 12 0v-5m4-2v7"/>',savings:'<path d="M5 9c1-3 4-5 7-5s6 2 7 5l2 3-2 2v4H5v-4l-2-2 2-3Z"/><path d="M9 4 8 2m7 2 1-2m-5 9h.01M14 12h.01M10 17v1"/>'};const key=String(value||"").toLowerCase(),path=paths[key]||paths.trophy;return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+path+'</svg>'}
function goalsHtml(data){if(!data.goals.length)return "";const net=data.monthlyNet;return '<section class="ff-goals"><h2>هدف‌های شما</h2><div class="ff-goal-card">'+data.goals.map(g=>{const remaining=Math.max(0,Number(g.target_minor||0)-Number(g.saved_minor||0)),months=net>0?Math.ceil(remaining/net):null,deadline=g.deadline?parseDate(g.deadline):null,reach=new Date();reach.setMonth(reach.getMonth()+Math.max(0,months||0));const late=deadline&&months!==null&&reach>deadline,status=net<=0?"با روند فعلی پس‌انداز ماهانه‌ای وجود ندارد":late?"با روند فعلی پس از مهلت می‌رسید":"حدود "+number(months||0)+" ماه دیگر می‌رسید";return '<div class="ff-goal-row"><span class="ff-goal-icon">'+goalIconSvg(g.icon||g.icon_key||g.icon_emoji||g.emoji)+'</span><div><b>'+esc(g.name||"هدف مالی")+'</b><small class="'+(net<=0?"muted":late?"amber":"green")+'">'+status+'</small></div></div>'}).join("")+'</div><button class="ff-all-goals" data-ff-action="goals">همهٔ هدف‌ها</button></section>'}
function titleRow(){return '<header class="ff-title-row" dir="ltr"><button type="button" class="ff-back" data-action="home" aria-label="بازگشت به خانه"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button><h1 dir="rtl">پیش‌بینی مالی</h1><button type="button" class="ff-help" data-ff-action="guide" aria-label="راهنما">؟</button></header>'}
function renderEmpty(){return '<main id="finance-accounts-view" class="finance-budget-page ff-root" dir="rtl">'+titleRow()+'<div class="finance-budget-content"><div class="ff-body"><div class="ff-ranges"><button data-ff-range="6" class="'+(range===6?"selected":"")+'">۶ ماه آینده</button><button data-ff-range="12" class="'+(range===12?"selected":"")+'">۱ سال آینده</button></div><section class="ff-empty"><span class="ff-empty-icon">↗</span><h2>برای پیش‌بینی، حداقل چند تراکنش لازم است</h2><button data-ff-action="quick">ثبت تراکنش</button></section></div></div></main>'}
function renderPage(){
 try{
  const d=compute();if(d.empty){pointsCache=[];return renderEmpty()}pointsCache=d.points;
  const labels='<div class="ff-ranges"><button data-ff-range="6" class="'+(range===6?"selected":"")+'">۶ ماه آینده</button><button data-ff-range="12" class="'+(range===12?"selected":"")+'">۱ سال آینده</button></div>';
  const chartHtml=chart(d.points,d.currency,d.exponent,d.start),idx=selected<0?d.points.length-1:Math.min(selected,d.points.length-1),p=d.points[idx],delta=p.value-d.start,deltaText=(delta>=0?"↑ +":"↓ −")+amount(Math.abs(delta),d.currency,d.exponent),last=d.points[d.points.length-1];
  const insight="با روند فعلی، موجودی شما تا پایان "+dateLabel(last.date)+" به "+amount(last.value,d.currency,d.exponent)+" می‌رسد.";
  const probability='<section class="ff-probability"><div class="ff-prob-copy"><h2>احتمال موفقیت</h2><p>بر اساس روند فعلی</p>'+(d.success===null?'<small class="ff-prob-empty">برای محاسبه، حداقل چهار هفته تراکنش لازم است.</small>':"")+'</div><div class="ff-prob-ring '+(d.success===null?"unknown":d.success>=70?"good":d.success>=40?"medium":"low")+'">'+ring(d.success)+'<b>'+(d.success===null?"–":number(d.success)+"٪")+'</b></div></section>';
  return '<main id="finance-accounts-view" class="finance-budget-page ff-root" dir="rtl">'+titleRow()+'<div class="finance-budget-content"><div class="ff-body">'+labels+'<section class="ff-chart-card">'+chartHtml+'</section>'+(d.historyDays<28?'<p class="ff-history-note">پیش‌بینی بر اساس فقط '+number(d.historyDays)+' روز داده است و دقت کمی دارد.</p>':"")+'<p class="ff-insight">'+esc(insight)+'</p><section class="ff-selected"><h2>موجودی پیش‌بینی‌شده در '+esc(dateLabel(p.date))+'</h2><strong>'+esc(amount(p.value,d.currency,d.exponent))+'</strong><small>'+esc(words(p.value,d.currency,d.exponent))+'</small><em class="'+(delta>=0?"green":"red")+'">'+esc(deltaText)+'</em></section>'+probability+goalsHtml(d)+'</div></div></main>';
 }catch(error){console.error("Homa forecast render fallback",error?.name||"Error");return '<main id="finance-accounts-view" class="finance-budget-page ff-root" dir="rtl">'+titleRow()+'<div class="finance-budget-content"><section class="ff-fallback"><p>بارگذاری پیش‌بینی مالی انجام نشد.</p></section></div></main>'}
}
function refresh(){const old=$("#finance-accounts-view"),scroll=old?.querySelector(".finance-budget-content")?.scrollTop||0;if(old){old.outerHTML=renderPage();const next=$("#finance-accounts-view");if(next?.querySelector(".finance-budget-content"))next.querySelector(".finance-budget-content").scrollTop=scroll}}
function selectAt(clientX,rect){if(!pointsCache.length||!rect?.width)return;const x=(clientX-rect.left)/rect.width*360;let best=0,dist=Infinity;pointsCache.forEach((p,i)=>{const px=360-18-(360-36)*i/(pointsCache.length-1),d=Math.abs(px-x);if(d<dist){dist=d;best=i}});if(selected!==best){selected=best;refresh()}}
document.addEventListener("click",event=>{const rangeBtn=event.target.closest("[data-ff-range]");if(rangeBtn){range=Number(rangeBtn.dataset.ffRange)===12?12:6;selected=-1;refresh();return}const action=event.target.closest("[data-ff-action]")?.dataset.ffAction;if(action==="guide"){const existing=$("#ff-guide-overlay");if(existing)existing.remove();else document.body.insertAdjacentHTML("beforeend",'<div id="ff-guide-overlay" class="ff-guide-overlay" data-ff-action="close-guide"><section class="ff-guide-modal"><button class="ff-guide-close" data-ff-action="close-guide">×</button><h2>راهنمای پیش‌بینی مالی</h2><p>این پیش‌بینی از تراکنش‌های واقعی غیرانتقالی شما محاسبه می‌شود:</p><ol><li>میانگین خالص ماهانه از ماه‌های کامل یا میانگین روزانهٔ داده‌های کوتاه محاسبه می‌شود.</li><li>نمودار موجودی هر ماه را نشان می‌دهد؛ با لمس یا کشیدن روی نمودار، نقطه و مبلغ انتخابی تغییر می‌کند.</li><li>در سابقهٔ کمتر از ۲۸ روز، پیش‌بینی محدود و با دقت پایین‌تری ارائه می‌شود.</li><li>احتمال موفقیت، سهم هفته‌های اخیر با ماندهٔ خالص غیرمنفی است؛ این عدد تخمین است، نه تضمین.</li></ol><button class="ff-guide-ai" data-ff-action="ai-guide">راهنمای هوش مصنوعی</button></section></div>');return}if(action==="close-guide"){event.preventDefault();$("#ff-guide-overlay")?.remove();return}if(action==="ai-guide"){api()?.openGuideAssistant?.();$("#ff-guide-overlay")?.remove();return}if(action==="quick"){api()?.quickAdd?.();return}if(action==="goals"){api()?.openGoals?.();return}});
document.addEventListener("pointerdown",event=>{const svg=event.target.closest(".ff-chart");if(!svg)return;dragState={pointerId:event.pointerId,rect:svg.getBoundingClientRect()};selectAt(event.clientX,dragState.rect)});
document.addEventListener("pointermove",event=>{if(dragState&&event.pointerId===dragState.pointerId)selectAt(event.clientX,dragState.rect)});
document.addEventListener("pointerup",event=>{if(dragState&&event.pointerId===dragState.pointerId){selectAt(event.clientX,dragState.rect);dragState=null}});
document.addEventListener("pointercancel",()=>{dragState=null});
window.HomaForecastFeature={renderPage,refresh};
})();