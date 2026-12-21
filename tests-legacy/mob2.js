const {chromium,devices}=require('playwright');(async()=>{
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const ctx=await b.newContext({...devices['iPhone 13'],deviceScaleFactor:1});const p=await ctx.newPage();const e=[];
p.on('pageerror',x=>e.push(x.message));p.on('console',m=>m.type()==='error'&&e.push(m.text()));
await p.goto('file:///home/claude/Pyron/nahled.html');await p.waitForTimeout(1500);
await p.screenshot({path:'n1.png'});
await p.click('#views [data-v="3d"]');await p.waitForTimeout(2000);await p.screenshot({path:'n2.png'});
await p.click('#views [data-v="2d"]');await p.waitForTimeout(500);
// pinch via synthetic pointer events
const r=await p.evaluate(()=>{const c=document.getElementById('c2'),b=c.getBoundingClientRect();const s0=1;
 function ev(t,id,x,y){c.dispatchEvent(new PointerEvent(t,{pointerId:id,clientX:x,clientY:y,bubbles:true,button:0,pointerType:'touch'}))}
 const cx=b.left+b.width/2,cy=b.top+b.height/2; const before=document.getElementById('c2').width;
 ev('pointerdown',1,cx-30,cy);ev('pointerdown',2,cx+30,cy);ev('pointermove',1,cx-90,cy);ev('pointermove',2,cx+90,cy);ev('pointerup',1,cx-90,cy);ev('pointerup',2,cx+90,cy);return 1});
await p.waitForTimeout(300);await p.screenshot({path:'n3.png'});
console.log(JSON.stringify(await p.evaluate(()=>({sw:document.documentElement.scrollWidth}))),e);await b.close()})()
