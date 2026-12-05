(function(global){
 "use strict";
 function numberLocale(s){return s?.number_locale||s?.language||"en"}
 function dateLocale(s){return s?.date_locale||s?.language||"en"}
 function numberOptions(s,options={}){return {useGrouping:true,numberingSystem:s?.numbering_system||undefined,...options}}
 function number(value,s,options={}){return new Intl.NumberFormat(numberLocale(s),numberOptions(s,options)).format(Number(value)||0)}
 function currency(value,s,options={}){const code=s?.currency||"USD";if(code==="IRR"&&s?.currency_unit==="IRT"){const n=new Intl.NumberFormat(numberLocale(s),numberOptions(s,{maximumFractionDigits:0})).format(Number(value)||0);return n+" تومان"}return new Intl.NumberFormat(numberLocale(s),numberOptions(s,{style:"currency",currency:code,currencyDisplay:"narrowSymbol",...options})).format(Number(value)||0)}
 function date(value,s,options={}){const dateOnly=typeof value==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(value);const d=value instanceof Date?value:dateOnly?new Date(value+"T12:00:00Z"):new Date(value);const calendar=s?.calendar==="islamic-umalqura"?"islamic-umalqura":s?.calendar||"gregory";return new Intl.DateTimeFormat(dateLocale(s),{calendar,timeZone:dateOnly?"UTC":s?.timezone||"UTC",year:"numeric",month:"long",day:"numeric",numberingSystem:s?.numbering_system||undefined,...options}).format(d)}
 function parts(value,s){const code=s?.currency||"USD";return new Intl.NumberFormat(numberLocale(s),numberOptions(s,{style:"currency",currency:code,currencyDisplay:"narrowSymbol"})).formatToParts(Number(value)||0)}
 function weekStart(s){return Number.isInteger(Number(s?.week_start))?Number(s.week_start):1}
 function toISODate(value){const d=value instanceof Date?value:new Date(value);if(Number.isNaN(d.getTime()))throw new TypeError("Invalid date");return [d.getUTCFullYear(),String(d.getUTCMonth()+1).padStart(2,"0"),String(d.getUTCDate()).padStart(2,"0")].join("-")}
 function fromISODate(value){if(!/^\d{4}-\d{2}-\d{2}$/.test(String(value)))throw new TypeError("Expected ISO Gregorian date");return new Date(value+"T12:00:00Z")}
 function calendarParts(value,s){const d=fromISODate(value);return new Intl.DateTimeFormat(dateLocale(s),{calendar:s?.calendar||"gregory",timeZone:"UTC",year:"numeric",month:"numeric",day:"numeric",numberingSystem:s?.numbering_system||undefined}).formatToParts(d)}
 function setPreferences(s){global.HomaRegional.preferences=Object.freeze({...s})}
 global.HomaRegional={preferences:null,setPreferences,formatNumber:number,formatCurrency:currency,formatDate:date,currencyParts:parts,weekStart,toISODate,fromISODate,calendarParts};
})(window);