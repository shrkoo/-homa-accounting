import { defineConfig } from "@playwright/test";

export default defineConfig({
 testDir:"./tests",
 testMatch:"**/production-ui-smoke.spec.mjs",
 outputDir:"production-test-results",
 reporter:[["list"],["html",{outputFolder:"production-playwright-report",open:"never"}]],
 timeout:60000,
 expect:{timeout:10000},
 workers:1,
 fullyParallel:false,
 use:{
  baseURL:process.env.HOMA_PRODUCTION_URL||"https://homa-accounting-4as.pages.dev",
  browserName:"chromium",
  headless:true,
  screenshot:"on",
  trace:"retain-on-failure"
 },
 projects:[
  {name:"production-360",use:{viewport:{width:360,height:640},locale:"fa-IR",isMobile:true,hasTouch:true}},
  {name:"production-390",use:{viewport:{width:390,height:844},locale:"fa-IR",isMobile:true,hasTouch:true}}
 ]
});
