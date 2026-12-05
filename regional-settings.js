(function(global){
 "use strict";
 function localeOf(s){return s?.date_locale||s?.number_locale||s?.language||"en"}
 function number(value,s,options={}){return new Intl.NumberFormat(s?.number_locale||localeOf(s),{useGrouping:true,...options}).format(Number(value)||0)}
 function currency(value,s,options={}){const code=s?.currency||"USD";if(code==="IRR"&&s?.currency_unit==="IRT"){const n=new Intl.NumberFormat(s?.number_locale||localeOf(s),{maximumFractionDigits:0,useGrouping:true}).format(Number(value)||0);return n+" تومان"}return new Intl.NumberFormat(s?.number_locale||localeOf(s),{style:"currency",currency:code,currencyDisplay:"symbol",...options}).format(Number(value)||0)}
 function date(value,s,options={}){const dateOnly=typeof value==="string"&&/^\\d{4}-\\d{2}-\\d{2}$/.test(value);const d=value instanceof Date?value:dateOnly?new Date(value+"T12:00:00Z"):new Date(value);const calendar=s?.calendar==="islamic-umalqura"?"islamic-umalqura":s?.calendar||"gregory";return new Intl.DateTimeFormat(s?.date_locale||localeOf(s),{calendar,timeZone:dateOnly?"UTC":s?.timezone||"UTC",year:"numeric",month:"long",day:"numeric",...options}).format(d)}
 function parts(value,s){const code=s?.currency||"USD";return new Intl.NumberFormat(s?.number_locale||localeOf(s),{style:"currency",currency:code,currencyDisplay:"symbol"}).formatToParts(Number(value)||0)}
 function weekStart(s){return Number.isInteger(Number(s?.week_start))?Number(s.week_start):1}
 function setPreferences(s){global.HomaRegional.preferences=Object.freeze({...s})}
 global.HomaRegional={preferences:null,setPreferences,formatNumber:number,formatCurrency:currency,formatDate:date,currencyParts:parts,weekStart};
})(window);