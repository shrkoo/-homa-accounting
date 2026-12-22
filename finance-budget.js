(()=>{
"use strict";
const api=()=>window.HomaBudgetBridge;
const KEYS=[["food","خوراکی",0],["transport","حمل و نقل",1],["entertainment","تفریح و سرگرمی",2],["shopping","خرید",3],["other","سایر",4]];
const esc=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
function renderForm(item){
 try{
  const b=api();if(!b)return null;
  const month=b.month(),saved=item&&typeof item==="object"?item:(b.read()[month.key]||null);
  const currency=b.currency(saved),exponent=b.exponent(saved),unit=b.unitLabel(currency),limits=saved?.category_limits||{};
  const monthLabel=b.monthLabel(month);
  const input=(name,value,required=false)=>'<span class="finance-goals-input-wrap"><input name="'+name+'" inputmode="decimal" autocomplete="off" '+(required?'required ':'')+'placeholder="۰" value="'+esc(value)+'" data-amount-currency="'+esc(currency)+'" data-amount-exponent="'+exponent+'"><i>'+esc(unit)+'</i></span>';
  const fields=KEYS.map(([key,label,index])=>'<label class="finance-budget-field"><span class="finance-budget-field-title"><i class="finance-budget-form-icon finance-budget-icon-'+key+'">'+b.icon(index)+'</i>'+esc(b.text(label))+'</span>'+input(key,limits[key]&&String(limits[key])!=="0"?b.inputDisplay(String(limits[key]),exponent):"")+'<small class="finance-budget-amount-words" data-amount-words></small><small class="finance-budget-cap-warning" data-budget-cap-warning="'+key+'" aria-live="polite"></small></label>').join("");
  return '<div class="finance-sheet-backdrop" data-action="close-sheet"></div><section class="finance-sheet finance-goals-sheet finance-goals-form-sheet finance-budget-form-sheet" role="dialog" aria-modal="true" aria-labelledby="finance-budget-form-title"><div class="sheet-handle"></div><div class="sheet-heading finance-budget-sheet-heading"><div class="finance-budget-heading-copy"><h3 id="finance-budget-form-title">'+(saved?"مدیریت بودجه":"ثبت بودجه ماهانه")+'</h3><small class="finance-budget-month-label">بودجهٔ '+esc(monthLabel)+'</small><button type="button" class="finance-budget-guide-pill" data-action="budget-guide">راهنما</button></div><button type="button" class="sheet-x" data-action="close-sheet" aria-label="بستن">×</button></div><form class="finance-budget-form" data-budget-form data-month="'+esc(month.key)+'" data-currency="'+esc(currency)+'" data-exponent="'+exponent+'"><div class="finance-budget-form-scroll"><label class="finance-budget-field"><span class="finance-budget-field-title">بودجه کل این ماه</span>'+input("total",saved?b.inputDisplay(String(saved.total_minor),exponent):"",true)+'<small class="finance-budget-amount-words" data-amount-words></small></label><h4 class="finance-budget-category-heading">سقف دسته‌ها <em>(اختیاری)</em></h4>'+fields+'<section class="finance-budget-live-summary" data-budget-summary aria-live="polite"><p>مجموع سقف دسته‌ها: <b data-budget-summary-total>—</b></p><p>باقی‌مانده از بودجهٔ کل: <b data-budget-summary-remaining>—</b></p><small data-budget-summary-warning></small></section><p class="finance-budget-form-error" data-budget-error role="status"></p></div><div class="finance-goals-save-dock finance-budget-save-dock"><button type="button" class="finance-goals-save" data-action="budget-save" disabled>ذخیره بودجه</button>'+(saved?'<button type="button" class="finance-budget-delete" data-action="budget-delete">حذف بودجه</button>':"")+'</div></form></section>';
 }catch(error){console.error("Homa budget form render failed",error?.name||"Error");return null}
}
function validate(form){
 try{
  const b=api();if(!b||!form)return null;
  const currency=String(form.dataset.currency||b.currency(null)),exponent=Number(form.dataset.exponent||b.exponent(null)),total=b.parse(form.elements.total,currency,exponent),limits={};let sum=0n;
  for(const [key] of KEYS){const value=b.parse(form.elements[key],currency,exponent);limits[key]=value===null?"0":String(value);if(value!==null)sum+=value}
  const valid=total!==null&&total>0n,over=total!==null&&sum>total,summary=form.querySelector("[data-budget-summary]");
  if(summary){
   summary.classList.toggle("is-warning",over);
   const totalNode=summary.querySelector("[data-budget-summary-total]"),remainingNode=summary.querySelector("[data-budget-summary-remaining]"),warning=summary.querySelector("[data-budget-summary-warning]");
   if(totalNode)totalNode.textContent=b.money(sum,currency,exponent);
   if(remainingNode)remainingNode.textContent=total===null?"—":b.money(total-sum,currency,exponent);
   if(warning)warning.textContent=over?"مجموع سقف دسته‌ها از بودجهٔ کل بیشتر است":"";
  }
  for(const [key] of KEYS){const cap=b.parse(form.elements[key],currency,exponent),node=form.querySelector('[data-budget-cap-warning="'+key+'"]');if(node)node.textContent=cap!==null&&total!==null&&cap>total?"سقف این دسته از بودجهٔ کل بیشتر است":""}
  const error=form.querySelector("[data-budget-error]");if(error)error.textContent=over?"مجموع سقف دسته‌ها از بودجهٔ کل بیشتر است":"";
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
  if(!b.write(map)){const error=form.querySelector("[data-budget-error]");if(error)error.textContent="ذخیره‌سازی محلی ممکن نشد.";return false}
  form.dataset.submitting="true";b.afterSave();return true;
 }catch(error){console.error("Homa budget save failed",error?.name||"Error");const node=form?.querySelector("[data-budget-error]");if(node)node.textContent="ذخیره بودجه انجام نشد.";return false}
}
document.addEventListener("click",event=>{
 const button=event.target?.closest?.('[data-action="budget-guide"]');if(!button)return;
 try{event.preventDefault();event.stopImmediatePropagation();api()?.openGuidePopup?.()}catch(error){console.error("Homa budget guide failed",error?.name||"Error")}
},true);
window.HomaBudgetFeature={renderForm,validate,submit};
})();