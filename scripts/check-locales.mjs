import fs from "node:fs";
import path from "node:path";
const root=process.cwd();
const manifest=JSON.parse(fs.readFileSync(path.join(root,"i18n/manifest.json"),"utf8"));
const flatten=(value,prefix="",out={})=>{for(const [key,item] of Object.entries(value||{})){if(key==="_meta")continue;const p=prefix?prefix+"."+key:key;if(item&&typeof item==="object"&&!Array.isArray(item))flatten(item,p,out);else if(typeof item==="string")out[p]=item;}return out;};
const base=flatten(JSON.parse(fs.readFileSync(path.join(root,"i18n/en.json"),"utf8")));
const errors=[];
const clientSource=fs.readFileSync(path.join(root,"i18n.js"),"utf8");
const serverSource=fs.readFileSync(path.join(root,"functions/api/auth/[[path]].js"),"utf8");
const appSource=fs.readFileSync(path.join(root,"app.js"),"utf8");
const htmlSource=fs.readFileSync(path.join(root,"index.html"),"utf8");
if(/forgot-code|resend-reset-code|verify-reset-code|reset-code/.test(serverSource)||/setupOtp|forgot-code|verify-reset-code|reset-code-form|reset-code-input|id="verify"/.test(appSource+"\\n"+htmlSource))errors.push("Email OTP and recovery-code flows must be removed from API and UI");
if(!clientSource.includes('fetch("/i18n/manifest.json"')||!clientSource.includes("supported=[...m.supportedLocales]"))errors.push("Frontend language selector must load the shared manifest");
if(!serverSource.includes('import localeManifest from "../../../i18n/manifest.json"')||!serverSource.includes("new Set(localeManifest.supportedLocales)"))errors.push("Auth API must validate languages from the shared manifest");
if(manifest.defaultLocale!=="fa"||manifest.finalLocales.join(",")!=="fa,en,ckb,ar,tr,es,fr,de")errors.push("Unexpected default or final locale configuration");
if(manifest.needsReviewLocales.length!==0||manifest.supportedLocales.length!==8)errors.push("Expected 30 locales with 27 needsReview translations");
if(appSource.includes('window.HomaI18n?.supported||["fa","en","ar"'))errors.push("Frontend must not maintain a second supported-language list");
for(const locale of manifest.supportedLocales){const file=path.join(root,"i18n",locale+".json");if(!fs.existsSync(file)){errors.push(locale+": missing file");continue;}const data=JSON.parse(fs.readFileSync(file,"utf8"));const values=flatten(data);const missing=Object.keys(base).filter(k=>!(k in values)||!values[k].trim());const extra=Object.keys(values).filter(k=>!(k in base));const identical=locale==="en"?[]:Object.keys(base).filter(k=>values[k]===base[k]&&/[A-Za-z]{3}/.test(base[k]));const needsReview=manifest.needsReviewLocales.includes(locale);if(data._meta?.locale!==locale||Boolean(data._meta?.needsReview)!==needsReview||!["rtl","ltr"].includes(data._meta?.direction))errors.push(locale+": invalid review metadata or direction");
if(!data.brand?.tagline||data.brand.tagline===base["brand.tagline"]&&locale!=="en")errors.push(locale+": missing or untranslated brand tagline");
for(const key of ["login.title","register.title","forgot.title","reset.title"]){if(!values[key])errors.push(locale+": missing auth page title "+key)}if(missing.length)errors.push(locale+": missing "+missing.join(", "));if(extra.length)errors.push(locale+": unexpected "+extra.join(", "));if(identical.length)errors.push(locale+": untranslated strings "+identical.join(", "));}
const selectable=manifest.supportedLocales||[];
if(selectable.length!==8||new Set(selectable).size!==8)errors.push("Expected exactly 8 unique fully translated supported locales");if(manifest.needsReviewLocales.some(l=>!selectable.includes(l)))errors.push("needsReview locale is not supported");
if(new Set([...manifest.finalLocales,...manifest.needsReviewLocales]).size!==selectable.length||selectable.some(l=>!manifest.finalLocales.includes(l)&&!manifest.needsReviewLocales.includes(l)))errors.push("Every supported locale must be final or needsReview");
if(errors.length){console.error(errors.join("\n"));process.exit(1);}
console.log("Locale gate passed: "+selectable.length+" complete locales ("+manifest.needsReviewLocales.length+" needsReview)");
