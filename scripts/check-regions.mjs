import fs from "node:fs";
import path from "node:path";
const app=fs.readFileSync("app.js","utf8");
const match=app.match(/const ISO_REGIONS="([^"]+)"/);
if(!match)throw Error("ISO_REGIONS missing from app.js");
const countries=match[1].split(/\s+/);
if(countries.length!==249||new Set(countries).size!==249)throw Error("Expected 249 unique ISO country/territory codes; got "+countries.length);
if(countries.some(c=>!/^[A-Z]{2}$/.test(c)))throw Error("Invalid country code");
const ids=new Set();
for(let i=1;i<=16;i++){const file=path.join("flags","flags-"+String(i).padStart(2,"0")+".svg");if(!fs.existsSync(file))throw Error("Missing flag sprite "+file);const svg=fs.readFileSync(file,"utf8");for(const m of svg.matchAll(/id="flag-([a-z]{2})"/g))ids.add(m[1].toUpperCase());}
const missing=countries.filter(c=>!ids.has(c.toLowerCase().toUpperCase()));
const extra=[...ids].filter(c=>!countries.includes(c));
if(missing.length||extra.length)throw Error("Flag mismatch; missing="+missing.join(",")+" extra="+extra.join(","));
for(const code of countries){const name=new Intl.DisplayNames(["en"],{type:"region"}).of(code);if(!name||name===code)throw Error("Intl.DisplayNames missing "+code);}
const auth=fs.readFileSync("functions/api/auth/[[path]].js","utf8");
const server=auth.match(/const ISO_REGIONS=new Set\("([^"]+)"/);
if(!server||server[1].split(/\s+/).join(" ")!==countries.join(" "))throw Error("Client/server country lists differ");
console.log("Region gate passed: 249 country codes and matching SVG flags.");
