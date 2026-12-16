import { test, expect } from "@playwright/test";

const locales=["fa","en","ckb","ar","tr","es","fr","de"];
const guard=()=>({website:"",startedAt:Date.now()-4000});
const regional={country:"US",currency:"USD",currency_unit:"standard",calendar:"gregory",timezone:"America/New_York",week_start:1,date_locale:"en",number_locale:"en",numbering_system:"latn"};

async function monitorTranslations(page){
  await page.evaluate(()=>{
    const api=window.HomaI18n,original=api.t.bind(api);
    window.__homaMissingTranslationKeys=[];
    api.t=(key,...args)=>{
      const value=original(key,...args);
      if(typeof key==="string"&&value===key)window.__homaMissingTranslationKeys.push({locale:document.documentElement.lang,key});
      return value;
    };
  });
}
async function ready(page){
  await page.goto("/");
  await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true&&window.HomaI18n?.supported?.length===8&&document.documentElement.dataset.localeStatus==="ready",{timeout:30000});await page.evaluate(()=>window.HomaI18n.ready);
  const runtime=await page.evaluate(()=>({i18nScriptCount:[...document.scripts].filter(script=>{try{return new URL(script.src,location.href).pathname==="/i18n.js"}catch{return false}}).length}));
  expect(runtime.i18nScriptCount,"exactly one translation runtime instance").toBe(1);
  const worker=await page.request.get("/sw.js?build=7");expect(worker.ok()).toBeTruthy();const workerSource=await worker.text();const cacheName=workerSource.match(/const CACHE="([^"]+)"/)?.[1];expect(cacheName,"Service Worker declares a cache version").toBeTruthy();const activeCache=await page.evaluate(async expected=>{const registration=await navigator.serviceWorker.ready;const activeUrl=registration.active?.scriptURL||"";const keys=await caches.keys();return {activeUrl,keys,active:keys.includes(expected)}},cacheName);expect(activeCache.active,"the cache declared by the current sw.js is active").toBeTruthy();expect(new URL(activeCache.activeUrl).pathname).toBe("/sw.js");
  await monitorTranslations(page);
}
async function setLocale(page,code){
  await page.locator("#language-open").click();
  await page.locator("#language-filter").fill(code);
  await page.locator('#language-results [data-locale="'+code+'"]').click();
  await expect(page.locator("html")).toHaveAttribute("lang",code);
}
async function audit(page,label){
  const result=await page.evaluate(()=>{
    const visible=el=>{
      const s=getComputedStyle(el),r=el.getBoundingClientRect();
      return r.width>0&&r.height>0&&s.display!=="none"&&s.visibility!=="hidden"&&Number(s.opacity||1)>.01;
    };
    const parse=value=>{
      const m=String(value||"").match(/rgba?\(\s*([\d.]+)[, ]+\s*([\d.]+)[, ]+\s*([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)/i);
      if(!m)return null;
      const r=Number(m[1])/255,g=Number(m[2])/255,b=Number(m[3])/255,a=m[4]===undefined?1:Number(m[4]);
      const max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min,l=(max+min)/2;
      let h=0;if(d){if(max===r)h=60*(((g-b)/d)%6);else if(max===g)h=60*((b-r)/d+2);else h=60*((r-g)/d+4);if(h<0)h+=360;}
      const sat=d===0?0:d/(1-Math.abs(2*l-1));
      return {h,sat,l,a};
    };
    const green=[];
    const elements=[...document.querySelectorAll("body *")].filter(visible);
    for(const el of elements){
      const s=getComputedStyle(el);
      const values=[["color",s.color],["background",s.backgroundColor],["border",s.borderTopColor],["outline",s.outlineColor],["fill",s.fill],["stroke",s.stroke]];
      for(const [property,value] of values){
        const c=parse(value);
        if(c&&c.a>.08&&c.h>=60&&c.h<=160&&c.sat>.45)green.push({tag:el.tagName,id:el.id,className:String(el.className?.baseVal||el.className||"").slice(0,90),property,value});
      }
    }
    const rawKeys=[],rawCodes=[];
    for(const el of elements){
      const text=String(el.childElementCount===0?el.textContent:"").trim();
      if(/(?:^|\s)[A-Za-z][A-Za-z0-9_-]*(?:\.[A-Za-z0-9_-]+)+(?:$|\s)/.test(text))rawKeys.push(text);
      if(/\bE-[A-Z0-9]+-\d{2}\b/.test(text))rawCodes.push(text);
      for(const attr of ["aria-label","title","placeholder"]){
        const value=String(el.getAttribute(attr)||"").trim();
        if(/(?:^|\s)[A-Za-z][A-Za-z0-9_-]*(?:\.[A-Za-z0-9_-]+)+(?:$|\s)/.test(value))rawKeys.push(value);
        if(/\bE-[A-Z0-9]+-\d{2}\b/.test(value))rawCodes.push(value);
      }
    }
    const dark=[];
    const luminance=c=>{if(!c||c.a<.2)return 1;const f=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;return .2126*f(c.r)+.7152*f(c.g)+.0722*f(c.b)};
    const rgb=value=>{const m=String(value||"").match(/rgba?\(\s*([\d.]+)[, ]+\s*([\d.]+)[, ]+\s*([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)/i);return m?{r:Number(m[1])/255,g:Number(m[2])/255,b:Number(m[3])/255,a:m[4]===undefined?1:Number(m[4])}:null};
    for(const [name,style] of [["html",getComputedStyle(document.documentElement)],["body",getComputedStyle(document.body)],["body:before",getComputedStyle(document.body,":before")]]){
      const c=rgb(style.backgroundColor);
      if(c&&c.a>.5&&luminance(c)<.12)dark.push({name,color:style.backgroundColor});
    }
    for(const el of elements){
      const r=el.getBoundingClientRect(),s=getComputedStyle(el);
      if(r.width>=innerWidth-2&&r.height>=innerHeight-2&&["fixed","absolute"].includes(s.position)){
        const c=rgb(s.backgroundColor);
        if(c&&c.a>.5&&luminance(c)<.12)dark.push({name:el.id||el.className,color:s.backgroundColor});
      }
    }
    const root=getComputedStyle(document.documentElement),body=getComputedStyle(document.body);
    return {
      green:green.slice(0,30),rawKeys,rawCodes,dark,scheme:root.colorScheme,background:body.backgroundImage,cardGlow:getComputedStyle(document.querySelector("#auth"),"::before").display,cardGlowAfter:getComputedStyle(document.querySelector("#auth"),"::after").display,bodyMinHeight:body.minHeight,bodyHeight:document.body.getBoundingClientRect().height,bodyBorderBottom:getComputedStyle(document.body).borderBottomWidth,viewportHeight:innerHeight,
      missingTranslations:window.__homaMissingTranslationKeys||[],
      fieldAudit:[...document.querySelectorAll("input:not([type=hidden])")].filter(visible).map(el=>({id:el.id,color:getComputedStyle(el).color,fill:getComputedStyle(el).webkitTextFillColor,caret:getComputedStyle(el).caretColor,wrapper:getComputedStyle(el.closest(".input-wrap")||el.parentElement).backgroundColor}))
    };
  });
  expect(result.scheme,label+" color scheme").toBe("light");
  expect(result.background,label+" page background").toContain("linear-gradient");
  expect(result.background,label+" sky-blue gradient top").toContain("rgb(207, 227, 242)");
  expect(result.background,label+" sky-blue gradient middle").toContain("rgb(220, 235, 245)");
  expect(result.background,label+" neutral gradient bottom").toContain("rgb(246, 247, 249)");
  expect(result.green,label+" saturated green/lime computed colors").toEqual([]);
  expect(result.rawKeys,label+" raw translation keys").toEqual([]);
  expect(result.rawCodes,label+" raw error codes").toEqual([]);
  expect(result.cardGlow,label+" decorative card corner glow").toBe("none");
  expect(result.cardGlowAfter,label+" decorative card after-glow").toBe("none");
  expect(result.bodyHeight,label+" rendered body covers the viewport").toBeGreaterThanOrEqual(result.viewportHeight);
  expect(result.bodyBorderBottom,label+" bottom separator").toBe("0px");
  expect(result.dark,label+" full-screen dark backgrounds").toEqual([]);
  expect(result.missingTranslations,label+" runtime translation lookups").toEqual([]);
  for(const field of result.fieldAudit){
    expect(field.color,label+" field "+field.id).toBe("rgb(17, 20, 24)");
    expect(field.fill,label+" field fill "+field.id).toBe("rgb(17, 20, 24)");
    expect(field.caret,label+" field caret "+field.id).toBe("rgb(17, 20, 24)");
  }
}
async function shot(page,testInfo,locale,name){
  await page.screenshot({path:testInfo.outputPath(locale+"-"+name+".png"),fullPage:true,animations:"disabled"});
  await audit(page,locale+" "+name);
}

test("single light theme, readable forms, translated screens and alerts in all eight locales",async({page,request},testInfo)=>{
  test.setTimeout(480000);
  await ready(page);
  const versions=await page.request.get("/version.json");
  expect(versions.ok()).toBeTruthy();
  expect((await versions.json()).branch).toBe("work/global-auth-redesign");

  for(const locale of locales){
    await setLocale(page,locale);
    await shot(page,testInfo,locale,"01-login");

    await page.locator("#go-register").click();
    await expect(page.locator("#register-step1")).toBeVisible();
    const progressText=await page.evaluate(()=>{const locale=document.documentElement.lang,digits=locale==="fa"?"۰۱۲۳۴۵۶۷۸۹":locale==="ar"?"٠١٢٣٤٥٦٧٨٩":"0123456789",n=v=>String(v).replace(/\d/g,d=>digits[Number(d)]||d);return window.HomaI18n.t("security.progress").replace("{step}",n(1)).replace("{total}",n(4))});
    await expect(page.locator("#onboarding-global-step")).toHaveText(progressText);
    const runtimeLookups=await page.evaluate(()=>["forgot.sent","alert.error","errors.emailTaken","alert.login","alert.forgot","security.progress"].map(key=>window.HomaI18n.inspect(key)));
    expect(runtimeLookups.every(x=>x.dictionaryLoaded&&x.keyExists&&typeof x.value==="string"&&x.value!==x.path),"all auth translation lookups resolve in "+locale).toBeTruthy();
    expect(runtimeLookups.map(x=>x.namespace)).toEqual(["forgot","alert","errors","alert","alert","security"]);
    expect(runtimeLookups.every(x=>x.locale===locale&&!x.usedFallback),"no locale fallback in "+locale).toBeTruthy();
    await expect(page.locator("#onboarding-global-step")).not.toContainText(/security\.|progressStep|progressOf/);
    await shot(page,testInfo,locale,"02-register");

    const availableEmail="theme-available-"+locale+"-"+Date.now()+"@example.test";
    await page.locator("#reg-name").fill("Theme Audit");
    await page.locator("#reg-email").fill(availableEmail);
    await page.locator("#regpass").fill("SecurePass123");
    const confirm=page.locator("#regconfirm");
    await confirm.fill("SecurePass123");
    await confirm.focus();
    const confirmStyle=await confirm.evaluate(el=>({color:getComputedStyle(el).color,fill:getComputedStyle(el).webkitTextFillColor,caret:getComputedStyle(el).caretColor,bg:getComputedStyle(el.closest(".input-wrap")).backgroundColor,ring:getComputedStyle(el.closest(".input-wrap")).boxShadow,type:el.type}));
    expect(confirmStyle).toEqual({color:"rgb(17, 20, 24)",fill:"rgb(17, 20, 24)",caret:"rgb(17, 20, 24)",bg:"rgb(255, 255, 255)",ring:expect.stringContaining("rgba(47, 111, 214"),type:"password"});
    await page.locator("#register-step1 button[type=submit]").click();
    await expect(page.locator("#register-step2")).toBeVisible({timeout:15000});
    await shot(page,testInfo,locale,"03-country");
    await page.locator("#country-open").click();
    await expect(page.locator("#country-sheet")).toBeVisible();
    await shot(page,testInfo,locale,"04-country-picker");
    await page.locator("#country-sheet [data-sheet-close]").last().click();

    await expect(page.locator("#auth-back")).toBeVisible();
    await page.locator("#auth-back").click();
    await expect(page.locator("#login")).toBeVisible();
    await page.locator("#go-forgot").click();
    await expect(page.locator("#forgot")).toBeVisible();
    await shot(page,testInfo,locale,"05-forgot");
    await page.locator("#forgot-email").fill("not-existing-"+locale+"-"+Date.now()+"@example.test");
    // Respect the server-side 2.5s human-form guard instead of bypassing it.
    await page.waitForFunction(()=>{
      const startedAt=Number(document.querySelector("#forgot")?.dataset.startedAt||0);
      return startedAt>0&&Date.now()-startedAt>=2600;
    });
    await page.locator("#forgot button[type=submit]").click();
    await expect(page.locator("#reset-link-sent")).toBeVisible({timeout:15000});
    await expect(page.locator("#reset-link-sent-message")).not.toContainText(/forgot\.sent/);
    await expect(page.locator("#reset-link-sent .recovery-success-icon")).toBeVisible();
    await expect(page.locator("#reset-link-sent-message")).toContainText("not-existing-"+locale);
    await shot(page,testInfo,locale,"06-forgot-sent");
    const alternateLocale=locales[(locales.indexOf(locale)+1)%locales.length];
    await setLocale(page,alternateLocale);
    await expect(page.locator("#reset-link-sent-message")).toContainText("not-existing-"+locale);
    await expect(page.locator("#reset-link-sent-message")).not.toContainText("{email}");
    await setLocale(page,locale);
    await page.locator("#reset-link-sent-back").click();

    await page.evaluate(()=>{
      document.querySelectorAll(".view").forEach(el=>el.classList.add("hidden"));
      document.querySelector("#reset").classList.remove("hidden");
      document.body.dataset.authView="reset";
    });
    await shot(page,testInfo,locale,"07-reset-password");
    await page.evaluate(()=>{
      document.querySelectorAll(".view").forEach(el=>el.classList.add("hidden"));
      document.querySelector("#login").classList.remove("hidden");
      document.body.dataset.authView="login";
    });

    const email="theme-existing-"+locale+"-"+Date.now()+"@example.test";
    const password="SecurePass123";
    const created=await request.post("/api/auth/register",{data:{...guard(),...regional,language:locale,email,name:"Theme Existing",password,confirm:password,account_type:"personal"}});
    expect(created.status(),"create duplicate-email fixture for "+locale).toBe(200);

    await page.locator("#go-register").click();
    await page.locator("#reg-name").fill("Theme Duplicate");
    await page.locator("#reg-email").fill(email);
    await page.locator("#regpass").fill(password);
    await page.locator("#regconfirm").fill(password);
    await page.locator("#register-step1 button[type=submit]").click();
    await expect(page.locator("#global-alert")).toBeVisible({timeout:15000});
    await expect(page.locator("#global-alert-title")).toHaveText(await page.evaluate(()=>window.HomaI18n.t("alert.error")));
    await expect(page.locator("#global-alert-message")).toHaveText(await page.evaluate(()=>window.HomaI18n.t("errors.emailTaken")));
    await expect(page.locator("#global-alert-actions button").nth(0)).toHaveText(await page.evaluate(()=>window.HomaI18n.t("alert.forgot")));
    await expect(page.locator("#global-alert-actions button").nth(1)).toHaveText(await page.evaluate(()=>window.HomaI18n.t("alert.login")));
    if(locale==="fa"){
      await expect(page.locator("#global-alert-title")).toHaveText("خطا");
      await expect(page.locator("#global-alert-message")).toHaveText("این ایمیل قبلاً ثبت شده است. وارد شوید یا رمز خود را بازیابی کنید.");
      await expect(page.locator("#global-alert-actions button").nth(0)).toHaveText("فراموشی رمز");
      await expect(page.locator("#global-alert-actions button").nth(1)).toHaveText("ورود");
    }
    const alertStyle=await page.locator("#global-alert").evaluate(el=>({position:getComputedStyle(el).position,duration:getComputedStyle(el.querySelector("#global-alert-progress")).animationDuration,action:getComputedStyle(el.querySelector(".global-alert-action")).backgroundColor,icon:getComputedStyle(el.querySelector(".global-alert-icon")).color}));
    expect(alertStyle.position).toBe("sticky");
    expect(alertStyle.duration).toBe("20s");
    expect(alertStyle.action).toBe("rgb(47, 111, 214)");
    expect(alertStyle.icon).toBe("rgb(229, 72, 77)");
    await shot(page,testInfo,locale,"08-alert");

    await page.locator('#global-alert-actions [data-alert-action="forgot"]').click();
    await expect(page.locator("#forgot")).toBeVisible();
    await page.locator("#forgot-back").click();
    await expect(page.locator("#login")).toBeVisible();
    await page.locator("#go-register").click();
    await page.locator("#reg-name").fill("Theme Duplicate");
    await page.locator("#reg-email").fill(email);
    await page.locator("#regpass").fill(password);
    await page.locator("#regconfirm").fill(password);
    await page.locator("#register-step1 button[type=submit]").click();
    await expect(page.locator("#global-alert")).toBeVisible();
    await page.locator("#global-alert-close").click();
    await expect(page.locator("#global-alert")).toBeHidden();

    const login=await page.request.post("/api/auth/login",{data:{...guard(),email,password,remember:true}});
    expect(login.status()).toBe(200);
    await page.reload();
    await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
    await expect(page.locator("#welcome")).toBeVisible({timeout:20000});
    await shot(page,testInfo,locale,"09-home");

    await page.evaluate(()=>{
      const welcome=document.querySelector("#welcome");welcome.classList.remove("hidden");
      const settings=document.querySelector("#account-settings");if(settings){settings.open=true;settings.scrollIntoView({block:"start"});}
      document.querySelector("#account-dashboard")?.classList.remove("hidden");
    });
    await shot(page,testInfo,locale,"10-settings");

    await page.evaluate(()=>{
      const lock=document.querySelector("#security-lock-overlay");
      if(lock){lock.classList.remove("hidden");lock.setAttribute("aria-hidden","false");}const welcome=document.querySelector("#welcome");if(welcome){welcome.classList.add("hidden");welcome.setAttribute("aria-hidden","true");welcome.inert=true;}
    });
    await expect(page.locator("#security-lock-overlay")).toBeVisible();
    await shot(page,testInfo,locale,"11-security-lock");
    await page.request.post("/api/auth/logout",{data:guard()});
    await page.reload();
    await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
    await monitorTranslations(page);
  }
});
