import fs from "node:fs";
import path from "node:path";
const runtimeFiles=["index.html","app.js","i18n.js","functions/api/auth/[[path]].js"];
for(const file of runtimeFiles){const source=fs.readFileSync(file,"utf8");if(/turnstile|facebook/i.test(source))throw Error("Removed auth provider reference remains in "+file);}
const app=fs.readFileSync("app.js","utf8");
const authRuntime=fs.readFileSync("functions/api/auth/[[path]].js","utf8");
if(!authRuntime.includes('if(path==="google")')||!app.includes("setupGoogleSignIn")||!fs.readFileSync("index.html","utf8").includes('id="google-signin"'))throw Error("Google sign-in flow is incomplete");
const match=app.match(/const ISO_REGIONS="([^"]+)"/);
if(!match)throw Error("ISO_REGIONS missing from app.js");
const countries=match[1].split(/\s+/);
if(countries.length!==249||new Set(countries).size!==249)throw Error("Expected 249 unique ISO country/territory codes; got "+countries.length);
if(countries.some(c=>!/^[A-Z]{2}$/.test(c)))throw Error("Invalid country code");
const ids=new Set();
for(let i=1;i<=16;i++){const file=path.join("flags","flags-"+String(i).padStart(2,"0")+".svg");if(!fs.existsSync(file))throw Error("Missing flag sprite "+file);const svg=fs.readFileSync(file,"utf8");for(const m of svg.matchAll(/id="flag-([a-z]{2})"/g))ids.add(m[1].toUpperCase());}
const missing=countries.filter(c=>!ids.has(c));
const extra=[...ids].filter(c=>!countries.includes(c));
for(const code of countries){
 const file=path.join("flags",code.toLowerCase()+".svg");
 if(!fs.existsSync(file))throw Error("Missing local flag asset "+file);
 const svg=fs.readFileSync(file,"utf8");
 if(!/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"(?: xmlns:xlink="http:\/\/www\.w3\.org\/1999\/xlink")? viewBox="/.test(svg))throw Error("Invalid standalone SVG flag "+file);
}
if(missing.length||extra.length)throw Error("Flag mismatch; missing="+missing.join(",")+" extra="+extra.join(","));
for(const code of countries){const name=new Intl.DisplayNames(["en"],{type:"region"}).of(code);if(!name||name===code)throw Error("Intl.DisplayNames missing "+code);}
const auth=fs.readFileSync("functions/api/auth/[[path]].js","utf8");
const server=auth.match(/const ISO_REGIONS=new Set\("([^"]+)"/);
if(!server||server[1].split(/\s+/).join(" ")!==countries.join(" "))throw Error("Client/server country lists differ");
const read=(name)=>JSON.parse(fs.readFileSync(path.join("node_modules/cldr-core/supplemental",name+".json"),"utf8")).supplemental;
const currency=read("currencyData").currencyData.region||{};
const calendar=read("calendarPreferenceData").calendarPreferenceData||{};
const week=read("weekData").weekData.firstDay||{};
const zones=read("primaryZones").primaryZones||{};
const validCurrency=(code)=>{try{new Intl.NumberFormat("en",{style:"currency",currency:code}).format(1);return /^[A-Z]{3}$/.test(code)}catch{return false}};
for(const region of countries){
 const entry=currency[region],rows=entry?(Array.isArray(entry)?entry:[entry]):[];
 const current=rows.flatMap(row=>Object.entries(row).map(([code,meta])=>({...meta,code}))).filter(x=>x._tender!=="false"&&!x._to).sort((a,b)=>String(b._from||"0000").localeCompare(String(a._from||"0000")));
 const code=current[0]?.code||"USD";
 if(!validCurrency(code))throw Error("Invalid CLDR currency for "+region+": "+code);
 const preferred=calendar[region]||calendar["001"]||["gregorian"];
 const calendarName=(Array.isArray(preferred)?preferred[0]:preferred)||"gregorian";
 const resolved=String(calendarName).toLowerCase().includes("persian")?"persian":String(calendarName).toLowerCase().includes("islamic")?"islamic-umalqura":"gregory";
 try{new Intl.DateTimeFormat("en",{calendar:resolved}).format(new Date())}catch{throw Error("Unsupported calendar "+resolved+" for "+region)}
 const firstDay=week[region]||week["001"]||"mon";
 if(!({sun:0,mon:1,tue:2,wed:3,thu:4,fri:5,sat:6})[firstDay]&&firstDay!=="sun")throw Error("Invalid first weekday for "+region);
 const zone=zones[region]||"UTC";
 try{new Intl.DateTimeFormat("en",{timeZone:zone}).format(new Date())}catch{throw Error("Invalid primary timezone for "+region+": "+zone)}
}
const calendarOverrides=[
 [/if\(region==="IR"\|\|region==="AF"\)return "persian"/,"IR and AF must default to the Persian calendar"],
 [/if\(region==="SA"\)return "islamic-umalqura"/,"SA must default to the Umm al-Qura calendar"]
];
for(const [pattern,message] of calendarOverrides)if(!pattern.test(app))throw Error(message);
for(const expected of ["persian","islamic-umalqura"])try{new Intl.DateTimeFormat("en",{calendar:expected}).format(new Date())}catch{throw Error("Runtime does not support calendar "+expected)}
const custom=app.match(/const CUSTOM_REGIONS=\[([^\]]*)\]/);if(!custom||!custom[1].includes("KU"))throw Error("Kurdistan custom region missing");
const kurdistanFlag=path.join("flags","kurdistan.svg");if(!fs.existsSync(kurdistanFlag))throw Error("Missing Kurdistan SVG flag");const kurdistanSvg=fs.readFileSync(kurdistanFlag,"utf8");if(!/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="/.test(kurdistanSvg))throw Error("Invalid Kurdistan SVG flag");if(!auth.includes("country!==\"KU\""))throw Error("API does not accept Kurdistan region");
console.log("Region gate passed: 249 ISO countries, Kurdistan custom region, 250 local SVG flags, valid CLDR defaults.");
