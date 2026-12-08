import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
const guard=()=>({website:"",startedAt:Date.now()-4000});
const regional={country:"US",language:"en",currency:"USD",currency_unit:"standard",calendar:"gregory",timezone:"America/New_York",week_start:1,date_locale:"en",number_locale:"en",numbering_system:"latn"};
async function newUser(request,label){
 const email="ci-security-"+label+"-"+randomUUID()+"@example.test",password="SecurePass123";
 const r=await request.post("/api/auth/register",{data:{...guard(),...regional,email,name:"Security Test",password,confirm:password,account_type:"personal"}});
 expect(r.status()).toBe(200);
 return email;
}
test("onboarding persists business account and hashed PIN security",async({request})=>{
 await newUser(request,"pin");
 const before=await request.get("/api/auth/security");
 expect(before.status()).toBe(200);
 expect((await before.json()).configured).toBe(false);
 const setup=await request.post("/api/auth/security",{data:{action:"setup",method:"pin",secret:"482916",confirm:"482916",account_type:"business",business_name:"Homa Test Studio"}});
 expect(setup.status()).toBe(200);
 expect((await setup.json()).businessName).toBe("Homa Test Studio");
 const status=await request.get("/api/auth/security");
 expect(await status.json()).toMatchObject({configured:true,method:"pin",accountType:"business",businessName:"Homa Test Studio"});
 const wrong=await request.post("/api/auth/security",{data:{action:"verify",secret:"111111"}});
 expect(wrong.status()).toBe(401);
 const right=await request.post("/api/auth/security",{data:{action:"verify",secret:"482916"}});
 expect(right.status()).toBe(200);
 expect((await right.json()).unlocked).toBe(true);
});
test("pattern security verifies the exact drawn node order",async({request})=>{
 await newUser(request,"pattern");
 const setup=await request.post("/api/auth/security",{data:{action:"setup",method:"pattern",secret:"1-2-3-6",confirm:"1-2-3-6",account_type:"personal"}});
 expect(setup.status()).toBe(200);
 const reordered=await request.post("/api/auth/security",{data:{action:"verify",secret:"1-3-2-6"}});
 expect(reordered.status()).toBe(401);
 const right=await request.post("/api/auth/security",{data:{action:"verify",secret:"1-2-3-6"}});
 expect(right.status()).toBe(200);
});

test("no-lock choice persists without creating or changing a PIN hash",async({request})=>{
 const email="ci-security-none-"+randomUUID()+"@example.test";const password="SecurePass123";
 const reg=await request.post("/api/auth/register",{data:{...guard(),...regional,email,name:"No Lock Test",password,confirm:password,account_type:"personal"}});
 expect(reg.status()).toBe(200);
 const setup=await request.post("/api/auth/security",{data:{action:"setup",method:"none",account_type:"personal"}});
 expect(setup.status()).toBe(200);
 expect(await setup.json()).toMatchObject({configured:true,method:"none"});
 const status=await request.get("/api/auth/security");
 expect(await status.json()).toMatchObject({configured:true,method:"none"});
});
