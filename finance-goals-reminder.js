(()=>{
"use strict";
const tx=source=>window.HomaI18nApply?.translate?.(source,document.documentElement.lang||"fa")||source;
const fetchBounded=async(url,options={})=>{const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);try{return await fetchBounded(url,{...options,signal:controller.signal})}finally{clearTimeout(timer)}};
const toast=message=>{try{const text=String(tx(String(message||""))||"");if(typeof window.HomaToast==="function"){window.HomaToast(text);return}let node=document.getElementById("homa-goals-toast");if(!node){node=document.createElement("div");node.id="homa-goals-toast";node.setAttribute("role","status");node.style.cssText="position:fixed;z-index:2147482000;bottom:calc(24px + env(safe-area-inset-bottom));left:16px;right:16px;max-width:520px;margin:auto;padding:12px 16px;border-radius:14px;background:#146b4b;color:#fff;text-align:center;font:600 13px/1.7 Vazirmatn,Tahoma,sans-serif";document.body.appendChild(node)}node.textContent=text;clearTimeout(node._homaTimer);node._homaTimer=setTimeout(()=>node.remove(),2400)}catch{}};
const zone=()=>window.HomaRegional?.preferences?.timezone||window.HomaRegional?.preferences?.time_zone||Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC";
const persian=()=>activeCalendar()==="persian";
const locale=()=>window.HomaRegional?.dateLocale?.(window.HomaRegional?.preferences||{},activeCalendar())||document.documentElement.lang||Intl.DateTimeFormat().resolvedOptions().locale||"en-US";
const localTime=()=>{try{const p=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:zone(),hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date()).map(x=>[x.type,x.value]));return String(p.hour).padStart(2,"0")+":"+String(p.minute).padStart(2,"0")}catch{return new Intl.DateTimeFormat("en-GB",{hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date())}};
const activeCalendar=()=>{const valid=["persian","islamic-umalqura","gregory"];let override="";try{override=localStorage.getItem("homa-finance-calendar-display")||""}catch{}if(valid.includes(override))return override;const regional=String(window.HomaRegional?.preferences?.calendar||"").toLowerCase(),country=String(window.HomaRegional?.preferences?.country||"").toUpperCase();if(!regional){if(country==="IR"||country==="AF")return "persian";if(country==="SA")return "islamic-umalqura";return "gregory"}return valid.includes(regional)?regional:"gregory"};
const localDayOfMonth=()=>{try{const c=activeCalendar(),l=c==="persian"?"fa-IR-u-ca-persian":c==="islamic-umalqura"?"ar-SA-u-ca-islamic-umalqura":"en-US-u-ca-gregory";return Number(new Intl.DateTimeFormat(l,{timeZone:zone(),day:"numeric"}).format(new Date()))||1}catch{return new Date().getDate()}};
const localWeekday=()=>{try{return ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].indexOf(new Intl.DateTimeFormat("en-US",{timeZone:zone(),weekday:"short"}).format(new Date()))}catch{return new Date().getDay()}};
const digits=n=>window.HomaRegional?.formatNumber?.(Number(n)||0,window.HomaRegional?.preferences||{},{minimumIntegerDigits:2,useGrouping:false})||new Intl.NumberFormat(locale(),{minimumIntegerDigits:2,useGrouping:false}).format(Number(n)||0);
const canonicalTime=value=>{const raw=String(value??localTime()).replace(/[۰-۹٠-٩]/g,c=>String("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩".indexOf(c)%10));const m=raw.match(/^(\d{1,2}):(\d{1,2})$/);if(!m)return localTime();return String(Math.max(0,Math.min(23,Number(m[1])))).padStart(2,"0")+":"+String(Math.max(0,Math.min(59,Number(m[2])))).padStart(2,"0")};
const timeMarkup=value=>{const [hour,minute]=canonicalTime(value).split(":");return '<span class="hgr-time-digits"><span>'+digits(hour)+'</span><i>:</i><span>'+digits(minute)+'</span></span>'};
const fmt=(d,o)=>({format:value=>window.HomaRegional?.formatDate?.(value,{...(window.HomaRegional?.preferences||{}),calendar:activeCalendar(),timezone:zone()},o)||new Intl.DateTimeFormat(locale(),{timeZone:zone(),...o}).format(value)});
const parts=d=>Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:zone(),year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(d).map(p=>[p.type,p.value]));
const iso=p=>p.year+"-"+p.month+"-"+p.day;
const normalize=r=>{r=r&&typeof r==="object"?r:{};const f=["daily","weekly","monthly","once"].includes(r.frequency)?r.frequency:"weekly",d=String(r.date||r.onceDate||""),w=Array.isArray(r.weekdays)?r.weekdays.map(Number).filter(n=>n>=0&&n<=6):[Number(r.weekday??localWeekday())];return {enabled:!!r.enabled,frequency:f,time:canonicalTime(r.time??localTime()),weekdays:w.length?[...new Set(w)]: [localWeekday()],monthDay:Math.max(1,Math.min(31,Number(r.monthDay)||localDayOfMonth())),lastDay:!!r.lastDay,date:/^\d{4}-\d{2}-\d{2}$/.test(d)?d:"",message:String(r.message||"").slice(0,80),calendarEventId:r.calendarEventId||null,channels:{app:true,calendar:r.channels?.calendar!==false&&r.calendarEnabled!==false,push:false},lastDismissedOccurrence:r.lastDismissedOccurrence||"",lastDoneOccurrence:r.lastDoneOccurrence||"",lastDoneDate:r.lastDoneDate||"",snoozedUntil:r.snoozedUntil||null}};
const dayOf=d=>new Date(d+"T12:00:00Z").getUTCDay();
const lastDay=d=>{const x=new Date(d+"T12:00:00Z"),y=new Date(x);y.setUTCDate(y.getUTCDate()+1);return fmt(x,{month:"numeric",year:"numeric"}).format(x)!==fmt(y,{month:"numeric",year:"numeric"}).format(y)};
const matches=(r,d)=>{if(r.frequency==="daily")return true;if(r.frequency==="weekly")return r.weekdays.includes(dayOf(d));if(r.frequency==="once")return r.date===d;if(r.frequency==="monthly"){const n=Number(new Intl.DateTimeFormat("en-US-u-ca-"+(persian()?"persian":"gregory"),{timeZone:zone(),day:"numeric"}).format(new Date(d+"T12:00:00Z")));return r.lastDay?lastDay(d):n===r.monthDay||(lastDay(d)&&n<r.monthDay)}return false};
const next=g=>{const r=normalize(g?.reminder),deadline=String(g?.deadline||"");if(!deadline||!/^\d{4}-\d{2}-\d{2}$/.test(deadline)||!r.enabled)return null;const now=parts(new Date()),today=iso(now),time=String(now.hour).padStart(2,"0")+":"+String(now.minute).padStart(2,"0");if(today>deadline||(()=>{try{return BigInt(g?.target_minor||0)<=BigInt(g?.saved_minor||0)}catch{return false}})())return null;for(let i=0;i<=3660;i++){const d=new Date(Date.UTC(Number(today.slice(0,4)),Number(today.slice(5,7))-1,Number(today.slice(8,10))+i,12)),date=iso(parts(d));if(date>deadline)break;if(matches(r,date)&&(date!==today||r.time>time))return {date,time:r.time}}return null};
const due=g=>{const r=normalize(g?.reminder),now=parts(new Date()),today=iso(now),time=now.hour+":"+now.minute;if(!r.enabled||(g?.deadline&&today>g.deadline)||r.lastDoneDate===today||!matches(r,today)||r.time>time)return "";if(r.snoozedUntil&&Number(r.snoozedUntil)>Date.now())return "";const stamp=today+"T"+r.time;return r.lastDismissedOccurrence===stamp||r.lastDoneOccurrence===stamp?"":stamp};
const summary=g=>{const n=next(g);if(!n)return "";const d=new Date(n.date+"T12:00:00Z"),label=fmt(d,{weekday:"long",day:"numeric",month:"long"}).format(d),t=canonicalTime(n.time).split(":");return tx("یادآوری بعدی:")+" "+label+" "+tx("ساعت")+" "+digits(t[0])+":"+digits(t[1])};
const safe=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const render=g=>{try{const r=normalize(g?.reminder),days=[[6,tx("شنبه")],[0,tx("یکشنبه")],[1,tx("دوشنبه")],[2,tx("سه‌شنبه")],[3,tx("چهارشنبه")],[4,tx("پنجشنبه")],[5,tx("جمعه")]],segments=[["daily",tx("هر روز")],["weekly",tx("هر هفته")],["monthly",tx("هر ماه")],["once",tx("یک‌بار")]].map(([v,t])=>'<label><input type="radio" name="reminderFrequency" value="'+v+'" '+(r.frequency===v?"checked":"")+'><span>'+t+'</span></label>').join(""),weekdays=days.map(([v,n])=>'<label class="hgr-day" aria-label="'+n+'"><input type="checkbox" name="reminderWeekdays" value="'+v+'" '+(r.weekdays.includes(v)?"checked":"")+'><span>'+n+'</span></label>').join(""),dateLabel=r.date?fmt(new Date(r.date+"T12:00:00Z"),{day:"numeric",month:"long",year:"numeric"}).format(new Date(r.date+"T12:00:00Z")):tx("انتخاب تاریخ");return '<section class="finance-goals-reminder-card hgr-card"><div class="rem-head"><div class="rem-text"><h4 class="rem-title">'+tx("یادآوری این هدف")+'</h4></div><label class="rem-switch"><input type="checkbox" name="reminderEnabled" role="switch" '+(r.enabled?"checked":"")+'></label></div><div class="hgr-options" '+(r.enabled?"":"hidden")+'><div class="hgr-segments">'+segments+'</div><div class="hgr-weekdays" data-hgr-weekdays '+(r.frequency==="weekly"?"":"hidden")+'>'+weekdays+'</div><div class="hgr-monthly" data-hgr-monthly '+(r.frequency==="monthly"?"":"hidden")+'><strong>'+tx("روز یادآوری در هر ماه")+'</strong><div class="hgr-stepper"><button type="button" data-hgr-step="-1">−</button><output data-hgr-month-value>'+digits(r.monthDay)+'</output><button type="button" data-hgr-step="1">+</button></div><label class="hgr-last-day"><input type="checkbox" name="reminderLastDay" '+(r.lastDay?"checked":"")+'><span>'+tx("آخرین روز ماه")+'</span></label><input type="hidden" name="reminderMonthDay" value="'+r.monthDay+'"></div><div class="hgr-once" data-hgr-once '+(r.frequency==="once"?"":"hidden")+'><strong>'+tx("تاریخ یادآوری")+'</strong><span class="finance-goals-date-wrap hgr-date"><input id="hgr-reminder-date" name="reminderDate" type="date" value="'+r.date+'"><button type="button" class="finance-transfer-date-display hgr-date-display" data-date-picker-for="hgr-reminder-date"><span data-date-display-primary>'+safe(dateLabel)+'</span><span class="finance-date-button-subline" data-date-display-secondary>'+(r.date?(window.HomaI18n?.t?.("settingsDialogs.calendarGregorian",document.documentElement.lang||"fa")||"میلادی")+": "+r.date:"")+'</span><span aria-hidden="true">‹</span></button></span></div><div class="hgr-time"><strong>'+tx("ساعت یادآوری")+'</strong><input type="hidden" name="reminderTime" value="'+r.time+'"><button type="button" data-goal-reminder-time-open>'+timeMarkup(r.time)+'</button></div><label class="hgr-message"><strong>'+tx("پیام دلخواه (اختیاری)")+'</strong><input name="reminderMessage" maxlength="80" value="'+safe(r.message)+'" placeholder="'+tx("متن یادآوری")+'"></label><p class="hgr-summary" data-hgr-summary '+(summary({...g,reminder:r})?'':'hidden')+'>'+summary({...g,reminder:r})+'</p></div></section>'}catch(error){throw error}};
const serialize=(form,old)=>{const r=normalize(old?.reminder),f=String(form.elements.reminderFrequency?.value||r.frequency),selected=[...form.querySelectorAll('[name="reminderWeekdays"]:checked')].map(x=>Number(x.value));return {...r,enabled:!!form.elements.reminderEnabled?.checked,frequency:["daily","weekly","monthly","once"].includes(f)?f:r.frequency,time:canonicalTime(form.elements.reminderTime?.value||r.time),weekdays:selected.length?selected:r.weekdays,monthDay:Math.max(1,Math.min(31,Number(form.elements.reminderMonthDay?.value||r.monthDay))),lastDay:!!form.elements.reminderLastDay?.checked,date:f==="once"?String(form.elements.reminderDate?.value||""):"",message:String(form.elements.reminderMessage?.value||"").trim().slice(0,80),calendarEventId:r.calendarEventId,channels:{app:true,calendar:form.elements.reminderCalendarEnabled?!!form.elements.reminderCalendarEnabled.checked:!!r.channels.calendar,push:false}}};
document.addEventListener("change",e=>{const f=e.target.closest?.("[data-goal-form]");if(!f||!f.querySelector(".hgr-card"))return;try{const root=f.querySelector(".hgr-card"),freq=f.elements.reminderFrequency?.value,enabled=!!f.elements.reminderEnabled?.checked;if(e.target.name==="reminderWeekdays"&&!f.querySelector('[name="reminderWeekdays"]:checked'))e.target.checked=true;root.querySelector(".hgr-options")?.toggleAttribute("hidden",!enabled);const show=(selector,on,display)=>{const el=root.querySelector(selector);if(!el)return;el.toggleAttribute("hidden",!on);el.style.setProperty("display",on?display:"none","important")};show("[data-hgr-weekdays]",enabled&&freq==="weekly","grid");show("[data-hgr-monthly]",enabled&&freq==="monthly","grid");show("[data-hgr-once]",enabled&&freq==="once","block");const s=root.querySelector("[data-hgr-summary]");if(s){const value=summary({deadline:f.elements.deadline?.value,reminder:serialize(f,{})});s.textContent=value;s.toggleAttribute("hidden",!value)}}catch(error){}});
document.addEventListener("click",e=>{const b=e.target.closest?.("[data-hgr-step]");if(!b)return;const f=b.closest("[data-goal-form]"),v=f?.elements.reminderMonthDay,o=f?.querySelector("[data-hgr-month-value]");if(v&&o){v.value=String(Math.max(1,Math.min(31,Number(v.value||1)+Number(b.dataset.hgrStep))));o.textContent=digits(v.value);const s=f.querySelector("[data-hgr-summary]");if(s)s.textContent=summary({deadline:f.elements.deadline?.value,reminder:serialize(f,{})})}});
document.addEventListener("input",e=>{const f=e.target.closest?.("[data-goal-form]");if(!f||!f.querySelector(".hgr-card"))return;try{const s=f.querySelector("[data-hgr-summary]");if(s){const value=summary({deadline:f.elements.deadline?.value,reminder:serialize(f,{})});s.textContent=value;s.toggleAttribute("hidden",!value)}}catch(error){const s=f.querySelector("[data-hgr-summary]");if(s)s.hidden=true}});
window.HomaGoalsReminder={normalize,render,serialize,occurrence:due,nextOccurrence:next};

const openTimePicker=form=>{
 let overlay=null;
 try{
  const input=form?.elements?.reminderTime;if(!input)return;
  form.closest(".finance-goals-form-sheet")?.querySelector(".hgr-time-overlay")?.remove();
  const current=canonicalTime(input.value||localTime()),parts=current.split(":");
  let hour=Number(parts[0]),minute=Number(parts[1]);
  if(!Number.isInteger(hour)||hour<0||hour>23)hour=Number(localTime().slice(0,2));
  if(!Number.isInteger(minute)||minute<0||minute>59)minute=Number(localTime().slice(3,5));
  const sheet=form.closest(".finance-goals-form-sheet");if(!sheet)return;
  overlay=document.createElement("div");overlay.className="hgr-time-overlay";
  const fa=n=>window.HomaRegional?.formatNumber?.(Number(n),window.HomaRegional?.preferences||{},{minimumIntegerDigits:2,maximumFractionDigits:0,useGrouping:false})??new Intl.NumberFormat(locale(),{minimumIntegerDigits:2,maximumFractionDigits:0,useGrouping:false}).format(Number(n));
  overlay.innerHTML='<div class="hgr-time-backdrop" data-hgr-time-cancel></div><section class="hgr-time-sheet" role="dialog" aria-modal="true" aria-label="'+tx("ساعت یادآوری")+'"><div class="hgr-time-handle"></div><h3>'+tx("ساعت یادآوری")+'</h3><div class="hgr-time-preview" aria-live="polite">'+timeMarkup(String(hour).padStart(2,"0")+":"+String(minute).padStart(2,"0"))+'</div><div class="hgr-time-wheels"><div class="hgr-time-column"><strong>'+tx("ساعت")+'</strong><div class="hgr-time-wheel" data-hgr-wheel="hour"><div class="hgr-time-wheel-list"></div></div></div><b>:</b><div class="hgr-time-column"><strong>'+tx("دقیقه")+'</strong><div class="hgr-time-wheel" data-hgr-wheel="minute"><div class="hgr-time-wheel-list"></div></div></div></div><div class="hgr-time-quick">'+[["صبح","08:00"],["ظهر","12:00"],["عصر","18:00"],["شب","21:00"]].map(([label,t])=>'<button type="button" data-hgr-quick="'+t+'"><span>'+tx(label)+'</span><b>'+timeMarkup(t)+'</b></button>').join("")+'</div><div class="hgr-time-actions"><button type="button" data-hgr-time-cancel>'+tx("لغو")+'</button><button type="button" data-hgr-time-confirm>'+tx("تأیید")+'</button></div></section>';
  sheet.appendChild(overlay);try{window.HomaI18nApply?.translateRendered?.(overlay)}catch{}document.body.classList.add("hgr-time-picker-open");
  const close=()=>{overlay.remove();document.body.classList.remove("hgr-time-picker-open")};
  const itemHeight=44,wheelHeight=176,spacerHeight=(wheelHeight-itemHeight)/2;
  const hours=Array.from({length:24},(_,i)=>i),minutes=Array.from({length:60},(_,i)=>i);
  const hourList=overlay.querySelector('[data-hgr-wheel="hour"] .hgr-time-wheel-list'),minuteList=overlay.querySelector('[data-hgr-wheel="minute"] .hgr-time-wheel-list');
  const fill=(list,values,selected)=>{list.innerHTML='<div class="hgr-time-wheel-spacer" aria-hidden="true"></div><div class="hgr-time-wheel-items">'+values.map(v=>'<button type="button" data-hgr-wheel-value="'+v+'" class="'+(v===selected?"is-selected":"")+'">'+fa(v)+'</button>').join("")+'</div><div class="hgr-time-wheel-spacer" aria-hidden="true"></div>';list.querySelectorAll(".hgr-time-wheel-spacer").forEach(s=>s.style.height=spacerHeight+"px")};
  fill(hourList,hours,hour);fill(minuteList,minutes,minute);
  const updatePreview=()=>{const preview=overlay.querySelector(".hgr-time-preview");if(preview)preview.innerHTML=timeMarkup(String(hour).padStart(2,"0")+":"+String(minute).padStart(2,"0"))};
  const mark=(list,selected)=>list.querySelectorAll("[data-hgr-wheel-value]").forEach(b=>b.classList.toggle("is-selected",Number(b.dataset.hgrWheelValue)===selected));
  const center=(list,index,behavior="auto")=>list.scrollTo({top:index*itemHeight,behavior});
  const read=(list,unit)=>{const max=unit==="hour"?23:59,value=Math.max(0,Math.min(max,Math.round(list.scrollTop/itemHeight)));if(unit==="hour")hour=value;else minute=value;mark(list,value);updatePreview()};
  let hf=0,mf=0;
  hourList.addEventListener("scroll",()=>{cancelAnimationFrame(hf);hf=requestAnimationFrame(()=>read(hourList,"hour"))},{passive:true});
  minuteList.addEventListener("scroll",()=>{cancelAnimationFrame(mf);mf=requestAnimationFrame(()=>read(minuteList,"minute"))},{passive:true});
  const set=(h,m)=>{hour=Math.max(0,Math.min(23,h));minute=Math.max(0,Math.min(59,m));center(hourList,hour);center(minuteList,minute);mark(hourList,hour);mark(minuteList,minute);updatePreview()};
  requestAnimationFrame(()=>{center(hourList,hour);center(minuteList,minute);updatePreview()});
  overlay.addEventListener("click",event=>{
   const option=event.target.closest("[data-hgr-wheel-value]");if(option){const list=option.closest(".hgr-time-wheel-list"),unit=list===hourList?"hour":"minute",value=Number(option.dataset.hgrWheelValue);if(unit==="hour")hour=value;else minute=value;mark(list,value);updatePreview();center(list,value,"smooth");return}
   const quick=event.target.closest("[data-hgr-quick]");if(quick){const v=quick.dataset.hgrQuick.split(":").map(Number);set(v[0],v[1]);return}
   if(event.target.closest("[data-hgr-time-confirm]")){const exact=String(hour).padStart(2,"0")+":"+String(minute).padStart(2,"0");input.value=exact;input.dispatchEvent(new Event("change",{bubbles:true}));const button=form.querySelector("[data-goal-reminder-time-open]");if(button)button.innerHTML=timeMarkup(exact);close();return}
   if(event.target.closest("[data-hgr-time-cancel]"))close();
  });
 }catch(error){overlay?.remove();document.body.classList.remove("hgr-time-picker-open");throw error}
};

window.HomaGoalsReminder.openTimePicker=openTimePicker;

const calendarStatus=async()=>{try{const r=await fetchBounded("/api/calendar/status",{credentials:"include",cache:"no-store"}),j=await r.json();return r.ok&&!!j.connected}catch{return false}};
const calendarBody=g=>{const r=normalize(g?.reminder),n=next(g);if(!n||!r.enabled)return null;const suggested=window.HomaFinanceGoalsBridge?.suggested?.(g),money=suggested?window.HomaFinanceGoalsBridge?.money?.(suggested,g):"",description=[r.message,money?tx("پیشنهاد پس‌انداز:")+" "+money:""].filter(Boolean).join("\n");return {title:tx("هدف:")+" "+String(g.name||tx("هدف مالی")),description,date:n.date,time:r.time,frequency:r.frequency,weekdays:r.weekdays,monthDay:r.monthDay,lastDay:r.lastDay,deadline:g.deadline||""}};
const saveGoal=g=>{const store=window.HomaFinanceGoalsBridge;if(!store)return false;const list=store.read(),i=list.findIndex(x=>String(x.id)===String(g.id));if(i<0)return false;list[i]=g;return store.write(list)};
const deleteCalendarEvent=async id=>{if(!id)return true;try{const r=await fetchBounded("/api/calendar/events/"+encodeURIComponent(id),{method:"DELETE",credentials:"include",headers:{"content-type":"application/json"}});const ok=r.ok||r.status===404||r.status===410;if(!ok)toast(tx("ثبت در Google Calendar انجام نشد"));return ok}catch{toast(tx("ثبت در Google Calendar انجام نشد"));return false}};
const signature=g=>{const r=normalize(g?.reminder);return JSON.stringify([g?.name,g?.deadline,r.enabled,r.frequency,r.time,r.weekdays,r.monthDay,r.lastDay,r.date,r.message])};
const syncCalendarGoal=async(g,old)=>{
 try{
  const previousId=old?.reminder?.calendarEventId||g?.reminder?.calendarEventId||null,r=normalize(g?.reminder),completed=(()=>{try{return BigInt(g?.target_minor||0)<=BigInt(g?.saved_minor||0)}catch{return false}})();
  if(!r.enabled||completed||!r.channels.calendar){if(previousId){const removed=await deleteCalendarEvent(previousId);if(removed){g.reminder={...r,calendarEventId:null};saveGoal(g)}}return}
  if(!await calendarStatus())return;
  if(previousId&&signature(g)===signature(old))return;
  const body=calendarBody(g);if(!body)return;
  const response=await fetchBounded("/api/calendar/events",{method:"POST",credentials:"include",headers:{"content-type":"application/json"},body:JSON.stringify(body)}),result=await response.json().catch(()=>({}));
  if(!response.ok||!result.eventId){toast(tx("ثبت در Google Calendar انجام نشد"));return}
  g.reminder={...r,calendarEventId:result.eventId,channels:{...r.channels,calendar:true}};
  saveGoal(g);
  if(previousId&&previousId!==result.eventId)await deleteCalendarEvent(previousId);
 }catch{toast(tx("ثبت در Google Calendar انجام نشد"))}
};
const resumeCalendarPending=async pending=>{
 if(!pending)return;
 if(!pending.body){await fetchBounded("/api/calendar/events",{method:"POST",credentials:"include",headers:{"content-type":"application/json"},body:JSON.stringify(pending)}).then(async r=>{if(!r.ok)throw Error("calendar post failed")});return}
 const response=await fetchBounded("/api/calendar/events",{method:"POST",credentials:"include",headers:{"content-type":"application/json"},body:JSON.stringify(pending.body)}),result=await response.json().catch(()=>({}));
 if(!response.ok||!result.eventId)throw Error("calendar post failed");
 const store=window.HomaFinanceGoalsBridge;if(store&&pending.goalId){const list=store.read(),g=list.find(x=>String(x.id)===String(pending.goalId));if(g){g.reminder=normalize(g.reminder);g.reminder.calendarEventId=result.eventId;g.reminder.channels.calendar=true;store.write(list)}}
};
const connectForGoal=async(form,g)=>{
 if(form){window.HomaLastSavedGoal=null;const save=form.querySelector("[data-action=goal-save]");save?.click();g=window.HomaLastSavedGoal;if(!g)return}
 if(!g)return;
 g.reminder=normalize(g.reminder);g.reminder.channels.calendar=true;saveGoal(g);
 const body=calendarBody(g);if(!body){toast(tx("ابتدا یادآوری را روشن و زمان آن را تنظیم کنید."));return}
 try{sessionStorage.setItem("homa-calendar-pending-event",JSON.stringify({goalId:g.id,body}))}catch{}
 location.href="/api/calendar/connect?return="+encodeURIComponent(location.pathname+location.search);
};
const mountCalendarUI=form=>{
 const card=form.querySelector(".hgr-card");if(!card||card.querySelector("[data-hgr-calendar]"))return;
 const area=document.createElement("div");area.className="hgr-calendar";area.dataset.hgrCalendar="";
 area.innerHTML='<button type="button" class="hgr-calendar-connect" data-hgr-connect><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg><span>'+tx("افزودن به Google Calendar")+'</span><small>'+tx("اختیاری")+'</small></button>';
 card.appendChild(area);
 const connected=async()=>{
  const ok=await calendarStatus();if(!area.isConnected)return;
  if(ok){const goal=window.HomaFinanceGoalsBridge?.read?.().find(x=>String(x.id)===String(form.dataset.goalId)),r=normalize(goal?.reminder),draft=window.HomaGoalsReminder.serialize(form,goal||{}),checked=form.elements.reminderCalendarEnabled?form.elements.reminderCalendarEnabled.checked:(r.channels.calendar!==false);
   area.innerHTML='<div class="hgr-calendar-connected">✓ '+tx("متصل به Google Calendar")+'</div><label class="hgr-calendar-check"><input type="checkbox" name="reminderCalendarEnabled" '+(checked?"checked":"")+'><span>'+tx("ثبت این یادآوری در Google Calendar")+'</span></label>';
  }else area.innerHTML='<button type="button" class="hgr-calendar-connect" data-hgr-connect><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg><span>'+tx("افزودن به Google Calendar")+'</span><small>'+tx("اختیاری")+'</small></button>';
  try{window.HomaI18nApply?.translateRendered?.(area)}catch{}
 };
 connected();
};
window.HomaGoalsReminder.mount=mountCalendarUI;
document.addEventListener("click",event=>{
 const connect=event.target.closest?.("[data-hgr-connect]"),detail=event.target.closest?.('[data-action="goal-calendar"]');
 if(!connect&&!detail)return;
 event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();
 const form=connect?.closest("[data-goal-form]")||null;
 const id=detail?.dataset.id||form?.dataset.goalId||"";
 const goal=form?null:window.HomaFinanceGoalsBridge?.read?.().find(x=>String(x.id)===String(id));
 void connectForGoal(form,goal);
},true);

window.HomaGoalsReminder.syncCalendarGoal=syncCalendarGoal;
window.HomaGoalsReminder.deleteCalendarEvent=deleteCalendarEvent;
window.HomaGoalsReminder.resumeCalendarPending=resumeCalendarPending;
})();