import fs from "node:fs";
import path from "node:path";
const root=process.cwd();
const manifest=JSON.parse(fs.readFileSync(path.join(root,"i18n/manifest.json"),"utf8"));
const flatten=(value,prefix="",out={})=>{for(const [key,item] of Object.entries(value||{})){if(key==="_meta")continue;const p=prefix?prefix+"."+key:key;if(item&&typeof item==="object"&&!Array.isArray(item))flatten(item,p,out);else if(typeof item==="string")out[p]=item;}return out;};
const base=flatten(JSON.parse(fs.readFileSync(path.join(root,"i18n/en.json"),"utf8")));
const errors=[];
for(const locale of manifest.supportedLocales){const file=path.join(root,"i18n",locale+".json");if(!fs.existsSync(file)){errors.push(locale+": missing file");continue;}const data=JSON.parse(fs.readFileSync(file,"utf8"));const values=flatten(data);const missing=Object.keys(base).filter(k=>!(k in values)||!values[k].trim());const extra=Object.keys(values).filter(k=>!(k in base));const identical=locale==="en"?[]:Object.keys(base).filter(k=>values[k]===base[k]&&/[A-Za-z]{3}/.test(base[k]));const needsReview=manifest.needsReviewLocales.includes(locale);if(data._meta?.locale!==locale||Boolean(data._meta?.needsReview)!==needsReview)errors.push(locale+": invalid review metadata");if(missing.length)errors.push(locale+": missing "+missing.join(", "));if(extra.length)errors.push(locale+": unexpected "+extra.join(", "));if(identical.length)errors.push(locale+": untranslated strings "+identical.join(", "));}
const selectable=manifest.supportedLocales||[];
if(selectable.length!==30||new Set(selectable).size!==30)errors.push("Expected exactly 30 unique supported locales");if(manifest.needsReviewLocales.some(l=>!selectable.includes(l)))errors.push("needsReview locale is not supported");
if(errors.length){console.error(errors.join("\n"));process.exit(1);}
console.log("Locale gate passed: "+selectable.length+" locales ("+manifest.needsReviewLocales.length+" needsReview)");
