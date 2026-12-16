import { test, expect } from "@playwright/test";
import { randomUUID, createHash, generateKeyPairSync, sign as signBytes } from "node:crypto";
const guard=()=>({website:"",startedAt:Date.now()-4000});
const regional={country:"US",language:"en",currency:"USD",currency_unit:"standard",calendar:"gregory",timezone:"America/New_York",week_start:1,date_locale:"en",number_locale:"en",numbering_system:"latn"};

function cborLength(major,n){
 if(n<24)return Buffer.from([(major<<5)|n]);
 if(n<256)return Buffer.from([(major<<5)|24,n]);
 if(n<65536)return Buffer.from([(major<<5)|25,n>>8,n&255]);
 return Buffer.from([(major<<5)|26,(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255]);
}
function cborEncode(value){
 if(value instanceof Uint8Array||Buffer.isBuffer(value)){const b=Buffer.from(value);return Buffer.concat([cborLength(2,b.length),b])}
 if(typeof value==="string"){const b=Buffer.from(value);return Buffer.concat([cborLength(3,b.length),b])}
 if(typeof value==="number"&&Number.isInteger(value))return value>=0?cborLength(0,value):cborLength(1,-1-value);
 if(value instanceof Map){const parts=[cborLength(5,value.size)];for(const [k,v] of value){parts.push(cborEncode(k),cborEncode(v))}return Buffer.concat(parts)}
 throw new Error("Unsupported CBOR test value");
}
const b64url=value=>Buffer.from(value).toString("base64url");
const sha256=value=>createHash("sha256").update(value).digest();
async function newUser(request,label){
 const email="ci-security-"+label+"-"+randomUUID()+"@example.test",password="SecurePass123";
 const r=await request.post("/api/auth/register",{data:{...guard(),...regional,email,name:"Security Test",password,confirm:password,account_type:"personal"}});
 expect(r.status()).toBe(200);
 return email;
}
test("existing account without configured PIN opens its existing dashboard directly after login",async({request,page},testInfo)=>{
 const email=await newUser(request,"legacy-login"),password="SecurePass123";
 const cleared=await request.post("/api/auth/security",{data:{action:"test-clear-legacy-settings"}});expect(cleared.status()).toBe(200);
 await request.post("/api/auth/logout",{data:guard()});
 await page.goto("/");await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 await page.locator("#login-email").fill(email);await page.locator("#loginpass").fill(password);await page.waitForTimeout(2600);await page.locator("#login button[type=submit]").click();
 await expectFinanceHomeReady(page);
 await expect(page.locator("#legacy-pin-setup")).toBeHidden();await expect(page.locator("#onboarding-security")).toBeHidden();
 await expect(page.locator("#security-lock-overlay")).toBeHidden();
 const security=await page.request.get("/api/auth/security");expect(await security.json()).toMatchObject({configured:false});
 await page.request.post("/api/auth/security",{data:{action:"test-cleanup"}});
});

test("successful password login enters the app immediately and locks only after the app is backgrounded",async({page},testInfo)=>{
 const email="ci-security-login-lock-"+randomUUID()+"@example.test",password="SecurePass123";
 const registered=await page.request.post("/api/auth/register",{data:{...guard(),...regional,email,name:"Login Lock Test",password,confirm:password,account_type:"personal"}});expect(registered.status()).toBe(200);
 const setup=await page.request.post("/api/auth/security",{data:{action:"setup",method:"pin",secret:"4829",confirm:"4829",account_type:"personal"}});expect(setup.status()).toBe(200);
 await page.request.post("/api/auth/logout",{data:guard()});
 await page.goto("/");await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 await page.evaluate(()=>localStorage.setItem("homa-security-auto-lock","0"));
 await page.locator("#login-email").fill(email);await page.locator("#loginpass").fill(password);await page.waitForTimeout(2600);await page.locator("#login button[type=submit]").click();
 await expectFinanceHomeReady(page);await expect(page.locator("#security-lock-overlay")).toBeHidden();
 expect(await page.locator("#welcome").getAttribute("aria-hidden")).toBe("false");
 await page.evaluate(()=>{Object.defineProperty(document,"visibilityState",{configurable:true,value:"hidden"});document.dispatchEvent(new Event("visibilitychange"));Object.defineProperty(document,"visibilityState",{configurable:true,value:"visible"});document.dispatchEvent(new Event("visibilitychange"));});
 await expect(page.locator("#security-lock-overlay")).toBeVisible();
 expect(await page.locator("#welcome").getAttribute("aria-hidden")).toBe("true");expect(await page.locator("#welcome").evaluate(el=>el.inert)).toBe(true);
 expect(await page.locator("#security-lock-overlay").evaluate(el=>getComputedStyle(el).backgroundColor)).toBe("rgb(246, 247, 249)");
 await page.request.post("/api/auth/security",{data:{action:"test-cleanup"}});
});

test("legacy PIN setup rejects mismatch and does not overwrite existing account type",async({request})=>{
 await newUser(request,"legacy-pin-api");
 const mismatch=await request.post("/api/auth/security",{data:{action:"legacy-pin-setup",secret:"4829",confirm:"1111"}});expect(mismatch.status()).toBe(400);
 const saved=await request.post("/api/auth/security",{data:{action:"legacy-pin-setup",secret:"4829",confirm:"4829"}});expect(saved.status()).toBe(200);
 expect(await saved.json()).toMatchObject({configured:true,method:"pin",pinLength:4});
 const status=await request.get("/api/auth/security");expect(await status.json()).toMatchObject({configured:true,method:"pin",accountType:"personal"});
 await request.post("/api/auth/security",{data:{action:"test-cleanup"}});
});

test("onboarding persists business account and hashed PIN security",async({request})=>{
 await newUser(request,"pin");
 const before=await request.get("/api/auth/security");
 expect(before.status()).toBe(200);
 expect((await before.json()).configured).toBe(false);
 const setup=await request.post("/api/auth/security",{data:{action:"setup",method:"pin",secret:"4829",confirm:"4829",account_type:"business",business_name:"Homa Test Studio"}});
 expect(setup.status()).toBe(200);
 expect((await setup.json()).businessName).toBe("Homa Test Studio");
 const status=await request.get("/api/auth/security");
 expect(await status.json()).toMatchObject({configured:true,method:"pin",accountType:"business",businessName:"Homa Test Studio"});
 const wrong=await request.post("/api/auth/security",{data:{action:"verify",secret:"1111"}});
 expect(wrong.status()).toBe(401);
 const right=await request.post("/api/auth/security",{data:{action:"verify",secret:"4829"}});
 expect(right.status()).toBe(200);
 expect((await right.json()).unlocked).toBe(true);
});
test("legacy pattern migration requires fresh password login and replaces the pattern hash with a four-digit PIN",async({request})=>{
 const email=await newUser(request,"pattern-migration"),password="SecurePass123";
 const rejectedSetup=await request.post("/api/auth/security",{data:{action:"setup",method:"pattern",secret:"1-2-3-6",confirm:"1-2-3-6",account_type:"personal"}});
 expect(rejectedSetup.status()).toBe(400);
 const seeded=await request.post("/api/auth/security",{data:{action:"seed-legacy-pattern"}});
 expect(seeded.status()).toBe(200);
 expect(await (await request.get("/api/auth/security")).json()).toMatchObject({configured:true,method:"pattern"});
 const freshButNotPasswordAuthenticated=await request.post("/api/auth/security",{data:{action:"migrate-pattern",secret:"4829",confirm:"4829"}});
 expect(freshButNotPasswordAuthenticated.status()).toBe(401);
 const denied=freshButNotPasswordAuthenticated;
 expect(denied.status()).toBe(401);
 const login=await request.post("/api/auth/login",{data:{...guard(),email,password,remember:true}});
 expect(login.status()).toBe(200);
 const migrated=await request.post("/api/auth/security",{data:{action:"migrate-pattern",secret:"4829",confirm:"4829"}});
 expect(migrated.status()).toBe(200);
 expect(await migrated.json()).toMatchObject({method:"pin",pinLength:4});
 expect(await (await request.get("/api/auth/security")).json()).toMatchObject({configured:true,method:"pin",pinLength:4});
 const oldPattern=await request.post("/api/auth/security",{data:{action:"verify",secret:"1-2-3-6"}});
 expect(oldPattern.status()).toBe(400);
 expect((await oldPattern.json()).error).toContain("رمز عددی باید دقیقاً 4 رقم باشد.");
 const pin=await request.post("/api/auth/security",{data:{action:"verify",secret:"4829"}});
 expect(pin.status()).toBe(200);
 const cleanup=await request.post("/api/auth/security",{data:{action:"test-cleanup"}});
 expect(cleanup.status()).toBe(200);
});

test("no-lock choice persists without creating or changing a PIN hash",async({request},testInfo)=>{
 const email="ci-security-none-"+randomUUID()+"@example.test";const password="SecurePass123";
 const reg=await request.post("/api/auth/register",{data:{...guard(),...regional,email,name:"No Lock Test",password,confirm:password,account_type:"personal"}});
 expect(reg.status()).toBe(200);
 const setup=await request.post("/api/auth/security",{data:{action:"setup",method:"none",account_type:"personal"}});
 expect(setup.status()).toBe(200);
 expect(await setup.json()).toMatchObject({configured:true,method:"none"});
 const status=await request.get("/api/auth/security");
 expect(await status.json()).toMatchObject({configured:true,method:"none"});
});

async function signInPageForSecurity(page){
 const email="ci-security-ui-"+randomUUID()+"@example.test",password="SecurePass123";
 await page.goto("/");
 await expect(page.locator("#auth-resolving-overlay")).toBeHidden();
 const result=await page.evaluate(async data=>{const r=await fetch("/api/auth/register",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(data)});return {status:r.status,body:await r.json()}},{...guard(),...regional,email,name:"Security UI Test",password,confirm:password,account_type:"personal"});
 expect(result.status).toBe(200);
 await page.reload();
 await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 await expect(page.locator("#welcome")).toBeVisible();
 await expect(page.locator("#onboarding-security")).toBeVisible();
 return email;
}
async function pressPin(page,id,value){
 for(const digit of value) await page.locator("#"+id+" [data-key='"+digit+"']").click();
}
async function expectFinanceHomeReady(page,timeout=10000){
 await expect(page.locator("#homa-personal-shadow-host .homa-personal-home:visible, #finance-app-root .finance-view:visible").first()).toBeVisible({timeout});
}
async function enrollBiometricForUnlock(page){
 const cdp=await page.context().newCDPSession(page);
 await cdp.send("WebAuthn.enable");
 const {authenticatorId}=await cdp.send("WebAuthn.addVirtualAuthenticator",{options:{
  protocol:"ctap2",transport:"internal",hasResidentKey:false,hasUserVerification:true,
  isUserVerified:true,automaticPresenceSimulation:true
 }});
 try{
  await signInPageForSecurity(page);
  await page.locator("#security-step-next").click();
  await page.locator("#security-step-next").click();
  await expect(page.locator("#security-stage-credential")).toBeVisible();
  await page.locator("#security-onboarding-biometric").check();
  await expect(page.locator("#security-onboarding-biometric")).toBeChecked();
  await pressPin(page,"security-pin-keypad","4829");
  await pressPin(page,"security-pin-keypad","4829");
  await page.locator("#security-step-next").click();
  await expect(page.locator("#security-stage-review")).toBeVisible();
  await page.locator("#security-step-next").click();
  await expectFinanceHomeReady(page);
  await page.reload();
  await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
  await expect(page.locator("#security-lock-overlay")).toBeVisible();
  await expect(page.locator("#security-unlock-biometric")).toBeVisible();
  await expect(page.locator("#security-unlock-biometric")).toBeEnabled();
  await expect(page.locator("#security-unlock-biometric-placeholder")).toBeHidden();
  return {cdp,authenticatorId};
 }catch(error){
  await cdp.send("WebAuthn.removeVirtualAuthenticator",{authenticatorId}).catch(()=>{});
  await cdp.detach().catch(()=>{});
  await page.request.post("/api/auth/security",{data:{action:"test-cleanup"}}).catch(()=>{});
  throw error;
 }
}

test("change PIN rejects a wrong current PIN and temporarily locks after five failed attempts",async({request})=>{
 await newUser(request,"change-pin-lock");
 const setup=await request.post("/api/auth/security",{data:{action:"setup",method:"pin",secret:"4829",confirm:"4829",account_type:"personal"}});
 expect(setup.status()).toBe(200);
 for(let attempt=1;attempt<=5;attempt++){
  const wrong=await request.post("/api/auth/security",{data:{action:"change-pin",oldPin:"1111",newPin:"5731",confirmPin:"5731"}});
  expect(wrong.status()).toBe(401);
  expect((await wrong.json()).error).toContain("رمز عددی فعلی صحیح نیست");
 }
 const blocked=await request.post("/api/auth/security",{data:{action:"change-pin",oldPin:"4829",newPin:"5731",confirmPin:"5731"}});
 expect(blocked.status()).toBe(429);
 expect((await blocked.json()).error).toContain("قفل موقتاً بسته است");
 await request.post("/api/auth/security",{data:{action:"test-cleanup"}});
});

test("change PIN validates confirmation and wrong old PIN, then updates the credential",async({request})=>{
 await newUser(request,"change-pin-success");
 const setup=await request.post("/api/auth/security",{data:{action:"setup",method:"pin",secret:"4829",confirm:"4829",account_type:"personal"}});
 expect(setup.status()).toBe(200);
 const mismatch=await request.post("/api/auth/security",{data:{action:"change-pin",oldPin:"4829",newPin:"5731",confirmPin:"5732"}});
 expect(mismatch.status()).toBe(400);
 expect((await mismatch.json()).error).toContain("تکرار رمز عددی یکسان نیست");
 const wrong=await request.post("/api/auth/security",{data:{action:"change-pin",oldPin:"1111",newPin:"5731",confirmPin:"5731"}});
 expect(wrong.status()).toBe(401);
 expect((await wrong.json()).error).toContain("رمز عددی فعلی صحیح نیست");
 const changed=await request.post("/api/auth/security",{data:{action:"change-pin",oldPin:"4829",newPin:"5731",confirmPin:"5731"}});
 expect(changed.status()).toBe(200);
 expect(await changed.json()).toMatchObject({success:true,changed:true});
 expect((await request.post("/api/auth/security",{data:{action:"verify",secret:"4829"}})).status()).toBe(401);
 const verified=await request.post("/api/auth/security",{data:{action:"verify",secret:"5731"}});
 expect(verified.status()).toBe(200);
 expect(await verified.json()).toMatchObject({unlocked:true});
 await request.post("/api/auth/security",{data:{action:"test-cleanup"}});
});

test("change PIN form rejects wrong old PIN and confirms a successful new PIN",async({page},testInfo)=>{
 await signInPageForSecurity(page);
 await page.locator("#security-step-next").click();
 await page.locator("#security-step-next").click();
 await expect(page.locator("#security-stage-credential")).toBeVisible();
 const setupKey=await page.locator("#security-pin-keypad [data-key='1']").evaluate(el=>({width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height,radius:getComputedStyle(el).borderRadius}));
 expect(Math.abs(setupKey.width-setupKey.height)).toBeLessThanOrEqual(1);
 expect(setupKey.radius).toBe("50%");
 const setup=await page.request.post("/api/auth/security",{data:{action:"setup",method:"pin",secret:"4829",confirm:"4829",account_type:"personal"}});
 expect(setup.status()).toBe(200);
 await page.reload();
 await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 await expect(page.locator("#security-lock-overlay")).toBeVisible();
 // showWelcome restores the account locale after HomaReady; switch only after that async hydration settles.
 await page.evaluate(async()=>{await window.HomaI18n.apply("en");document.documentElement.lang="en";document.documentElement.dir="ltr"});
 await pressPin(page,"security-unlock-keypad","4829");
 await expectFinanceHomeReady(page);
 await expect(page.getByTestId("finance-tab-more")).toBeVisible();await page.getByTestId("finance-tab-more").click();await expect(page.getByTestId("finance-more-sheet")).toBeVisible();await page.getByTestId("more-settings").click();
 await page.locator(".security-change-pin summary").click();
 await page.locator("#security-old-pin").fill("1111");
 await page.locator("#security-new-pin").fill("5731");
 await page.locator("#security-confirm-pin").fill("5731");
 await page.locator("#security-change-pin-form button[type=submit]").click();
 await expect(page.locator("#security-change-pin-error")).toContainText("The current passcode is incorrect.");
 await page.locator("#security-old-pin").fill("4829");
 await page.locator("#security-change-pin-form button[type=submit]").click();
 const pinResetMessage=await page.evaluate(()=>window.HomaI18n.t("security.pinReset"));
 await expect(page.locator("#global-alert-message")).toContainText(pinResetMessage);
 expect((await page.request.post("/api/auth/security",{data:{action:"verify",secret:"4829"}})).status()).toBe(401);
 expect((await page.request.post("/api/auth/security",{data:{action:"verify",secret:"5731"}})).status()).toBe(200);
 await page.request.post("/api/auth/security",{data:{action:"test-cleanup"}});
});

test("premium onboarding: personal PIN mismatch is rejected, confirmation succeeds and reload locks",async({page},testInfo)=>{
 await signInPageForSecurity(page);
 await page.locator("#security-step-next").click();
 await page.locator("[data-security-method='pin']").click();
 await page.locator("#security-step-back").click();
 await page.locator("#security-step-next").click();
 await page.locator("[data-security-method='pin']").click();
 await page.locator("#security-step-next").click();
 await page.locator("#security-pin-keypad [data-key='4']").click();
 await page.locator("#security-pin-keypad [data-key='delete']").click();
 await pressPin(page,"security-pin-keypad","4829");
 const pinCopy=await page.evaluate(()=>({repeat:window.HomaI18n.t("security.pinRepeat"),mismatch:window.HomaI18n.t("security.pinMismatchRestart"),confirmed:window.HomaI18n.t("security.pinConfirmed")}));
 await expect(page.locator("#security-pin-hint")).toContainText(pinCopy.repeat);
 await pressPin(page,"security-pin-keypad","1111");
 await expect(page.locator("#security-credential-error")).toContainText(pinCopy.mismatch);
 await pressPin(page,"security-pin-keypad","4829");
 await pressPin(page,"security-pin-keypad","4829");
 await expect(page.locator("#security-pin-hint")).toContainText(pinCopy.confirmed);
 await page.locator("#security-step-next").click();
 await expect(page.locator("#security-stage-review")).toBeVisible();
 await page.locator("#security-step-next").click();
 await expectFinanceHomeReady(page);
 const status=await page.evaluate(async()=>await(await fetch("/api/auth/security")).json());
 expect(status).toMatchObject({configured:true,method:"pin",accountType:"personal"});
 await page.reload();
 await expect(page.locator("#security-lock-overlay")).toBeVisible();
 await pressPin(page,"security-unlock-keypad","4829");
 await expect(page.locator("#security-lock-overlay")).toBeHidden();
 const cleanup=await page.evaluate(async()=>{const r=await fetch("/api/auth/security",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"test-cleanup"})});return {status:r.status,body:await r.json()}});
 expect(cleanup.status).toBe(200);
});
test("premium onboarding: business name is required and business account completes with PIN",async({page},testInfo)=>{
 await signInPageForSecurity(page);
 await page.locator("[data-account-choice='business']").click();
 await page.locator("#security-step-next").click();
 await expect(page.locator("#security-stage-business")).toBeVisible();
 await page.locator("#security-step-next").click();
 const businessNameRequired=await page.evaluate(()=>window.HomaI18n.t("security.businessNameRequired"));
 await expect(page.locator('[data-error-for="onboarding-business-name"]')).toContainText(businessNameRequired);
 await page.locator("#onboarding-business-name").fill("Homa Test Studio");
 await page.locator("#security-step-next").click();
 await page.locator("[data-security-method='pin']").click();
 await page.locator("#security-step-next").click();
 await pressPin(page,"security-pin-keypad","4829");
 await pressPin(page,"security-pin-keypad","4829");
 await page.locator("#security-step-next").click();
 await page.locator("#security-step-next").click();
 const status=await page.evaluate(async()=>await(await fetch("/api/auth/security")).json());
 expect(status).toMatchObject({configured:true,method:"pin",accountType:"business",businessName:"Homa Test Studio"});
});

test("360x640 fa state machine: new session sees setup only, never PIN unlock",async({page},testInfo)=>{
 await page.setViewportSize({width:360,height:640});
 await signInPageForSecurity(page);
 await page.evaluate(()=>window.HomaI18n.apply("fa"));
 await expect(page.locator("#welcome")).toBeVisible();
 await expect(page.locator("#onboarding-security")).toBeVisible();
 await expect(page.locator("#security-lock-overlay")).toBeHidden();
 const state=await page.evaluate(()=>({screen:document.body.dataset.appState,visible:["#auth","#welcome","#security-lock-overlay","#pattern-migration-overlay"].filter(s=>{const e=document.querySelector(s);return e&&!e.classList.contains("hidden")})}));
 expect(state).toEqual({screen:"account-setup",visible:["#welcome"]});
 await page.request.post("/api/auth/security",{data:{action:"test-cleanup"}});
});
test("360x640 fa state machine: completed PIN account shows only standalone full-screen lock",async({page},testInfo)=>{
 await page.setViewportSize({width:360,height:640});
 await signInPageForSecurity(page);
 const setup=await page.request.post("/api/auth/security",{data:{action:"setup",method:"pin",secret:"4829",confirm:"4829",account_type:"personal"}});
 expect(setup.status()).toBe(200);
 await page.reload();
 await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 await expect(page.locator("#security-lock-overlay")).toBeVisible();
 await expect(page.locator("#welcome")).toBeHidden();
 await expect(page.locator("#onboarding-security")).toBeHidden();
 const state=await page.evaluate(()=>{const overlay=document.querySelector("#security-lock-overlay"),card=overlay.querySelector(".security-lock-card"),keypad=overlay.querySelector("#security-unlock-keypad");return {screen:document.body.dataset.appState,visible:["#auth","#welcome","#security-lock-overlay","#pattern-migration-overlay"].filter(s=>{const e=document.querySelector(s);return e&&!e.classList.contains("hidden")}),parent:overlay.parentElement?.tagName,position:getComputedStyle(overlay).position,inset:getComputedStyle(overlay).inset,minHeightPx:parseFloat(getComputedStyle(overlay).minHeight),overflow:getComputedStyle(overlay).overflowY,keys:[...keypad.children].filter(x=>!x.classList.contains("hidden")).map(x=>x.dataset.key||(x.id==="security-unlock-biometric"?"biometric":"spacer")),keypadRect:keypad.getBoundingClientRect().toJSON(),cardRect:card.getBoundingClientRect().toJSON(),scroll:overlay.scrollHeight>overlay.clientHeight}});
 expect(state.screen).toBe("locked");
 expect(state.visible).toEqual(["#security-lock-overlay"]);
 expect(state.parent).toBe("BODY");
 expect(state.position).toBe("fixed");
 expect(state.minHeightPx).toBeGreaterThanOrEqual(640);
 expect(state.keys.slice(0,9)).toEqual(["1","2","3","4","5","6","7","8","9"]);expect(state.keys.slice(-2)).toEqual(["0","delete"]);expect(state.keys.filter(x=>x==="spacer")).toHaveLength(state.keys.includes("biometric")?0:1);
 expect(state.keypadRect.width).toBeGreaterThan(200);
 expect(state.keypadRect.right).toBeLessThanOrEqual(360);
 expect(state.keypadRect.left).toBeGreaterThanOrEqual(0);
 await pressPin(page,"security-unlock-keypad","4829");
 await expect(page.locator("#security-lock-overlay")).toBeHidden();
 await expectFinanceHomeReady(page);
 await expectFinanceHomeReady(page);
 await expect(page.getByTestId("finance-tab-home")).toBeVisible();
 await page.request.post("/api/auth/security",{data:{action:"test-cleanup"}});
});
test("360x640 fa state machine: completed account without PIN lock opens app only",async({page},testInfo)=>{
 await page.setViewportSize({width:360,height:640});
 await signInPageForSecurity(page);
 const setup=await page.request.post("/api/auth/security",{data:{action:"setup",method:"none",account_type:"personal"}});
 expect(setup.status()).toBe(200);
 await page.reload();
 await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 await expectFinanceHomeReady(page);
 await expect(page.locator("#security-lock-overlay")).toBeHidden();
 const state=await page.evaluate(()=>({screen:document.body.dataset.appState,visible:["#auth","#welcome","#security-lock-overlay","#pattern-migration-overlay"].filter(s=>{const e=document.querySelector(s);return e&&!e.classList.contains("hidden")})}));
 expect(state).toEqual({screen:"app",visible:["#welcome"]});
 await page.request.post("/api/auth/security",{data:{action:"test-cleanup"}});
});

test("WebAuthn challenge, platform key registration and assertion are verified server-side",async({request},testInfo)=>{
 await newUser(request,"webauthn");
 const setup=await request.post("/api/auth/security",{data:{action:"setup",method:"pin",secret:"4829",confirm:"4829",account_type:"personal"}});
 expect(setup.status()).toBe(200);
 const baseURL="http://localhost:8788",origin=new URL(baseURL).origin,rpId=new URL(baseURL).hostname;
 const optionsResponse=await request.post("/api/auth/security",{data:{action:"biometric-register-options"}});
 expect(optionsResponse.status()).toBe(200);
 const {publicKey:registrationOptions}=await optionsResponse.json();
 const challenge=registrationOptions.challenge;
 const {publicKey,privateKey}=generateKeyPairSync("ec",{namedCurve:"prime256v1"});
 const jwk=publicKey.export({format:"jwk"});
 const credentialId=Buffer.from(randomUUID().replace(/-/g,""),"hex");
 const cose=new Map([[1,2],[3,-7],[-1,1],[-2,Buffer.from(jwk.x,"base64url")],[-3,Buffer.from(jwk.y,"base64url")]]);
 const rpHash=sha256(rpId);
 const registrationAuthData=Buffer.concat([rpHash,Buffer.from([0x45,0,0,0,0]),Buffer.alloc(16),Buffer.from([credentialId.length>>8,credentialId.length&255]),credentialId,cborEncode(cose)]);
 const registrationClientData=Buffer.from(JSON.stringify({type:"webauthn.create",challenge,origin,crossOrigin:false}));
 const attestationObject=cborEncode(new Map([["fmt","none"],["attStmt",new Map()],["authData",registrationAuthData]]));
 const credential=b64url(credentialId);
 const registered=await request.post("/api/auth/security",{data:{action:"biometric-register-verify",challenge,credentialId:credential,clientDataJSON:b64url(registrationClientData),attestationObject:b64url(attestationObject),transports:["internal"]}});
 expect(registered.status()).toBe(200);
 expect(await registered.json()).toMatchObject({success:true,biometricEnabled:true});
 const status=await request.get("/api/auth/security");
 expect(await status.json()).toMatchObject({configured:true,method:"pin",biometricEnabled:true});
 const authOptionsResponse=await request.post("/api/auth/security",{data:{action:"biometric-auth-options"}});
 expect(authOptionsResponse.status()).toBe(200);
 const {publicKey:authOptions}=await authOptionsResponse.json();
 const authClientData=Buffer.from(JSON.stringify({type:"webauthn.get",challenge:authOptions.challenge,origin,crossOrigin:false}));
 const authData=Buffer.concat([rpHash,Buffer.from([0x05,0,0,0,1])]);
 const clientHash=sha256(authClientData),signedData=Buffer.concat([authData,clientHash]);
 const signature=signBytes("sha256",signedData,{key:privateKey,dsaEncoding:"ieee-p1363"});
 const assertion={action:"biometric-auth-verify",challenge:authOptions.challenge,credentialId:credential,clientDataJSON:b64url(authClientData),authenticatorData:b64url(authData),signature:b64url(signature)};
 const verified=await request.post("/api/auth/security",{data:assertion});
 expect(verified.status()).toBe(200);
 expect(await verified.json()).toMatchObject({unlocked:true,biometricVerified:true});
 const replay=await request.post("/api/auth/security",{data:assertion});
 expect(replay.status()).toBe(400);
 await request.post("/api/auth/security",{data:{action:"biometric-remove"}});
 expect(await (await request.get("/api/auth/security")).json()).toMatchObject({biometricEnabled:false});
});


test("regional onboarding uses one Persian counter, collapsed defaults and searchable bottom sheets",async({page},testInfo)=>{
 await page.goto("/");
 await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 await page.locator("#go-register").click();
 await page.locator("#reg-name").fill("Regional Test");
 await page.locator("#reg-email").fill("regional-"+randomUUID()+"@example.test");
 await page.locator("#regpass").fill("SecurePass123");
 await page.locator("#regconfirm").fill("SecurePass123");
 await page.locator("#register-step1 button[type=submit]").click();
 await expect(page.locator("#onboarding-global-progress")).toBeVisible();
 await expect(page.locator("#onboarding-global-step")).toHaveText("مرحله ۲ از ۴");
 await expect(page.locator("#register-step2 .progress-wrap")).toHaveCount(0);
 await page.locator("#country-open").click();
 await page.locator("#country-filter").fill("United States");
 await page.locator("#country-suggested [data-country='US'], #country-results [data-country='US']").click();
 await expect(page.locator("#regional-advanced")).toBeHidden();
 for(const id of ["#language","#currency","#calendar","#timezone","#date-locale","#number-locale","#week-start","#numbering-system"]) await expect(page.locator(id)).not.toHaveValue("");
 await page.locator("#regional-advanced-toggle").click();
 await expect(page.locator("#regional-advanced")).toBeVisible();
 await page.locator("#regional-advanced-toggle").click();
 await expect(page.locator("#regional-advanced")).toBeHidden();
 await expect(page.locator("#numbering-system option")).toHaveCount(3);
 await expect(page.locator("#numbering-system")).toContainText("فارسی ۱۲۳");
 await page.locator("#regional-advanced-toggle").click();
 await page.locator("[data-regional-picker-for='currency']").click();
 await expect(page.locator(".regional-picker-sheet")).toBeVisible();
 await page.locator(".regional-picker-search").fill("Euro");
 await expect(page.locator(".regional-picker-option").first()).toContainText("EUR");
 await expect(page.locator(".security-progress")).toHaveCount(0);
});

test("onboarding biometric choice registers a platform authenticator before completing setup",async({page},testInfo)=>{
 await signInPageForSecurity(page);
 let biometricActions=[];
 await page.route("**/api/auth/security",async route=>{
  const body=route.request().postDataJSON()||{};
  if(body.action==="biometric-register-options"){
   biometricActions.push(body.action);
   return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({publicKey:{challenge:"AQIDBA",rp:{id:"localhost",name:"Homa AI"},user:{id:"AQIDBA",name:"security-test@example.test",displayName:"Security Test"},pubKeyCredParams:[{type:"public-key",alg:-7}],timeout:60000,attestation:"none",authenticatorSelection:{authenticatorAttachment:"platform",residentKey:"discouraged",userVerification:"required"},excludeCredentials:[]}})});
  }
  if(body.action==="biometric-register-verify"){
   biometricActions.push(body.action);
   return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({success:true,biometricEnabled:true})});
  }
  return route.continue();
 });
 await page.evaluate(()=>{
  const FakeCredential=function(){};
  FakeCredential.isUserVerifyingPlatformAuthenticatorAvailable=async()=>true;
  Object.defineProperty(window,"PublicKeyCredential",{configurable:true,value:FakeCredential});
  Object.defineProperty(navigator,"credentials",{configurable:true,value:{
   get:async()=>null,
   create:async({publicKey})=>({rawId:new Uint8Array([1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16]).buffer,response:{
    clientDataJSON:new TextEncoder().encode(JSON.stringify({type:"webauthn.create",challenge:"AQIDBA",origin:location.origin,crossOrigin:false})).buffer,
    attestationObject:new Uint8Array([1,2,3]).buffer,
    getTransports:()=>["internal"]
   }})
  }});
 });
 await page.locator("#security-step-next").click();
 await page.locator("#security-step-next").click();
 await expect(page.locator("#security-onboarding-biometric-wrap")).toBeVisible();
 await page.locator("#security-onboarding-biometric").check();
 await pressPin(page,"security-pin-keypad","4829");
 await pressPin(page,"security-pin-keypad","4829");
 await page.locator("#security-step-next").click();
 await expect(page.locator("#security-stage-review")).toBeVisible();
 await page.locator("#security-step-next").click();
 await expectFinanceHomeReady(page);
 expect(biometricActions).toEqual(["biometric-register-options","biometric-register-verify"]);
 await expect(page.locator("#security-biometric-toggle")).toBeChecked();
 await expect(page.locator("#security-biometric-status")).toContainText(/fingerprint|biometric|اثر انگشت|زیستی/i);
 await page.request.post("/api/auth/security",{data:{action:"test-cleanup"}});
});

test("lock keypad adapts to unavailable biometric hardware and keeps numeric keys",async({page},testInfo)=>{
 await page.goto("/");
 await page.waitForFunction(()=>window.HomaReady===true);
 await expect(page.locator("#security-pin-keypad [data-key=fingerprint]")).toHaveCount(0);
 await expect(page.locator("#security-unlock-biometric svg.fingerprint-icon")).toHaveCount(1);
 await expect(page.locator("#security-unlock-biometric")).toHaveAttribute("aria-label","ورود با اثر انگشت");
 await expect(page.locator("#security-unlock-fallback,#security-unlock-submit,#security-unlock-biometric-wrap")).toHaveCount(0);
 await page.evaluate(async()=>{
  Object.defineProperty(window,"PublicKeyCredential",{configurable:true,value:undefined});
  Object.defineProperty(navigator,"credentials",{configurable:true,value:{}});
  await window.refreshPlatformAuthenticator();
 });
 await expect(page.locator("#security-unlock-biometric")).toBeHidden();
 await expect(page.locator("#security-unlock-biometric-placeholder")).toBeHidden();
 const unsupportedRow=await page.locator("#security-unlock-keypad").evaluate(el=>Array.from(el.children).filter(x=>!x.classList.contains("hidden")).slice(-2).map(x=>x.dataset.key));
 expect(unsupportedRow).toEqual(["0","delete"]);
 await expect(page.locator("#security-unlock-keypad [data-key='1']")).toHaveCount(1);
 await expect(page.locator("#security-unlock-keypad [data-key='0']")).toHaveCount(1);
 await page.evaluate(()=>{document.querySelector("#welcome").classList.remove("hidden");document.querySelector("#security-lock-overlay").classList.remove("hidden");document.querySelector("#security-unlock-biometric").classList.remove("hidden");document.querySelector("#security-unlock-biometric-placeholder").classList.add("hidden")});
 await expect(page.locator("#security-unlock-biometric")).toBeVisible();
 const bottomRow=await page.locator("#security-unlock-keypad").evaluate(el=>Array.from(el.children).filter(x=>!x.classList.contains("hidden")).slice(-3).map(x=>x.id||x.dataset.key));
 expect(bottomRow).toEqual(["security-unlock-biometric","0","delete"]);
 const errors=await page.evaluate(()=>["NotAllowedError","SecurityError","InvalidStateError","NotSupportedError","AbortError"].map(name=>friendlyWebAuthnError({name,message:"Raw WebAuthn error"})));
 expect(errors.every(x=>/[آ-ی]/.test(x))).toBe(true);
 expect(errors.join(" ")).not.toMatch(/WebAuthn|NotAllowedError|SecurityError|InvalidStateError/);
});


test("password login opens the app directly, then locks after backgrounding and on reopen",async({request,page},testInfo)=>{
 const email="ci-post-login-"+randomUUID()+"@example.test",password="SecurePass123";
 const reg=await request.post("/api/auth/register",{data:{...guard(),...regional,email,name:"Post Login Test",password,confirm:password,account_type:"personal"}});expect(reg.status()).toBe(200);
 const setup=await request.post("/api/auth/security",{data:{action:"setup",method:"pin",secret:"4829",confirm:"4829",account_type:"personal"}});expect(setup.status()).toBe(200);expect(await setup.json()).toMatchObject({pinLength:4});
 await request.post("/api/auth/logout",{data:guard()});
 await page.goto("/");await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 await page.evaluate(()=>localStorage.setItem("homa-security-auto-lock","0"));
 await page.locator("#login-email").fill(email);await page.locator("#loginpass").fill(password);await page.waitForTimeout(2600);await page.locator("#login button[type=submit]").click();
 await expectFinanceHomeReady(page,15000);
 await expect(page.locator("#security-lock-overlay")).toBeHidden();
 await expectFinanceHomeReady(page);
 await page.evaluate(()=>{
  Object.defineProperty(document,"visibilityState",{configurable:true,value:"hidden"});
  document.dispatchEvent(new Event("visibilitychange"));
  Object.defineProperty(document,"visibilityState",{configurable:true,value:"visible"});
  document.dispatchEvent(new Event("visibilitychange"));
 });
 await expect(page.locator("#security-lock-overlay")).toBeVisible({timeout:5000});
 await pressPin(page,"security-unlock-keypad","4829");
 await expect(page.locator("#security-lock-overlay")).toBeHidden();
 await expectFinanceHomeReady(page);
 await page.reload();
 await expect(page.locator("#security-lock-overlay")).toBeVisible();
 await pressPin(page,"security-unlock-keypad","4829");
 await expect(page.locator("#security-lock-overlay")).toBeHidden();
});

test("legacy pattern account is asked to reauthenticate and create a PIN; no pattern controls remain",async({page},testInfo)=>{
 const email=await signInPageForSecurity(page);
 const seed=await page.evaluate(async()=>{const r=await fetch("/api/auth/security",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"seed-legacy-pattern"})});return {status:r.status,body:await r.json()}});
 expect(seed.status).toBe(200);
 await page.reload();
 await expect(page.locator("#pattern-migration-overlay")).toBeVisible();
 await expect(page.locator("#pattern-migration-title")).toHaveText("قفل الگو دیگر پشتیبانی نمی‌شود");
 await expect(page.locator("#pattern-migration-email")).toHaveValue(email);
 await page.locator("#pattern-migration-password").fill("SecurePass123");
 await page.locator("#pattern-migration-login button[type=submit]").click();
 await expect(page.locator("#pattern-migration-pin")).toBeVisible();
 const expiredSession=await page.evaluate(async()=>{const r=await fetch("/api/auth/security",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"seed-legacy-pattern"})});return r.status});
 expect(expiredSession).toBe(200);
 await page.locator("#pattern-migration-pin-value").fill("4829");
 await page.locator("#pattern-migration-pin-confirm").fill("4829");
 await page.locator("#pattern-migration-pin button[type=submit]").click();
 await expect(page.locator("#pattern-migration-login")).toBeVisible();
 await expect(page.locator("#pattern-migration-login-error")).toContainText("دوباره با ایمیل و رمز عبور");
 await page.locator("#pattern-migration-password").fill("SecurePass123");
 await page.locator("#pattern-migration-login button[type=submit]").click();
 await expect(page.locator("#pattern-migration-pin")).toBeVisible();
 await page.locator("#pattern-migration-pin-value").fill("4829");
 await page.locator("#pattern-migration-pin-confirm").fill("4829");
 await page.locator("#pattern-migration-pin button[type=submit]").click();
 await expect(page.locator("#pattern-migration-overlay")).toBeHidden();
 const status=await page.evaluate(async()=>await(await fetch("/api/auth/security")).json());
 expect(status).toMatchObject({configured:true,method:"pin",pinLength:4});
 await expect(page.locator("[data-security-method='pattern']")).toHaveCount(0);
 await expect(page.locator("#security-pattern-panel,#security-unlock-pattern-wrap,[data-pattern-node]")).toHaveCount(0);
 await page.reload();
 await expect(page.locator("#security-lock-overlay")).toBeVisible();
 await pressPin(page,"security-unlock-keypad","4829");
 await expect(page.locator("#security-lock-overlay")).toBeHidden();
 const cleanup=await page.evaluate(async()=>{const r=await fetch("/api/auth/security",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"test-cleanup"})});return {status:r.status}});
 expect(cleanup.status).toBe(200);
});

test("welcome logout header and onboarding navigation remain inside the viewport in RTL and LTR",async({page},testInfo)=>{
 await page.setViewportSize({width:390,height:844});
 await signInPageForSecurity(page);
 for(const direction of ["rtl","ltr"]){
  await page.evaluate(dir=>{document.documentElement.dir=dir},direction);
  const layout=await page.evaluate(()=>{const rect=selector=>{const r=document.querySelector(selector).getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}};return {viewport:{width:innerWidth,height:innerHeight,scrollHeight:document.scrollingElement.scrollHeight},welcome:rect("#welcome"),header:rect(".auth-header"),logout:rect("#logout"),card:rect("#onboarding-security"),nav:rect(".security-navigation")};});
  expect(layout.header.bottom).toBeLessThanOrEqual(layout.card.top+2);
  expect(await page.locator(".welcome-topbar").count()).toBe(0);
  await expect(page.locator("#logout")).toBeVisible();
  await expect(page.locator("#onboarding-global-progress")).toBeVisible();
  expect(await page.locator("#onboarding-global-progress").evaluate(el=>el.parentElement.id)).toBe("welcome");
  expect(layout.logout.left).toBeGreaterThanOrEqual(0);
  expect(layout.logout.right).toBeLessThanOrEqual(layout.viewport.width);
  expect(layout.nav.left).toBeGreaterThanOrEqual(0);
  expect(layout.nav.right).toBeLessThanOrEqual(layout.viewport.width);
  expect(layout.nav.bottom).toBeLessThanOrEqual(layout.viewport.height);
  expect(layout.welcome.height).toBeLessThanOrEqual(layout.viewport.height+2);
  expect(layout.viewport.scrollHeight).toBeLessThanOrEqual(layout.viewport.height+2);
 }
});


test("security status failure never opens the authenticated home",async({page},testInfo)=>{
 await page.goto("/");
 const email="ci-security-fail-closed-"+randomUUID()+"@example.test",password="SecurePass123";
 const reg=await page.evaluate(async data=>{const r=await fetch("/api/auth/register",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(data)});return r.status},{...guard(),...regional,email,name:"Fail Closed Test",password,confirm:password,account_type:"personal"});
 expect(reg).toBe(200);
 await page.route("**/api/auth/security",route=>route.fulfill({status:503,contentType:"application/json",body:JSON.stringify({error:"temporary unavailable"})}));
 await page.reload();
 await expect(page.locator("#security-error-overlay")).toBeVisible();
 await expect(page.locator("#welcome")).toBeHidden();
 await expect(page.locator("#account-dashboard")).toBeHidden();
 await expect(page.locator("#security-lock-overlay")).toBeHidden();
 expect(await page.locator("body").getAttribute("data-app-state")).toBe("security-error");
 await page.unrouteAll();
 await page.request.post("/api/auth/security",{data:{action:"test-cleanup"}});
});

test("successful biometric approval leaves the lock screen and opens the authenticated app",async({page},testInfo)=>{
 const fixture=await enrollBiometricForUnlock(page);
 try{
  await page.route("**/api/auth/security",async route=>{
   const body=route.request().postDataJSON()||{};
   if(body.action==="biometric-auth-options")return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({publicKey:{challenge:"AQIDBA",rpId:"127.0.0.1",timeout:60000,userVerification:"required",allowCredentials:[{type:"public-key",id:"AQIDBA"}]}})});
   if(body.action==="biometric-auth-verify")return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({unlocked:true,biometricVerified:true})});
   return route.continue();
  });
  await page.evaluate(()=>{
   window.PublicKeyCredential=window.PublicKeyCredential||function(){};
   Object.defineProperty(navigator,"credentials",{configurable:true,value:{get:async()=>({rawId:new Uint8Array([1,2,3]).buffer,response:{clientDataJSON:new Uint8Array([123,125]).buffer,authenticatorData:new Uint8Array([1,2,3]).buffer,signature:new Uint8Array([4,5,6]).buffer}})}});
  });
  const button=page.locator("#security-unlock-biometric");
  await expect(button).toBeVisible();
  await expect(button).toBeEnabled();
  await button.click();
  await expect(page.locator("#security-lock-overlay")).toBeHidden();
  await expect(page.locator("body")).toHaveAttribute("data-app-state","app");
  await expectFinanceHomeReady(page);
 }finally{
  await fixture.cdp.send("WebAuthn.removeVirtualAuthenticator",{authenticatorId:fixture.authenticatorId}).catch(()=>{});
  await fixture.cdp.detach().catch(()=>{});
  await page.request.post("/api/auth/security",{data:{action:"test-cleanup"}}).catch(()=>{});
 }
});

test("cancelled biometric prompt keeps the keypad fingerprint button visible and retryable",async({page},testInfo)=>{
 const fixture=await enrollBiometricForUnlock(page);
 try{
  let attempts=0;
  await page.route("**/api/auth/security",async route=>{
   const body=route.request().postDataJSON()||{};
   if(body.action==="biometric-auth-options")return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({publicKey:{challenge:"AQIDBA",rpId:"127.0.0.1",timeout:60000,userVerification:"required",allowCredentials:[{type:"public-key",id:"AQIDBA"}]}})});
   if(body.action==="biometric-auth-verify")return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({unlocked:true,biometricVerified:true})});
   return route.continue();
  });
  await page.evaluate(()=>{
   window.PublicKeyCredential=window.PublicKeyCredential||function(){};
   Object.defineProperty(navigator,"credentials",{configurable:true,value:{get:async()=>{
    window.__biometricAttempts=(window.__biometricAttempts||0)+1;
    if(window.__biometricAttempts===1)throw new DOMException("User cancelled","NotAllowedError");
    return {rawId:new Uint8Array([1,2,3]).buffer,response:{clientDataJSON:new Uint8Array([123,125]).buffer,authenticatorData:new Uint8Array([1,2,3]).buffer,signature:new Uint8Array([4,5,6]).buffer}};
   }}});
  });
  const button=page.locator("#security-unlock-biometric");
  await expect(button).toBeVisible();
  await expect(button).toBeEnabled();
  await button.click();
  await expect(page.locator("#security-unlock-error")).not.toBeEmpty();
  await expect(button).toBeVisible();
  await expect(button).toBeEnabled();
  await button.click();
  await expect(page.locator("#security-lock-overlay")).toBeHidden();
  await expect(page.locator("body")).toHaveAttribute("data-app-state","app");
  await expectFinanceHomeReady(page);
  await expect.poll(()=>page.evaluate(()=>window.__biometricAttempts)).toBe(2);
 }finally{
  await fixture.cdp.send("WebAuthn.removeVirtualAuthenticator",{authenticatorId:fixture.authenticatorId}).catch(()=>{});
  await fixture.cdp.detach().catch(()=>{});
  await page.request.post("/api/auth/security",{data:{action:"test-cleanup"}}).catch(()=>{});
 }
});

test("PIN validation normalizes Persian, Arabic and Latin digits in UI and API, and rejects non-four-digit values",async({request,page})=>{
 await newUser(request,"pin-digit-normalization");
 for(const secret of ["123","12345","12a4","abcd"]){
  const rejected=await request.post("/api/auth/security",{data:{action:"setup",method:"pin",secret,confirm:secret,account_type:"personal"}});
  expect(rejected.status(),secret).toBe(400);
 }
 const setup=await request.post("/api/auth/security",{data:{action:"setup",method:"pin",secret:"۱۲۳۴",confirm:"١٢٣٤",account_type:"personal"}});
 expect(setup.status()).toBe(200);
 expect(await setup.json()).toMatchObject({configured:true,method:"pin",pinLength:4});
 for(const secret of ["1234","۱۲۳۴","١٢٣٤"]){
  const verified=await request.post("/api/auth/security",{data:{action:"verify",secret}});
  expect(verified.status(),secret).toBe(200);
 }
 await page.goto("/");
 await expect(page.locator("#auth-resolving-overlay")).toBeHidden();
 const ui=await page.evaluate(()=>({
  latin:window.HomaValidatePinDigits("1234"),persian:window.HomaValidatePinDigits("۱۲۳۴"),arabic:window.HomaValidatePinDigits("١٢٣٤"),
  short:window.HomaValidatePinDigits("۱۲۳"),long:window.HomaValidatePinDigits("۱۲۳۴۵"),letters:window.HomaValidatePinDigits("12a4")
 }));
 expect(ui).toEqual({latin:"1234",persian:"1234",arabic:"1234",short:null,long:null,letters:null});
 await request.post("/api/auth/security",{data:{action:"test-cleanup"}});
});


test("forgotten PIN reset requires the account password and preserves the old PIN on failure",async({request})=>{
 await newUser(request,"forgot-pin-reset");
 const setup=await request.post("/api/auth/security",{data:{action:"setup",method:"pin",secret:"4829",confirm:"4829",account_type:"personal"}});
 expect(setup.status()).toBe(200);
 const denied=await request.post("/api/auth/security",{data:{action:"reset-pin",password:"WrongPassword123",newPin:"5731",confirmPin:"5731"}});
 expect(denied.status()).toBe(401);
 const oldStillWorks=await request.post("/api/auth/security",{data:{action:"verify",secret:"4829"}});
 expect(oldStillWorks.status()).toBe(200);
 const reset=await request.post("/api/auth/security",{data:{action:"reset-pin",password:"SecurePass123",newPin:"۵۷۳۱",confirmPin:"٥٧٣١"}});
 expect(reset.status()).toBe(200);
 expect(await reset.json()).toMatchObject({success:true,changed:true,pinLength:4});
 const old=await request.post("/api/auth/security",{data:{action:"verify",secret:"4829"}});
 expect(old.status()).toBe(401);
 const fresh=await request.post("/api/auth/security",{data:{action:"verify",secret:"5731"}});
 expect(fresh.status()).toBe(200);
 await request.post("/api/auth/security",{data:{action:"test-cleanup"}});
});

test("lock keypad uses circular sky-glass keys and forgotten PIN requires account password",async({page},testInfo)=>{
 await page.setViewportSize({width:360,height:640});
 const email=await signInPageForSecurity(page);
 const setup=await page.request.post("/api/auth/security",{data:{action:"setup",method:"pin",secret:"4829",confirm:"4829",account_type:"personal"}});
 expect(setup.status()).toBe(200);
 const passwordLogin=await page.evaluate(async({email,password})=>{await fetch("/api/auth/logout",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({website:"",startedAt:Date.now()-4000})});const r=await fetch("/api/auth/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email,password,remember:true,website:"",startedAt:Date.now()-4000})});return r.status},{email,password:"SecurePass123"});
 expect(passwordLogin).toBe(200);
 await page.reload();
 await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 await page.evaluate(async()=>{await window.HomaI18n.apply("en");document.documentElement.lang="en";document.documentElement.dir="ltr"});
 await expect(page.locator("#security-lock-overlay")).toBeVisible();
 const key=await page.locator("#security-unlock-keypad [data-key='1']").evaluate(el=>({width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height,radius:getComputedStyle(el).borderRadius,background:getComputedStyle(el).backgroundImage}));
 expect(Math.abs(key.width-key.height)).toBeLessThanOrEqual(1);
 expect(key.radius).toBe("50%");
 expect(key.background).toContain("linear-gradient");
 await expect(page.locator(".security-lock-footer")).toBeVisible();
 await page.locator("#security-forgot-pin-open").click();
 await expect(page.locator("#security-forgot-pin-form")).toBeVisible();
 await expect(page.locator("#security-lock-title")).toBeHidden();
 await expect(page.locator("#security-lock-description")).toBeHidden();
 await expect(page.locator("#security-lock-symbol")).toBeHidden();
 await expect(page.locator("#security-reset-title")).toBeVisible();
 await expect(page.locator("#security-lock-overlay")).toHaveAttribute("aria-labelledby","security-reset-title");
 const resetCopy=await page.evaluate(()=>({title:window.HomaI18n.t("security.resetTitle"),description:window.HomaI18n.t("security.resetDescription"),passwordInvalid:window.HomaI18n.t("security.accountPasswordInvalid"),pinReset:window.HomaI18n.t("security.pinReset")}));
 await expect(page.locator(".security-reset-title")).toHaveText(resetCopy.title);
 await expect(page.locator(".security-reset-description")).toHaveText(resetCopy.description);
 await expect(page.locator("#security-forgot-pin-new")).toHaveAttribute("inputmode","numeric");
 await expect(page.locator("#security-forgot-pin-new")).toHaveAttribute("pattern","[0-9]{4}");
 await expect(page.locator("#security-unlock-pin-wrap")).toBeHidden();
 await page.locator("#security-forgot-pin-password").fill("WrongPassword123");
 await page.locator("#security-forgot-pin-new").fill("5731");
 await page.locator("#security-forgot-pin-confirm").fill("5731");
 await page.locator("#security-forgot-pin-form button[type=submit]").click();
 await expect(page.locator("#security-forgot-pin-error")).toContainText(resetCopy.passwordInvalid);
 await page.locator("#security-forgot-pin-password").fill("SecurePass123");
 await page.locator("#security-forgot-pin-form button[type=submit]").click();
 await expect(page.locator("#security-forgot-pin-form")).toBeHidden();
 await expect(page.locator("#security-unlock-pin-wrap")).toBeVisible();
 await expect(page.locator("#security-unlock-error")).toContainText(resetCopy.pinReset);
 await pressPin(page,"security-unlock-keypad","5731");
 await expect(page.locator("#security-lock-overlay")).toBeHidden();
 await page.request.post("/api/auth/security",{data:{action:"test-cleanup"}});
});


test("PIN UI normalization accepts Persian Arabic and Latin digits and rejects invalid input",async({page},testInfo)=>{
 await page.goto("/");
 await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 const result=await page.evaluate(()=>({
  latin:window.HomaValidatePinDigits("4829"),
  persian:window.HomaValidatePinDigits("۴۸۲۹"),
  arabic:window.HomaValidatePinDigits("٤٨٢٩"),
  mixed:window.HomaValidatePinDigits("۴8٢۹"),
  three:window.HomaValidatePinDigits("482"),
  five:window.HomaValidatePinDigits("48291"),
  letters:window.HomaValidatePinDigits("abcd")
 }));
 expect(result).toEqual({latin:"4829",persian:"4829",arabic:"4829",mixed:"4829",three:null,five:null,letters:null});
});

test("PIN API accepts all three numeral systems but rejects letters and non-four-digit values",async({request})=>{
 await newUser(request,"numeral-systems");
 const setup=await request.post("/api/auth/security",{data:{action:"setup",method:"pin",secret:"۴۸۲۹",confirm:"٤٨٢٩",account_type:"personal"}});
 expect(setup.status()).toBe(200);
 for(const invalid of ["abcd","482","48291","۴8a۹"]){
  const rejected=await request.post("/api/auth/security",{data:{action:"verify",secret:invalid}});
  expect(rejected.status(),invalid).toBe(400);
 }
 for(const valid of ["4829","۴۸۲۹","٤٨٢٩"]){
  const accepted=await request.post("/api/auth/security",{data:{action:"verify",secret:valid}});
  expect(accepted.status(),valid).toBe(200);
  expect(await accepted.json()).toMatchObject({unlocked:true});
 }
 await request.post("/api/auth/security",{data:{action:"test-cleanup"}});
});


async function mockGoogleLogin(page,{isNewUser=false}={}){
 await page.addInitScript(()=>{
  window.google={accounts:{id:{
   initialize:({callback})=>{window.__homaGoogleCallback=callback},
   renderButton:()=>{},cancel:()=>{},disableAutoSelect:()=>{}
  }}};
 });
 await page.route("**/api/auth/me",route=>route.fulfill({status:401,contentType:"application/json",body:JSON.stringify({error:"No session",errorCode:"UNAUTHENTICATED"})}));
 await page.route("**/api/auth/config",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({emailEnabled:true,googleEnabled:true,googleClientId:"test-google-client-id"})}));
 await page.route("**/api/auth/google",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({
  isNewUser,
  user:{id:"google-test-user",name:"Google Test",email:"google-test@example.test",country:"US",language:"en",currency:"USD",currency_unit:"standard",calendar:"gregory",timezone:"America/New_York",week_start:1,date_locale:"en",number_locale:"en",numbering_system:"latn",settings_updated_at:isNewUser?null:Date.now(),created_at:Date.now()}
 })}));
 await page.route("**/api/auth/security",route=>{
  if(route.request().method()==="GET")return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({configured:true,method:"pin",pinLength:4,biometricEnabled:false,accountType:"personal"})});
  return route.continue();
 });
 await page.goto("/");
 await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true&&typeof window.__homaGoogleCallback==="function",{timeout:30000});
 await page.evaluate(()=>window.__homaGoogleCallback({credential:"mock-google-id-token-".repeat(12)}));
}

test("Google sign-in for an existing account opens the app without an immediate security lock",async({page},testInfo)=>{
 await mockGoogleLogin(page,{isNewUser:false});
 await expectFinanceHomeReady(page,15000);
 await expect(page.locator("#security-lock-overlay")).toBeHidden();
 await expect(page.locator("body")).toHaveAttribute("data-app-state","app");
 await expectFinanceHomeReady(page);
});

test("Google sign-in for a new account starts onboarding without showing the lock screen",async({page},testInfo)=>{
 await mockGoogleLogin(page,{isNewUser:true});
 await expect(page.locator("#register-step2")).toBeVisible({timeout:15000});
 await expect(page.locator("#security-lock-overlay")).toBeHidden();
 await expect(page.locator("body")).toHaveAttribute("data-app-state","auth");
});

test("forgotten and changed passcode screens are opaque and translated at 360x640 and 390x844 in all locales",async({page},testInfo)=>{
 test.setTimeout(240000);
 await page.setViewportSize({width:360,height:640});
 await signInPageForSecurity(page);
 const setup=await page.request.post("/api/auth/security",{data:{action:"setup",method:"pin",secret:"4829",confirm:"4829",account_type:"personal"}});
 expect(setup.status()).toBe(200);
 await page.reload();
 await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 await expect(page.locator("#security-lock-overlay")).toBeVisible();
 const locales=["fa","en","ckb","ar","tr","es","fr","de"];
 for(const viewport of [{width:360,height:640},{width:390,height:844}]){
  await page.setViewportSize(viewport);
  for(const locale of locales){
   await page.evaluate(async code=>{
    await window.HomaI18n.apply(code);
    document.documentElement.lang=code;
    document.documentElement.dir=window.HomaI18n.dirOf(code)||"ltr";
   },locale);
   await page.evaluate(()=>window.lockApplication("pin"));
   await expect(page.locator("#security-lock-overlay")).toBeVisible();
   await page.locator("#security-forgot-pin-open").click();
   await expect(page.locator("#security-forgot-pin-form")).toBeVisible();
   await expect(page.locator("#security-lock-title")).toBeHidden();
   await expect(page.locator("#security-lock-description")).toBeHidden();
   await expect(page.locator("#security-reset-title")).toBeVisible();
   const forgotten=await page.locator("#security-lock-overlay").innerText();
   expect(forgotten,locale+" forgotten passcode text").not.toMatch(/\b[A-Za-z][A-Za-z0-9_-]*\.[A-Za-z0-9_-]+\b/);
   if(locale==="fa")expect(forgotten).toContain("تعیین رمز عددی جدید");
   expect(forgotten,locale+" must not display a misordered PIN label").not.toMatch(/\bPIN\b/i);
   const overlay=await page.locator("#security-lock-overlay").evaluate(el=>{
    const c=getComputedStyle(el).backgroundColor;
    const alpha=c.startsWith("rgba(")?Number(c.slice(c.lastIndexOf(",")+1).replace(")","").trim()):1;
    return {color:c,alpha};
   });
   expect(overlay.alpha,locale+" lock background alpha").toBe(1);
   await page.screenshot({path:testInfo.outputPath(locale+"-"+viewport.width+"x"+viewport.height+"-forgot-passcode.png"),fullPage:false,animations:"disabled"});
   await page.locator("#security-forgot-pin-cancel").click();
   await pressPin(page,"security-unlock-keypad","4829");
   await expect(page.locator("#security-lock-overlay")).toBeHidden();
   await expectFinanceHomeReady(page);
   await expect(page.getByTestId("finance-tab-more")).toBeVisible();await page.getByTestId("finance-tab-more").click();await expect(page.getByTestId("finance-more-sheet")).toBeVisible();await page.getByTestId("more-settings").click();
   await page.locator(".security-change-pin summary").click();
   await expect(page.locator("#security-change-pin-form")).toBeVisible();
   await page.locator("#security-change-pin-form").scrollIntoViewIfNeeded();
   const changed=await page.locator("#account-dashboard").innerText();
   expect(changed,locale+" change passcode text").not.toMatch(/\b[A-Za-z][A-Za-z0-9_-]*\.[A-Za-z][A-Za-z0-9_-]*\b/);
   expect(changed,locale+" must not display a misordered PIN label").not.toMatch(/\bPIN\b/i);
   await page.screenshot({path:testInfo.outputPath(locale+"-"+viewport.width+"x"+viewport.height+"-change-passcode.png"),fullPage:false,animations:"disabled"});
   await page.locator(".security-change-pin summary").click();
  }
 }
 await page.request.post("/api/auth/security",{data:{action:"test-cleanup"}});
});


test("platform authenticator can be enrolled during PIN onboarding and unlocks the keypad",async({page},testInfo)=>{
 const cdp=await page.context().newCDPSession(page);
 await cdp.send("WebAuthn.enable");
 const {authenticatorId}=await cdp.send("WebAuthn.addVirtualAuthenticator",{options:{
  protocol:"ctap2",transport:"internal",hasResidentKey:false,hasUserVerification:true,
  isUserVerified:true,automaticPresenceSimulation:true
 }});
 try{
  await signInPageForSecurity(page);
  await page.locator("#security-step-next").click();
  await page.locator("#security-step-next").click();
  await expect(page.locator("#security-stage-credential")).toBeVisible();
  await expect(page.locator("#security-onboarding-biometric-wrap")).toBeVisible();
  await page.locator("#security-onboarding-biometric").check();
  await pressPin(page,"security-pin-keypad","4829");
  await pressPin(page,"security-pin-keypad","4829");
  await expect(page.locator("#security-onboarding-biometric")).toBeChecked();
  await page.locator("#security-step-next").click();
  await expect(page.locator("#security-stage-review")).toBeVisible();
  await page.locator("#security-step-next").click();
  await expect(page.getByTestId("finance-tab-more")).toBeVisible();await page.getByTestId("finance-tab-more").click();await expect(page.getByTestId("finance-more-sheet")).toBeVisible();await page.getByTestId("more-settings").click();
  await expect(page.locator("#security-biometric-settings")).toBeVisible();
  await expect(page.locator("#security-biometric-toggle")).toBeChecked({timeout:15000});
  await expect(page.locator("#security-biometric-status")).toContainText(/enabled|فعال|اثر انگشت/i);
  await page.reload();
  await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
  await expect(page.locator("#security-lock-overlay")).toBeVisible();
  await expect(page.locator("#security-unlock-biometric")).toBeVisible();
  await page.locator("#security-unlock-biometric").click();
  await expect(page.locator("#security-lock-overlay")).toBeHidden({timeout:15000});
  await expectFinanceHomeReady(page);
 }finally{
  await cdp.send("WebAuthn.removeVirtualAuthenticator",{authenticatorId}).catch(()=>{});
  await cdp.detach().catch(()=>{});
  await page.request.post("/api/auth/security",{data:{action:"test-cleanup"}}).catch(()=>{});
 }
});


test("PIN lock keypad keeps biometric, zero and delete in the final three columns at mobile sizes",async({page},testInfo)=>{
 await signInPageForSecurity(page);
 const setup=await page.request.post("/api/auth/security",{data:{action:"setup",method:"pin",secret:"4829",confirm:"4829",account_type:"personal"}});expect(setup.status()).toBe(200);
 await page.reload();await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 for(const width of [360,390,412]){
  await page.setViewportSize({width,height:width===360?640:width===390?844:915});
  await expect(page.locator("#security-lock-overlay")).toBeVisible();
  for(const supported of [true,false]){
   await page.evaluate(supported=>{
    const biometric=document.querySelector("#security-unlock-biometric"),placeholder=document.querySelector("#security-unlock-biometric-placeholder");
    biometric.classList.toggle("hidden",!supported);placeholder.classList.toggle("hidden",supported);
   },supported);
   const state=await page.evaluate(()=>{
    const overlay=document.querySelector("#security-lock-overlay"),card=overlay.querySelector(".security-lock-card"),grid=overlay.querySelector("#security-unlock-keypad"),zero=grid.querySelector('[data-key="0"]'),del=grid.querySelector('[data-key="delete"]'),bio=grid.querySelector("#security-unlock-biometric"),space=grid.querySelector(".key-spacer"),rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,bottom:r.bottom,right:r.right}},visible=e=>!e.classList.contains("hidden")&&getComputedStyle(e).display!=="none";
    return {viewport:{width:innerWidth,height:innerHeight},document:{scrollHeight:document.documentElement.scrollHeight,clientHeight:document.documentElement.clientHeight},overlayMetrics:{scrollHeight:overlay.scrollHeight,clientHeight:overlay.clientHeight,rect:rect(overlay)},cardMetrics:{scrollHeight:card.scrollHeight,clientHeight:card.clientHeight},zero:rect(zero),del:rect(del),bio:rect(bio),space:rect(space),bioVisible:visible(bio),spaceVisible:visible(space),card:rect(card),link:rect(document.querySelector("#security-forgot-pin-open")),footer:rect(document.querySelector(".security-lock-footer")),scroll:overlay.scrollHeight>overlay.clientHeight+1,cardScroll:card.scrollHeight>card.clientHeight+1,gridChildren:[...grid.children].filter(visible).length};
   });
   expect(state.bioVisible).toBe(supported);expect(state.spaceVisible).toBe(!supported);
   const eight=await page.locator("#security-unlock-keypad [data-key=\"8\"]").boundingBox();expect(Math.abs(state.zero.x+state.zero.width/2-(eight.x+eight.width/2))).toBeLessThan(2);
   const lastCell=supported?state.bio:state.space;expect(Math.abs(state.zero.y-state.del.y)).toBeLessThan(2);expect(Math.abs(state.zero.y-lastCell.y)).toBeLessThan(2);
   expect(state.zero.right).toBeLessThanOrEqual(width);expect(state.bio.right).toBeLessThanOrEqual(width);expect(state.del.right).toBeLessThanOrEqual(width);
   expect(state.link.bottom).toBeLessThanOrEqual(state.card.bottom+1);expect(state.footer.bottom).toBeLessThanOrEqual(state.card.bottom+1);
    expect(state.scroll).toBe(false);expect(state.cardScroll).toBe(false);
  }
 }
 await page.request.post("/api/auth/security",{data:{action:"test-cleanup"}});
});
