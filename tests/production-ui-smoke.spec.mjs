import { test, expect } from "@playwright/test";

const locales=["fa","en","ckb","ar","tr","es","fr","de"];
let activeLocale="fa";

async function ready(page){
 await page.goto("/");
 await expect(page.locator("#google-signin .google-action")).toBeVisible({timeout:1000});
 const googleStyle=await page.locator("#google-signin .google-action").evaluate(el=>({height:el.getBoundingClientRect().height,color:getComputedStyle(el).color,background:getComputedStyle(el).backgroundColor}));
 expect(googleStyle.height).toBe(56);expect(googleStyle.color).toBe("rgb(17, 20, 24)");expect(googleStyle.background).toBe("rgb(255, 255, 255)");
 await page.waitForFunction(()=>window.HomaReady===true&&window.HomaI18n?.supported?.length===8&&document.documentElement.dataset.localeStatus==="ready",{timeout:30000});
 await page.evaluate(()=>window.HomaI18n.ready);
}
async function setLocale(page,code){
 await page.locator("#language-open").click();
 await page.locator("#language-filter").fill(code);
 await page.locator('#language-results [data-locale="'+code+'"]').click();
 await expect(page.locator("html")).toHaveAttribute("lang",code);
}
async function audit(page,label){
 const result=await page.evaluate(()=>{
  const visible=el=>{const s=getComputedStyle(el),r=el.getBoundingClientRect();return r.width>0&&r.height>0&&s.display!=="none"&&s.visibility!=="hidden"&&Number(s.opacity||1)>.01};
  const nodes=[...document.querySelectorAll("body *")].filter(visible);
  const rawKeys=[],rawCodes=[];
  for(const el of nodes){
   const values=[el.childElementCount===0?el.textContent:"",el.getAttribute("aria-label"),el.getAttribute("title"),el.getAttribute("placeholder")].map(v=>String(v||"").trim()).filter(Boolean);
   for(const value of values){if(/(?:^|\s)[A-Za-z][A-Za-z0-9_-]*(?:\.[A-Za-z0-9_-]+)+(?:$|\s)/.test(value))rawKeys.push(value);if(/\bE-[A-Z0-9]+-\d{2}\b/.test(value))rawCodes.push(value)}
  }
  const keys=["forgot.sent","alert.error","errors.emailTaken","alert.login","alert.forgot","security.progress"];
  const lookups=keys.map(key=>window.HomaI18n.inspect(key));
  return {locale:document.documentElement.lang,rawKeys,rawCodes,lookups,i18nCount:[...document.scripts].filter(s=>{try{return new URL(s.src,location.href).pathname==="/i18n.js"}catch{return false}}).length,cardGlow:getComputedStyle(document.querySelector("#auth"),"::before").display,cardGlowAfter:getComputedStyle(document.querySelector("#auth"),"::after").display,bodyMinHeight:getComputedStyle(document.body).minHeight,bodyBackground:getComputedStyle(document.body).backgroundImage,bottomBorder:getComputedStyle(document.body).borderBottomWidth,viewportHeight:innerHeight};
 });
 expect(result.rawKeys,label+" raw translation keys").toEqual([]);
 expect(result.rawCodes,label+" raw error codes").toEqual([]);
 expect(result.i18nCount,label+" translation runtime instances").toBe(1);
 expect(result.cardGlow,label+" card glow").toBe("none");
 expect(result.cardGlowAfter,label+" card after-glow").toBe("none");
 expect(result.bodyBackground,label+" full-height background").toContain("linear-gradient");
 expect(parseFloat(result.bodyMinHeight),label+" min-height").toBeGreaterThanOrEqual(result.viewportHeight);
 expect(result.bottomBorder,label+" bottom separator").toBe("0px");
 expect(result.lookups.every(x=>x.locale===result.locale&&x.dictionaryLoaded&&x.keyExists&&!x.usedFallback&&typeof x.value==="string"&&x.value!==x.path),label+" locale-native translation lookups").toBeTruthy();
 expect(result.lookups.map(x=>x.namespace)).toEqual(["forgot","alert","errors","alert","alert","security"]);
 expect(await page.locator(".brand-trust-tagline").first().textContent()).toBe(await page.evaluate(()=>window.HomaI18n.t("brand.trustTagline")));
}
async function shot(page,testInfo,locale,name){
 await page.screenshot({path:testInfo.outputPath(locale+"-"+name+".png"),fullPage:true,animations:"disabled"});
 await audit(page,locale+" "+name);
}

test("canonical Production renders all auth screens and alerts in eight locales",async({page},testInfo)=>{
 test.setTimeout(480000);
 await ready(page);
 let duplicateMode=true;
 await page.route("**/api/auth/check-email",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({available:!duplicateMode})}));
 await page.route("**/api/auth/forgot",route=>activeLocale==="fa"?route.continue():route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({success:true})}));
 for(const locale of locales){
  duplicateMode=true;
  activeLocale=locale;
  await setLocale(page,locale);
  await shot(page,testInfo,locale,"01-login");

  await page.locator("#go-register").click();
  await expect(page.locator("#register-step1")).toBeVisible();
  const progress=await page.evaluate(()=>{const l=document.documentElement.lang,d=l==="fa"?"۰۱۲۳۴۵۶۷۸۹":l==="ar"?"٠١٢٣٤٥٦٧٨٩":"0123456789",n=v=>String(v).replace(/\d/g,x=>d[Number(x)]||x);return window.HomaI18n.t("security.progress").replace("{step}",n(1)).replace("{total}",n(4))});
  await expect(page.locator("#onboarding-global-step")).toHaveText(progress);
  await shot(page,testInfo,locale,"02-register");

  const email="homa-live-ui-"+testInfo.project.name+"-"+locale+"-"+Date.now()+"@example.invalid";
  await page.locator("#reg-name").fill("Production UI Audit");
  await page.locator("#reg-email").fill(email);
  await page.locator("#regpass").fill("SecurePass123");
  await page.locator("#regconfirm").fill("SecurePass123");
  await page.locator("#register-step1 button[type=submit]").click();
  await expect(page.locator("#global-alert")).toBeVisible({timeout:15000});
  await expect(page.locator("#global-alert-title")).toHaveText(await page.evaluate(()=>window.HomaI18n.t("alert.error")));
  await expect(page.locator("#global-alert-message")).toHaveText(await page.evaluate(()=>window.HomaI18n.t("errors.emailTaken")));
  await expect(page.locator("#global-alert-actions button").nth(0)).toHaveText(await page.evaluate(()=>window.HomaI18n.t("alert.forgot")));
  await expect(page.locator("#global-alert-actions button").nth(1)).toHaveText(await page.evaluate(()=>window.HomaI18n.t("alert.login")));
  await shot(page,testInfo,locale,"03-duplicate-email-alert");

  await page.locator('#global-alert-actions [data-alert-action="login"]').click();
  await expect(page.locator("#login")).toBeVisible();
  duplicateMode=false;
  await page.locator("#go-register").click();
  await page.locator("#reg-name").fill("Production UI Audit");
  await page.locator("#reg-email").fill(email);
  await page.locator("#regpass").fill("SecurePass123");
  await page.locator("#regconfirm").fill("SecurePass123");
  await page.locator("#register-step1 button[type=submit]").click();
  await expect(page.locator("#register-step2")).toBeVisible({timeout:15000});
  await shot(page,testInfo,locale,"04-register-country");
  await page.locator("#auth-back").click();
  if(await page.locator("#login").isHidden())await page.locator("#auth-back").click();
  await expect(page.locator("#login")).toBeVisible();
  await page.locator("#go-forgot").click();
  await expect(page.locator("#forgot")).toBeVisible();
  await shot(page,testInfo,locale,"05-forgot-form");
  await page.locator("#forgot-email").fill(email);
  await page.waitForFunction(()=>{const t=Number(document.querySelector("#forgot")?.dataset.startedAt||0);return t>0&&Date.now()-t>=2600});
  await page.locator("#forgot button[type=submit]").click();
  await expect(page.locator("#reset-link-sent")).toBeVisible({timeout:20000});
  await expect(page.locator("#reset-link-sent-message")).toContainText(email);
  await expect(page.locator("#reset-link-sent-message")).not.toContainText("{email}");
  await shot(page,testInfo,locale,"06-forgot-sent");

  const alt=locales[(locales.indexOf(locale)+1)%locales.length];
  await setLocale(page,alt);
  await expect(page.locator("#reset-link-sent-message")).toContainText(email);
  await expect(page.locator("#reset-link-sent-message")).not.toContainText("{email}");
  await setLocale(page,locale);
  await page.locator("#reset-link-sent-back").click();
  await expect(page.locator("#login")).toBeVisible();

  await page.evaluate(()=>{
   document.querySelectorAll(".view").forEach(el=>el.classList.add("hidden"));
   document.querySelector("#auth").classList.add("hidden");
   document.querySelector("#welcome")?.classList.add("hidden");
   const lock=document.querySelector("#security-lock-overlay");
   lock.classList.remove("hidden");lock.setAttribute("aria-hidden","false");
   document.body.dataset.appState="locked";
  });
  await expect(page.locator("#security-unlock-biometric")).toBeVisible();
  const keypadDigit=locale==="fa"?"۱":locale==="ar"?"١":"1";
  await expect(page.locator("#security-unlock-keypad [data-key=\"1\"]")).toHaveText(keypadDigit);
  await expect(page.locator(".lock-trust-tagline")).toHaveText(await page.evaluate(()=>window.HomaI18n.t("brand.trustTagline")));
  await shot(page,testInfo,locale,"07-lock");
  await page.reload();
  await page.waitForFunction(()=>window.HomaReady===true&&window.HomaI18n?.supported?.length===8);
 }
});
