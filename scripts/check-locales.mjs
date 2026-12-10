import fs from "node:fs";
import path from "node:path";

const root=process.cwd();
const manifest=JSON.parse(fs.readFileSync(path.join(root,"i18n/manifest.json"),"utf8"));
const flatten=(value,prefix="",out={})=>{
  for(const [key,item] of Object.entries(value||{})){
    if(key==="_meta")continue;
    const current=prefix?prefix+"."+key:key;
    if(item&&typeof item==="object"&&!Array.isArray(item))flatten(item,current,out);
    else if(typeof item==="string")out[current]=item;
  }
  return out;
};
const base=flatten(JSON.parse(fs.readFileSync(path.join(root,"i18n/en.json"),"utf8")));
const errors=[];
const sourcePaths=["index.html","app.js","i18n.js","regional-settings.js","finance-ui.js","regional-picker.js","premium-ui.js"];
const sources=sourcePaths.filter(file=>fs.existsSync(path.join(root,file))).map(file=>({file,source:fs.readFileSync(path.join(root,file),"utf8")}));
const usedKeys=new Set();
const patterns=[
  /\$t\(\s*["'`]([^"'`]+)["'`]\s*\)/g,
  /(?:HomaI18n(?:\?\.)?\.t|\.t)\(\s*["'`]([^"'`]+)["'`]/g,
  /data-i18n(?:-[a-z-]+)?=["']([^"']+)["']/g
];
for(const {file,source} of sources){
  for(const pattern of patterns){
    pattern.lastIndex=0;
    for(const match of source.matchAll(pattern))usedKeys.add(match[1]);
  }
}
const requiredKeys=new Set([...Object.keys(base),...usedKeys]);
if(!sources.some(x=>x.file==="index.html"))errors.push("index.html is missing from translation source audit");
if(!sources.some(x=>x.file==="app.js"))errors.push("app.js is missing from translation source audit");
for(const key of requiredKeys)if(!(key in base))errors.push("English dictionary is missing code-referenced key: "+key);

const clientSource=fs.readFileSync(path.join(root,"i18n.js"),"utf8");
const serverSource=fs.readFileSync(path.join(root,"functions/api/auth/[[path]].js"),"utf8");
const appSource=fs.readFileSync(path.join(root,"app.js"),"utf8");
const htmlSource=fs.readFileSync(path.join(root,"index.html"),"utf8");
if(/forgot-code|resend-reset-code|verify-reset-code|reset-code/.test(serverSource)||/setupOtp|forgot-code|verify-reset-code|reset-code-form|reset-code-input|id="verify"/.test(appSource+"\n"+htmlSource))errors.push("Email OTP and recovery-code flows must remain removed from API and UI");
if(!clientSource.includes('fetch("/i18n/manifest.json"')||!clientSource.includes("supported=[...m.supportedLocales]"))errors.push("Frontend language selector must load the shared manifest");
if(!serverSource.includes('import localeManifest from "../../../i18n/manifest.json"')||!serverSource.includes("new Set(localeManifest.supportedLocales)"))errors.push("Auth API must validate languages from the shared manifest");
if(manifest.defaultLocale!=="fa"||manifest.finalLocales.join(",")!=="fa,en,ckb,ar,tr,es,fr,de")errors.push("Unexpected default or final locale configuration");
if(manifest.needsReviewLocales.length!==0||manifest.supportedLocales.length!==8)errors.push("Expected exactly eight complete supported locales");
if(appSource.includes('window.HomaI18n?.supported||["fa","en","ar"'))errors.push("Frontend must not maintain a second supported-language list");
if(/securityProgress\./.test(appSource)||/securityProgress/.test(sources.map(x=>x.source).join("\n")))errors.push("Obsolete securityProgress namespace remains in source; use security.progressStep/progressOf");
if(!appSource.includes('$t("security.progressStep")')||!appSource.includes('$t("security.progressOf")'))errors.push("Onboarding progress must use the translated security namespace");
if(htmlSource.includes("/production-green.css")||fs.existsSync(path.join(root,"production-green.css")))errors.push("Obsolete dark-green production theme is still present");
if(!htmlSource.includes('/production-theme.css')||!htmlSource.includes('name="color-scheme" content="light"'))errors.push("The single light theme must be the final stylesheet and document color scheme");

for(const locale of manifest.supportedLocales){
  const file=path.join(root,"i18n",locale+".json");
  if(!fs.existsSync(file)){errors.push(locale+": missing file");continue;}
  const data=JSON.parse(fs.readFileSync(file,"utf8"));
  const values=flatten(data);
  const missing=[...requiredKeys].filter(key=>!(key in values)||!String(values[key]).trim());
  const extra=Object.keys(values).filter(key=>!(key in base));
  const identical=locale==="en"?[]:Object.keys(base).filter(key=>values[key]===base[key]&&/[A-Za-z]{3}/.test(base[key]));
  const needsReview=manifest.needsReviewLocales.includes(locale);
  if(data._meta?.locale!==locale||Boolean(data._meta?.needsReview)!==needsReview||!["rtl","ltr"].includes(data._meta?.direction))errors.push(locale+": invalid review metadata or direction");
  for(const key of ["login.title","register.title","forgot.title","reset.title","forgot.sent","alert.error","alert.forgot","alert.login","errors.emailTaken","security.progressStep","security.progressOf"]){
    if(!values[key])errors.push(locale+": missing required UI translation "+key);
  }
  if(missing.length)errors.push(locale+": missing "+missing.join(", "));
  if(extra.length)errors.push(locale+": unexpected "+extra.join(", "));
  if(identical.length)errors.push(locale+": untranslated strings "+identical.join(", "));
}
const selectable=manifest.supportedLocales||[];
if(selectable.length!==8||new Set(selectable).size!==8)errors.push("Expected exactly eight unique supported locales");
if(manifest.needsReviewLocales.some(locale=>!selectable.includes(locale)))errors.push("needsReview locale is not supported");
if(new Set([...manifest.finalLocales,...manifest.needsReviewLocales]).size!==selectable.length||selectable.some(locale=>!manifest.finalLocales.includes(locale)&&!manifest.needsReviewLocales.includes(locale)))errors.push("Every supported locale must be final or needsReview");

if(errors.length){console.error(errors.join("\n"));process.exit(1);}
console.log("Locale gate passed: "+selectable.length+" complete locales; "+requiredKeys.size+" source-referenced translation keys present in every locale.");
