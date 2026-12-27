(()=>{
"use strict";
const api=()=>window.HomaBudgetBridge;
const KEYS=[["food","خوراکی",0],["transport","حمل و نقل",1],["entertainment","تفریح و سرگرمی",2],["shopping","خرید",3],["other","سایر",4]];
const esc=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
function renderForm(item){
 try{
  const b=api();if(!b)return null;
  const month=b.month(),saved=item&&typeof item==="object"?item:(b.read()[month.key]||null);
  const currency=b.currency(saved),exponent=b.exponent(saved),unit=b.unitLabel(currency),zeroMoney=String(b.money(0n,currency,exponent)),limits=saved?.category_limits||{};
  const monthLabel=b.monthLabel(month),monthParts=String(monthLabel).trim().split(/\s+/);if(monthParts.length>1&&/^[0-9۰-۹٠-٩]{3,}$/.test(monthParts[0]))monthParts.push(monthParts.shift());const orderedMonthLabel=monthParts.join(" ");
  const input=(name,value,required=false)=>'<span class="finance-goals-input-wrap"><input name="'+name+'" inputmode="decimal" autocomplete="off" '+(required?'required ':'')+'placeholder="'+b.number(0)+'" value="'+esc(value)+'" data-amount-currency="'+esc(currency)+'" data-amount-exponent="'+exponent+'"><i>'+esc(unit)+'</i></span>';
  const fields=KEYS.map(([key,label,index])=>'<label class="finance-budget-field"><span class="finance-budget-field-title"><i class="finance-budget-form-icon finance-budget-icon-'+key+'">'+b.icon(index)+'</i>'+'<span data-no-i18n="1">'+esc(b.text(label))+'</span>'+'</span>'+input(key,limits[key]&&String(limits[key])!=="0"?b.inputDisplay(String(limits[key]),exponent):"")+'<small class="finance-budget-amount-words" data-amount-words></small><small class="finance-budget-cap-warning" data-budget-cap-warning="'+key+'" aria-live="polite"></small></label>').join("");
  return '<div class="finance-sheet-backdrop" data-action="close-sheet"></div><section class="finance-sheet finance-goals-sheet finance-goals-form-sheet finance-budget-form-sheet" role="dialog" aria-modal="true" aria-labelledby="finance-budget-form-title"><div class="sheet-handle finance-budget-sheet-handle"></div><div class="sheet-heading finance-budget-sheet-heading"><div class="finance-budget-heading-copy"><div class="finance-budget-heading-title-row"><h3 id="finance-budget-form-title">'+esc(b.text(saved?"مدیریت بودجه":"ثبت بودجه ماهانه"))+'</h3><button type="button" class="sheet-x finance-budget-close" data-action="close-sheet" aria-label="'+esc(b.text("بستن"))+'">×</button></div><div class="finance-budget-month-guide-row"><small class="finance-budget-month-label" style="display:inline-flex;align-items:center;gap:5px"><span>'+esc(b.text("بودجهٔ"))+'</span><bdi dir="auto">'+esc(orderedMonthLabel)+'</bdi></small><button type="button" class="finance-budget-guide-pill" data-action="budget-guide">'+esc(b.text("راهنما"))+'</button></div></div></div><form class="finance-budget-form" data-budget-form data-month="'+esc(month.key)+'" data-currency="'+esc(currency)+'" data-exponent="'+exponent+'"><div class="finance-budget-form-scroll"><label class="finance-budget-field"><span class="finance-budget-field-title">'+esc(b.text("بودجه کل این ماه"))+'</span>'+input("total",saved?b.inputDisplay(String(saved.total_minor),exponent):"",true)+'<small class="finance-budget-amount-words" data-amount-words></small></label><h4 class="finance-budget-category-heading">'+esc(b.text("سقف دسته‌ها"))+' <em>'+esc(b.text("(اختیاری)"))+'</em></h4>'+fields+'<section class="finance-budget-live-summary is-hidden" data-budget-summary aria-live="polite"><p>'+esc(b.text("مجموع سقف دسته‌ها:"))+' <b data-budget-summary-total>'+esc(zeroMoney)+'</b></p><p>'+esc(b.text("باقی‌مانده از بودجهٔ کل:"))+' <b data-budget-summary-remaining>'+esc(zeroMoney)+'</b></p><small data-budget-summary-warning></small></section><p class="finance-budget-form-error" data-budget-error role="status"></p></div><div class="finance-goals-save-dock finance-budget-save-dock"><button type="button" class="finance-goals-save" data-action="budget-save" disabled>'+esc(b.text("ذخیره بودجه"))+'</button>'+(saved?'<button type="button" class="finance-budget-delete" data-action="budget-delete">'+esc(b.text("حذف بودجه"))+'</button>':"")+'</div></form></section>';
 }catch(error){console.error("Homa budget form render failed",error?.name||"Error");return null}
}
function validate(form){
 try{
  const b=api();if(!b||!form)return null;
  const currency=String(form.dataset.currency||b.currency(null)),exponent=Number(form.dataset.exponent||b.exponent(null)),total=b.parse(form.elements.total,currency,exponent),limits={};let sum=0n;
  for(const [key] of KEYS){const value=b.parse(form.elements[key],currency,exponent);limits[key]=value===null?"0":String(value);if(value!==null)sum+=value}
  const valid=total!==null&&total>0n,over=total!==null&&sum>total,hasCap=KEYS.some(([key])=>String(form.elements[key]?.value||"").trim()!==""),displayTotal=total===null?0n:total,summary=form.querySelector("[data-budget-summary]");
  if(summary){
   const money=value=>{const formatted=String(b.money(value,currency,exponent)),label=String(b.unitLabel(currency)||"").trim();return label&&formatted.startsWith(label)?formatted.slice(label.length).trim()+" "+label:formatted};
   summary.classList.toggle("is-hidden",!hasCap);summary.classList.toggle("is-warning",over);
   const totalNode=summary.querySelector("[data-budget-summary-total]"),remainingNode=summary.querySelector("[data-budget-summary-remaining]"),warning=summary.querySelector("[data-budget-summary-warning]");
   if(totalNode)totalNode.textContent=money(sum);
   if(remainingNode)remainingNode.textContent=money(displayTotal-sum);
   if(warning)warning.textContent=over?b.text("مجموع سقف دسته‌ها از بودجهٔ کل بیشتر است"):"";
  }
  for(const [key] of KEYS){const cap=b.parse(form.elements[key],currency,exponent),node=form.querySelector('[data-budget-cap-warning="'+key+'"]');if(node)node.textContent=cap!==null&&total!==null&&cap>total?b.text("سقف این دسته از بودجهٔ کل بیشتر است"):""}
  const error=form.querySelector("[data-budget-error]");if(error)error.textContent=over?b.text("مجموع سقف دسته‌ها از بودجهٔ کل بیشتر است"):"";
  const button=form.querySelector('[data-action="budget-save"]');if(button){button.disabled=!valid;button.classList.toggle("is-ready",valid)}
  return {valid,total,limits,currency,exponent,sumCaps:sum,overCaps:over};
 }catch(error){console.error("Homa budget validation failed",error?.name||"Error");return null}
}
function submit(form){
 try{
  const b=api();if(!b||!form||form.dataset.submitting==="true")return false;
  const result=validate(form);if(!result||!result.valid){form.elements.total?.focus();return false}
  const month=b.month(),map=b.read();
  map[month.key]={month:month.key,calendar:month.calendar||"persian",total_minor:String(result.total),category_limits:result.limits,currency:result.currency,exponent:result.exponent,updated_at:Date.now()};
  if(!b.write(map)){const error=form.querySelector("[data-budget-error]");if(error)error.textContent=b.text("ذخیره‌سازی محلی ممکن نشد.");return false}
  form.dataset.submitting="true";b.afterSave();return true;
 }catch(error){console.error("Homa budget save failed",error?.name||"Error");const node=form?.querySelector("[data-budget-error]");if(node)node.textContent=b.text("ذخیره بودجه انجام نشد.");return false}
}
document.addEventListener("click",event=>{
 const button=event.target?.closest?.('[data-action="budget-guide"]');if(!button)return;
 try{event.preventDefault();event.stopImmediatePropagation();api()?.openGuidePopup?.();const overlay=document.querySelector('.finance-guide-modal-overlay[data-guide-kind="budget"]');if(overlay){document.body.append(overlay);overlay.style.position="fixed";overlay.style.zIndex="2147483000"}}catch(error){console.error("Homa budget guide failed",error?.name||"Error")}
},true);

function renderPage(){
 try{
  const b=api();if(!b)return null;
  const month=b.month(),budget=b.read()[month.key];
  if(!budget||!/^[0-9]+$/.test(String(budget.total_minor||""))||BigInt(budget.total_minor)<=0n)return null;
  const currency=b.currency(budget),exponent=b.exponent(budget),total=BigInt(budget.total_minor),data=b.monthData(budget,month);
  const toMinor=value=>{try{return BigInt(Math.max(0,Math.trunc(Number(value)||0)))}catch{return 0n}};
  const spent=toMinor(data.spent);
  const state=(used,cap)=>used*100n<cap*80n?"green":used*100n<cap*100n?"amber":"red";
  const percent=(used,cap)=>{const prefs=window.HomaRegional?.preferences||{};if(document.documentElement.lang==="fa"){if(cap<=0n)return b.number(0)+"٪";const tenths=used*1000n/cap,whole=tenths/10n,fraction=tenths%10n,decimal=window.HomaRegional?.decimalSeparator?.(prefs)||".";return b.number(whole)+(fraction?decimal+b.number(fraction):"")+"٪"}const ratio=cap>0n?Number(used)/Number(cap):0;try{return window.HomaRegional?.formatPercent?.(ratio,prefs,{maximumFractionDigits:1})||new Intl.NumberFormat(b.numberLocale(),{style:"percent",maximumFractionDigits:1}).format(ratio)}catch{return b.number(Math.round(ratio*100))+"%"}};
  const width=(used,cap)=>{if(cap<=0n||used<=0n)return 0;const basis=used*10000n/cap;return Number(basis>10000n?10000n:basis)/100};
  const ringState=state(spent,total),ringWidth=width(spent,total),ring=2*Math.PI*96,offset=ring*(1-ringWidth/100),percentText=percent(spent,total);
  const remaining=total>spent?total-spent:0n,overAmount=spent>total?spent-total:0n,unit=String(b.unitLabel(currency)||"").trim();
  const moneyNumber=value=>{let shown=String(b.money(value,currency,exponent)).trim();if(unit&&shown.startsWith(unit))shown=shown.slice(unit.length).trim();else if(unit&&shown.endsWith(unit))shown=shown.slice(0,-unit.length).trim();return shown};
  const words=value=>b.amountWords(value,currency,exponent,unit==="تومان"?"toman":undefined);
  const limits=budget.category_limits&&typeof budget.category_limits==="object"?budget.category_limits:{},keys=["food","transport","entertainment","shopping","other"];
  const categoryData=(data.categories||[]).map((category,index)=>({category,index,used:toMinor(data.categoryAmounts?.[index])}));
  const hasCategoryCaps=keys.some(key=>{try{return BigInt(limits[key]||0)>0n}catch{return false}});
  const icon=index=>b.icon(Number.isInteger(index)&&index>=0&&index<5?index:4);
  const categoryRows=hasCategoryCaps
   ?categoryData.map(row=>({...row,cap:(()=>{try{return BigInt(limits[keys[row.index]]||0)}catch{return 0n}})()})).filter(row=>row.cap>0n).sort((a,c)=>{const left=a.used*c.cap,right=c.used*a.cap;return left>right?-1:left<right?1:0}).map(row=>{
     const color=state(row.used,row.cap),rowPercent=percent(row.used,row.cap),rowWidth=width(row.used,row.cap);
     return '<article class="finance-budget-category-row is-capped"><span class="finance-budget-category-icon">'+icon(row.index)+'</span><div class="finance-budget-category-copy"><b data-no-i18n="1">'+esc(row.category.name||b.text(KEYS[row.index]?.[1]||"سایر"))+'</b><i class="finance-budget-category-progress"><em class="is-'+color+'" style="width:'+rowWidth.toFixed(2)+'%"></em></i></div><div class="finance-budget-category-stats"><strong class="is-'+color+'">'+rowPercent+'</strong><small><bdi dir="ltr">'+moneyNumber(row.used)+' / '+moneyNumber(row.cap)+'</bdi></small></div></article>'
    }).join("")
   :"";
  const expenseRows=categoryData.filter(row=>row.used>0n).sort((a,c)=>a.used>c.used?-1:a.used<c.used?1:0);
  const uncappedRows=expenseRows.slice(0,6).map(row=>{
    return '<article class="finance-budget-category-row is-expense"><span class="finance-budget-category-icon">'+icon(row.index)+'</span><div class="finance-budget-expense-name"><b data-no-i18n="1">'+esc(row.category.name||b.text(KEYS[row.index]?.[1]||"سایر"))+'</b></div><div class="finance-budget-expense-stats"><strong><bdi dir="ltr">'+moneyNumber(row.used)+'</bdi><span>'+esc(unit)+'</span></strong><small>'+esc(words(row.used))+'</small></div></article>'
  }).join("");
  const moreCount=Math.max(0,expenseRows.length-6);
  const categorySection=hasCategoryCaps
   ?'<section class="finance-budget-category-section"><h2>'+esc(b.text("سقف دسته‌ها"))+'</h2><div class="finance-budget-categories">'+categoryRows+'</div></section>'
   :spent>0n
    ?'<section class="finance-budget-category-section"><h2>'+esc(b.text("هزینه‌های این ماه بر اساس دسته"))+'</h2><div class="finance-budget-categories">'+uncappedRows+(moreCount?'<p class="finance-budget-more-categories">و '+b.number(moreCount)+' دستهٔ دیگر</p>':"")+'</div></section>'
    :'<p class="finance-budget-no-expenses">'+esc(b.text("هنوز هزینه‌ای در این ماه ثبت نشده"))+'</p>';
  const categoryHint=hasCategoryCaps?"":'<button type="button" class="finance-budget-no-caps" data-action="budget-manage">'+esc(b.text("برای هر دسته می‌توانید سقف جدا تعیین کنید."))+'</button>';
  const header='<header class="homa-accounts-header finance-budget-header"><div class="homa-accounts-heading"><h1>'+esc(b.text("بودجه‌بندی"))+'</h1><button type="button" class="finance-budget-result-guide" data-action="budget-guide">'+esc(b.text("راهنما"))+'</button></div><button type="button" class="homa-accounts-back finance-budget-back" data-action="home" aria-label="'+esc(b.text("بازگشت به خانه"))+'"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M15 18 9 12 15 6"/></svg></button></header>';
  const amountLine='<strong class="finance-budget-amount-isolate"><bdi dir="ltr">'+moneyNumber(spent)+'</bdi><span>'+esc(b.text("از"))+'</span><bdi dir="ltr">'+moneyNumber(total)+'</bdi><b>'+esc(unit)+'</b></strong>';
  const remainingLabel=spent>total?b.text("بیش از بودجه")+": "+moneyNumber(overAmount)+" "+unit:b.text("باقی‌مانده")+": "+moneyNumber(remaining)+" "+unit;
  return '<main id="finance-accounts-view" class="finance-budget-page" dir="rtl">'+header+'<div class="finance-budget-content"><section class="finance-budget-overview"><div class="finance-budget-ring"><svg viewBox="0 0 220 220" role="img" aria-label="'+percentText+' '+esc(b.text("از بودجهٔ ماهانه"))+'"><defs><linearGradient id="finance-budget-result-ring-gradient" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="'+(ringState==="green"?"#146B4B":ringState==="amber"?"#D98A1B":"#D63A41")+'"/><stop offset="100%" stop-color="'+(ringState==="green"?"#1FA672":ringState==="amber"?"#E8A43D":"#E45A60")+'"/></linearGradient></defs><circle cx="110" cy="110" r="96" fill="none" stroke="#E3EAE6" stroke-width="22"/>'+(ringWidth>0?'<circle class="finance-budget-ring-arc is-'+ringState+'" cx="110" cy="110" r="96" fill="none" stroke="url(#finance-budget-result-ring-gradient)" stroke-width="22" stroke-linecap="round" stroke-dasharray="'+ring.toFixed(2)+'" stroke-dashoffset="'+offset.toFixed(2)+'" transform="rotate(-90 110 110)"/>':"")+'</svg><div class="finance-budget-ring-center"><strong>'+percentText+'</strong><span>'+esc(b.text("از بودجهٔ ماهانه"))+'</span></div></div><small class="finance-budget-amount-caption">'+esc(b.text("مصرف‌شده از بودجهٔ کل"))+'</small><div class="finance-budget-amount-line">'+amountLine+'</div><div class="finance-budget-amount-words"><small>'+esc(b.text("مصرف‌شده"))+': '+esc(words(spent))+'</small><small>'+esc(b.text("بودجهٔ کل"))+': '+esc(words(total))+'</small></div><div class="finance-budget-progress is-'+ringState+'"><i><em style="width:'+ringWidth.toFixed(2)+'%"></em></i></div><div class="finance-budget-remaining-block"><p class="finance-budget-remaining-line '+ringState+'">'+esc(remainingLabel)+'</p><small>'+esc(words(overAmount>0n?overAmount:remaining))+'</small></div></section>'+categorySection+categoryHint+'<button type="button" class="finance-budget-manage" data-action="budget-manage">'+esc(b.text("مدیریت بودجه"))+'</button></div></main>';
 }catch(error){console.error("Homa budget result render failed",error?.name||"Error");return null}
}

window.HomaBudgetFeature={renderForm,validate,submit,renderPage};
})();