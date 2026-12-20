const {chromium,devices}=require('playwright');(async()=>{
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const ctx=await b.newContext({...devices['iPhone 13'],deviceScaleFactor:1});const p=await ctx.newPage();const e=[];
p.on('pageerror',x=>e.push(x.message));p.on('console',m=>m.type()==='error'&&e.push(m.text()));
await p.goto('file:///home/claude/Pyron/index.html');await p.waitForTimeout(1500);
await p.screenshot({path:'m1.png',fullPage:true});
const ov=await p.evaluate(()=>({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth}));console.log(JSON.stringify(ov));
await p.click('#runBtn');await p.waitForTimeout(800);await p.screenshot({path:'m2.png',fullPage:true});
await p.evaluate(()=>window.scrollTo(0,0));await p.click('nav [data-tab=res]');await p.waitForTimeout(500);await p.screenshot({path:'m3.png',fullPage:true});
console.log(JSON.stringify(await p.evaluate(()=>({sw:document.documentElement.scrollWidth}))));
await p.evaluate(()=>window.scrollTo(0,0));await p.click('#mods [data-mod=proj]');await p.waitForTimeout(400);await p.screenshot({path:'m4.png',fullPage:true});
await p.evaluate(()=>window.scrollTo(0,0));await p.click('#mods [data-mod=home]');await p.waitForTimeout(400);await p.screenshot({path:'m5.png',fullPage:true});
console.log(JSON.stringify(await p.evaluate(()=>({sw:document.documentElement.scrollWidth}))),e);await b.close()})()
