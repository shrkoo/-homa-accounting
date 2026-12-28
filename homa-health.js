(function(){try{
"use strict";
if(window.HomaHealth)return;
var entries=[],debug=new URLSearchParams(location.search).get("debug")==="1",panel=null,list=null,mutationRate=0,rateTimer=0;
function add(type,detail){try{entries.push({time:new Date().toLocaleTimeString(),type:String(type),detail:String(detail||"").slice(0,700)});if(entries.length>30)entries.splice(0,entries.length-30);if(debug)render()}catch{}}
function render(){try{if(!panel||!list)return;list.textContent="";entries.slice().reverse().forEach(function(item){var row=document.createElement("div");row.style.cssText="padding:5px 0;border-bottom:1px solid #ffffff24;white-space:pre-wrap;overflow-wrap:anywhere";row.textContent="["+item.time+"] "+item.type+" — "+item.detail;list.appendChild(row)});var rate=document.getElementById("homa-health-rate");if(rate)rate.textContent="i18n observer callbacks/sec: "+mutationRate}catch{}}
window.addEventListener("error",function(e){try{add("error",(e.message||"error")+" | "+(e.filename||"")+" | "+(e.lineno||0)+":"+(e.colno||0))}catch{}},true);
window.addEventListener("unhandledrejection",function(e){try{var r=e.reason;add("unhandledrejection",r&&r.stack||r&&r.message||String(r))}catch{}});
try{if("PerformanceObserver"in window){var po=new PerformanceObserver(function(list){try{list.getEntries().forEach(function(entry){if(entry.duration>200)add("longtask",Math.round(entry.duration)+" ms | "+(entry.name||"main thread"))})}catch{}});po.observe({type:"longtask",buffered:true})}}catch{}
var api={add:add,recordMutation:function(){try{mutationRate++;window.__HomaI18nMutationCallbacks=(window.__HomaI18nMutationCallbacks||0)+1}catch{}},getEntries:function(){try{return entries.slice()}catch{return[]}},getMutationRate:function(){return mutationRate}};
window.HomaHealth=api;
if(debug){try{
panel=document.createElement("section");panel.id="homa-health-panel";panel.setAttribute("data-no-i18n","1");panel.style.cssText="position:fixed;z-index:2147483646;top:8px;left:8px;right:8px;max-height:42vh;overflow:auto;box-sizing:border-box;padding:9px;border-radius:12px;background:#10251c;color:#fff;font:11px/1.5 monospace;box-shadow:0 4px 20px #0005;pointer-events:none";
var header=document.createElement("div");header.style.cssText="display:flex;align-items:center;justify-content:space-between;gap:8px;pointer-events:auto";
var title=document.createElement("b");title.textContent="Homa health · last 30 events";
var copy=document.createElement("button");copy.type="button";copy.textContent="Copy";copy.style.cssText="border:0;border-radius:7px;padding:5px 10px;background:#1a7f59;color:#fff;font-weight:700;pointer-events:auto";
copy.addEventListener("click",function(){try{var data=JSON.stringify({entries:entries,mutationCallbacksPerSecond:mutationRate},null,2);if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(data);else{var ta=document.createElement("textarea");ta.value=data;panel.appendChild(ta);ta.select();document.execCommand("copy");ta.remove()}}catch{}});
header.appendChild(title);header.appendChild(copy);list=document.createElement("div");list.style.cssText="margin-top:6px;pointer-events:none";var rate=document.createElement("div");rate.id="homa-health-rate";rate.style.cssText="padding-top:5px;color:#a8e3c5";panel.appendChild(header);panel.appendChild(rate);panel.appendChild(list);
function mount(){try{if(document.body&&!panel.isConnected)document.body.appendChild(panel);render()}catch{}}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount,{once:true});else mount();
rateTimer=setInterval(function(){try{mutationRate=window.__HomaI18nMutationCallbacks||0;window.__HomaI18nMutationCallbacks=0;render()}catch{}},1000);
}catch{}}
}catch(error){try{console.warn("Homa health recorder disabled",error)}catch{}}})();