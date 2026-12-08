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
  await expect(page.locator(".brand-tagline")).toContainText("هوشمندی در هر تصمیم مالی");
  if ((await page.evaluate(() => innerWidth)) >= 700) {
    await expect(page.locator(".brand-name")).toBeVisible();
    await expect(page.locator("#language-open")).toBeVisible();
  }
  const dimensions = await page.evaluate(() => ({ width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
  expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.width + 1);
});
test("email endpoint reports configured bridge", async ({ request }) => {
  const response = await request.get("/api/auth/config");
  expect(response.ok()).toBeTruthy();
  expect((await response.json()).emailEnabled).toBeTruthy();
});

test("all 30 translations apply instantly with correct native labels and text direction", async ({ page }, testInfo) => {
  if(testInfo.project.name!=="desktop") test.skip();
  test.setTimeout(240000);
  const locales=["fa","prs","en","ar","ckb","kmr","tr","az","ur","ps","he","ru","de","fr","es","pt","it","zh","ja","ko","hi","bn","id","ms","nl","pl","uk","sv","th","vi"];
  const rtl=new Set(["fa","prs","ar","ckb","ur","ps","he"]);
  await installStartupDiagnostics(page);
  await page.goto("/");
  await waitForAppReady(page);
  await page.waitForFunction(()=>window.HomaI18n?.supported?.length===30);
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
    await expect(page).toHaveTitle(/HomaAi \| .+/);
  }
  await page.locator("#language-open").click();
  await expect(page.locator("#language-results .country-option")).toHaveCount(30);
  await expect(page.locator("#language-results .country-option small")).toHaveCount(0);
});
test("registration UI completes country selection and email verification", async ({ page }, testInfo) => {
  if(testInfo.project.name!=="mobile-390") test.skip();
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
  await expect(page.locator("#verify")).toBeVisible();
  const mailbox = await page.request.get("/api/auth/test-mailbox?email=" + encodeURIComponent(email));
  const code = (await mailbox.json()).code;
  for (const [i, digit] of [...code].entries()) await page.locator(".otp-digit[data-otp-target=verify-code]").nth(i).fill(digit);
  await page.waitForTimeout(2600);
  await page.locator("#verify button[type=submit]").click();
  await expect(page.locator("#welcome")).toBeVisible();
});

test("country selection applies CLDR defaults for Iran, Iraq, Turkey, Japan and India", async ({ page }, testInfo) => {
  if(testInfo.project.name!=="desktop") test.skip();
  test.setTimeout(120000);
  await page.goto("/");
  await waitForAppReady(page);
  await page.locator("#go-register").click();
  await page.locator("#reg-name").fill("Country Defaults");
  await page.locator("#reg-email").fill("country-"+Date.now()+"@example.test");
  await page.locator("#regpass").fill("SecurePass123");
  await page.locator("#regconfirm").fill("SecurePass123");
  await page.locator("#register-step1 button[type=submit]").click();
  const choose=async code=>{
    await page.locator("#country-open").click();
    await page.locator("#country-filter").fill(code);
    await page.locator('#country-results [data-country="'+code+'"]').click();
    await expect(page.locator("#country")).toHaveValue(code);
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
  await page.locator("#language-open-form").click();
  await expect(page.locator("#language-results [data-locale]").nth(0)).toHaveAttribute("data-locale","ar");
  await expect(page.locator("#language-results [data-locale]").nth(1)).toHaveAttribute("data-locale","ckb");
  await expect(page.locator("#language-results [data-locale]").nth(2)).toHaveAttribute("data-locale","kmr");
  await page.locator("#language-sheet .sheet-close").click();
  await choose("TR");
  await expect(page.locator("#language")).toHaveValue("tr");
  await expect(page.locator("#currency")).toHaveValue("TRY");
  await choose("JP");
  await expect(page.locator("#language")).toHaveValue("ja");
  await expect(page.locator("#currency")).toHaveValue("JPY");
  await choose("IN");
  await expect(page.locator("#currency")).toHaveValue("INR");
  await expect(page.locator("#language")).toHaveValue(/^(hi|en)$/);
});

test("authentication views remain legible in light and dark color schemes", async ({ page }, testInfo) => {
  if(testInfo.project.name!=="desktop") test.skip();
  await page.goto("/");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("#login")).toBeVisible();
  await expect(page.locator(".brand-name")).toHaveCSS("color", "rgb(245, 250, 245)");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("#login h1")).toBeVisible();
});

test("390x844 auth reference screenshots and navigation", async ({ page }, testInfo) => {
  if(testInfo.project.name!=="mobile-390") test.skip();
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
  await expect(page.locator("#forgot button[type=submit] span")).toHaveText("ارسال لینک بازیابی");
  if (testInfo.project.name === "mobile-390") await page.screenshot({path:testInfo.outputPath("auth-forgot-390x844.png"),fullPage:true});
  const size=await page.evaluate(()=>({w:document.documentElement.clientWidth,s:document.documentElement.scrollWidth}));
  expect(size.s).toBeLessThanOrEqual(size.w+1);
});
test("password recovery UI accepts the emailed link and replaces the password",async({page},testInfo)=>{
 if(testInfo.project.name!=="mobile-390")test.skip();
 const email="forgot-link-ui-"+Date.now()+"@example.test",oldPassword="SecurePass123";
 const guard={website:"",startedAt:Date.now()-4000};
 const regional={country:"US",language:"en",currency:"USD",currency_unit:"standard",calendar:"gregory",timezone:"America/New_York",week_start:1,date_locale:"en",number_locale:"en",numbering_system:"latn"};
 await page.request.post("/api/auth/register",{data:{...guard,...regional,email,name:"Recovery UI",password:oldPassword,confirm:oldPassword,account_type:"personal"}});
 const verifyMail=await page.request.get("/api/auth/test-mailbox?email="+encodeURIComponent(email));
 const verifyCode=(await verifyMail.json()).code;
 expect(verifyCode).toMatch(/^\d{6}$/);
 await page.request.post("/api/auth/verify",{data:{...guard,email,code:verifyCode}});
 await page.goto("/");
 await waitForAppReady(page);
 await page.locator("#go-forgot").click();
 await page.locator("#forgot-email").fill(email);
 await page.waitForTimeout(2600);
 await page.locator("#forgot button[type=submit]").click();
 await expect(page.locator("#reset-link-sent")).toBeVisible();
 await expect(page.locator("#reset-link-sent-message")).toContainText("ایمیلت را باز کن و روی لینک بزن");
 const resetMail=await page.request.get("/api/auth/test-mailbox?email="+encodeURIComponent(email));
 const token=(await resetMail.json()).link_token;
 expect(token).toMatch(/^[A-Za-z0-9_-]{30,}$/);
 await page.goto("/reset-password?token="+encodeURIComponent(token));
 await waitForAppReady(page);
 await expect(page.locator("#reset")).toBeVisible();
 await expect(page.locator("#reset-code")).toBeHidden();
 await page.locator("#reset-password").fill("NewSecurePass456");
 await page.locator("#reset-confirm").fill("NewSecurePass456");
 await page.waitForTimeout(2600);
 await page.locator("#reset button[type=submit]").click();
 await expect(page.locator("#login")).toBeVisible();
 await page.locator("#login-email").fill(email);
 await page.locator("#loginpass").fill(oldPassword);
 await page.locator("#login button[type=submit]").click();
 await expect(page.locator("#welcome")).toBeHidden();
 await page.locator("#loginpass").fill("NewSecurePass456");
 await page.locator("#login button[type=submit]").click();
 await expect(page.locator("#welcome")).toBeVisible();
 await page.locator("#logout").click();
 await page.goto("/reset-password?token="+encodeURIComponent(token));
 await waitForAppReady(page);
 await expect(page.locator("#reset-link-invalid")).toBeVisible();
});
test("Google origin mismatch is shown in Persian and never leaves login loading",async({page},testInfo)=>{
 if(testInfo.project.name!=="desktop")test.skip();
 await page.addInitScript(()=>{window.google={accounts:{id:{initialize(options){window.__googleCallback=options.callback},renderButton(element){const button=document.createElement("button");button.id="mock-google-origin";button.textContent="Google";button.style.cssText="position:absolute;inset:0;z-index:2;opacity:0";button.addEventListener("click",()=>window.__googleCallback({credential:"mock-google-token"}));element.append(button)}}}}});
 await page.route("**/api/auth/config",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({googleEnabled:true,googleClientId:"test-client-id",emailEnabled:true})}));
 await page.route("**/api/auth/me",route=>route.fulfill({status:401,contentType:"application/json",body:JSON.stringify({error:"not signed in"})}));
 await page.route("**/api/auth/google",route=>route.fulfill({status:400,contentType:"application/json",body:JSON.stringify({error:"origin_mismatch",errorCode:"ORIGIN_MISMATCH",reasonCode:"ORIGIN_MISMATCH",requestId:"google-origin-test"})}));
 await page.goto("/");
 await waitForAppReady(page);
 await page.locator("#mock-google-origin").click();
 await expect(page.locator("#notice")).toContainText("Google Cloud Console");
 await expect(page.locator("#google-origin-help")).toBeVisible();
 await expect(page.locator("#login button[type=submit]")).toBeEnabled();
 await expect(page.locator("#notice small.auth-diagnostic")).toContainText("google-origin-test");
});
test("Google sign-in for an existing account opens the account without country onboarding",async({page},testInfo)=>{
 if(testInfo.project.name!=="desktop")test.skip();
 await page.addInitScript(()=>{window.google={accounts:{id:{initialize(options){window.__googleCallback=options.callback},renderButton(element){const button=document.createElement("button");button.id="mock-google-existing";button.textContent="Google";button.style.cssText="position:absolute;inset:0;z-index:2;opacity:0";button.addEventListener("click",()=>window.__googleCallback({credential:"mock-google-existing-token"}));element.append(button)}}}}});
 await page.route("**/api/auth/config",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({googleEnabled:true,googleClientId:"test-client-id",emailEnabled:true})}));
 await page.route("**/api/auth/me",route=>route.fulfill({status:401,contentType:"application/json",body:JSON.stringify({error:"not signed in"})}));
 await page.route("**/api/auth/google",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({isNewUser:false,user:{id:"google-existing",name:"Existing User",email:"existing@example.test",country:"US",language:"en",currency:"USD",currency_unit:"standard",calendar:"gregory",timezone:"UTC",week_start:1,date_locale:"en",number_locale:"en",numbering_system:"latn",settings_updated_at:Date.now()}})}));
 await page.goto("/");
 await waitForAppReady(page);
 await page.locator("#mock-google-existing").click();
 await expect(page.locator("#welcome")).toBeVisible();
 await expect(page.locator("#register-step2")).toBeHidden();
});
test("Google first-time account requires country setup before entering the app", async ({page},testInfo) => {
  if(testInfo.project.name!=="desktop") test.skip();
  await page.addInitScript(()=>{
    window.google={accounts:{id:{
      initialize(options){window.__homaGoogleCallback=options.callback},
      renderButton(element,options){window.__homaGoogleOptions=options;const button=document.createElement("button");button.id="mock-google";button.textContent="Continue with Google";button.style.cssText="position:absolute;inset:0;z-index:2;opacity:0";button.addEventListener("click",()=>window.__homaGoogleCallback({credential:"mock-google-id-token-for-ui-flow"}));element.append(button)}
    }}};
  });
  await page.route("**/api/auth/config",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({googleEnabled:true,googleClientId:"test-client-id",emailEnabled:true})}));
  await page.route("**/api/auth/google",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({isNewUser:true,user:{id:"google-new",name:"Google User",email:"google-new@example.test",country:"US",language:"en",currency:"USD",currency_unit:"standard",calendar:"gregory",timezone:"UTC",week_start:1,date_locale:"en",number_locale:"en",numbering_system:"latn"}})}));
  let meRequests=0;
  await page.route("**/api/auth/me",route=>{meRequests++;if(meRequests===1)return route.fulfill({status:401,contentType:"application/json",body:JSON.stringify({error:"not signed in"})});return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({user:{id:"google-new",name:"Google User",email:"google-new@example.test",country:"US",language:"en",currency:"USD",currency_unit:"standard",calendar:"gregory",timezone:"UTC",week_start:1,date_locale:"en",number_locale:"en",numbering_system:"latn",settings_updated_at:null}})})});
  await page.route("**/api/auth/settings",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({user:{id:"google-new",name:"Google User",email:"google-new@example.test",country:"IR",language:"fa",currency:"IRR",currency_unit:"IRT",calendar:"persian",timezone:"Asia/Tehran",week_start:6,date_locale:"fa-IR",number_locale:"fa-IR",numbering_system:"arabext",settings_updated_at:Date.now()}})}));
  await page.goto("/");
  await waitForAppReady(page);
  await expect(page.locator("#mock-google")).toBeVisible();
  expect(await page.evaluate(()=>window.__homaGoogleOptions.theme)).toBe("filled_black");
  await page.locator("#mock-google").click();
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
