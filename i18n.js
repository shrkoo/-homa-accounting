(()=>{"use strict";
const supported=["fa","prs","en","ckb","kmr","ar","tr","az","ur","ps","he","ru","de","fr","es","pt","it","zh","ja","ko","hi","bn","id","ms","nl","pl","uk","sv","th","vi"],dicts={};
const selectors={
 "brand.tagline":[".visual-brand small",".mobile-brand small"],
 "login.kicker":["#login .form-kicker"],"login.title":["#login h1"],"login.description":["#login .form-heading p"],
 "login.email":["label[for=login-email]"],"login.password":["label[for=loginpass]"],"login.passwordPlaceholder":[["#loginpass","placeholder"]],
 "login.remember":[".remember span"],"login.forgot":["#go-forgot"],"login.submit":["#login .primary span"],"login.create":["#go-register"],
 "register.kicker":["#register-step1 .form-kicker"],"register.title":["#register-step1 h1"],"register.description":["#register-step1 .form-heading p"],
 "register.name":["label[for=reg-name]"],"register.namePlaceholder":[["#reg-name","placeholder"]],"register.email":["label[for=reg-email]"],
 "register.password":["label[for=regpass]"],"register.passwordPlaceholder":[["#regpass","placeholder"]],"register.confirm":["label[for=regconfirm]"],
 "register.confirmPlaceholder":[["#regconfirm","placeholder"]],"register.continue":["#register-step1 .primary span"],
 "register.signIn":["#register-login-link"],"register.step1":["#register-step-label"],"register.step2":["#register-step-label-2"],
 "country.kicker":["#register-step2 .form-kicker"],"country.title":["#register-step2 h1"],"country.description":["#register-step2 .form-heading p"],
 "country.label":["label[for=country-open]"],"country.placeholder":[["#country-search","placeholder"]],"country.search":[["#country-filter","placeholder"]],"country.choose":["#country-sheet-title"],"country.language":["label[for=language]"],
 "country.currency":["label[for=currency]"],"country.calendar":["label[for=calendar]"],"country.timezone":["label[for=timezone]"],
 "country.numbering":["label[for=numbering-system]"],"country.back":["#register-back-step1"],"country.create":["#register-step2 .primary span"],"country.suggested":["#country-suggested-title"],"country.all":["#country-all-title"],
 "forgot.kicker":["#forgot .form-kicker"],"forgot.title":["#forgot h1"],"forgot.description":["#forgot .form-heading p"],"forgot.email":["label[for=forgot-email]"],
 "forgot.submit":["#forgot .primary span"],"forgot.back":["#forgot-back"],
 "verify.kicker":["#verify .form-kicker"],"verify.title":["#verify h1"],"verify.description":["#verify .form-heading p"],"verify.code":["label[for=verify-code]"],
 "verify.submit":["#verify .primary span"],"verify.resend":["#resend"],
 "reset.kicker":["#reset .form-kicker"],"reset.title":["#reset h1"],"reset.description":["#reset .form-heading p"],"reset.code":["label[for=reset-code]"],
 "reset.password":["label[for=reset-password]"],"reset.submit":["#reset .primary span"],
 "settings.title":[".settings-box h3"],"settings.description":[".settings-box>p"],"settings.country":["label[for=settings-country]"],
 "settings.language":["label[for=settings-language]"],"settings.currency":["label[for=settings-currency]"],"settings.calendar":["label[for=settings-calendar]"],
 "settings.timezone":["label[for=settings-timezone]"],"settings.numbering":["label[for=settings-numbering]"],"settings.save":["#save-settings span"],
 "settings.confirmCountry":["#confirm-country-defaults"],"settings.logout":["#logout"],"settings.welcome":["#welcome h1"],
 "general.privacy":[".form-footer span:last-child"]
};
function get(obj,path){return path.split(".").reduce((v,k)=>v&&v[k],obj)}
function dirOf(locale,meta){if(meta?.direction)return meta.direction;try{const s=new Intl.Locale(locale).maximize().script;return ["Arab","Hebr","Thaa","Nkoo","Adlm","Syrc","Mand","Rohg"].includes(s)?"rtl":"ltr"}catch{return "ltr"}}
async function load(locale){if(dicts[locale])return dicts[locale];try{const r=await fetch("/i18n/"+encodeURIComponent(locale)+".json",{cache:"force-cache"});if(r.ok){dicts[locale]=await r.json();return dicts[locale]}}catch{}return dicts.en}
function setOne(selector,value,property){if(!value)return;const nodes=document.querySelectorAll(selector);nodes.forEach(el=>{if(property)el[property]=value;else el.textContent=value})}
function applySwitches(d){const l=document.querySelector("#login .switch-line");if(l&&d.login)l.childNodes[0].textContent=d.login.noAccount+" ";const r=document.querySelector("#register-step1 .switch-line");if(r&&d.register)r.childNodes[0].textContent=d.register.already+" ";const secure=document.querySelector(".secure-label");if(secure&&d.general)secure.childNodes[1].textContent=d.general.secure}
async function apply(locale){const requested=String(locale||"en").toLowerCase();const d=await load(requested)||dicts.en||{};const exactFile=d._meta?.locale===requested?d:null;const fallback=dicts.en||{};document.documentElement.lang=requested;document.documentElement.dir=dirOf(requested,exactFile?exactFile._meta:null);document.documentElement.style.setProperty("--page-direction",document.documentElement.dir);document.documentElement.dataset.localeStatus=exactFile&&!exactFile._meta?.needsReview?"ready":"needs-review";
for(const [key,targets] of Object.entries(selectors)){const value=get(d,key)??get(fallback,key);if(!value)continue;for(const target of targets){if(Array.isArray(target))setOne(target[0],value,target[1]);else setOne(target,value)}}
applySwitches(d);const ui=document.querySelector("#uiLang");if(ui)ui.value=requested;
const choose=d.country?.choose||fallback.country?.choose||"Choose a country";const countryLabel=document.querySelector("#country-selected-label");if(countryLabel&&document.querySelector("#country").value)countryLabel.textContent=window.HomaCountryName?.(document.querySelector("#country").value,requested)||document.querySelector("#country").value;else if(countryLabel)countryLabel.textContent=choose;
document.querySelectorAll("[data-i18n-option]").forEach(el=>{const value=get(d,el.dataset.i18nOption)||get(fallback,el.dataset.i18nOption);if(value)el.textContent=value});const calendarMap={"gregory":d.general?.gregorian||fallback.general?.gregorian,"persian":d.general?.persian||fallback.general?.persian,"islamic-umalqura":d.general?.ummalqura||fallback.general?.ummalqura};["#calendar","#settings-calendar"].forEach(sel=>document.querySelectorAll(sel+" option").forEach(o=>{if(calendarMap[o.value])o.textContent=calendarMap[o.value]}));const moneyMap={"IRT":d.general?.toman||fallback.general?.toman,"standard":d.general?.rial||fallback.general?.rial};["#currency-unit","#settings-currency-unit"].forEach(sel=>document.querySelectorAll(sel+" option").forEach(o=>{if(moneyMap[o.value])o.textContent=moneyMap[o.value]}));
return d}
function t(path,locale=document.documentElement.lang||"en"){const d=dicts[locale]||dicts.en||{};return get(d,path)||get(dicts.en||{},path)||path}
function errorText(message,field,locale=document.documentElement.lang||"en"){const d=dicts[locale]||dicts.en||{};const s=String(message||"");if(/ربات نیستید|تأیید کنید/.test(s))return t("errors.turnstileNoToken",locale);if(/تأیید امنیتی|پشتڕاستکردنەوەی پاراستن/.test(s))return t("errors.turnstileRejected",locale);if(/ایمیل معتبر|آدرس ایمیل/.test(s))return t("errors.invalidEmail",locale);if(/رمز عبور باید|رمز جدید باید/.test(s))return t("errors.passwordPolicy",locale);if(/تکرار رمز/.test(s))return t("errors.passwordMismatch",locale);if(/کشور معتبر|کشور را/.test(s))return t("errors.countryRequired",locale);if(/ارسال ایمیل|ارسال ایمیل انجام نشد/.test(s))return t("errors.emailFailed",locale);if(/پیکربندی نشده/.test(s))return t("errors.emailConfig",locale);if(/تعداد تلاش/.test(s))return locale==="fa"?s:t("errors.generic",locale);return s||t("errors.generic",locale)}
function languageName(code,uiLocale){const special={prs:"دری",ckb:"کوردیی ناوەندی (سورانی)",kmr:"Kurdî (Kurmancî)"};if(special[code])return special[code];try{return new Intl.DisplayNames([code],{type:"language"}).of(code)||new Intl.DisplayNames([uiLocale||"en"],{type:"language"}).of(code)||code}catch{return code}}
window.HomaI18n={supported,ready:Promise.all(supported.map(load)),apply,t,errorText,languageName,dirOf};
})();