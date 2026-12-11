import { defineConfig } from "@playwright/test";

export default defineConfig({
 testDir:"./tests",
 testMatch:"**/finance-ui.spec.mjs",
 outputDir:"production-finance-test-results",
 reporter:[["list"],["html",{outputFolder:"production-finance-playwright-report",open:"never"}]],
 timeout:180000,
 expect:{timeout:15000},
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
  {name:"production-finance-390",use:{viewport:{width:390,height:844},locale:"en-US",isMobile:true,hasTouch:true}}
 ]
});
