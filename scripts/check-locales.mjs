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
const dynamicTranslationKeys=new Set(["security.progress"]);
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
for(const key of dynamicTranslationKeys)usedKeys.add(key);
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
if(!appSource.includes('$t("security.progress")'))errors.push("Onboarding progress must use the translated security.progress template");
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
  for(const key of ["login.title","register.title","forgot.title","reset.title","forgot.sent","alert.error","alert.forgot","alert.login","errors.emailTaken","security.progress"]){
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


const themeSourceFiles=["style.css","design-system.css","finance-ui.css","production-theme.css","app.js","index.html","regional-settings.js","regional-picker.js","finance-ui.js","premium-ui.js"];
const colorToHsl=token=>{
  let hex=token.slice(1);
  if(hex.length===3)hex=hex.split("").map(char=>char+char).join("");
  if(hex.length===4)hex=hex.slice(0,3).split("").map(char=>char+char).join("")+hex[3]+hex[3];
  if(hex.length===8)hex=hex.slice(0,6);
  if(hex.length!==6)return null;
  const [r,g,b]=[0,2,4].map(index=>parseInt(hex.slice(index,index+2),16)/255);
  const max=Math.max(r,g,b),min=Math.min(r,g,b),delta=max-min,l=(max+min)/2;
  const saturation=delta===0?0:delta/(1-Math.abs(2*l-1));
  let hue=0;
  if(delta){if(max===r)hue=60*(((g-b)/delta)%6);else if(max===g)hue=60*((b-r)/delta+2);else hue=60*((r-g)/delta+4);if(hue<0)hue+=360;}
  return {hue,saturation};
};

const incomeTokenRules=[];
for(const file of themeSourceFiles){
  const absolute=path.join(root,file);
  if(!fs.existsSync(absolute))continue;
  const source=fs.readFileSync(absolute,"utf8");
  for(const match of source.matchAll(/([^{}]+)\{([^{}]*)\}/g)){
    if(!match[2].includes("var(--income)"))continue;
    const selector=match[1].trim().replace(/\s+/g," ");
    const declarations=match[2].trim();
    const allowed=file==="finance-ui.css"&&selector===".tx-value.income,.finance-detail-amount.income"&&/^color\s*:\s*var\(--income\)\s*!important;?$/.test(declarations);
    if(!allowed)errors.push(file+": --income may only color transaction income amounts and labels");
    else incomeTokenRules.push(file+":"+selector);
  }
}
const incomeDeclaration=fs.readFileSync(path.join(root,"design-system.css"),"utf8").match(/--income\s*:\s*#1A8F5E\s*;/g)||[];
if(incomeDeclaration.length!==1)errors.push("design-system.css: expected exactly one named --income token set to #1A8F5E");
if(incomeTokenRules.length!==1)errors.push("Expected exactly one scoped --income use for transaction income amounts and labels");

for(const file of themeSourceFiles){
  const absolute=path.join(root,file);
  if(!fs.existsSync(absolute))continue;
  const source=fs.readFileSync(absolute,"utf8");
  if(/#050806|#c6f135|#22c55e|production-green\.css/i.test(source))errors.push(file+": legacy dark-green theme token or stylesheet remains");
  const googleLogo=file==="index.html"?source.match(/<symbol id="google-brand-g"[\s\S]*?<\/symbol>/):null;
  for(const match of source.matchAll(/#[0-9a-fA-F]{3,8}\b/g)){
    const token=match[0],color=colorToHsl(token);
    const insideGoogleLogo=Boolean(googleLogo&&match.index>=googleLogo.index&&match.index<googleLogo.index+googleLogo[0].length);
    const lineStart=source.lastIndexOf("\n",match.index)+1,lineEnd=source.indexOf("\n",match.index),line=source.slice(lineStart,lineEnd<0?source.length:lineEnd);
    const approvedIncomeToken=file==="design-system.css"&&token.toUpperCase()==="#1A8F5E"&&/--income\s*:\s*#1A8F5E\s*;/.test(line);
    const approvedGoogleGreen=file==="index.html"&&token.toUpperCase()==="#34A853"&&insideGoogleLogo;
    const blockStart=source.lastIndexOf("{",match.index),blockEnd=source.lastIndexOf("}",blockStart),selector=source.slice(blockEnd+1,blockStart).trim();
    const approvedHomeGreen=file==="production-theme.css"&&selector.replace(/\/\*[\s\S]*?\*\//g,"").trim().split(",").every(part=>part.trim().startsWith("body.finance-home-active")||part.includes(".finance-nav"));
    if(color&&color.hue>=60&&color.hue<=160&&color.saturation>.45&&!approvedGoogleGreen&&!approvedIncomeToken&&!approvedHomeGreen)errors.push(file+": saturated green/lime color remains outside the scoped Homa home: "+token);
  }
}

if(errors.length){console.error(errors.join("\n"));process.exit(1);}
console.log("Locale gate passed: "+selectable.length+" complete locales; "+requiredKeys.size+" source-referenced translation keys present in every locale.");
