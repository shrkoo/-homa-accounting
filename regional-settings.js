(function(global){
 "use strict";
 const allowedNumbering=new Set(["latn","arab","arabext"]);
 function uiLocale(s){const raw=String(global.document?.documentElement?.lang||s?.language||"en").toLowerCase();return ({en:"en-US",fa:"fa-IR",prs:"fa-AF",ckb:"ckb-IQ",kmr:"ckb-IQ"}[raw]||raw)}
 function numberingSystem(s){const saved=String(s?.numbering_system||"auto").toLowerCase();if(saved!=="auto"&&allowedNumbering.has(saved))return saved;const language=String(global.document?.documentElement?.lang||s?.language||"en").toLowerCase().split("-")[0];return ({fa:"arabext",prs:"arabext",ar:"arab",ckb:"arab"}[language]||"latn")}
 function localeTag(s,calendar){const base=uiLocale(s),nu=numberingSystem(s);try{return new Intl.Locale(base,{...(calendar?{calendar}:{}),numberingSystem:nu}).toString()}catch{return base+"-u-"+(calendar?"ca-"+calendar+"-":"")+"nu-"+nu}}
 function numberLocale(s){const override=String(s?.number_locale||"").trim();if(!override||override.toLowerCase()==="auto")return localeTag(s);const nu=numberingSystem(s);try{return new Intl.Locale(override,{numberingSystem:nu}).toString()}catch{return override+"-u-nu-"+nu}}
 function dateLocale(s,calendar){return localeTag(s,calendar||s?.calendar||"gregory")}
 function numberOptions(s,options={}){return {useGrouping:true,numberingSystem:numberingSystem(s),...options}}
 function numeric(value){if(typeof value==="bigint")return value;const n=Number(value);return Number.isFinite(n)?n:0}
 function number(value,s,options={}){return new Intl.NumberFormat(numberLocale(s),numberOptions(s,options)).format(numeric(value))}
 function currencyName(code,s){const c=String(code||"USD").toUpperCase();if(c==="IRT"||c==="IRR"&&s?.currency_unit==="IRT")return global.HomaI18n?.t?.("general.toman")||"تومان";if(c==="IRR")return global.HomaI18n?.t?.("general.rial")||"ریال";if(c==="USDT")return global.HomaI18n?.t?.("general.tether")||"USDT";try{return new Intl.DisplayNames([uiLocale(s)],{type:"currency"}).of(c)||c}catch{return c}}
 // IRR to Toman keeps the exact remainder as one decimal; 1 Rial = 0.1 Toman.
 function currency(value,s,options={}){const code=String(s?.currency||"USD").toUpperCase();if(code==="IRR"&&s?.currency_unit==="IRT"){try{const raw=String(value??0).trim(),amount=/^-?\d+$/.test(raw)?BigInt(raw):BigInt(Math.trunc(Number(raw)||0)),negative=amount<0n,absolute=negative?-amount:amount,whole=absolute/10n,remainder=absolute%10n,nf=new Intl.NumberFormat(numberLocale(s),numberOptions(s,{maximumFractionDigits:0}));let formatted=(negative?"−":"")+nf.format(whole);if(remainder){const decimal=nf.formatToParts(1.1).find(p=>p.type==="decimal")?.value||".",digit=number(remainder,s,{useGrouping:false,maximumFractionDigits:0});formatted+=decimal+digit}return formatted+" "+currencyName("IRT",s)}catch{return number(Number(value)/10||0,s,{maximumFractionDigits:1})+" "+currencyName("IRT",s)}}if(code==="IRT")return number(value,s,options)+" "+currencyName("IRT",s);return new Intl.NumberFormat(numberLocale(s),numberOptions(s,{style:"currency",currency:code,currencyDisplay:"name",...options})).format(numeric(value))}
 function percent(value,s,options={}){return new Intl.NumberFormat(numberLocale(s),numberOptions(s,{style:"percent",maximumFractionDigits:1,...options})).format(numeric(value))}
 function asDate(value){const dateOnly=typeof value==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(value);const d=value instanceof Date?value:dateOnly?new Date(value+"T12:00:00Z"):new Date(value);if(Number.isNaN(d.getTime()))throw new TypeError("Invalid date");return {date:d,dateOnly}}
 function date(value,s,options={}){const {date:d,dateOnly}=asDate(value);return new Intl.DateTimeFormat(dateLocale(s),{timeZone:dateOnly?"UTC":s?.timezone||"UTC",year:"numeric",month:"long",day:"numeric",...options}).format(d)}
 function time(value,s,options={}){const {date:d}=asDate(value);return new Intl.DateTimeFormat(dateLocale(s),{timeZone:s?.timezone||"UTC",hour:"numeric",minute:"2-digit",...options}).format(d)}
 function dateTime(value,s,options={}){const {date:d}=asDate(value);return new Intl.DateTimeFormat(dateLocale(s,s?.calendar||"gregory"),{timeZone:s?.timezone||"UTC",dateStyle:"short",timeStyle:"short",...options}).format(d)}
 function decimalSeparator(s){return new Intl.NumberFormat(numberLocale(s)).formatToParts(1.1).find(p=>p.type==="decimal")?.value||"."
}
 function month(value,s,options={}){const {date:d}=asDate(value);return new Intl.DateTimeFormat(dateLocale(s),{timeZone:"UTC",month:"long",year:"numeric",...options}).format(d)}
 function weekday(value,s,options={}){const {date:d}=asDate(value);return new Intl.DateTimeFormat(dateLocale(s),{timeZone:"UTC",weekday:"long",...options}).format(d)}
 function parts(value,s){const code=String(s?.currency||"USD").toUpperCase();return new Intl.NumberFormat(numberLocale(s),numberOptions(s,{style:"currency",currency:code,currencyDisplay:"name"})).formatToParts(numeric(value))}
 function weekStart(s){const n=Number(s?.week_start);return Number.isInteger(n)&&n>=0&&n<=6?n:1}
 function toISODate(value){const d=value instanceof Date?value:new Date(value);if(Number.isNaN(d.getTime()))throw new TypeError("Invalid date");return [d.getUTCFullYear(),String(d.getUTCMonth()+1).padStart(2,"0"),String(d.getUTCDate()).padStart(2,"0")].join("-")}
 function fromISODate(value){if(!/^\d{4}-\d{2}-\d{2}$/.test(String(value)))throw new TypeError("Expected ISO Gregorian date");return new Date(value+"T12:00:00Z")}
 function calendarParts(value,s){const d=fromISODate(value);return new Intl.DateTimeFormat(dateLocale(s,s?.calendar||"gregory"),{timeZone:"UTC",year:"numeric",month:"numeric",day:"numeric"}).formatToParts(d)}
 function setPreferences(s){global.HomaRegional.preferences=Object.freeze({...s})}
 global.HomaRegional={preferences:null,setPreferences,numberLocale,dateLocale,numberingSystem,formatNumber:number,formatCurrency:currency,currencyName,formatPercent:percent,formatDate:date,formatTime:time,formatDateTime:dateTime,decimalSeparator,formatMonth:month,formatWeekday:weekday,currencyParts:parts,weekStart,toISODate,fromISODate,calendarParts};
})(window);
