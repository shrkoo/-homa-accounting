import { defineConfig } from "@playwright/test";
export default defineConfig({
 testDir:"./tests",
 reporter:"list",
 timeout:30000,
 use:{baseURL:"http://127.0.0.1:8788",browserName:"chromium"},
 projects:[
  {name:"mobile-360",use:{viewport:{width:360,height:800}}},
  {name:"mobile-390",use:{viewport:{width:390,height:844}}},
  {name:"mobile-410",use:{viewport:{width:410,height:900}}},
  {name:"desktop",use:{viewport:{width:1440,height:1000}}}
 ]
});
