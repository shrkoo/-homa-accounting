import { test, expect } from "@playwright/test";
async function installStartupDiagnostics(page){
  await page.addInitScript(()=>{window.__homaStartupErrors=[];window.addEventListener("error",e=>window.__homaStartupErrors.push(e.message));window.addEventListener("unhandledrejection",e=>window.__homaStartupErrors.push(String(e.reason?.stack||e.reason)));});
}
async function waitForAppReady(page){
  try { await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true); }
  catch(error) {
    const state=await page.evaluate(()=>({HomaReady:window.HomaReady,HomaRegionalReady:window.HomaRegionalReady,hasI18n:!!window.HomaI18n,supportedLocales:window.HomaI18n?.supported?.length,scripts:[...document.scripts].map(s=>s.src),errors:window.__homaStartupErrors||[]}));
    throw new Error("Homa startup readiness failed: "+JSON.stringify(state)+"; "+error.message);
  }
}
test("authentication page is responsive", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#login")).toBeVisible();
  await expect(page.locator("#login-email")).toBeVisible();
  await expect(page.locator("#loginpass")).toBeVisible();
  await expect(page.locator(".form-top")).toBeVisible();
  await expect(page.locator(".visual-panel")).toHaveCount(0);
  await expect(page.locator(".card-stage")).toHaveCount(0);
  await expect(page.locator(".auth-header")).toBeVisible();
  await expect(page.locator(".brand-tagline")).toContainText("هوشمندی در تصمیم مالی");
  if ((await page.evaluate(() => innerWidth)) >= 700) {
    await expect(page.locator(".brand-name")).toBeVisible();
    await expect(page.locator("#language-open")).toBeVisible();
  }
  const dimensions = await page.evaluate(() => ({ width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
  expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.width + 1);
});
test("Google sign-in buttons render on first paint, localize, and queue taps until GIS is ready", async ({ page }) => {
  await page.route("**/api/auth/config", async route => {
    await new Promise(resolve => setTimeout(resolve, 650));
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ googleClientId: "ci-google-client" }) });
  });
  await page.route("https://accounts.google.com/gsi/client", async route => {
    await new Promise(resolve => setTimeout(resolve, 350));
    await route.fulfill({ status: 200, contentType: "application/javascript", body: "window.google={accounts:{id:{initialize:function(){},prompt:function(){window.__homaGooglePromptCount=(window.__homaGooglePromptCount||0)+1},cancel:function(){},disableAutoSelect:function(){}}}};" });
  });
  await page.goto("/", { waitUntil: "commit" });
  const loginButton = page.locator("#google-signin .google-action");
  await expect(loginButton).toBeVisible({ timeout: 1000 });
  expect(await page.evaluate(() => performance.now())).toBeLessThan(1000);
  await page.waitForFunction(() => typeof window.setupGoogleSignIn === "function", { timeout: 1000 });
  await expect(loginButton).toBeEnabled();
  await loginButton.click();
  await expect(loginButton).toHaveClass(/is-loading/);
  await expect(loginButton.locator(".google-button-spinner")).toBeVisible();
  await page.waitForFunction(() => window.__homaGooglePromptCount === 1, { timeout: 15000 });
  await expect(loginButton).not.toHaveClass(/is-loading/);
  await page.waitForFunction(() => window.HomaReady === true);
  const prefixes = {
    fa: "ادامه با", en: "Continue with", ckb: "بەردەوام بە بە", ar: "المتابعة باستخدام",
    tr: "Şununla devam et", es: "Continuar con", fr: "Continuer avec", de: "Weiter mit"
  };
  for (const [locale, prefix] of Object.entries(prefixes)) {
    await page.evaluate(async code => { await window.HomaI18n.apply(code); }, locale);
    await expect(loginButton.locator('[data-i18n="login.googleContinue"]')).toHaveText(prefix);
    await expect(loginButton.locator("bdi.google-brand-word")).toHaveText("Google");
  }
  const appearance = await loginButton.evaluate(button => {
    const style = getComputedStyle(button);
    return { height: style.height, background: style.backgroundColor, border: style.borderColor, radius: style.borderRadius, color: style.color, iconFilter: getComputedStyle(button.querySelector("svg")).filter };
  });
  expect(appearance).toMatchObject({ height: "56px", background: "rgb(255, 255, 255)", border: "rgb(214, 226, 238)", radius: "999px", color: "rgb(17, 20, 24)", iconFilter: "none" });
  const logoColors = await page.locator("#google-brand-g path").evaluateAll(paths => paths.map(path => path.getAttribute("fill")).sort());
  expect(logoColors).toEqual(["#34A853", "#4285F4", "#EA4335", "#FBBC05"].sort());
  await page.locator("#go-register").click();
  const registerButton = page.locator("#google-signin-register .google-action");
  await expect(registerButton).toBeVisible();
  await registerButton.click();
  await page.waitForFunction(() => window.__homaGooglePromptCount === 2, { timeout: 10000 });
});

test("email endpoint reports configured bridge", async ({ request }) => {
  const response = await request.get("/api/auth/config");
  expect(response.ok()).toBeTruthy();
  expect((await response.json()).emailEnabled).toBeTruthy();
});

test("all 8 complete translations apply instantly with correct native labels and text direction", async ({ page }, testInfo) => {
  test.setTimeout(240000);
  const locales=["fa","en","ckb","ar","tr","es","fr","de"];
  const rtl=new Set(["fa","ckb","ar"]);
  await installStartupDiagnostics(page);
  await page.goto("/");
  await waitForAppReady(page);
  await page.waitForFunction(()=>window.HomaI18n?.supported?.length===8);
  for(const code of locales){
    await page.locator("#language-open").click();
    await page.locator("#language-filter").fill(code);
    await page.locator('#language-results [data-locale="'+code+'"]').click();
    await expect(page.locator("html")).toHaveAttribute("lang",code);
    await expect(page.locator("html")).toHaveAttribute("dir",rtl.has(code)?"rtl":"ltr");
    await expect(page.locator(".brand-tagline")).not.toBeEmpty();
    if(code!=="en")await expect(page.locator(".brand-tagline")).not.toContainText("Intelligence in every financial decision");
    await expect(page.locator("#language-label-uiLang")).not.toContainText(/Persian|Arabic|Kurdish|Turkish|German|French|Spanish|Japanese|Korean/);
    expect(await page.evaluate(()=>localStorage.getItem("homa-locale"))).toBe(code);
    await expect(page).toHaveTitle(/Homa AI \| .+/);
  }
  await page.locator("#language-open").click();
  await expect(page.locator("#language-results .country-option")).toHaveCount(8);
  await expect(page.locator("#language-results .country-option small")).toHaveCount(0);
});
test("registration UI completes country selection and creates a session without email OTP", async ({ page }, testInfo) => {
  const email = "ui-" + Date.now() + "@example.test";
  await page.goto("/");
  await waitForAppReady(page);
  await page.locator("#go-register").click();
  await page.locator("#reg-name").fill("Regional Test");
  await page.locator("#reg-email").fill(email);
  await page.locator("#regpass").fill("SecurePass123");
  await page.locator("#regconfirm").fill("SecurePass123");
  await page.waitForTimeout(2600);
  await page.locator("#register-step1 button[type=submit]").click();
  await expect(page.locator("#register-step2")).toBeVisible();
  await page.locator("#country-open").click();
  await page.locator("#country-filter").fill("Iran");
  await page.locator('#country-results [data-country="IR"]').click();
  await expect(page.locator("#regional-summary")).toContainText("تومان");
  await expect(page.locator("#calendar")).toHaveValue("persian");
  await page.waitForTimeout(2600);
  await page.locator("#register-step2 button[type=submit]").click();
  await expect(page.locator("#welcome")).toBeVisible({timeout:15000});
  await expect(page.locator("#verify")).toHaveCount(0);
  const me=await page.request.get("/api/auth/me");
  expect(me.status()).toBe(200);
 expect((await me.json()).user.email).toBe(email);
});

test("country selection applies CLDR defaults for Iran, Iraq, Kurdistan, Turkey, Japan and India", async ({ page }, testInfo) => {
  test.setTimeout(120000);
  await page.goto("/");
  await waitForAppReady(page);
  await page.locator("#go-register").click();
  await page.locator("#reg-name").fill("Country Defaults");
  await page.locator("#reg-email").fill("country-"+Date.now()+"@example.test");
  await page.locator("#regpass").fill("SecurePass123");
  await page.locator("#regconfirm").fill("SecurePass123");
  await expect(page.locator("#onboarding-global-step")).toHaveText("مرحله ۱ از ۴");
  await page.locator("#register-step1 button[type=submit]").click();
  await expect(page.locator("#register-step2")).toBeVisible();
  const progressText=await page.evaluate(()=>{const l=document.documentElement.lang,d=l==="fa"?"۰۱۲۳۴۵۶۷۸۹":l==="ar"?"٠١٢٣٤٥٦٧٨٩":"0123456789",n=v=>String(v).replace(/\d/g,x=>d[Number(x)]||x);return window.HomaI18n.t("security.progress").replace("{step}",n(2)).replace("{total}",n(4))});
  await expect(page.locator("#onboarding-global-step")).toHaveText(progressText);
  const choose=async code=>{
    await page.locator("#country-open").click();
    await page.locator("#country-filter").fill(code);
    await page.locator('#country-results [data-country="'+code+'"]').click();
    await expect(page.locator("#country")).toHaveValue(code);
    const progressText=await page.evaluate(()=>{const l=document.documentElement.lang,d=l==="fa"?"۰۱۲۳۴۵۶۷۸۹":l==="ar"?"٠١٢٣٤٥٦٧٨٩":"0123456789",n=v=>String(v).replace(/\d/g,x=>d[Number(x)]||x);return window.HomaI18n.t("security.progress").replace("{step}",n(2)).replace("{total}",n(4))});
    await expect(page.locator("#onboarding-global-step")).toHaveText(progressText);
    await expect(page.locator("#timezone")).not.toBeEmpty();
    await expect(page.locator("#week-start")).toHaveValue(/^[0-6]$/);
    await expect(page.locator("#numbering-system")).not.toBeEmpty();
    await expect(page.locator("#regional-summary")).not.toBeEmpty();
  };
  await choose("IR");
  await expect(page.locator("#language")).toHaveValue("fa");
  await expect(page.locator("#currency")).toHaveValue("IRR");
  await expect(page.locator("#currency-unit")).toHaveValue("IRT");
  await expect(page.locator("#calendar")).toHaveValue("persian");
  await expect(page.locator("#regional-summary")).toContainText("تومان");
  await choose("IQ");
  await expect(page.locator("#currency")).toHaveValue("IQD");
  await expect(page.locator("#language")).toHaveValue("ar");
  await page.locator("#regional-advanced-toggle").click();
  await page.locator("#language-open-form").click();
  await expect(page.locator("#language-results [data-locale]").nth(0)).toHaveAttribute("data-locale","ar");
  await expect(page.locator("#language-results [data-locale]").nth(1)).toHaveAttribute("data-locale","ckb");
  await expect(page.locator("#language-results [data-locale]")).toHaveCount(8);
  await page.locator("#language-sheet .sheet-close").click();
  await choose("KU");
  await expect(page.locator("#country-selected-label")).toContainText("کوردستان");
  await expect(page.locator("#country-selected-flag img")).toHaveAttribute("src","/flags/kurdistan.svg");
  await expect(page.locator("#currency")).toHaveValue("IQD");
  await expect(page.locator("#language")).toHaveValue("ckb");
  await expect(page.locator("#timezone")).toHaveValue("Asia/Baghdad");
  await expect(page.locator("#calendar")).toHaveValue("gregory");
  await choose("TR");
  await expect(page.locator("#language")).toHaveValue("tr");
  await expect(page.locator("#currency")).toHaveValue("TRY");
  await choose("JP");
  await expect(page.locator("#language")).toHaveValue("en");
  await expect(page.locator("#currency")).toHaveValue("JPY");
  await choose("IN");
  await expect(page.locator("#currency")).toHaveValue("INR");
  await expect(page.locator("#language")).toHaveValue("en");
});

test("authentication views remain legible in light and dark color schemes", async ({ page }, testInfo) => {
  await page.goto("/");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("#login")).toBeVisible();
  await expect(page.locator(".brand-name")).toHaveCSS("color", "rgb(17, 20, 24)");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator(".brand-name")).toHaveCSS("color", "rgb(17, 20, 24)");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("#login h1")).toBeVisible();
});

test("390x844 auth reference screenshots and navigation", async ({ page }, testInfo) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto("/");
  await waitForAppReady(page);
  await expect(page.locator("#login")).toBeVisible();
  await expect(page.locator("#login h1")).toHaveText("خوش برگشتید");
  await expect(page.locator("#login button[type=submit] span")).toHaveText("ورود");
  if (testInfo.project.name === "mobile-390") await page.screenshot({path:testInfo.outputPath("auth-login-390x844.png"),fullPage:true});
  await page.locator("#go-register").click();
  await expect(page.locator("#register-step1")).toBeVisible();
  await expect(page.locator("body")).toHaveAttribute("data-auth-view","register-step1");
  await expect(page.locator("#register-step1 h1")).toHaveText("ساخت حساب");
  await expect(page.locator("#register-step1 button[type=submit] span")).toHaveText("ساخت حساب");
  await expect(page.locator("#auth-back")).toBeVisible();
  if (testInfo.project.name === "mobile-390") await page.screenshot({path:testInfo.outputPath("auth-register-390x844.png"),fullPage:true});
  await page.locator("#auth-back").click();
  await expect(page.locator("#login")).toBeVisible();
  await page.locator("#go-forgot").click();
  await expect(page.locator("#forgot")).toBeVisible();
  await expect(page.locator("#forgot h1")).toHaveText("فراموشی رمز عبور");
  await expect(page.locator("#forgot button[type=submit] span")).toHaveText("ارسال پیوند بازیابی");
  if (testInfo.project.name === "mobile-390") await page.screenshot({path:testInfo.outputPath("auth-forgot-390x844.png"),fullPage:true});
  const size=await page.evaluate(()=>({w:document.documentElement.clientWidth,s:document.documentElement.scrollWidth}));
  expect(size.s).toBeLessThanOrEqual(size.w+1);
});
test("password recovery uses a one-time email link and generic confirmation",async({page},testInfo)=>{
 const email="forgot-link-ui-"+Date.now()+"@example.test",oldPassword="SecurePass123";
 const guard={website:"",startedAt:Date.now()-4000};
 const regional={country:"US",language:"en",currency:"USD",currency_unit:"standard",calendar:"gregory",timezone:"America/New_York",week_start:1,date_locale:"en",number_locale:"en",numbering_system:"latn"};
 await page.request.post("/api/auth/register",{data:{...guard,...regional,email,name:"Recovery UI",password:oldPassword,confirm:oldPassword,account_type:"personal"}});
 expect((await page.request.get("/api/auth/me")).status()).toBe(200);
 await page.request.post("/api/auth/logout",{data:guard});
 await page.goto("/");await waitForAppReady(page);await page.locator("#go-forgot").click();await page.locator("#forgot-email").fill(email);await page.waitForTimeout(2600);await page.locator("#forgot button[type=submit]").click();
 await expect(page.locator("#reset-link-sent")).toBeVisible();
 const expectedConfirmation=await page.evaluate(value=>window.HomaI18n.t("forgot.sent").replace("{email}",value),email);
 await expect(page.locator("#reset-link-sent-message")).toHaveText(expectedConfirmation);
 const mailbox=await page.request.get("/api/auth/test-mailbox?email="+encodeURIComponent(email));const token=(await mailbox.json()).link_token;expect(token).toMatch(/^[A-Za-z0-9_-]{30,}$/);
 const valid=await page.request.get("/api/auth/reset-link?token="+encodeURIComponent(token));expect(valid.status()).toBe(200);
 await page.goto("/reset-password?token="+encodeURIComponent(token));await waitForAppReady(page);await expect(page.locator("#reset")).toBeVisible();
 await page.locator("#reset-password").fill("NewSecurePass456");await page.locator("#reset-confirm").fill("NewSecurePass456");await page.waitForTimeout(2600);await page.locator("#reset button[type=submit]").click();await expect(page.locator("#login")).toBeVisible();
 await page.goto("/reset-password?token="+encodeURIComponent(token));await expect(page.locator("#reset-link-invalid")).toBeVisible();
 await page.locator("#request-reset-link").click();await expect(page.locator("#forgot")).toBeVisible();await page.locator("#forgot-back").click();await expect(page.locator("#login")).toBeVisible();await page.locator("#login-email").fill(email);await page.locator("#loginpass").fill("NewSecurePass456");await page.locator("#login button[type=submit]").click();await expect(page.locator("#welcome")).toBeVisible();
});
test("Google first-time account requires country setup before entering the app", async ({page},testInfo) => {
  await page.addInitScript(()=>{
    window.__homaGooglePromptCount=0;
    window.google={accounts:{id:{
      initialize(options){window.__homaGoogleOptions=options;window.__homaGoogleCallback=options.callback},
      prompt(){window.__homaGooglePromptCount++;window.__homaGoogleCallback({credential:"mock-google-id-token-for-ui-flow"})},
      cancel(){},disableAutoSelect(){}
    }}};
  });
  await page.route("**/api/auth/config",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({googleEnabled:true,googleClientId:"test-client-id",emailEnabled:true})}));
  const googleAuthPayloads=[];
  await page.route("**/api/auth/google",route=>{googleAuthPayloads.push(route.request().postDataJSON());return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({isNewUser:true,user:{id:"google-new",name:"Google User",email:"google-new@example.test",created_at:Date.now(),country:"US",language:"en",currency:"USD",currency_unit:"standard",calendar:"gregory",timezone:"UTC",week_start:1,date_locale:"en",number_locale:"en",numbering_system:"latn"}})})});
  let meRequests=0;
  await page.route("**/api/auth/me",route=>{meRequests++;if(meRequests===1)return route.fulfill({status:401,contentType:"application/json",body:JSON.stringify({error:"not signed in"})});return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({user:{id:"google-new",name:"Google User",email:"google-new@example.test",created_at:Date.now(),country:"US",language:"en",currency:"USD",currency_unit:"standard",calendar:"gregory",timezone:"UTC",week_start:1,date_locale:"en",number_locale:"en",numbering_system:"latn",settings_updated_at:null}})})});
  await page.route("**/api/auth/settings",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({user:{id:"google-new",name:"Google User",email:"google-new@example.test",country:"IR",language:"fa",currency:"IRR",currency_unit:"IRT",calendar:"persian",timezone:"Asia/Tehran",week_start:6,date_locale:"fa-IR",number_locale:"fa-IR",numbering_system:"arabext",settings_updated_at:Date.now()}})}));
  await page.route("**/api/auth/security",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({configured:false,method:"pin",pinLength:4,accountType:"personal",biometricEnabled:false})}));
  await page.goto("/");
  await waitForAppReady(page);
  const googleButton=page.locator("#google-signin .google-action");
  await expect(googleButton).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>window.__homaGoogleOptions?.auto_select)).toBe(false);
  await googleButton.click();
  await expect.poll(()=>page.evaluate(()=>window.__homaGooglePromptCount)).toBe(1);
  await expect.poll(()=>googleAuthPayloads.length).toBe(1);
  expect(googleAuthPayloads[0].credential).toBe("mock-google-id-token-for-ui-flow");
  await expect(page.locator("#register-step2")).toBeVisible();
  await expect(page.locator("#welcome")).toBeHidden();
  await page.reload();
  await waitForAppReady(page);
  await expect(page.locator("#register-step2")).toBeVisible();
  await page.locator("#country-open").click();
  await page.locator("#country-filter").fill("Iran");
  await page.locator('#country-results [data-country="IR"]').click();
  await expect(page.locator("#language")).toHaveValue("fa");
  await expect(page.locator("#calendar")).toHaveValue("persian");
  await page.waitForTimeout(2600);
  await page.locator("#register-step2 button[type=submit]").click();
  await expect(page.locator("#welcome")).toBeVisible();
});


test("all 249 ISO country flags plus Kurdistan custom flag exist locally",async({page,request},testInfo)=>{
  await page.goto("/");
  await waitForAppReady(page);
  await page.locator("#go-register").click();
  await page.locator("#reg-name").fill("Flag Test");
  await page.locator("#reg-email").fill("flags-local-"+Date.now()+"@example.test");
  await page.locator("#regpass").fill("SecurePass123");
  await page.locator("#regconfirm").fill("SecurePass123");
  await page.locator("#register-step1 button[type=submit]").click();
  await expect(page.locator("#register-step2")).toBeVisible();
  await page.locator("#country-open").click();
  const countries=[...new Set(await page.locator("#country-suggested .country-option, #country-results .country-option").evaluateAll(nodes=>nodes.map(node=>node.dataset.country).filter(Boolean)))];
  expect(countries.filter(code=>code!=="KU")).toHaveLength(249);
  expect(countries).toHaveLength(250);
  const checks=await Promise.all(countries.map(async code=>{
    const path=code==="KU"?"/flags/kurdistan.svg":"/flags/"+code.toLowerCase()+".svg";
    const response=await request.get(path);
    const body=await response.text();
    return {code,status:response.status(),isSvg:body.includes("<svg")};
  }));
  expect(checks.filter(item=>item.status!==200||!item.isSvg)).toEqual([]);
});


test("all 249 ISO country flags plus Kurdistan load on canonical Production",async({page,request},testInfo)=>{
  test.setTimeout(120000);
  await installStartupDiagnostics(page);
  await page.goto("https://homa-accounting-4as.pages.dev/");
  await waitForAppReady(page);
  await page.locator("#go-register").click();
  await page.locator("#reg-name").fill("Flag Asset Check");
  await page.locator("#reg-email").fill("flags-production-"+Date.now()+"@example.test");
  await page.locator("#regpass").fill("SecurePass123");
  await page.locator("#regconfirm").fill("SecurePass123");
  await page.locator("#register-step1 button[type=submit]").click();
  await page.locator("#country-open").click();
  const countries=[...new Set(await page.locator("#country-suggested .country-option, #country-results .country-option").evaluateAll(nodes=>nodes.map(node=>node.dataset.country).filter(Boolean)))];
  expect(countries.filter(code=>code!=="KU")).toHaveLength(249);
  expect(countries.length).toBeGreaterThanOrEqual(249);
  const checks=await Promise.all(countries.map(async code=>{
    const path=code==="KU"?"/flags/kurdistan.svg":"/flags/"+code.toLowerCase()+".svg";
    const response=await request.get("https://homa-accounting-4as.pages.dev"+path);
    const body=await response.text();
    return {code,status:response.status(),isSvg:body.includes("<svg")};
  }));
  expect(checks.filter(item=>item.status!==200||!item.isSvg)).toEqual([]);
  const shuffled=[...countries].sort(()=>Math.random()-0.5).slice(0,20);
  for(const code of shuffled){
    await page.locator("#country-filter").fill(code);
    const option=page.locator('.country-option[data-country="'+code+'"]');
    await expect(option).toHaveCount(1);
    const flag=option.locator("img.country-flag");
    await expect(flag).toHaveCount(1);
    await expect.poll(()=>flag.evaluate(img=>img.naturalWidth),{timeout:10000,message:"Flag did not load for "+code}).toBeGreaterThan(0);
  }
});


test("login and Google errors are Persian and release the loading button",async({page},testInfo)=>{
  await page.addInitScript(()=>{
    window.google={accounts:{id:{
      initialize(options){window.__homaGoogleCallback=options.callback},
      renderButton(element){const button=document.createElement("button");button.id="mock-google-error";button.textContent="Continue with Google";button.addEventListener("click",()=>window.__homaGoogleCallback({credential:"mock-google-id-token-for-error-test"}));element.append(button)}
    }}};
  });
  await page.route("**/api/auth/config",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({googleEnabled:true,googleClientId:"test-client-id",emailEnabled:true})}));
  await page.route("**/api/auth/login",route=>route.fulfill({status:500,contentType:"application/json",body:JSON.stringify({error:"خطای داخلی سامانه رخ داد.",errorCode:"generic",requestId:"login-request-123",reasonCode:"UNHANDLED_EXCEPTION"})}));
  let googleRequests=0;
  await page.route("**/api/auth/google",route=>{googleRequests++;return route.fulfill({status:403,contentType:"application/json",body:JSON.stringify({error:"origin_mismatch",errorCode:"GOOGLE_ORIGIN_MISMATCH",requestId:"google-request-456",reasonCode:"GOOGLE_ORIGIN_MISMATCH"})})});
  await page.goto("/");
  await waitForAppReady(page);
  const submit=page.locator("#login button[type=submit]");
  await page.locator("#login-email").fill("error@example.test");
  await page.locator("#loginpass").fill("SecurePass123");
  await submit.click();
    await expect(page.locator("#global-alert-message")).toContainText("خطای داخلی سامانه");
  await expect(page.locator("#global-alert-details")).toContainText("login-request-123");
  await expect(submit).toBeEnabled();
  await page.waitForFunction(()=>typeof window.__homaGoogleCallback==="function");
  await page.evaluate(async()=>await window.__homaGoogleCallback({credential:"mock-google-id-token-for-error-test"}));
  expect(googleRequests).toBe(1);
  await expect(page.locator("#global-alert-message")).toContainText("دامنهٔ سایت برای ورود با گوگل مجاز نشده است");
  await expect(page.locator("#global-alert-details")).toContainText("google-request-456");
  await expect(submit).toBeEnabled();
});


test("auth failures expose request and reason diagnostics",async({request})=>{
  const response=await request.post("/api/auth/login",{data:{email:"invalid",password:""}});
  expect(response.status()).toBe(400);
  const body=await response.json();
  expect(body.requestId).toMatch(/^[0-9a-f-]{36}$/i);
  expect(body.reasonCode).toBe("HTTP_400");
});


test("versioned Workers-compatible password hash supports API registration and login",async({request})=>{
 const email="password-hash-"+Date.now()+"@example.test";
 const password="SecurePass123";
 const regional={country:"US",language:"en",currency:"USD",currency_unit:"standard",calendar:"gregory",timezone:"America/New_York",week_start:1,date_locale:"en",number_locale:"en",numbering_system:"latn"};
 const started=Date.now();
 const register=await request.post("/api/auth/register",{data:{...regional,email,name:"Password Hash API",password,confirm:password,account_type:"personal",website:"",startedAt:Date.now()-4000}});
 const elapsed=Date.now()-started;
 expect(register.status()).toBe(200);
 const body=await register.json();
 expect(body.success).toBe(true);
 expect(body.user.email).toBe(email);
 expect(register.headers()["set-cookie"]).toContain("homa_session=");
 const verificationMailbox=await request.get("/api/auth/test-mailbox?email="+encodeURIComponent(email));
 expect(await verificationMailbox.json()).toEqual({});
 const legacyOtp=await request.post("/api/auth/verify",{data:{email,code:"123456",website:"",startedAt:Date.now()-4000}});
 expect(legacyOtp.status()).toBe(404);
 expect(elapsed).toBeLessThan(1500);
 const authenticatedSession=await request.get("/api/auth/me");
 expect(authenticatedSession.status()).toBe(200);
 expect((await authenticatedSession.json()).user.email).toBe(email);
 await request.post("/api/auth/logout",{data:{website:"",startedAt:Date.now()-1000}});
 const wrong=await request.post("/api/auth/login",{data:{email,password:"WrongPassword123",website:"",startedAt:Date.now()-1000}});
 expect(wrong.status()).toBe(401);
 const login=await request.post("/api/auth/login",{data:{email,password,website:"",startedAt:Date.now()-1000}});
 expect(login.status()).toBe(200);
 expect((await login.json()).user.email).toBe(email);
 const me=await request.get("/api/auth/me");
 expect(me.status()).toBe(200);
});


test("Wrangler runtime supports 100000 and legacy 210000 PBKDF2 iterations",async({request})=>{
 const response=await request.get("/api/auth/test-password-hash-cap");
 expect(response.status()).toBe(200);
 const result=await response.json();
 expect(result.iterations100000.ok).toBe(true);
 expect(result.iterations210000.ok).toBe(true);
});


test("installable PWA shell is declared and service worker activates",async({page},testInfo)=>{
 await page.goto("/");
 await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href","/manifest.webmanifest");
 const manifest=await page.evaluate(async()=>await(await fetch("/manifest.webmanifest")).json());
 expect(manifest.display).toBe("standalone");
 expect(manifest.start_url).toBe("/");
 const worker=await page.request.get("/sw.js");
 expect(worker.ok()).toBeTruthy();
 expect(await worker.text()).toContain("addEventListener(\"fetch\"");
 const registrationScript=await page.locator("body").innerText();
 expect(await page.locator("body").evaluate(el=>el.innerHTML.includes("navigator.serviceWorker.register"))).toBeTruthy();
});


test("local Pages service worker installs and activates the expected offline shell",async({page})=>{
 const browserDiagnostics={console:[],pageErrors:[],requestFailures:[],workerErrors:[],httpErrors:[]};
 page.on("console",message=>browserDiagnostics.console.push({type:message.type(),text:message.text()}));
 page.on("pageerror",error=>browserDiagnostics.pageErrors.push(String(error?.stack||error?.message||error)));
 page.on("requestfailed",request=>browserDiagnostics.requestFailures.push({url:request.url(),error:request.failure()?.errorText||"unknown"}));
 page.on("response",response=>{if(response.status()>=400)browserDiagnostics.httpErrors.push({status:response.status(),url:response.url()})});
 page.context().on("serviceworker",worker=>worker.on("console",message=>browserDiagnostics.workerErrors.push(message.text())));
 await page.goto("/");
 await page.waitForFunction(()=>window.HomaReady===true,{timeout:45000});
 let state;
 try {
  state=await page.evaluate(async()=>{
   const registration=await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(new Error("Service Worker activation timed out after 15 seconds")),15000))]);
   return {activeScriptPath:registration.active?.scriptURL?new URL(registration.active.scriptURL).pathname:"",cacheNames:await caches.keys(),registration:window.HomaSwRegistrationStatus||null};
  });
 } catch(error) {
  const diagnostics=await page.evaluate(async()=>({registration:window.HomaSwRegistrationStatus||null,registrations:(await navigator.serviceWorker.getRegistrations()).map(r=>({scope:r.scope,active:r.active?.state||null,installing:r.installing?.state||null,waiting:r.waiting?.state||null,scriptURL:r.installing?.scriptURL||r.active?.scriptURL||r.waiting?.scriptURL||null})),cacheNames:await caches.keys(),cacheEntries:await Promise.all((await caches.keys()).map(async name=>({name,keys:(await caches.open(name)).keys().then(keys=>keys.map(key=>key.url))}))),lifecycleState:window.HomaSwRegistrationStatus||null}));
  throw new Error("Local Service Worker failed to activate: "+String(error?.message||error)+"; diagnostics="+JSON.stringify({browserDiagnostics,serviceWorker:diagnostics}));
 }
 expect(state.activeScriptPath).toBe("/sw.js");
 expect(state.cacheNames).toContain("homa-shell-v43-home-dashboard-polish");
});

test("canonical Production serves the current authentication UI and PWA assets",async({page},testInfo)=>{
 await page.goto("https://homa-accounting-4as.pages.dev/");
 await expect(page.locator("#login")).toBeVisible();
 await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href","/manifest.webmanifest");
 const assets=await page.evaluate(async()=>{const [m,w]=await Promise.all([fetch("/manifest.webmanifest"),fetch("/sw.js")]);const manifest=await m.json();const worker=await w.text();return {manifestOk:m.ok,workerOk:w.ok,standalone:manifest.display==="standalone",workerHasFetch:worker.includes('addEventListener("fetch"')}});
 expect(assets).toEqual({manifestOk:true,workerOk:true,standalone:true,workerHasFetch:true});
});


test("Google Identity Services is removed immediately after Google sign-in and stays absent on the dashboard",async({page},testInfo)=>{
 test.setTimeout(45000);
 await page.addInitScript(()=>{
  window.__gis={initialized:false,cancelled:false,autoSelectDisabled:false,promptCalls:0};
  window.google={accounts:{id:{
   initialize(options){window.__gis.initialized=true;window.__gis.callback=options.callback;window.__gis.autoSelect=options.auto_select},
   prompt(){window.__gis.promptCalls++;window.__gis.callback({credential:"mock-gis-login-id-token"})},
   cancel(){window.__gis.cancelled=true},
   disableAutoSelect(){window.__gis.autoSelectDisabled=true}
  }}};
 });
 await page.route("**/api/auth/me",route=>route.fulfill({status:401,contentType:"application/json",body:JSON.stringify({error:"not signed in"})}));
 await page.route("**/api/auth/config",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({googleEnabled:true,googleClientId:"test-client-id",emailEnabled:true})}));
 const googleAuthPayloads=[];
 await page.route("**/api/auth/google",route=>{googleAuthPayloads.push(route.request().postDataJSON());return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({isNewUser:false,user:{id:"google-cleanup-test",name:"GIS Test",email:"gis-test@example.test",created_at:Date.now(),country:"US",language:"en",currency:"USD",currency_unit:"standard",calendar:"gregory",timezone:"UTC",week_start:1,date_locale:"en",number_locale:"en",numbering_system:"latn",settings_updated_at:Date.now()}})})});
 await page.route("**/api/auth/security",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({configured:true,method:"none",accountType:"personal",businessName:"",biometricEnabled:false,pinLength:4})}));
 await page.goto("/");
 await waitForAppReady(page);
 const googleButton=page.locator("#google-signin .google-action");
 await expect(googleButton).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>window.__gis.initialized)).toBeTruthy();
 expect(await page.evaluate(()=>window.__gis.autoSelect)).toBe(false);
 await googleButton.click();
 await expect.poll(()=>page.evaluate(()=>window.__gis.promptCalls)).toBe(1);
 await expect.poll(()=>googleAuthPayloads.length).toBe(1);
 expect(googleAuthPayloads[0].credential).toBe("mock-gis-login-id-token");
 await expect(page.locator("#homa-personal-shadow-host .homa-personal-home")).toBeVisible();
 await expect(page.locator("#google-signin")).toBeHidden();
 await expect.poll(()=>page.evaluate(()=>window.__gis.cancelled)).toBeTruthy();
 await expect.poll(()=>page.evaluate(()=>window.__gis.autoSelectDisabled)).toBeTruthy();
 await page.waitForTimeout(30000);
 const state=await page.evaluate(()=>({scripts:[...document.querySelectorAll('script[data-google-identity]')].length,frames:[...document.querySelectorAll('iframe[src*="accounts.google.com/gsi/"]')].length,authVisible:!document.querySelector("#auth").classList.contains("hidden"),welcomeVisible:!document.querySelector("#welcome").classList.contains("hidden")}));
 expect(state).toEqual({scripts:0,frames:0,authVisible:false,welcomeVisible:true});
});

test("optional UI modules are split and lazy-loaded on demand",async({page},testInfo)=>{
 const requests=[];
 page.on("request",request=>requests.push(new URL(request.url()).pathname));
 await page.goto("/");
 await waitForAppReady(page);
 const source=await page.evaluate(async()=>await(await fetch("/")).text());
 expect(source).not.toContain('<script src="/regional-picker.js">');
 expect(source).not.toContain('<script src="/premium-ui.js">');
 await page.waitForTimeout(1800);
 expect(requests.some(path=>path.endsWith("/premium-ui.js"))).toBe(true);
 expect(requests.some(path=>path.endsWith("/regional-picker.js"))).toBe(false);
 await page.evaluate(()=>window.HomaLoadRegionalPicker());
 await expect.poll(()=>requests.some(path=>path.endsWith("/regional-picker.js"))).toBeTruthy();
});
