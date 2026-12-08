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
const guard = () => ({ website: "", startedAt: Date.now() - 4000 });
const regional = { country:"US", language:"en", currency:"USD", currency_unit:"standard", calendar:"gregory", timezone:"America/New_York", week_start:1, date_locale:"en", number_locale:"en", numbering_system:"latn" };
async function createVerifiedUser(request,email){
  const password="SecurePass123";
  const register=await request.post("/api/auth/register",{data:{...guard(),...regional,email,name:"CI User",password,confirm:password}});
  expect(register.status()).toBe(200);
  const mailbox=await request.get("/api/auth/test-mailbox?email="+encodeURIComponent(email));
  const code=(await mailbox.json()).code;
  expect(code).toMatch(/^\d{6}$/);
  const verify=await request.post("/api/auth/verify",{data:{...guard(),email,code}});
  expect(verify.status()).toBe(200);
  return password;
}
test("password recovery requires separate code verification and a one-time reset token",async({request,page},testInfo)=>{
  if(testInfo.project.name!=="desktop")test.skip();
  const email="ci-reset-"+Date.now()+"@example.test";
  const oldPassword=await createVerifiedUser(request,email);
  const login=await request.post("/api/auth/login",{data:{...guard(),email,password:oldPassword,remember:true}});
  expect(login.status()).toBe(200);

  const forgot=await request.post("/api/auth/forgot",{data:{...guard(),email}});
  expect(forgot.status()).toBe(200);
  const mailbox=await request.get("/api/auth/test-mailbox?email="+encodeURIComponent(email));
  const resetCode=(await mailbox.json()).code;
  expect(resetCode).toMatch(/^\d{6}$/);

  const bypass=await request.post("/api/auth/reset",{data:{...guard(),email,code:resetCode,password:"UpdatedPass456",confirm:"UpdatedPass456"}});
  expect(bypass.status()).toBe(400);
  const wrong=await request.post("/api/auth/verify-reset",{data:{email,code:"000000"===resetCode?"000001":"000000"}});
  expect(wrong.status()).toBe(400);
  const verified=await request.post("/api/auth/verify-reset",{data:{email,code:resetCode}});
  expect(verified.status()).toBe(200);
  const resetToken=(await verified.json()).resetToken;
  expect(resetToken).toMatch(/^[A-Za-z0-9_-]{30,}$/);

  const reset=await request.post("/api/auth/reset",{data:{...guard(),resetToken,password:"UpdatedPass456",confirm:"UpdatedPass456"}});
  expect(reset.status()).toBe(200);
  const replay=await request.post("/api/auth/reset",{data:{...guard(),resetToken,password:"ReplayPass789",confirm:"ReplayPass789"}});
  expect(replay.status()).toBe(400);
  const loginAgain=await request.post("/api/auth/login",{data:{...guard(),email,password:"UpdatedPass456",remember:true}});
  expect(loginAgain.status()).toBe(200);

  const missingEmail="missing-"+Date.now()+"@example.test";
  const missing=await request.post("/api/auth/forgot",{data:{...guard(),email:missingEmail}});
  expect(missing.status()).toBe(200);
  const missingVerify=await request.post("/api/auth/verify-reset",{data:{email:missingEmail,code:"123456"}});
  expect(missingVerify.status()).toBe(400);

  const lockedEmail="ci-lock-"+Date.now()+"@example.test";
  await createVerifiedUser(request,lockedEmail);
  const lockRequest=await request.post("/api/auth/forgot",{data:{...guard(),email:lockedEmail}});
  expect(lockRequest.status()).toBe(200);
  const lockMailbox=await request.get("/api/auth/test-mailbox?email="+encodeURIComponent(lockedEmail));
  const validLockCode=(await lockMailbox.json()).code;
  const invalidLockCode=validLockCode==="999999"?"999998":"999999";
  for(let attempt=1;attempt<=6;attempt++){
    const response=await request.post("/api/auth/verify-reset",{data:{email:lockedEmail,code:invalidLockCode}});
    expect(response.status(), "attempt "+attempt).toBe(attempt<5?400:429);
  }

  await page.goto("/");
  await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
  await page.locator("#go-forgot").click();
  await page.locator("#forgot-email").fill(email);
  await page.waitForTimeout(2600);
  await page.locator("#forgot button[type=submit]").click();
  await expect(page.locator("#verify-reset")).toBeVisible();
  await expect(page.locator("#forgot-sent-email")).toContainText("•••@");
  await expect(page.locator("#reset-password")).toBeHidden();
  const uiMailbox=await request.get("/api/auth/test-mailbox?email="+encodeURIComponent(email));
  const uiCode=(await uiMailbox.json()).code;
  const digits=page.locator("#verify-reset .otp-digit");
  for(let i=0;i<6;i++)await digits.nth(i).fill(uiCode[i]);
  await page.locator("#verify-reset button[type=submit]").click();
  await expect(page.locator("#reset")).toBeVisible();
  await expect(page.locator("#verify-reset")).toBeHidden();
  await expect(page.locator("#reset #reset-code")).toHaveCount(0);
  await page.locator("#reset-password").fill("BrowserPass456");
  await page.locator("#reset-confirm").fill("BrowserPass456");
  await page.waitForTimeout(2600);
  await page.locator("#reset button[type=submit]").click();
  await expect(page.locator("#login")).toBeVisible();
  const browserLogin=await request.post("/api/auth/login",{data:{...guard(),email,password:"BrowserPass456",remember:true}});
  expect(browserLogin.status()).toBe(200);
});
