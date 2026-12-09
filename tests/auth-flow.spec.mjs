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
 const register=await request.post("/api/auth/register",{data:{...guard(),...regional,email,name:"CI User",password,confirm:password,account_type:"personal"}});
 expect(register.status()).toBe(200);
 const body=await register.json();
 expect(body.success).toBe(true);
 expect(body.user.email).toBe(email);
 expect(register.headers()["set-cookie"]).toContain("homa_session=");
 const me=await request.get("/api/auth/me");
 expect(me.status()).toBe(200);
 expect((await me.json()).user.email).toBe(email);
 return password;
}
test("password recovery uses a hashed single-use email link and invalidates prior sessions",async({request,page},testInfo)=>{
 if(testInfo.project.name!=="desktop")test.skip();
 const email="ci-reset-link-"+Date.now()+"@example.test";
 const oldPassword=await createVerifiedUser(request,email);
 const oldLogin=await request.post("/api/auth/login",{data:{...guard(),email,password:oldPassword,remember:true}});
 expect(oldLogin.status()).toBe(200);
 const oldCookie=oldLogin.headers()["set-cookie"]||"";
 const forgot=await request.post("/api/auth/forgot",{data:{...guard(),email}});
 expect(forgot.status()).toBe(200);
 expect(await forgot.json()).toEqual({success:true});
 const mailbox=await request.get("/api/auth/test-mailbox?email="+encodeURIComponent(email));
 const token=(await mailbox.json()).link_token;
 expect(token).toMatch(/^[A-Za-z0-9_-]{30,}$/);
 const valid=await request.get("/api/auth/reset-link?token="+encodeURIComponent(token));
 expect(valid.status()).toBe(200);
 expect((await valid.json()).valid).toBe(true);
 const bypass=await request.post("/api/auth/reset",{data:{...guard(),password:"UpdatedPass456",confirm:"UpdatedPass456"}});
 expect(bypass.status()).toBe(400);
 const reset=await request.post("/api/auth/reset",{data:{...guard(),token,password:"UpdatedPass456",confirm:"UpdatedPass456"}});
 expect(reset.status()).toBe(200);
 const replay=await request.post("/api/auth/reset",{data:{...guard(),token,password:"ReplayPass789",confirm:"ReplayPass789"}});
 expect(replay.status()).toBe(400);
 const expired=await request.get("/api/auth/reset-link?token="+encodeURIComponent(token));
 expect(expired.status()).toBe(400);
 const oldSession=await request.get("/api/auth/me",{headers:{cookie:oldCookie.split(";")[0]}});
 expect(oldSession.status()).toBe(401);
 const oldPasswordLogin=await request.post("/api/auth/login",{data:{...guard(),email,password:oldPassword,remember:true}});
 expect(oldPasswordLogin.status()).toBe(401);
 const newPasswordLogin=await request.post("/api/auth/login",{data:{...guard(),email,password:"UpdatedPass456",remember:true}});
 expect(newPasswordLogin.status()).toBe(200);
 const missingEmail="missing-link-"+Date.now()+"@example.test";
 const knownResponse=await request.post("/api/auth/forgot",{data:{...guard(),email}});
 const missingResponse=await request.post("/api/auth/forgot",{data:{...guard(),email:missingEmail}});
 expect(knownResponse.status()).toBe(200);
 expect(missingResponse.status()).toBe(200);
 expect(await knownResponse.json()).toEqual(await missingResponse.json());
 const uiMailbox=await request.get("/api/auth/test-mailbox?email="+encodeURIComponent(email));const uiToken=(await uiMailbox.json()).link_token;expect(uiToken).toMatch(/^[A-Za-z0-9_-]{30,}$/);
 await page.goto("/reset-password?token="+encodeURIComponent(uiToken));await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);await expect(page.locator("#reset")).toBeVisible();
 await page.locator("#reset-password").fill("BrowserPass456");await page.locator("#reset-confirm").fill("BrowserPass456");await page.waitForTimeout(2600);await page.locator("#reset button[type=submit]").click();await expect(page.locator("#login")).toBeVisible();
 await page.goto("/reset-password?token="+encodeURIComponent(uiToken));await expect(page.locator("#reset-link-invalid")).toBeVisible();
});


test("password recovery uses a six-digit email code, attempt limits, one-time ticket and session invalidation",async({request,page},testInfo)=>{
 if(testInfo.project.name!=="desktop")test.skip();
 const email="ci-reset-code-"+Date.now()+"@example.test";
 const oldPassword=await createVerifiedUser(request,email);
 const oldLogin=await request.post("/api/auth/login",{data:{...guard(),email,password:oldPassword,remember:true}});
 expect(oldLogin.status()).toBe(200);const oldCookie=oldLogin.headers()["set-cookie"]||"";
 const sent=await request.post("/api/auth/forgot-code",{data:{...guard(),email}});
 expect(sent.status()).toBe(200);expect(await sent.json()).toEqual({success:true});
 const tooSoon=await request.post("/api/auth/resend-reset-code",{data:{email}});expect(tooSoon.status()).toBe(429);
 const mailbox=await request.get("/api/auth/test-mailbox?email="+encodeURIComponent(email));
 const code=(await mailbox.json()).code;expect(code).toMatch(/^\d{6}$/);
 const wrong=await request.post("/api/auth/verify-reset-code",{data:{email,code:"000000"===code?"000001":"000000"}});
 expect(wrong.status()).toBe(400);
 const verified=await request.post("/api/auth/verify-reset-code",{data:{email,code}});
 expect(verified.status()).toBe(200);const ticket=(await verified.json()).resetTicket;expect(ticket).toMatch(/^[A-Za-z0-9_-]{30,}$/);
 const reset=await request.post("/api/auth/reset-code",{data:{...guard(),resetTicket:ticket,password:"UpdatedPass456",confirm:"UpdatedPass456"}});
 expect(reset.status()).toBe(200);
 const replay=await request.post("/api/auth/reset-code",{data:{...guard(),resetTicket:ticket,password:"ReplayPass789",confirm:"ReplayPass789"}});
 expect(replay.status()).toBe(400);
 expect((await request.get("/api/auth/me",{headers:{cookie:oldCookie.split(";")[0]}})).status()).toBe(401);
 expect((await request.post("/api/auth/login",{data:{...guard(),email,password:oldPassword,remember:true}})).status()).toBe(401);
 expect((await request.post("/api/auth/login",{data:{...guard(),email,password:"UpdatedPass456",remember:true}})).status()).toBe(200);
 const uiEmail="ci-reset-code-ui-"+Date.now()+"@example.test";
 await createVerifiedUser(request,uiEmail);await request.post("/api/auth/logout",{data:guard()});
 await page.goto("/");await waitForAppReady(page);await page.locator("#go-forgot").click();await page.locator("#forgot-email").fill(uiEmail);await page.waitForTimeout(2600);await page.locator("#forgot button[type=submit]").click();
 await expect(page.locator("#reset-code-form")).toBeVisible();
 const uiMailbox=await page.request.get("/api/auth/test-mailbox?email="+encodeURIComponent(uiEmail));
 const uiCode=(await uiMailbox.json()).code;expect(uiCode).toMatch(/^\d{6}$/);
 await page.locator("#reset-code-input").fill(uiCode);await page.locator("#reset-code-form button[type=submit]").click();
 await expect(page.locator("#reset")).toBeVisible();
 await page.locator("#reset-password").fill("BrowserPass456");await page.locator("#reset-confirm").fill("BrowserPass456");await page.waitForTimeout(2600);await page.locator("#reset button[type=submit]").click();
 await expect(page.locator("#login")).toBeVisible();await expect(page.locator("#notice")).not.toBeEmpty();
});

test("password recovery code stops after five attempts",async({request},testInfo)=>{
 if(testInfo.project.name!=="desktop")test.skip();const email="ci-code-attempts-"+Date.now()+"@example.test";await createVerifiedUser(request,email);
 const sent=await request.post("/api/auth/forgot-code",{data:{...guard(),email}});expect(sent.status()).toBe(200);
 const mailbox=await request.get("/api/auth/test-mailbox?email="+encodeURIComponent(email));const code=(await mailbox.json()).code;expect(code).toMatch(/^\d{6}$/);const wrong=code==="000000"?"000001":"000000";
 for(let attempt=0;attempt<5;attempt++){const response=await request.post("/api/auth/verify-reset-code",{data:{email,code:wrong}});expect(response.status()).toBe(400)}
 const exhausted=await request.post("/api/auth/verify-reset-code",{data:{email,code}});expect(exhausted.status()).toBe(400);
});

test("passwords preserve punctuation and Persian characters; signup normalizes email and rejects duplicates",async({request},testInfo)=>{
 if(testInfo.project.name!=="desktop")test.skip();
 const email="CI-MIXED-"+Date.now()+"@EXAMPLE.TEST";
 const password="گذرواژه# $ % & @123";
 const registration=await request.post("/api/auth/register",{data:{...guard(),...regional,email,name:"Mixed Password Test",password,confirm:password,account_type:"personal"}});
 expect(registration.status()).toBe(200);
 expect((await registration.json()).user.email).toBe(email.toLowerCase());
 await request.post("/api/auth/logout",{data:guard()});
 const duplicate=await request.post("/api/auth/check-email",{data:{email:email.toLowerCase()}});
 expect(duplicate.status()).toBe(200);
 expect(await duplicate.json()).toEqual({available:false});
 const duplicateRegistration=await request.post("/api/auth/register",{data:{...guard(),...regional,email:email.toLowerCase(),name:"Duplicate Test",password,confirm:password,account_type:"personal"}});
 expect(duplicateRegistration.status()).toBe(409);
 const login=await request.post("/api/auth/login",{data:{...guard(),email,password,remember:true}});
 expect(login.status()).toBe(200);
 expect((await login.json()).user.email).toBe(email.toLowerCase());
});


test("fifth failed password attempt returns a timed Persian rate-limit response",async({request},testInfo)=>{
 if(testInfo.project.name!=="desktop")test.skip();
 const email="CI-LOCK-"+Date.now()+"@example.test",password="CorrectPass123";
 const register=await request.post("/api/auth/register",{data:{...guard(),...regional,email,name:"Login Lock Test",password,confirm:password,account_type:"personal"}});
 expect(register.status()).toBe(200);
 await request.post("/api/auth/logout",{data:guard()});
 for(let attempt=1;attempt<=5;attempt++){
  const response=await request.post("/api/auth/login",{data:{...guard(),email,password:"WrongPassword123",remember:true}});
  if(attempt<5)expect(response.status()).toBe(401);
  else{
   expect(response.status()).toBe(429);
   expect(response.headers()["retry-after"]).toBe("900");
   expect(await response.json()).toMatchObject({error:"تلاش زیاد است. لطفاً ۱۵ دقیقه صبر کنید.",retryAfter:900});
  }
 }
 const blocked=await request.post("/api/auth/login",{data:{...guard(),email,password,remember:true}});
 expect(blocked.status()).toBe(429);
});


test("duplicate email is rejected on signup step one with login and recovery actions",async({request,page},testInfo)=>{
 if(testInfo.project.name!=="desktop")test.skip();
 const email="ci-duplicate-ui-"+Date.now()+"@example.test",password="SecurePass123";
 const created=await request.post("/api/auth/register",{data:{...guard(),...regional,email,name:"Duplicate UI",password,confirm:password,account_type:"personal"}});
 expect(created.status()).toBe(200);
 await page.goto("/");await waitForAppReady(page);await page.locator("#go-register").click();
 await page.locator("#reg-name").fill("Duplicate UI");await page.locator("#reg-email").fill(email);await page.locator("#regpass").fill(password);await page.locator("#regconfirm").fill(password);
 await page.waitForTimeout(2600);await page.locator("#register-step1 button[type=submit]").click();
 await expect(page.locator("#reg-email-taken")).toBeVisible();
 await expect(page.locator('[data-error-for="reg-email"]')).toContainText("ایمیل");
 await page.locator('[data-reg-email-action="login"]').click();await expect(page.locator("#login")).toBeVisible();await expect(page.locator("#login-email")).toHaveValue(email);
});


test("expired or invalid recovery token opens the Persian request-new-link screen directly",async({page},testInfo)=>{
 if(testInfo.project.name!=="desktop")test.skip();
 await page.goto("/?token="+("A".repeat(40)));
 await expect(page.locator("#reset-link-invalid")).toBeVisible();
 await expect(page.locator("#login")).toBeHidden();
 await expect(page.locator("#reset-link-invalid h1")).toContainText("معتبر نیست");
 await expect(page.locator("#request-reset-link")).toContainText("درخواست لینک جدید");
 expect(new URL(page.url()).search).toBe("");
 await page.locator("#request-reset-link").click();
 await expect(page.locator("#forgot")).toBeVisible();
});


test("login form shows a Persian retry countdown after the fifth incorrect attempt",async({request,page},testInfo)=>{
 if(testInfo.project.name!=="desktop")test.skip();
 const email="ci-countdown-ui-"+Date.now()+"@example.test",password="SecurePass123";
 const created=await request.post("/api/auth/register",{data:{...guard(),...regional,email,name:"Countdown UI",password,confirm:password,account_type:"personal"}});expect(created.status()).toBe(200);
 await request.post("/api/auth/logout",{data:guard()});
 await page.goto("/");await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 await page.locator("#login-email").fill(email);await page.locator("#loginpass").fill("WrongPass123");await page.waitForTimeout(2600);
 for(let attempt=1;attempt<=5;attempt++){
  await page.locator("#login button[type=submit]").click();
  if(attempt<5)await expect(page.locator("#notice")).toContainText("صحیح نیست");
  else{await expect(page.locator("#notice")).toContainText("تلاش زیاد");await expect(page.locator("#notice")).toContainText("دقیقه");}
 }
});
