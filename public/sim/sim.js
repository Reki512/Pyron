/* GENEROVÁNO scripts/build-sim.mjs – neupravovat ručně */
(function(){
var SIMROOT=document.querySelector('.pyron-sim'); if(!SIMROOT) return;
var __dead=false, __ls=[];
function __on(t,f){ window.addEventListener(t,f); __ls.push([t,f]); }
var PAL={};
function loadPal(){ var cs=getComputedStyle(SIMROOT); ['bg','grid','room','ink','muted','wall','door','exit','fire','sel','person','lim','edge','bg3d','floor3','room3','wall3','door3','smoke'].forEach(function(k){ PAL[k]=cs.getPropertyValue('--p-'+k).trim(); }); PAL.underFilter=cs.getPropertyValue('--under-filter').trim(); }
loadPal();

'use strict';
var $ = function(id){ return document.getElementById(id); };
var RES = 0.25;
var mode = 'edit', tool = 'select', viewMode = 'split';
var M, S = null, sel = null, uid = 1;
var redraw = true, dirty3d = true, peopleVer = 1;
var playing = false, simT = 0, speed = 5, lastTs = 0;

function toast(msg, ms){ var t=$('toast'); t.textContent=msg; t.style.display='block'; clearTimeout(toast.h); toast.h=setTimeout(function(){t.style.display='none';}, ms||4500); }
function seeded(s){ return function(){ s=(s*1664525+1013904223)%4294967296; return s/4294967296; }; }
function snap(v){ return Math.round(v/RES)*RES; }
function mm(s){ s=Math.max(0,Math.round(s)); return ('0'+Math.floor(s/60)).slice(-2)+':'+('0'+(s%60)).slice(-2); }
function ms(s){ s=Math.round(s); return Math.floor(s/60)+':'+('0'+(s%60)).slice(-2); }
function esc(t){ return String(t==null?'':t).replace(/[&<>"]/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
function len(s){ return Math.hypot(s.b[0]-s.a[0], s.b[1]-s.a[1]); }
function distSeg(px,py,a,b){ var dx=b[0]-a[0],dy=b[1]-a[1],l2=dx*dx+dy*dy,t=l2?((px-a[0])*dx+(py-a[1])*dy)/l2:0; t=Math.max(0,Math.min(1,t)); return Math.hypot(px-(a[0]+t*dx),py-(a[1]+t*dy)); }

/* ================= TABULKY ================= */
/* Reakce na oheň: koeficienty jsou parametry modelu, NE hodnoty z normy (doplnit z ověřeného zdroje). */
var RC={A1:{c:'#2F8A4B',m:.5,d:'nehořlavé materiály'},A2:{c:'#8FE0B5',m:.7,d:'nehořlavé s nepatrným příspěvkem k požáru'},B:{c:'#B5E26A',m:.85,d:'velmi omezený příspěvek k požáru'},C:{c:'#FFE066',m:1,d:'omezený příspěvek k požáru (základ modelu)'},D:{c:'#B97A06',m:1.3,d:'přijatelný příspěvek k požáru'},E:{c:'#E0701A',m:1.7,d:'přijatelná reakce na oheň'},F:{c:'#C8452E',m:2.2,d:'chování neurčeno / lehce hořlavé'}};
var WMAT={'beton':'#EFE8E2','cihla':'#C98A73','sádrokarton':'#B9C2C9','dřevo':'#9C7A4E','ocel':'#5F7A8C','sklo':'#7CC8D8'};
var IT={ks:{n:'Kouřové čidlo',l:'K',c:'#5C7F8E',k:.6,cov:6,z:2.7,det:1},kt:{n:'Tepelné čidlo',l:'T',c:'#B97A06',k:.25,cov:4,z:2.7,det:1},th:{n:'Tlačítkový hlásič',l:'H',c:'#C8452E',z:1.4},sp:{n:'Sprinkler',l:'S',c:'#2F7FD0',z:2.7},hp:{n:'Hasicí přístroj',l:'P',c:'#A13730',z:0.9},hy:{n:'Hydrant',l:'Y',c:'#7B4B6A',z:1.2},nl:{n:'Nouzové osvětlení',l:'N',c:'#7A6460',z:2.6},ot:{n:'Odvod kouře a tepla',l:'O',c:'#6B7680',z:2.8},si:{n:'Siréna',l:'A',c:'#E0701A',z:2.5}};
/* ================= MODEL ================= */
function genPts(g){
  var r=seeded(g.id*7919+13), n=Math.max(0,Math.round(g.n)); g.pts=[];
  for (var i=0;i<n;i++) g.pts.push({x:g.x+r()*g.w, y:g.y+r()*g.h, lim:r()<g.lim/100, r1:r(), r2:r(), r3:r()});
}
function newGroup(x,y,w,h,n,delay){ var g={id:uid++,x:x,y:y,w:w,h:h,z:0,n:n,delay:delay==null?60:delay,speed:1.2,lim:7}; genPts(g); return g; }
function emptyModel(){ return {name:'Nový půdorys',sub:'prázdný model',walls:[],doors:[],exits:[],groups:[],rooms:[],items:[],fire:null,under:null,demo:false,fl:{cur:1,n:1,storey:3,data:{}},p:{fireR:1.5,aset:null,smokeR:7,smokeT:90,flow:1.3,manualAlarm:60,noAlarm:120,eps:10,handF:0.6,sprDelay:30,otkDelay:30}}; }
var HOUSE="{\"name\":\"Rodinný dům (ukázka)\",\"sub\":\"vzorový příklad · 3 podlaží\",\"walls\":[{\"a\":[0,0],\"b\":[11,0],\"mat\":\"beton\"},{\"a\":[11,0],\"b\":[11,5.2],\"mat\":\"beton\"},{\"a\":[11,6.8],\"b\":[11,9],\"mat\":\"beton\"},{\"a\":[11,9],\"b\":[6.1,9],\"mat\":\"beton\"},{\"a\":[5.1,9],\"b\":[0,9],\"mat\":\"beton\"},{\"a\":[0,9],\"b\":[0,0],\"mat\":\"beton\"},{\"a\":[4.2,0],\"b\":[4.2,2.2],\"mat\":\"beton\"},{\"a\":[4.2,3],\"b\":[4.2,7.45],\"mat\":\"beton\"},{\"a\":[4.2,8.35],\"b\":[4.2,9],\"mat\":\"beton\"},{\"a\":[6.8,0],\"b\":[6.8,5.95],\"mat\":\"beton\"},{\"a\":[6.8,6.85],\"b\":[6.8,9],\"mat\":\"beton\"},{\"a\":[4.2,7],\"b\":[4.5,7],\"mat\":\"sádrokarton\"},{\"a\":[5.4,7],\"b\":[6.8,7],\"mat\":\"sádrokarton\"},{\"a\":[0,3.4],\"b\":[4.2,3.4],\"mat\":\"beton\"},{\"a\":[4.2,1.8],\"b\":[4.8,1.8],\"mat\":\"sádrokarton\"},{\"a\":[5.6,1.8],\"b\":[6.8,1.8],\"mat\":\"sádrokarton\"}],\"doors\":[{\"a\":[4.2,2.2],\"b\":[4.2,3]},{\"a\":[4.2,7.45],\"b\":[4.2,8.35],\"fire\":true},{\"a\":[6.8,5.95],\"b\":[6.8,6.85]},{\"a\":[4.5,7],\"b\":[5.4,7]},{\"a\":[4.8,1.8],\"b\":[5.6,1.8]}],\"exits\":[{\"a\":[11,5.2],\"b\":[11,6.8],\"name\":\"Terasa\"},{\"a\":[6.1,9],\"b\":[5.1,9],\"name\":\"Hlavní vchod\"}],\"groups\":[{\"id\":1,\"x\":7.3,\"y\":0.5,\"w\":3.2,\"h\":8,\"z\":0,\"n\":3,\"delay\":60,\"speed\":1.2,\"lim\":0}],\"rooms\":[{\"c\":\"1\",\"n\":\"Obývací pokoj s kuchyní\",\"x\":6.8,\"y\":0,\"w\":4.2,\"h\":9,\"mat\":\"C\"},{\"c\":\"2\",\"n\":\"Garáž\",\"x\":0,\"y\":3.4,\"w\":4.2,\"h\":5.6,\"mat\":\"C\"},{\"c\":\"3\",\"n\":\"Zádveří\",\"x\":4.2,\"y\":7,\"w\":2.6,\"h\":2,\"mat\":\"C\"},{\"c\":\"4\",\"n\":\"Hala\",\"x\":4.2,\"y\":1.8,\"w\":2.6,\"h\":5.2,\"mat\":\"C\"},{\"c\":\"5\",\"n\":\"Sklad\",\"x\":5.74,\"y\":2.2,\"w\":1.06,\"h\":3.6,\"mat\":\"C\"},{\"c\":\"6\",\"n\":\"Prádelna a WC\",\"x\":0,\"y\":0,\"w\":4.2,\"h\":3.4,\"mat\":\"C\"},{\"c\":\"7\",\"n\":\"Kotelna\",\"x\":4.2,\"y\":0,\"w\":2.6,\"h\":1.8,\"mat\":\"C\"}],\"items\":[{\"id\":2,\"type\":\"ks\",\"x\":5,\"y\":3.3,\"z\":2.7,\"name\":\"Kouřové čidlo\",\"cov\":6},{\"id\":3,\"type\":\"ks\",\"x\":8.9,\"y\":1.6,\"z\":2.7,\"name\":\"Kouřové čidlo\",\"cov\":6},{\"id\":4,\"type\":\"ks\",\"x\":2.2,\"y\":4,\"z\":2.7,\"name\":\"Kouřové čidlo\",\"cov\":6},{\"id\":5,\"type\":\"hp\",\"x\":4.42,\"y\":7.35,\"z\":0.9,\"name\":\"Hasicí přístroj\"}],\"furn\":[{\"x\":2.1,\"y\":6.3,\"w\":1.9,\"d\":4.4,\"h\":1.5,\"rot\":180,\"fk\":\"auto\"},{\"x\":0.5,\"y\":4.4,\"w\":1.4,\"d\":0.45,\"h\":2,\"rot\":90,\"fk\":\"regal\"},{\"x\":8.3,\"y\":0.5,\"w\":2.6,\"d\":0.6,\"h\":2.1,\"rot\":0,\"fk\":\"kuchyn\"},{\"x\":10.4,\"y\":0.5,\"w\":0.65,\"d\":0.65,\"h\":1.85,\"rot\":0,\"fk\":\"lednice\"},{\"x\":8.9,\"y\":3.1,\"w\":2,\"d\":2,\"h\":0.9,\"rot\":0,\"fk\":\"jednaci\"},{\"x\":8.7,\"y\":7.9,\"w\":2.2,\"d\":0.9,\"h\":0.8,\"rot\":180,\"fk\":\"pohovka\"},{\"x\":8.7,\"y\":6.7,\"w\":1,\"d\":0.5,\"h\":0.4,\"rot\":0,\"fk\":\"stul\"},{\"x\":10.45,\"y\":8.4,\"w\":0.5,\"d\":0.5,\"h\":1.3,\"rot\":0,\"fk\":\"rostlina\"},{\"x\":6.45,\"y\":8.1,\"w\":1.2,\"d\":0.4,\"h\":2,\"rot\":90,\"fk\":\"skrin\"},{\"x\":0.6,\"y\":0.6,\"w\":0.4,\"d\":0.65,\"h\":0.8,\"rot\":0,\"fk\":\"wc\"},{\"x\":1.6,\"y\":0.45,\"w\":0.6,\"d\":0.45,\"h\":0.85,\"rot\":0,\"fk\":\"umyvadlo\"},{\"x\":3.3,\"y\":0.5,\"w\":0.6,\"d\":0.6,\"h\":0.85,\"rot\":0,\"fk\":\"pracka\"},{\"x\":4.6,\"y\":0.4,\"w\":0.5,\"d\":0.45,\"h\":1.6,\"rot\":0,\"fk\":\"kotel\"}],\"fire\":null,\"under\":null,\"demo\":false,\"fl\":{\"cur\":1,\"n\":3,\"storey\":3,\"data\":{\"1\":{\"walls\":[{\"a\":[0,0],\"b\":[11,0],\"mat\":\"beton\"},{\"a\":[11,0],\"b\":[11,5.2],\"mat\":\"beton\"},{\"a\":[11,6.8],\"b\":[11,9],\"mat\":\"beton\"},{\"a\":[11,9],\"b\":[6.1,9],\"mat\":\"beton\"},{\"a\":[5.1,9],\"b\":[0,9],\"mat\":\"beton\"},{\"a\":[0,9],\"b\":[0,0],\"mat\":\"beton\"},{\"a\":[4.2,0],\"b\":[4.2,2.2],\"mat\":\"beton\"},{\"a\":[4.2,3],\"b\":[4.2,7.45],\"mat\":\"beton\"},{\"a\":[4.2,8.35],\"b\":[4.2,9],\"mat\":\"beton\"},{\"a\":[6.8,0],\"b\":[6.8,5.95],\"mat\":\"beton\"},{\"a\":[6.8,6.85],\"b\":[6.8,9],\"mat\":\"beton\"},{\"a\":[4.2,7],\"b\":[4.5,7],\"mat\":\"sádrokarton\"},{\"a\":[5.4,7],\"b\":[6.8,7],\"mat\":\"sádrokarton\"},{\"a\":[0,3.4],\"b\":[4.2,3.4],\"mat\":\"beton\"},{\"a\":[4.2,1.8],\"b\":[4.8,1.8],\"mat\":\"sádrokarton\"},{\"a\":[5.6,1.8],\"b\":[6.8,1.8],\"mat\":\"sádrokarton\"}],\"doors\":[{\"a\":[4.2,2.2],\"b\":[4.2,3]},{\"a\":[4.2,7.45],\"b\":[4.2,8.35],\"fire\":true},{\"a\":[6.8,5.95],\"b\":[6.8,6.85]},{\"a\":[4.5,7],\"b\":[5.4,7]},{\"a\":[4.8,1.8],\"b\":[5.6,1.8]}],\"exits\":[{\"a\":[11,5.2],\"b\":[11,6.8],\"name\":\"Terasa\"},{\"a\":[6.1,9],\"b\":[5.1,9],\"name\":\"Hlavní vchod\"}],\"groups\":[{\"id\":1,\"x\":7.3,\"y\":0.5,\"w\":3.2,\"h\":8,\"z\":0,\"n\":3,\"delay\":60,\"speed\":1.2,\"lim\":0}],\"rooms\":[{\"c\":\"1\",\"n\":\"Obývací pokoj s kuchyní\",\"x\":6.8,\"y\":0,\"w\":4.2,\"h\":9,\"mat\":\"C\"},{\"c\":\"2\",\"n\":\"Garáž\",\"x\":0,\"y\":3.4,\"w\":4.2,\"h\":5.6,\"mat\":\"C\"},{\"c\":\"3\",\"n\":\"Zádveří\",\"x\":4.2,\"y\":7,\"w\":2.6,\"h\":2,\"mat\":\"C\"},{\"c\":\"4\",\"n\":\"Hala\",\"x\":4.2,\"y\":1.8,\"w\":2.6,\"h\":5.2,\"mat\":\"C\"},{\"c\":\"5\",\"n\":\"Sklad\",\"x\":5.74,\"y\":2.2,\"w\":1.06,\"h\":3.6,\"mat\":\"C\"},{\"c\":\"6\",\"n\":\"Prádelna a WC\",\"x\":0,\"y\":0,\"w\":4.2,\"h\":3.4,\"mat\":\"C\"},{\"c\":\"7\",\"n\":\"Kotelna\",\"x\":4.2,\"y\":0,\"w\":2.6,\"h\":1.8,\"mat\":\"C\"}],\"items\":[{\"id\":2,\"type\":\"ks\",\"x\":5,\"y\":3.3,\"z\":2.7,\"name\":\"Kouřové čidlo\",\"cov\":6},{\"id\":3,\"type\":\"ks\",\"x\":8.9,\"y\":1.6,\"z\":2.7,\"name\":\"Kouřové čidlo\",\"cov\":6},{\"id\":4,\"type\":\"ks\",\"x\":2.2,\"y\":4,\"z\":2.7,\"name\":\"Kouřové čidlo\",\"cov\":6},{\"id\":5,\"type\":\"hp\",\"x\":4.42,\"y\":7.35,\"z\":0.9,\"name\":\"Hasicí přístroj\"}],\"furn\":[{\"x\":2.1,\"y\":6.3,\"w\":1.9,\"d\":4.4,\"h\":1.5,\"rot\":180,\"fk\":\"auto\"},{\"x\":0.5,\"y\":4.4,\"w\":1.4,\"d\":0.45,\"h\":2,\"rot\":90,\"fk\":\"regal\"},{\"x\":8.3,\"y\":0.5,\"w\":2.6,\"d\":0.6,\"h\":2.1,\"rot\":0,\"fk\":\"kuchyn\"},{\"x\":10.4,\"y\":0.5,\"w\":0.65,\"d\":0.65,\"h\":1.85,\"rot\":0,\"fk\":\"lednice\"},{\"x\":8.9,\"y\":3.1,\"w\":2,\"d\":2,\"h\":0.9,\"rot\":0,\"fk\":\"jednaci\"},{\"x\":8.7,\"y\":7.9,\"w\":2.2,\"d\":0.9,\"h\":0.8,\"rot\":180,\"fk\":\"pohovka\"},{\"x\":8.7,\"y\":6.7,\"w\":1,\"d\":0.5,\"h\":0.4,\"rot\":0,\"fk\":\"stul\"},{\"x\":10.45,\"y\":8.4,\"w\":0.5,\"d\":0.5,\"h\":1.3,\"rot\":0,\"fk\":\"rostlina\"},{\"x\":6.45,\"y\":8.1,\"w\":1.2,\"d\":0.4,\"h\":2,\"rot\":90,\"fk\":\"skrin\"},{\"x\":0.6,\"y\":0.6,\"w\":0.4,\"d\":0.65,\"h\":0.8,\"rot\":0,\"fk\":\"wc\"},{\"x\":1.6,\"y\":0.45,\"w\":0.6,\"d\":0.45,\"h\":0.85,\"rot\":0,\"fk\":\"umyvadlo\"},{\"x\":3.3,\"y\":0.5,\"w\":0.6,\"d\":0.6,\"h\":0.85,\"rot\":0,\"fk\":\"pracka\"},{\"x\":4.6,\"y\":0.4,\"w\":0.5,\"d\":0.45,\"h\":1.6,\"rot\":0,\"fk\":\"kotel\"}],\"fire\":null},\"2\":{\"walls\":[{\"a\":[0,0],\"b\":[11,0],\"mat\":\"beton\"},{\"a\":[11,0],\"b\":[11,9],\"mat\":\"beton\"},{\"a\":[11,9],\"b\":[0,9],\"mat\":\"beton\"},{\"a\":[0,9],\"b\":[0,0],\"mat\":\"beton\"},{\"a\":[4.2,0],\"b\":[4.2,3.3],\"mat\":\"beton\"},{\"a\":[4.2,4.1],\"b\":[4.2,5.9],\"mat\":\"beton\"},{\"a\":[4.2,6.7],\"b\":[4.2,9],\"mat\":\"beton\"},{\"a\":[6.8,0],\"b\":[6.8,0.85],\"mat\":\"beton\"},{\"a\":[6.8,1.55],\"b\":[6.8,6],\"mat\":\"beton\"},{\"a\":[6.8,6.8],\"b\":[6.8,9],\"mat\":\"beton\"},{\"a\":[4.2,7],\"b\":[4.75,7],\"mat\":\"sádrokarton\"},{\"a\":[5.45,7],\"b\":[6.8,7],\"mat\":\"sádrokarton\"},{\"a\":[0,4.5],\"b\":[4.2,4.5],\"mat\":\"sádrokarton\"},{\"a\":[6.8,3.6],\"b\":[11,3.6],\"mat\":\"sádrokarton\"}],\"doors\":[{\"a\":[4.2,3.3],\"b\":[4.2,4.1]},{\"a\":[4.2,5.9],\"b\":[4.2,6.7]},{\"a\":[6.8,0.85],\"b\":[6.8,1.55]},{\"a\":[6.8,6],\"b\":[6.8,6.8]},{\"a\":[4.75,7],\"b\":[5.45,7]}],\"exits\":[{\"a\":[5.79,5.8],\"b\":[6.69,5.8],\"name\":\"Schodiště\"}],\"groups\":[{\"id\":6,\"x\":0.5,\"y\":0.5,\"w\":3.2,\"h\":3.5,\"z\":0,\"n\":2,\"delay\":60,\"speed\":1.2,\"lim\":0},{\"id\":7,\"x\":0.5,\"y\":5,\"w\":3.2,\"h\":3.5,\"z\":0,\"n\":1,\"delay\":60,\"speed\":1.2,\"lim\":0},{\"id\":8,\"x\":7.3,\"y\":4.1,\"w\":3.2,\"h\":4.4,\"z\":0,\"n\":1,\"delay\":60,\"speed\":1.2,\"lim\":0}],\"rooms\":[{\"c\":\"1\",\"n\":\"Ložnice\",\"x\":0,\"y\":0,\"w\":4.2,\"h\":4.5,\"mat\":\"C\"},{\"c\":\"2\",\"n\":\"Dětský pokoj 1\",\"x\":0,\"y\":4.5,\"w\":4.2,\"h\":4.5,\"mat\":\"C\"},{\"c\":\"3\",\"n\":\"Dětský pokoj 2\",\"x\":6.8,\"y\":3.6,\"w\":4.2,\"h\":5.4,\"mat\":\"C\"},{\"c\":\"4\",\"n\":\"Koupelna\",\"x\":6.8,\"y\":0,\"w\":4.2,\"h\":3.6,\"mat\":\"C\"},{\"c\":\"5\",\"n\":\"Šatna\",\"x\":4.2,\"y\":7,\"w\":2.6,\"h\":2,\"mat\":\"C\"},{\"c\":\"6\",\"n\":\"Hala\",\"x\":4.2,\"y\":0,\"w\":2.6,\"h\":7,\"mat\":\"C\"}],\"items\":[{\"id\":9,\"type\":\"ks\",\"x\":5,\"y\":3.3,\"z\":2.7,\"name\":\"Kouřové čidlo\",\"cov\":6},{\"id\":10,\"type\":\"ks\",\"x\":2.2,\"y\":2.9,\"z\":2.7,\"name\":\"Kouřové čidlo\",\"cov\":6}],\"furn\":[{\"x\":1.6,\"y\":1.35,\"w\":1.8,\"d\":2.1,\"h\":0.5,\"rot\":0,\"fk\":\"postel\"},{\"x\":2,\"y\":4.15,\"w\":2.4,\"d\":0.55,\"h\":2.1,\"rot\":180,\"fk\":\"skrin\"},{\"x\":0.75,\"y\":7.75,\"w\":0.95,\"d\":2,\"h\":0.5,\"rot\":180,\"fk\":\"postel\"},{\"x\":3.2,\"y\":8.05,\"w\":1.2,\"d\":1.3,\"h\":1.2,\"rot\":180,\"fk\":\"pracoviste\"},{\"x\":0.5,\"y\":5.3,\"w\":1.1,\"d\":0.5,\"h\":2,\"rot\":90,\"fk\":\"skrin\"},{\"x\":10.3,\"y\":4.85,\"w\":0.95,\"d\":2,\"h\":0.5,\"rot\":0,\"fk\":\"postel\"},{\"x\":8.9,\"y\":8.05,\"w\":1.2,\"d\":1.3,\"h\":1.2,\"rot\":180,\"fk\":\"pracoviste\"},{\"x\":8,\"y\":4,\"w\":1.4,\"d\":0.5,\"h\":2,\"rot\":0,\"fk\":\"skrin\"},{\"x\":10,\"y\":0.6,\"w\":1.65,\"d\":0.8,\"h\":0.57,\"rot\":0,\"fk\":\"vana\"},{\"x\":8.3,\"y\":0.45,\"w\":0.7,\"d\":0.45,\"h\":0.85,\"rot\":0,\"fk\":\"umyvadlo\"},{\"x\":7.4,\"y\":3.1,\"w\":0.4,\"d\":0.65,\"h\":0.8,\"rot\":180,\"fk\":\"wc\"},{\"x\":4.55,\"y\":8.2,\"w\":1.2,\"d\":0.45,\"h\":2,\"rot\":90,\"fk\":\"regal\"},{\"x\":6.4,\"y\":8,\"w\":1.6,\"d\":0.45,\"h\":2,\"rot\":270,\"fk\":\"regal\"}],\"fire\":null},\"3\":{\"walls\":[{\"a\":[0,0],\"b\":[11,0],\"mat\":\"beton\"},{\"a\":[11,0],\"b\":[11,9],\"mat\":\"beton\"},{\"a\":[11,9],\"b\":[0,9],\"mat\":\"beton\"},{\"a\":[0,9],\"b\":[0,0],\"mat\":\"beton\"},{\"a\":[4.2,0],\"b\":[4.2,3.3],\"mat\":\"beton\"},{\"a\":[4.2,4.1],\"b\":[4.2,5.9],\"mat\":\"beton\"},{\"a\":[4.2,6.7],\"b\":[4.2,9],\"mat\":\"beton\"},{\"a\":[6.8,0],\"b\":[6.8,0.85],\"mat\":\"beton\"},{\"a\":[6.8,1.55],\"b\":[6.8,6],\"mat\":\"beton\"},{\"a\":[6.8,6.8],\"b\":[6.8,9],\"mat\":\"beton\"},{\"a\":[4.2,7],\"b\":[4.75,7],\"mat\":\"sádrokarton\"},{\"a\":[5.45,7],\"b\":[6.8,7],\"mat\":\"sádrokarton\"},{\"a\":[0,4.5],\"b\":[4.2,4.5],\"mat\":\"sádrokarton\"},{\"a\":[6.8,3],\"b\":[11,3],\"mat\":\"sádrokarton\"}],\"doors\":[{\"a\":[4.2,3.3],\"b\":[4.2,4.1]},{\"a\":[4.2,5.9],\"b\":[4.2,6.7]},{\"a\":[6.8,0.85],\"b\":[6.8,1.55]},{\"a\":[6.8,6],\"b\":[6.8,6.8]},{\"a\":[4.75,7],\"b\":[5.45,7]}],\"exits\":[{\"a\":[5.79,2.2],\"b\":[6.69,2.2],\"name\":\"Schodiště\"}],\"groups\":[{\"id\":11,\"x\":0.5,\"y\":5,\"w\":3.2,\"h\":3.5,\"z\":0,\"n\":2,\"delay\":60,\"speed\":1.2,\"lim\":0},{\"id\":12,\"x\":7.3,\"y\":3.5,\"w\":3.2,\"h\":5,\"z\":0,\"n\":1,\"delay\":60,\"speed\":1.2,\"lim\":0}],\"rooms\":[{\"c\":\"1\",\"n\":\"Pracovna\",\"x\":0,\"y\":0,\"w\":4.2,\"h\":4.5,\"mat\":\"C\"},{\"c\":\"2\",\"n\":\"Pokoj pro hosty\",\"x\":0,\"y\":4.5,\"w\":4.2,\"h\":4.5,\"mat\":\"C\"},{\"c\":\"3\",\"n\":\"Herna\",\"x\":6.8,\"y\":3,\"w\":4.2,\"h\":6,\"mat\":\"C\"},{\"c\":\"4\",\"n\":\"Koupelna\",\"x\":6.8,\"y\":0,\"w\":4.2,\"h\":3,\"mat\":\"C\"},{\"c\":\"5\",\"n\":\"Komora\",\"x\":4.2,\"y\":7,\"w\":2.6,\"h\":2,\"mat\":\"C\"},{\"c\":\"6\",\"n\":\"Hala\",\"x\":4.2,\"y\":0,\"w\":2.6,\"h\":7,\"mat\":\"C\"}],\"items\":[{\"id\":13,\"type\":\"ks\",\"x\":5,\"y\":3.3,\"z\":2.7,\"name\":\"Kouřové čidlo\",\"cov\":6},{\"id\":14,\"type\":\"hp\",\"x\":4.42,\"y\":5.3,\"z\":0.9,\"name\":\"Hasicí přístroj\"}],\"furn\":[{\"x\":2.2,\"y\":1.2,\"w\":1.6,\"d\":1.5,\"h\":1.2,\"rot\":0,\"fk\":\"pracoviste\"},{\"x\":0.5,\"y\":3,\"w\":2,\"d\":0.45,\"h\":2,\"rot\":90,\"fk\":\"skrin\"},{\"x\":2,\"y\":4,\"w\":1.8,\"d\":0.85,\"h\":0.8,\"rot\":180,\"fk\":\"pohovka\"},{\"x\":1.6,\"y\":7.75,\"w\":1.6,\"d\":2,\"h\":0.5,\"rot\":180,\"fk\":\"postel\"},{\"x\":0.5,\"y\":5.4,\"w\":1.1,\"d\":0.5,\"h\":2,\"rot\":90,\"fk\":\"skrin\"},{\"x\":10.35,\"y\":6,\"w\":2.2,\"d\":0.9,\"h\":0.8,\"rot\":90,\"fk\":\"pohovka\"},{\"x\":8.7,\"y\":4.4,\"w\":1.8,\"d\":1,\"h\":0.75,\"rot\":0,\"fk\":\"stul\"},{\"x\":7.3,\"y\":8.5,\"w\":0.5,\"d\":0.5,\"h\":1.3,\"rot\":0,\"fk\":\"rostlina\"},{\"x\":8.6,\"y\":3.4,\"w\":1.8,\"d\":0.4,\"h\":1.8,\"rot\":0,\"fk\":\"regal\"},{\"x\":10.35,\"y\":0.65,\"w\":0.9,\"d\":0.9,\"h\":2,\"rot\":0,\"fk\":\"sprcha\"},{\"x\":8.3,\"y\":0.45,\"w\":0.7,\"d\":0.45,\"h\":0.85,\"rot\":0,\"fk\":\"umyvadlo\"},{\"x\":7.4,\"y\":2.5,\"w\":0.4,\"d\":0.65,\"h\":0.8,\"rot\":180,\"fk\":\"wc\"},{\"x\":6.4,\"y\":8,\"w\":1.6,\"d\":0.45,\"h\":2,\"rot\":270,\"fk\":\"regal\"}],\"fire\":null}}},\"p\":{}}";
function demoModel(){
  var m=emptyModel(); m.demo=true; m.name='Kancelářská budova B'; m.sub='1. NP · ukázkový model · scénář S2';
  function seg(a,b,c,d){ m.walls.push({a:[a,b],b:[c,d]}); }
  function hseg(y,gaps){ var x=0; gaps.forEach(function(g){ seg(x,y,g[0],y); m.doors.push({a:[g[0],y],b:[g[1],y]}); x=g[1]; }); seg(x,y,40,y); }
  seg(0,0,40,0); seg(0,0,0,14); seg(0,15.2,0,30); seg(40,0,40,14); seg(40,15.1,40,30); seg(0,30,31.5,30); seg(32.5,30,40,30);
  hseg(12.7,[[3.5,5.5],[13.5,15.5],[23.5,25.5],[33.5,35.5]]);
  hseg(17.2,[[4.5,6.5],[17.5,19.5],[31,33]]);
  [10,20,30].forEach(function(x){ seg(x,0,x,12.7); });
  [13.35,26.65].forEach(function(x){ seg(x,17.2,x,30); });
  m.exits.push({a:[0,14],b:[0,15.2],name:'Východ A'},{a:[40,14],b:[40,15.1],name:'Východ B'},{a:[31.5,30],b:[32.5,30],name:'Schodiště S1'});
  m.rooms=[{c:'2.01',n:'Kancelář A',x:0,y:0,w:10,h:12.7},{c:'2.02',n:'Kancelář B',x:10,y:0,w:10,h:12.7},{c:'2.03',n:'Zasedací místnost',x:20,y:0,w:10,h:12.7},{c:'2.04',n:'Open space',x:30,y:0,w:10,h:12.7},{c:'2.05',n:'Sklad',x:0,y:17.2,w:13.35,h:12.8},{c:'2.06',n:'Kuchyňka',x:13.35,y:17.2,w:13.3,h:12.8},{c:'S1',n:'Chráněná úniková cesta',x:26.65,y:17.2,w:13.35,h:12.8}];
  m.groups=[newGroup(0.6,0.6,8.8,11.5,40,60),newGroup(10.6,0.6,8.8,11.5,20,25),newGroup(20.6,0.6,8.8,11.5,24,60),newGroup(30.6,0.6,8.8,11.5,48,60),newGroup(0.6,17.8,12,11.6,6,60),newGroup(13.95,17.8,12,11.6,10,60),newGroup(27.3,18.4,12,10.8,6,60)];
  var MATS={'2.01':'C','2.02':'C','2.03':'B','2.04':'C','2.05':'E','2.06':'D','S1':'A2'}; m.rooms.forEach(function(r){ r.mat=MATS[r.c]||'C'; });
  m.walls.forEach(function(w){ w.mat='cihla'; });
  m.doors.forEach(function(d){ if(Math.abs(d.a[0]-31)<.01&&Math.abs(d.a[1]-17.2)<.01) d.fire=true; });
  function it(t,x,y,nm){ m.items.push({id:uid++,type:t,x:x,y:y,z:IT[t].z,name:nm||IT[t].n,cov:IT[t].cov}); }
  [[5,6.3],[15,6.3],[25,6.3],[35,6.3]].forEach(function(q,i){ it('ks',q[0],q[1],'Kouřové čidlo K'+(i+1)); });
  it('ks',10,15,'Kouřové čidlo chodba 1'); it('ks',30,15,'Kouřové čidlo chodba 2'); it('kt',20,23,'Tepelné čidlo kuchyňka');
  it('sp',6.7,23.6,'Sprinkler sklad'); it('sp',20,23,'Sprinkler kuchyňka');
  it('th',1,14.6,'Hlásič u východu A'); it('th',39,14.6,'Hlásič u východu B'); it('th',32,29,'Hlásič u schodiště');
  it('hp',2,13.6); it('hy',38.4,13.4); it('nl',20,15); it('si',20,14.2); it('ot',20,15.6,'OTK chodba');
  m.fire={x:15,y:5,z:0,nx:0,ny:1,nz:0,surf:'floor',kind:'fire'};
  return m;
}
function contentBounds(){
  var x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  function add(x,y){ x0=Math.min(x0,x); y0=Math.min(y0,y); x1=Math.max(x1,x); y1=Math.max(y1,y); }
  M.walls.concat(M.doors,M.exits).forEach(function(s){ add(s.a[0],s.a[1]); add(s.b[0],s.b[1]); });
  M.groups.forEach(function(g){ add(g.x,g.y); add(g.x+g.w,g.y+g.h); });
  (M.items||[]).forEach(function(t){ add(t.x,t.y); });
  if (M.fire) add(M.fire.x,M.fire.y);
  if (M.under){ add(0,0); add(M.under.w,M.under.d); }
  if (x0>x1){ return {x0:0,y0:0,x1:40,y1:30}; }
  return {x0:x0,y0:y0,x1:x1,y1:y1};
}

/* ================= GRID, DIJKSTRA, SIMULACE ================= */
function buildGrid(){
  var b=contentBounds(), pad=2.5;
  var g={x0:b.x0-pad,y0:b.y0-pad}; g.W=Math.ceil((b.x1-b.x0+2*pad)/RES); g.H=Math.ceil((b.y1-b.y0+2*pad)/RES);
  g.blocked=new Uint8Array(g.W*g.H); g.exitId=new Int8Array(g.W*g.H).fill(-1); g.fd=new Uint8Array(g.W*g.H);
  function each(s,r,fn){
    var ax=Math.min(s.a[0],s.b[0])-r, bx=Math.max(s.a[0],s.b[0])+r, ay=Math.min(s.a[1],s.b[1])-r, by=Math.max(s.a[1],s.b[1])+r;
    var ix0=Math.max(0,Math.floor((ax-g.x0)/RES)), ix1=Math.min(g.W-1,Math.floor((bx-g.x0)/RES)), iy0=Math.max(0,Math.floor((ay-g.y0)/RES)), iy1=Math.min(g.H-1,Math.floor((by-g.y0)/RES));
    for (var iy=iy0;iy<=iy1;iy++) for (var ix=ix0;ix<=ix1;ix++){
      var d=distSeg(g.x0+(ix+.5)*RES, g.y0+(iy+.5)*RES, s.a, s.b); if (d<r) fn(ix+iy*g.W, d);
    }
  }
  M.walls.forEach(function(w){ each(w,0.16,function(c){ g.blocked[c]=1; }); });
  (M.furn||[]).forEach(function(f){ if(f.pass) return; var a=-(f.rot||0)*Math.PI/180, r=Math.hypot(f.w,f.d)/2, ix0=Math.max(0,Math.floor((f.x-r-g.x0)/RES)), ix1=Math.min(g.W-1,Math.floor((f.x+r-g.x0)/RES)), iy0=Math.max(0,Math.floor((f.y-r-g.y0)/RES)), iy1=Math.min(g.H-1,Math.floor((f.y+r-g.y0)/RES)); for(var iy=iy0;iy<=iy1;iy++) for(var ix=ix0;ix<=ix1;ix++){ var px=g.x0+(ix+.5)*RES-f.x, py=g.y0+(iy+.5)*RES-f.y, lx=px*Math.cos(a)-py*Math.sin(a), ly=px*Math.sin(a)+py*Math.cos(a); if(Math.abs(lx)<=f.w/2&&Math.abs(ly)<=f.d/2) g.blocked[ix+iy*g.W]=1; } });
  M.doors.forEach(function(d){ each(d,0.3,function(c){ g.blocked[c]=0; }); if(d.fire) each(d,0.3,function(c){ g.fd[c]=1; }); });
  M.exits.forEach(function(e,k){ each(e,0.2,function(c){ g.blocked[c]=0; g.exitId[c]=k; }); });
  return g;
}
function Heap(){ this.k=[]; this.v=[]; }
Heap.prototype.push=function(key,val){ var k=this.k,v=this.v,i=k.length; k.push(key); v.push(val); while(i>0){ var p=(i-1)>>1; if(k[p]<=key) break; k[i]=k[p]; v[i]=v[p]; i=p; } k[i]=key; v[i]=val; };
Heap.prototype.pop=function(){ var k=this.k,v=this.v,topK=k[0],topV=v[0],lk=k.pop(),lv=v.pop(),n=k.length; if(n>0){ var i=0; while(true){ var l=2*i+1; if(l>=n) break; var r=l+1,m=(r<n&&k[r]<k[l])?r:l; if(k[m]>=lk) break; k[i]=k[m]; v[i]=v[m]; i=m; } k[i]=lk; v[i]=lv; } return [topK,topV]; };
Heap.prototype.size=function(){ return this.k.length; };
var DIRS=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
function dijkstra(g,sources,costFn,noExpand,blk){
  var B=blk||g.blocked, W=g.W,H=g.H,D=new Float64Array(W*H).fill(Infinity),h=new Heap();
  sources.forEach(function(s){ D[s]=0; h.push(0,s); });
  while(h.size()){
    var e=h.pop(), d=e[0], c=e[1]; if(d>D[c]) continue; if(noExpand&&noExpand(c)&&d>0) continue;
    var ix=c%W, iy=(c/W)|0;
    for (var q=0;q<8;q++){
      var dx=DIRS[q][0],dy=DIRS[q][1],nx=ix+dx,ny=iy+dy; if(nx<0||ny<0||nx>=W||ny>=H) continue;
      var nc=nx+ny*W; if(B[nc]) continue;
      if(dx&&dy && (B[ix+dx+iy*W]||B[ix+(iy+dy)*W])) continue;
      var nd=d+(dx&&dy?1.41421:1)*RES*costFn(nc);
      if(nd<D[nc]){ D[nc]=nd; h.push(nd,nc); }
    }
  }
  return D;
}
function nearestFree(g,x,y){
  var ix=Math.floor((x-g.x0)/RES), iy=Math.floor((y-g.y0)/RES);
  for (var r=0;r<40;r++) for (var dy=-r;dy<=r;dy++) for (var dx=-r;dx<=r;dx++){
    if(Math.max(Math.abs(dx),Math.abs(dy))!==r) continue; var nx=ix+dx,ny=iy+dy; if(nx<0||ny<0||nx>=g.W||ny>=g.H) continue;
    if(!g.blocked[nx+ny*g.W]) return [nx,ny];
  }
  return [ix,iy];
}
function smokeRadius(t){ if(!M.fire||t<0) return 0; var p=M.p; return Math.min(p.smokeR, 1+(p.smokeR-1)*t/Math.max(1,p.smokeT)); }

function cellMult(g){
  var rm=new Float32Array(g.W*g.H).fill(1);
  M.rooms.forEach(function(r){ var m=(RC[r.mat||'C']||RC.C).m, ix0=Math.max(0,Math.floor((r.x-g.x0)/RES)), ix1=Math.min(g.W-1,Math.floor((r.x+r.w-g.x0)/RES)), iy0=Math.max(0,Math.floor((r.y-g.y0)/RES)), iy1=Math.min(g.H-1,Math.floor((r.y+r.h-g.y0)/RES));
    for (var iy=iy0;iy<=iy1;iy++) for (var ix=ix0;ix<=ix1;ix++) rm[ix+iy*g.W]=m; });
  return rm;
}
function runSim(){
  if(!M.exits.length){ toast('Přidejte alespoň jeden únikový východ (nástroj Východ).'); return null; }
  if(!M.groups.length||!M.groups.some(function(g){return g.n>0;})){ toast('Přidejte alespoň jednu skupinu osob (nástroj Skupina osob).'); return null; }
  var g=buildGrid(), W=g.W, N=W*g.H, p=M.p, R=Math.max(1.5,p.smokeR);
  var exitCells=[]; for (var c=0;c<N;c++) if(g.exitId[c]>=0) exitCells.push(c);
  if(!exitCells.length){ toast('Východy jsou mimo půdorys.'); return null; }
  var rm=cellMult(g), gd=null, fireCell=-1, Tg=p.smokeT;
  if(M.fire){
    var fc=nearestFree(g,M.fire.x,M.fire.y); fireCell=fc[0]+fc[1]*W;
    var gb=g.blocked.slice(); for (var q0=0;q0<N;q0++) if(g.fd[q0]) gb[q0]=1;   /* požárně odolné dveře zadrží kouř */
    gd=dijkstra(g,[fireCell],function(){return 1;},function(c){return g.exitId[c]>=0;},gb);
    Tg=p.smokeT/(rm[fireCell]||1);
  }
  function deAt(c){ return gd&&isFinite(gd[c])?gd[c]/rm[c]:Infinity; }
  function tOnD(d){ return d>R?Infinity:(d<=1?0:(d-1)/(R-1)*Tg); }
  /* bezpečnostní prvky: detekce, sprinklery */
  var items=M.items||[], itemT=items.map(function(){return null;}), tDet=Infinity, tS=Infinity, hasCall=false;
  items.forEach(function(it,k){
    var d0=IT[it.type]; if(!d0) return; var f=nearestFree(g,it.x,it.y), c=f[0]+f[1]*W;
    if(d0.det&&gd){ var t=tOnD(Math.max(0,deAt(c)-d0.k*(it.cov||d0.cov))); itemT[k]=t; tDet=Math.min(tDet,t); }
    else if(it.type==='sp'&&gd){ var t2=tOnD(deAt(c)); itemT[k]=isFinite(t2)?t2+p.sprDelay:Infinity; tS=Math.min(tS,itemT[k]); }
    else if(it.type==='th') hasCall=true;
  });
  var tAlarm=0, alarmSrc='bez požáru';
  if(M.fire){
    tAlarm=p.noAlarm; alarmSrc='osoby si všimnou samy (bez zařízení)';
    if(isFinite(tDet)&&tDet+p.eps<tAlarm){ tAlarm=tDet+p.eps; alarmSrc='automatická detekce + zpoždění ústředny'; }
    if(hasCall&&p.manualAlarm<tAlarm){ tAlarm=p.manualAlarm; alarmSrc='ruční spuštění tlačítkovým hlásičem'; }
  }
  items.forEach(function(it,k){ if(it.type==='ot') itemT[k]=tAlarm+p.otkDelay; });
  /* šíření kouře po buňkách: tOn (vznik), tOff (odvětrání OTK), strop růstu sprinklerem */
  var tOn=new Float32Array(N).fill(Infinity), tOff=new Float32Array(N).fill(Infinity), cells=[];
  if(gd){ for (var c1=0;c1<N;c1++){ if(g.blocked[c1]||!isFinite(gd[c1])) continue; var t1=tOnD(gd[c1]/rm[c1]); if(t1<=tS){ tOn[c1]=t1; cells.push(c1); } } }
  items.forEach(function(it,k){ if(it.type!=='ot'||!isFinite(itemT[k])) return;
    cells.forEach(function(c2){ var x=g.x0+((c2%W)+.5)*RES, y=g.y0+(((c2/W)|0)+.5)*RES; if(Math.hypot(x-it.x,y-it.y)<=8) tOff[c2]=Math.min(tOff[c2],itemT[k]); }); });
  cells=cells.filter(function(c2){ return tOn[c2]<tOff[c2]; });
  cells.sort(function(a,b){ return tOn[a]-tOn[b]; });
  var tOnS=cells.map(function(c2){ return tOn[c2]; }), ventC=[], ventIdx=[];
  cells.forEach(function(c2,ii){ if(isFinite(tOff[c2])){ ventC.push(c2); ventIdx.push(ii); } });
  var inSmoke=new Uint8Array(N); cells.forEach(function(c2){ inSmoke[c2]=1; });
  var fpen=null, fR=p.fireR!=null?p.fireR:1.5;
  if(M.fire&&M.fire.surf!=='ceiling'&&fR>0){ fpen=new Float32Array(N); var fx0=fireCell%W, fy0=(fireCell/W)|0, rr=Math.ceil((fR+1.5)/RES);   /* jádro = okruh vyhýbání (nepřekročitelné, pokud nejde jinak), prstenec 1,5 m = měkká penalizace */
    for (var yy=Math.max(0,fy0-rr);yy<=Math.min(g.H-1,fy0+rr);yy++) for (var xx=Math.max(0,fx0-rr);xx<=Math.min(W-1,fx0+rr);xx++){ var dd=Math.hypot(xx-fx0,yy-fy0)*RES; if(dd<=fR) fpen[xx+yy*W]=400; else if(dd<=fR+1.5) fpen[xx+yy*W]=6*(1-(dd-fR)/1.5); } }
  var route=dijkstra(g,exitCells,function(c){ return (inSmoke[c]?4:1)+(fpen?fpen[c]:0); });
  var rnd=seeded(4821), agents=[];
  M.groups.forEach(function(gr){ gr.pts.forEach(function(pt){
    var st=nearestFree(g,pt.x,pt.y), ix=Math.floor((pt.x-g.x0)/RES), iy=Math.floor((pt.y-g.y0)/RES);
    var x=pt.x,y=pt.y; if(ix<0||iy<0||ix>=g.W||iy>=g.H||g.blocked[ix+iy*W]){ x=g.x0+(st[0]+.5)*RES; y=g.y0+(st[1]+.5)*RES; ix=st[0]; iy=st[1]; }
    var near=gd&&gd[ix+iy*W]<=6;
    var a={x:x,y:y,z:gr.z||0,lim:pt.lim,speed:gr.speed*(pt.lim?p.handF:1)*(0.9+0.2*pt.r1),delay:tAlarm+gr.delay*(0.8+0.4*pt.r2)*(near?0.4:1),jx:(pt.r3-0.5)*0.9,jy:(pt.r1-0.5)*0.9,state:0,done:false,trapped:!isFinite(route[ix+iy*W]),ex:-1,arrive:0,depart:0};
    agents.push(a);
  }); });
  var n=agents.length, dt=0.25, MAXT=2000, t=0;
  var srv=M.exits.map(function(){ return {next:0}; });
  var stats=M.exits.map(function(e){ return {n:0,maxQ:0}; });
  var frames=[], outCum=[], exitCum=M.exits.map(function(){return [];});
  var cnt=M.exits.map(function(){return 0;}), out=0, trapped=agents.filter(function(a){return a.trapped;}).length;
  var departs=[];
  while(t<=MAXT){
    var active=0;
    for (var i=0;i<n;i++){
      var a=agents[i]; if(a.done||a.trapped) continue; active++;
      if(t<a.delay) continue;
      if(a.state===1){ if(t>=a.depart){ a.done=true; out++; cnt[a.ex]++; stats[a.ex].n++; departs.push(a.depart); } continue; }
      var ix=Math.floor((a.x-g.x0)/RES), iy=Math.floor((a.y-g.y0)/RES), cc=ix+iy*W;
      var ei=g.exitId[cc];
      if(ei>=0){ a.ex=ei; var e=M.exits[ei], rate=Math.max(0.3,len(e))*p.flow; var dep=Math.max(t,srv[ei].next)+1/rate; srv[ei].next=dep; a.depart=dep; a.arrive=t; a.state=1; stats[ei].maxQ=Math.max(stats[ei].maxQ,dep-t); continue; }
      var rem=a.speed*dt, guard=0;
      while(rem>1e-4 && guard++<4){
        ix=Math.floor((a.x-g.x0)/RES); iy=Math.floor((a.y-g.y0)/RES); cc=ix+iy*W;
        var best=-1, bv=route[cc];
        for (var q=0;q<8;q++){
          var dx=DIRS[q][0],dy=DIRS[q][1],nx=ix+dx,ny=iy+dy; if(nx<0||ny<0||nx>=g.W||ny>=g.H) continue;
          var nc=nx+ny*W; if(g.blocked[nc]) continue; if(dx&&dy&&(g.blocked[ix+dx+iy*W]||g.blocked[ix+(iy+dy)*W])) continue;
          if(route[nc]<bv){ bv=route[nc]; best=nc; }
        }
        if(best<0) break;
        var tx=g.x0+((best%W)+.5)*RES, ty=g.y0+(((best/W)|0)+.5)*RES, d=Math.hypot(tx-a.x,ty-a.y);
        if(d<=rem){ a.x=tx; a.y=ty; rem-=d; if(g.exitId[best]>=0) break; } else { a.x+=(tx-a.x)/d*rem; a.y+=(ty-a.y)/d*rem; rem=0; }
      }
    }
    var f=new Float32Array(2*n), waiting=0;
    for (var j=0;j<n;j++){ var b=agents[j]; if(b.done){ f[2*j]=NaN; f[2*j+1]=NaN; } else { var w=b.state===1?1:0; waiting+=w; f[2*j]=b.x+b.jx*w; f[2*j+1]=b.y+b.jy*w; } }
    f.waiting=waiting; frames.push(f); outCum.push(out); cnt.forEach(function(v,k){ exitCum[k].push(v); });
    if(active===0) break; t+=dt;
  }
  var T=departs.length?Math.max.apply(null,departs):0;
  return {id:Date.now(),g:g,gd:gd,n:n,dt:dt,frames:frames,outCum:outCum,exitCum:exitCum,stats:stats,T:T,trapped:trapped,lims:agents.map(function(a){return a.lim;}),zs:agents.map(function(a){return a.z;}),
    departs:departs,smokeCells:cells,tOnS:tOnS,tOff:tOff,tOn:tOn,ventC:ventC,ventIdx:ventIdx,tAlarm:tAlarm,alarmSrc:alarmSrc,tDet:tDet,tS:tS,itemT:itemT,
    nFrames:frames.length,tEnd:(frames.length-1)*dt,delays:agents.map(function(a){return a.delay;})};
}
function smokeCount(t){ if(!S||!S.tOnS) return 0; var lo=0, hi=S.tOnS.length; while(lo<hi){ var m=(lo+hi)>>1; if(S.tOnS[m]<=t) lo=m+1; else hi=m; } return lo; }
function ventedCount(t){ if(!S||!S.ventC) return 0; var k=0; for (var i=0;i<S.ventC.length;i++){ var c=S.ventC[i]; if(S.tOn[c]<=t&&S.tOff[c]<=t) k++; } return k; }
function smokeArea(t){ return (smokeCount(t)-ventedCount(t))*RES*RES; }

/* ================= 2D ================= */
var c2=$('c2'), ctx=c2.getContext('2d'), view={s:20,ox:40,oy:40}, drag=null, spaceDown=false, smokeCache={key:'',cv:null};
function sx(x){ return view.ox+x*view.s; } function sy(y){ return view.oy+y*view.s; }
function toW(px,py){ return {x:(px-view.ox)/view.s, y:(py-view.oy)/view.s}; }
function fitView(){
  var b=contentBounds(), cw=c2.clientWidth||600, ch=c2.clientHeight||500, bw=Math.max(1,b.x1-b.x0), bh=Math.max(1,b.y1-b.y0);
  view.s=Math.max(2,Math.min(80,Math.min((cw-90)/bw,(ch-140)/bh)));
  view.ox=(cw-bw*view.s)/2-b.x0*view.s; view.oy=(ch-bh*view.s)/2-b.y0*view.s-18; redraw=true;
}
function resize2d(){ var dpr=window.devicePixelRatio||1, w=c2.clientWidth, h=c2.clientHeight; if(!w||!h) return; c2.width=Math.round(w*dpr); c2.height=Math.round(h*dpr); ctx.setTransform(dpr,0,0,dpr,0,0); redraw=true; }
function smokeCanvas(tt){
  if(!S||!S.gd) return null; var key=S.id+':'+smokeCount(tt)+':'+ventedCount(tt); if(smokeCache.key===key) return smokeCache.cv;
  var g=S.g, cv=smokeCache.cv&&smokeCache.cv.width===g.W&&smokeCache.cv.height===g.H&&smokeCache.sid===S.id?smokeCache.cv:document.createElement('canvas'); cv.width=g.W; cv.height=g.H;
  var cx=cv.getContext('2d'), im=cx.createImageData(g.W,g.H), cnt=smokeCount(simT);
  for (var i=0;i<cnt;i++){ var c=S.smokeCells[i]; if(S.tOff[c]<=simT) continue; im.data[4*c]=96; im.data[4*c+1]=108; im.data[4*c+2]=120; im.data[4*c+3]=110; }
  cx.putImageData(im,0,0); smokeCache={key:key,cv:cv,sid:S.id}; return cv;
}
function frameAt(){ if(!S) return null; var f=simT/S.dt, i=Math.min(S.nFrames-1,Math.max(0,Math.floor(f))); return {a:S.frames[i],b:S.frames[Math.min(S.nFrames-1,i+1)],k:Math.min(1,f-i),i:i}; }
function draw2d(){
  var w=c2.clientWidth,h=c2.clientHeight; if(!w||!h) return;
  ctx.clearRect(0,0,w,h); ctx.fillStyle=PAL.bg; ctx.fillRect(0,0,w,h);
  var s=view.s, step=s>=12?1:(s>=4?5:10);
  var tl=toW(0,0), br=toW(w,h);
  ctx.lineWidth=1; ctx.strokeStyle=PAL.grid; ctx.beginPath();
  for (var gx=Math.floor(tl.x/step)*step; gx<=br.x; gx+=step){ ctx.moveTo(Math.round(sx(gx))+.5,0); ctx.lineTo(Math.round(sx(gx))+.5,h); }
  for (var gy=Math.floor(tl.y/step)*step; gy<=br.y; gy+=step){ ctx.moveTo(0,Math.round(sy(gy))+.5); ctx.lineTo(w,Math.round(sy(gy))+.5); }
  ctx.stroke();
  if(M.under&&M.under.show){ ctx.save(); ctx.globalAlpha=M.under.alpha; try{ ctx.filter=PAL.underFilter; }catch(e){} ctx.drawImage(M.under.canvas,sx(0),sy(0),M.under.w*s,M.under.d*s); ctx.restore(); }
  M.rooms.forEach(function(r,i){ ctx.fillStyle=(RC[r.mat||'C']||RC.C).c+'1A'; ctx.fillRect(sx(r.x),sy(r.y),r.w*s,r.h*s); if(sel&&sel.type==='room'&&sel.i===i){ ctx.strokeStyle=PAL.sel; ctx.lineWidth=2; ctx.strokeRect(sx(r.x),sy(r.y),r.w*s,r.h*s); } });
  (M.furn||[]).forEach(function(f){ ctx.save(); ctx.translate(sx(f.x),sy(f.y)); ctx.rotate((f.rot||0)*Math.PI/180); ctx.fillStyle=PAL.grid; ctx.strokeStyle=PAL.muted; ctx.lineWidth=1; ctx.globalAlpha=.8; ctx.fillRect(-f.w*s/2,-f.d*s/2,f.w*s,f.d*s); ctx.strokeRect(-f.w*s/2,-f.d*s/2,f.w*s,f.d*s); ctx.restore(); });
  if(M.rooms.length&&s>6){ M.rooms.forEach(function(r){ ctx.save(); ctx.beginPath(); ctx.rect(sx(r.x)+2,sy(r.y)+2,r.w*s-4,r.h*s-4); ctx.clip(); ctx.fillStyle=PAL.ink; ctx.font='700 '+Math.max(11,Math.min(14,s*0.65))+'px Inter,system-ui,sans-serif'; ctx.fillText(r.c,sx(r.x)+8,sy(r.y)+20); ctx.fillStyle=PAL.muted; ctx.font='12px Inter,system-ui,sans-serif'; ctx.fillText(r.n+' · '+(r.mat||'C'),sx(r.x)+8,sy(r.y)+36); ctx.restore(); }); }
  var simView=(mode!=='edit')&&S;
  if(simView&&$('lSmoke').checked){ var sc=smokeCanvas(simT); if(sc){ ctx.imageSmoothingEnabled=false; ctx.drawImage(sc,sx(S.g.x0),sy(S.g.y0),S.g.W*RES*s,S.g.H*RES*s); } }
  if(!simView){ M.groups.forEach(function(g,i){ var on=sel&&sel.type==='group'&&sel.i===i; ctx.fillStyle=on?PAL.person+'24':PAL.person+'0D'; ctx.fillRect(sx(g.x),sy(g.y),g.w*s,g.h*s); ctx.setLineDash([6,4]); ctx.strokeStyle=PAL.sel; ctx.lineWidth=on?2:1; ctx.strokeRect(sx(g.x),sy(g.y),g.w*s,g.h*s); ctx.setLineDash([]); }); }
  // dveře
  M.doors.forEach(function(d,i){ var on=sel&&sel.type==='door'&&sel.i===i; ctx.strokeStyle=on?PAL.sel:(d.fire?'#A13730':PAL.door); ctx.lineWidth=Math.max(3,0.14*s); ctx.setLineDash([Math.max(3,0.3*s),Math.max(2,0.2*s)]); ctx.beginPath(); ctx.moveTo(sx(d.a[0]),sy(d.a[1])); ctx.lineTo(sx(d.b[0]),sy(d.b[1])); ctx.stroke(); ctx.setLineDash([]); });
  // zdi
  M.walls.forEach(function(wl,i){ var on=sel&&sel.type==='wall'&&sel.i===i; ctx.strokeStyle=on?PAL.sel:PAL.wall; ctx.lineWidth=Math.max(2.5,0.2*s); ctx.lineCap='butt'; ctx.beginPath(); ctx.moveTo(sx(wl.a[0]),sy(wl.a[1])); ctx.lineTo(sx(wl.b[0]),sy(wl.b[1])); ctx.stroke(); });
  // východy
  M.exits.forEach(function(e,i){ var on=sel&&sel.type==='exit'&&sel.i===i; ctx.strokeStyle=on?PAL.sel:PAL.exit; ctx.lineWidth=Math.max(5,0.4*s); ctx.beginPath(); ctx.moveTo(sx(e.a[0]),sy(e.a[1])); ctx.lineTo(sx(e.b[0]),sy(e.b[1])); ctx.stroke();
    if(s>5){ var mx=(e.a[0]+e.b[0])/2,my=(e.a[1]+e.b[1])/2; ctx.font='700 12px Inter,system-ui,sans-serif'; var tw=ctx.measureText(e.name).width+12; var ox=mx<(contentBounds().x0+contentBounds().x1)/2? 14 : -tw-14; var oy=(my<(contentBounds().y0+contentBounds().y1)/2)?14:-26; if(Math.abs(e.a[1]-e.b[1])<Math.abs(e.a[0]-e.b[0])){ ox=-tw/2; oy=(my>(contentBounds().y0+contentBounds().y1)/2)?-30:12; } var lx=sx(mx)+ox, ly=sy(my)+oy; ctx.fillStyle='#FFFFFF'; ctx.fillRect(lx,ly,tw,20); ctx.strokeStyle=PAL.exit; ctx.lineWidth=1; ctx.strokeRect(lx+.5,ly+.5,tw-1,19); ctx.fillStyle=PAL.exit; ctx.fillText(e.name,lx+6,ly+14); } });
  // požár
  if(M.fire){ var fcol=M.fire.kind==='smoke'?'#8B98A3':PAL.fire, fr=simView?Math.min(1.6,0.6+simT*0.006):0.6, on2=sel&&sel.type==='fire'; ctx.fillStyle=fcol; ctx.beginPath(); ctx.arc(sx(M.fire.x),sy(M.fire.y),fr*s,0,7); ctx.fill(); if(on2){ ctx.strokeStyle=PAL.sel; ctx.lineWidth=2; ctx.stroke(); }
    ctx.font='700 12px Inter,system-ui,sans-serif'; var lt=M.fire.kind==='smoke'?'Zdroj kouře':'Zdroj požáru', tw2=ctx.measureText(lt).width+16; ctx.fillStyle=fcol; ctx.fillRect(sx(M.fire.x)-tw2/2,sy(M.fire.y)+fr*s+6,tw2,20); ctx.fillStyle='#fff'; ctx.fillText(lt,sx(M.fire.x)-tw2/2+8,sy(M.fire.y)+fr*s+20); }
  drawItems(simView);
  // osoby
  var pr=Math.max(2.4,0.24*s);
  function dot(x,y,lim){ ctx.beginPath(); ctx.arc(sx(x),sy(y),pr,0,7); ctx.fillStyle=lim?PAL.lim:PAL.sel; ctx.fill(); ctx.lineWidth=1.2; ctx.strokeStyle=PAL.edge; ctx.stroke(); }
  if(simView){ if($('lPeople').checked){ var fa=frameAt(); for (var i=0;i<S.n;i++){ var ax=fa.a[2*i], ay=fa.a[2*i+1]; if(ax!==ax) continue; var bx=fa.b[2*i], by=fa.b[2*i+1]; if(bx===bx){ ax+=(bx-ax)*fa.k; ay+=(by-ay)*fa.k; } dot(ax,ay,S.lims[i]); } } }
  else M.groups.forEach(function(g){ g.pts.forEach(function(p){ dot(p.x,p.y,p.lim); }); });
  // náhled kreslení
  if(drag&&drag.type==='draw'){ var a=drag.a,b=drag.b; if(tool==='group'||tool==='room'){ ctx.setLineDash([6,4]); ctx.strokeStyle=PAL.sel; ctx.lineWidth=2; ctx.strokeRect(sx(Math.min(a[0],b[0])),sy(Math.min(a[1],b[1])),Math.abs(b[0]-a[0])*s,Math.abs(b[1]-a[1])*s); ctx.setLineDash([]); }
    else { ctx.strokeStyle=tool==='exit'?PAL.exit:(tool==='door'?PAL.door:PAL.wall); ctx.globalAlpha=.7; ctx.lineWidth=tool==='wall'?Math.max(2.5,0.2*s):Math.max(5,0.4*s); ctx.beginPath(); ctx.moveTo(sx(a[0]),sy(a[1])); ctx.lineTo(sx(b[0]),sy(b[1])); ctx.stroke(); ctx.globalAlpha=1; var L=Math.hypot(b[0]-a[0],b[1]-a[1]); ctx.font='700 12px Inter,system-ui,sans-serif'; ctx.fillStyle=PAL.sel; ctx.fillText(L.toFixed(2).replace('.',',')+' m',sx(b[0])+10,sy(b[1])-10); } }
}
function drawItems(simView){
  (M.items||[]).forEach(function(it,i){
    var d=IT[it.type]; if(!d) return; var on=sel&&sel.type==='item'&&sel.i===i, r=Math.max(7,0.3*view.s), x=sx(it.x), y=sy(it.y);
    var act=simView&&S&&S.itemT[i]!=null&&isFinite(S.itemT[i])&&S.itemT[i]<=simT;
    if(on&&d.det){ ctx.setLineDash([4,4]); ctx.strokeStyle=d.c; ctx.globalAlpha=.5; ctx.lineWidth=1; ctx.beginPath(); ctx.arc(x,y,(it.cov||d.cov)*d.k*view.s,0,7); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha=1; }
    ctx.beginPath(); ctx.arc(x,y,r,0,7); ctx.fillStyle=act?'#C8452E':'#FFFFFF'; ctx.fill(); ctx.lineWidth=on?3:2; ctx.strokeStyle=on?PAL.sel:d.c; ctx.stroke();
    ctx.fillStyle=act?'#fff':d.c; ctx.font='700 '+Math.round(r*1.15)+'px Inter,system-ui,sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(d.l,x,y+1); ctx.textAlign='start'; ctx.textBaseline='alphabetic';
  });
}
function hit(w){
  var tol=Math.max(0.25,7/view.s), i;
  if(M.fire&&Math.hypot(w.x-M.fire.x,w.y-M.fire.y)<Math.max(0.8,8/view.s)) return {type:'fire'};
  for(i=0;i<(M.items||[]).length;i++) if(Math.hypot(w.x-M.items[i].x,w.y-M.items[i].y)<Math.max(0.45,9/view.s)) return {type:'item',i:i};
  for(i=0;i<M.exits.length;i++) if(distSeg(w.x,w.y,M.exits[i].a,M.exits[i].b)<tol) return {type:'exit',i:i};
  for(i=0;i<M.doors.length;i++) if(distSeg(w.x,w.y,M.doors[i].a,M.doors[i].b)<tol) return {type:'door',i:i};
  for(i=0;i<M.walls.length;i++) if(distSeg(w.x,w.y,M.walls[i].a,M.walls[i].b)<tol) return {type:'wall',i:i};
  for(i=M.groups.length-1;i>=0;i--){ var g=M.groups[i]; if(w.x>=g.x&&w.x<=g.x+g.w&&w.y>=g.y&&w.y<=g.y+g.h) return {type:'group',i:i}; }
  for(i=M.rooms.length-1;i>=0;i--){ var rr=M.rooms[i]; if(w.x>=rr.x&&w.x<=rr.x+rr.w&&w.y>=rr.y&&w.y<=rr.y+rr.h) return {type:'room',i:i}; }
  return null;
}
function movable(sl){ return sl.type==='group'?M.groups[sl.i]:sl.type==='fire'?M.fire:sl.type==='item'?M.items[sl.i]:sl.type==='room'?M.rooms[sl.i]:null; }
function changed(keepSim){ dirty3d=true; peopleVer++; redraw=true; if(!keepSim) S=null; updateStatus(); renderProps(); }
function ptr(e){ var r=c2.getBoundingClientRect(); return [e.clientX-r.left,e.clientY-r.top]; }
c2.addEventListener('contextmenu',function(e){ e.preventDefault(); });
var ptrs={}, pinch=null;
function pcnt(){ return Object.keys(ptrs).length; }
c2.addEventListener('pointerdown',function(e){
  ptrs[e.pointerId]=[e.clientX,e.clientY]; try{ c2.setPointerCapture(e.pointerId); }catch(_){}
  if(pcnt()===2){ drag=null; var k=Object.keys(ptrs), a=ptrs[k[0]], b=ptrs[k[1]], r=c2.getBoundingClientRect(), cx=(a[0]+b[0])/2-r.left, cy=(a[1]+b[1])/2-r.top; pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1])||1,s:view.s,wx:(cx-view.ox)/view.s,wy:(cy-view.oy)/view.s}; return; }
  if(pcnt()>2) return;
  var p=ptr(e), w=toW(p[0],p[1]);
  if(e.button===1||e.button===2||spaceDown||mode!=='edit'){ drag={type:'pan',sx:e.clientX,sy:e.clientY,ox:view.ox,oy:view.oy}; return; }
  if(tool==='select'){ sel=hit(w); dirty3d=true; renderProps(); redraw=true; var mo=sel&&movable(sel); if(mo) drag={type:'move',w:w,orig:{x:mo.x,y:mo.y}}; else drag={type:'pan',sx:e.clientX,sy:e.clientY,ox:view.ox,oy:view.oy}; return; }
  if(tool==='fire'||tool==='smoke'){ M.fire={x:snap(w.x),y:snap(w.y),z:0,nx:0,ny:1,nz:0,surf:'floor',kind:tool==='smoke'?'smoke':'fire'}; sel={type:'fire'}; changed(); return; }
  if(IT[tool]){ var d0=IT[tool]; M.items.push({id:uid++,type:tool,x:snap(w.x),y:snap(w.y),z:d0.z,name:d0.n+' '+(M.items.length+1),cov:d0.cov}); sel={type:'item',i:M.items.length-1}; changed(); return; }
  var q=[snap(w.x),snap(w.y)]; drag={type:'draw',a:q,b:q.slice()};
});
c2.addEventListener('pointermove',function(e){
  if(ptrs[e.pointerId]) ptrs[e.pointerId]=[e.clientX,e.clientY];
  if(pinch&&pcnt()>=2){ var k=Object.keys(ptrs), a=ptrs[k[0]], b=ptrs[k[1]], r=c2.getBoundingClientRect(), cx=(a[0]+b[0])/2-r.left, cy=(a[1]+b[1])/2-r.top; view.s=Math.max(1.5,Math.min(150,pinch.s*(Math.hypot(a[0]-b[0],a[1]-b[1])/pinch.d))); view.ox=cx-pinch.wx*view.s; view.oy=cy-pinch.wy*view.s; redraw=true; return; }
  if(!drag) return; var p=ptr(e), w=toW(p[0],p[1]);
  if(drag.type==='pan'){ view.ox=drag.ox+e.clientX-drag.sx; view.oy=drag.oy+e.clientY-drag.sy; redraw=true; }
  else if(drag.type==='move'){ var dx=snap(w.x-drag.w.x), dy=snap(w.y-drag.w.y), o=movable(sel); o.x=drag.orig.x+dx; o.y=drag.orig.y+dy; if(sel.type==='group') genPts(o); drag.moved=true; dirty3d=true; peopleVer++; redraw=true; }
  else if(drag.type==='draw'){ var b=[snap(w.x),snap(w.y)], a=drag.a;
    if(tool!=='group'){ var ddx=Math.abs(b[0]-a[0]), ddy=Math.abs(b[1]-a[1]); if(e.shiftKey||ddy<ddx*0.08) b[1]=a[1]; else if(ddx<ddy*0.08) b[0]=a[0]; }
    drag.b=b; redraw=true; }
});
function pend(e){ delete ptrs[e.pointerId]; if(pcnt()<2) pinch=null; }
c2.addEventListener('pointercancel',function(e){ pend(e); drag=null; });
c2.addEventListener('pointerup',function(e){
  var wasPinch=!!pinch; pend(e); if(wasPinch) return;
  if(!drag) return; var d=drag; drag=null;
  if(d.type==='move'&&d.moved){ changed(); }
  if(d.type==='draw'){ var a=d.a,b=d.b;
    if(tool==='group'||tool==='room'){ var x=Math.min(a[0],b[0]),y=Math.min(a[1],b[1]),ww=Math.abs(b[0]-a[0]),hh=Math.abs(b[1]-a[1]); if(ww>=0.5&&hh>=0.5){ if(tool==='group'){ M.groups.push(newGroup(x,y,ww,hh,Math.max(1,Math.round(ww*hh*0.4)),60)); sel={type:'group',i:M.groups.length-1}; } else { var rn=M.rooms.length+1; M.rooms.push({c:'R'+rn,n:'Místnost '+rn,x:x,y:y,w:ww,h:hh,mat:'C'}); sel={type:'room',i:M.rooms.length-1}; } changed(); } }
    else if(Math.hypot(b[0]-a[0],b[1]-a[1])>=0.3){ var sg={a:a,b:b};
      if(tool==='wall'){ sg.mat='beton'; M.walls.push(sg); sel={type:'wall',i:M.walls.length-1}; }
      else if(tool==='door'){ M.doors.push(sg); sel={type:'door',i:M.doors.length-1}; }
      else if(tool==='exit'){ sg.name='Východ '+(M.exits.length+1); M.exits.push(sg); sel={type:'exit',i:M.exits.length-1}; }
      changed(); }
    redraw=true; }
});
c2.addEventListener('wheel',function(e){ e.preventDefault(); var p=ptr(e), w=toW(p[0],p[1]), f=e.deltaY<0?1.15:1/1.15; view.s=Math.max(1.5,Math.min(150,view.s*f)); view.ox=p[0]-w.x*view.s; view.oy=p[1]-w.y*view.s; redraw=true; },{passive:false});
__on('keydown',function(e){
  var tg=e.target.tagName; if(tg==='INPUT'||tg==='SELECT'||tg==='TEXTAREA') return;
  if(e.code==='Space'){ spaceDown=true; e.preventDefault(); return; }
  if(mode!=='edit') return;
  var map={v:'select',w:'wall',d:'door',r:'room',e:'exit',g:'group',f:'fire',s:'smoke'}; var k=e.key.toLowerCase();
  if(map[k]&&!e.ctrlKey&&!e.metaKey){ setTool(map[k]); }
  if((e.key==='Delete'||e.key==='Backspace')&&sel){ deleteSel(); }
  if(e.key==='Escape'){ cancel3d(); sel=null; dirty3d=true; renderProps(); redraw=true; }
});
__on('keyup',function(e){ if(e.code==='Space') spaceDown=false; });
function deleteSel(){
  if(!sel) return;
  if(sel.type==='wall') M.walls.splice(sel.i,1); else if(sel.type==='door') M.doors.splice(sel.i,1); else if(sel.type==='exit') M.exits.splice(sel.i,1); else if(sel.type==='group') M.groups.splice(sel.i,1); else if(sel.type==='fire') M.fire=null; else if(sel.type==='item') M.items.splice(sel.i,1); else if(sel.type==='room') M.rooms.splice(sel.i,1);
  sel=null; changed();
}

/* ================= LEVÝ PANEL, VLASTNOSTI ================= */
var toolDefs=[['Výběr','V','select','#B94A25'],['Konstrukce'],['Zeď','W','wall','#4A2C2E'],['Dveře','D','door','#5C7F8E'],['Místnost a hořlavost','R','room','#B97A06'],['Únikové prvky'],['Východ','E','exit','#2F8A4B'],['Osoby'],['Skupina osob','G','group','#2F7FD0'],['Scénář požáru'],['Zdroj požáru','F','fire','#C8452E'],['Zdroj kouře','S','smoke','#8B98A3'],['Bezpečnostní prvky'],['Kouřové čidlo','','ks','#5C7F8E'],['Tepelné čidlo','','kt','#B97A06'],['Tlačítkový hlásič','','th','#C8452E'],['Sprinkler','','sp','#2F7FD0'],['Hasicí přístroj','','hp','#A13730'],['Hydrant','','hy','#7B4B6A'],['Nouzové osvětlení','','nl','#7A6460'],['Odvod kouře (OTK)','','ot','#6B7680'],['Siréna','','si','#E0701A']];
function buildTools(){
  var el=$('leftSide'); el.innerHTML='';
  toolDefs.forEach(function(d){
    if(d.length===1){ var h=document.createElement('h3'); h.textContent=d[0]; el.appendChild(h); return; }
    var b=document.createElement('button'); b.className='tool'+(d[2]===tool?' on':''); b.dataset.t=d[2];
    b.innerHTML='<i style="background:'+d[3]+'"></i><span>'+d[0]+'</span>'+(d[1]?'<kbd>'+d[1]+'</kbd>':''); b.onclick=function(){ setTool(d[2]); }; el.appendChild(b);
  });
  var tip=document.createElement('details'); tip.style.cssText='margin-top:14px;font-size:12px;color:var(--muted);line-height:1.5';
  tip.innerHTML='<summary style="cursor:pointer;font-weight:600;color:var(--ink)">Nápověda</summary><br>Zeď, dveře, východ a místnost táhněte myší. Prvky PBŘ a zdroj požáru umístíte jedním kliknutím ve 2D i ve 3D. Se Shiftem kreslíte přesně vodorovně/svisle.<br><br><b style="color:var(--ink)">Co ovlivňuje výpočet</b><br>Třída hořlavosti místností, čidla, hlásiče, sprinklery, OTK a požárně odolné dveře. Hasicí přístroje, hydranty, nouzové osvětlení a sirény se jen zobrazují.';
  el.appendChild(tip);
}
function setTool(t){ tool=t; if(typeof cancel3d==='function') cancel3d(); if(V3.ok) renderer.domElement.style.cursor=t!=='select'?'crosshair':'grab'; SIMROOT.querySelectorAll('.tool').forEach(function(b){ b.classList.toggle('on',b.dataset.t===t); }); c2.style.cursor=t==='select'?'default':'crosshair'; }

/* Číselná pole = posuvník + ruční zadání (synchronizované) */
function enhanceNums(root){
  var b=contentBounds();
  root.querySelectorAll('input[type=number]').forEach(function(n){
    if(n.dataset.sl) return; n.dataset.sl=1;
    if(n.min===''||n.max===''){ var id=n.id; if(id==='fx'){ n.min=Math.floor(b.x0-5); n.max=Math.ceil(b.x1+5); } else if(id==='fy'){ n.min=Math.floor(b.y0-5); n.max=Math.ceil(b.y1+5); } else { n.min=0; n.max=12; } }
    var r=document.createElement('input'); r.type='range'; r.min=n.min; r.max=n.max; r.step=n.step||1; r.value=n.value; r.className='rs'; r.setAttribute('aria-label','posuvník');
    r.oninput=function(){ n.value=r.value; n.dispatchEvent(new Event('input',{bubbles:true})); };
    n.addEventListener('input',function(){ if(document.activeElement===n&&n.value!==''&&+n.value>=+r.min&&+n.value<=+r.max) r.value=n.value; });
    var fld=n.closest('.fld'); if(fld){ fld.classList.add('sl'); fld.appendChild(r); }
  });
}
function syncSliders(){ SIMROOT.querySelectorAll('.fld.sl').forEach(function(f){ var n=f.querySelector('input[type=number]'), r=f.querySelector('input.rs'); if(n&&r) r.value=n.value; }); }
function F(label,html){ return '<div class="fld"><label>'+label+'</label>'+html+'</div>'; }
function renderProps(){
  var el=$('rightEdit'), h='', p=M.p;
  if(sel&&sel.type==='group'&&M.groups[sel.i]){
    var g=M.groups[sel.i], area=Math.max(0.01,g.w*g.h); h+='<div><div style="font-size:12px;color:var(--muted)">Vybráno</div><h1 style="font-size:18px">Plocha s osobami</h1></div>'+
      F('Počet osob','<input type="number" id="gn" min="0" max="2000" value="'+g.n+'">')+F('Hustota (os/m²)','<input type="number" id="gden" min="0" max="10" step="0.05" value="'+(g.n/area).toFixed(2)+'">')+
      F('Invalidé / omezená mobilita (%)','<input type="number" id="gl" min="0" max="100" value="'+g.lim+'">')+'<div id="gratio" style="font-size:13px;margin:-2px 0 4px">'+ratioText(g)+'</div>'+
      F('Předevakuační doba (s)','<input type="number" id="gd" min="0" max="600" value="'+g.delay+'">')+F('Rychlost chůze (m/s)','<input type="number" id="gs" min="0.3" max="2.5" step="0.1" value="'+g.speed+'">')+F('Výška podlahy Z (m)','<input type="number" id="gz" step="0.1" value="'+(g.z||0)+'">')+
      '<div style="font-size:12px;color:var(--muted)">Plocha '+area.toFixed(1).replace('.',',')+' m²</div><button class="ps-btn sm" id="delBtn">Smazat plochu</button>';
  } else if(sel&&sel.type==='exit'&&M.exits[sel.i]){
    var e=M.exits[sel.i], wd=len(e); h+='<div><div style="font-size:12px;color:var(--muted)">Vybráno</div><h1 style="font-size:18px">Únikový východ</h1></div>'+F('Název','<input type="text" id="en" value="'+e.name+'">')+
      '<div class="ps-card" style="flex:none"><small>Šířka východu</small><b>'+wd.toFixed(2).replace('.',',')+' m</b></div>'+(wd<1.2?'<div class="warn"><b>Upozornění:</b> šířka východu je menší než 1,2 m. Propustnost u něj bude omezená.</div>':'')+'<button class="ps-btn sm" id="delBtn">Smazat východ</button>';
  } else if(sel&&(sel.type==='wall'||sel.type==='door')&&(sel.type==='wall'?M.walls[sel.i]:M.doors[sel.i])){
    var s=sel.type==='wall'?M.walls[sel.i]:M.doors[sel.i]; h+='<div><div style="font-size:12px;color:var(--muted)">Vybráno</div><h1 style="font-size:18px">'+(sel.type==='wall'?'Zeď':'Dveře')+'</h1></div><div class="ps-card" style="flex:none"><small>Délka</small><b>'+len(s).toFixed(2).replace('.',',')+' m</b></div>'+(sel.type==='wall'?F('Materiál','<select id="wm">'+Object.keys(WMAT).map(function(k){ return '<option'+((s.mat||'beton')===k?' selected':'')+'>'+k+'</option>'; }).join('')+'</select>')+'<div class="note">Materiál stěny je informativní a ovlivňuje jen barvu ve 3D. Požární odolnost konstrukce se nepočítá (doplnit).</div>':F('Požárně odolné dveře','<input type="checkbox" id="dfire"'+(s.fire?' checked':'')+'>')+'<div class="note">Uzavřené požárně odolné dveře v modelu zadrží šíření kouře. Osoby jimi procházejí.</div>')+'<button class="ps-btn sm" id="delBtn">Smazat</button>';
  } else if(sel&&sel.type==='fire'){
    var f=M.fire; h+='<div><div style="font-size:12px;color:var(--muted)">Vybráno</div><h1 style="font-size:18px">'+(f.kind==='smoke'?'Zdroj kouře':'Zdroj požáru')+'</h1></div>'+F('X (m)','<input type="number" id="fx" step="0.25" value="'+f.x+'">')+F('Y (m)','<input type="number" id="fy" step="0.25" value="'+f.y+'">')+F('Výška Z (m)','<input type="number" id="fz" step="0.1" value="'+(f.z||0)+'">')+
      F('Druh','<select id="fk"><option value="fire"'+(f.kind!=='smoke'?' selected':'')+'>požár</option><option value="smoke"'+(f.kind==='smoke'?' selected':'')+'>zdroj kouře</option></select>')+F('Povrch','<select id="fs"><option value="floor"'+(f.surf==='floor'||!f.surf?' selected':'')+'>podlaha</option><option value="wall"'+(f.surf==='wall'?' selected':'')+'>stěna</option><option value="ceiling"'+(f.surf==='ceiling'?' selected':'')+'>strop</option></select>')+'<div style="font-size:12px;color:var(--muted);line-height:1.5">Ve 3D zvolte nástroj Zdroj požáru a klikněte na libovolnou podlahu, stěnu nebo strop. Šíření kouře se počítá z půdorysné polohy požáru.</div><button class="ps-btn sm" id="delBtn">Odstranit požár</button>';
  } else if(sel&&sel.type==='room'&&M.rooms[sel.i]){
    var r=M.rooms[sel.i], rc=RC[r.mat||'C']||RC.C;
    h+='<div><div style="font-size:12px;color:var(--muted)">Vybráno</div><h1 style="font-size:18px">Místnost</h1></div>'+F('Kód','<input type="text" id="rc" value="'+esc(r.c)+'">')+F('Název','<input type="text" id="rn" value="'+esc(r.n)+'">')+
      F('Reakce na oheň (třída)','<select id="rm">'+Object.keys(RC).map(function(k){ return '<option'+((r.mat||'C')===k?' selected':'')+'>'+k+'</option>'; }).join('')+'</select>')+'<div class="note"><b>'+(r.mat||'C')+'</b> – '+rc.d+'. Koeficient šíření kouře v modelu: ×'+rc.m.toString().replace('.',',')+'. Je to parametr modelu, ne hodnota z normy (doplnit z ověřeného zdroje).</div>'+
      '<div class="ps-card" style="flex:none"><small>Plocha</small><b>'+(r.w*r.h).toFixed(1).replace('.',',')+' m²</b></div><button class="ps-btn sm" id="delBtn">Smazat místnost</button>';
  } else if(sel&&sel.type==='item'&&M.items[sel.i]){
    var it=M.items[sel.i], d0=IT[it.type];
    h+='<div><div style="font-size:12px;color:var(--muted)">Vybráno · '+d0.n+'</div><h1 style="font-size:18px">'+esc(it.name)+'</h1></div>'+F('Název','<input type="text" id="itn" value="'+esc(it.name)+'">')+F('Výška Z (m)','<input type="number" id="itz" step="0.1" value="'+(it.z||0)+'">')+(d0.det?F('Dosah detekce (m)','<input type="number" id="itc" min="1" max="20" step="0.5" value="'+(it.cov||d0.cov)+'">')+'<div class="note">Čidlo reaguje, když čelo kouře dosáhne vzdálenosti dosah × '+d0.k.toString().replace('.',',')+' od něj. Koeficient je parametr modelu (doplnit z ověřeného zdroje).</div>':'')+
      ({sp:'<div class="note">Sprinkler se aktivuje po dosažení čela kouře + prodleva (viz scénář). Po aktivaci se další šíření kouře zastaví.</div>',ot:'<div class="note">OTK odvětrá kouř do 8 m od sebe po poplachu + prodleva (viz scénář).</div>',th:'<div class="note">Hlásič umožňuje ruční spuštění poplachu v čase zadaném ve scénáři.</div>'}[it.type]||'<div class="note">Prvek se zobrazuje, ale nemá vliv na výpočet.</div>')+'<button class="ps-btn sm" id="delBtn">Smazat prvek</button>';
  } else {
    var tot=M.groups.reduce(function(a,g){return a+g.n;},0);
    h+='<div><div class="eyebrow">Půdorys</div><h1 style="font-size:18px;margin-top:4px">'+M.name+'</h1></div><div class="ps-kv"><div class="ps-card"><small>Osob</small><b>'+tot+'</b></div><div class="ps-card"><small>Východů</small><b>'+M.exits.length+'</b></div></div><div style="font-size:13px;color:var(--muted);line-height:1.5">Vyberte prvek nástrojem Výběr (V) a upravte jeho vlastnosti. Prvky ve 2D se okamžitě promítnou do 3D.</div>';
  }
  h+='<div style="height:1px;background:var(--line)"></div><div class="eyebrow">Scénář požáru</div>'+
    F('Kritický čas ASET (s)','<input type="number" id="pa" min="30" max="3600" placeholder="nezadáno" value="'+(p.aset==null?'':p.aset)+'">')+F('Okruh vyhýbání požáru (m)','<input type="number" id="pfr" min="0" max="6" step="0.25" value="'+(p.fireR!=null?p.fireR:1.5)+'">')+F('Dosah kouře (m)','<input type="number" id="pr" min="1" max="60" step="0.5" value="'+p.smokeR+'">')+F('Čas šíření kouře (s)','<input type="number" id="pt" min="10" max="900" value="'+p.smokeT+'">')+F('Průtok východem (os/s/m)','<input type="number" id="pf" min="0.5" max="2.5" step="0.1" value="'+p.flow+'">')+F('Rychlost invalidů (× normální)','<input type="number" id="ph" min="0.2" max="1" step="0.05" value="'+p.handF+'">')+'<div class="eyebrow" style="margin-top:6px">Poplach a zařízení</div>'+F('Ruční poplach hlásičem (s)','<input type="number" id="pm" min="0" max="600" value="'+p.manualAlarm+'">')+F('Bez zařízení: oznámení (s)','<input type="number" id="pn" min="0" max="900" value="'+p.noAlarm+'">')+F('Zpoždění ústředny (s)','<input type="number" id="pe" min="0" max="120" value="'+p.eps+'">')+F('Prodleva sprinkleru (s)','<input type="number" id="ps" min="0" max="300" value="'+p.sprDelay+'">')+F('Prodleva OTK (s)','<input type="number" id="po" min="0" max="300" value="'+p.otkDelay+'">')+
    '<div style="height:1px;background:var(--line)"></div><div class="eyebrow">3D model budovy</div><div id="impBox"></div>';
  el.innerHTML=h; enhanceNums(el); bindProps(); renderImpBox();
}
function bindProps(){
  function on(id,fn){ var e=$(id); if(e) e.oninput=fn; }
  var g=sel&&sel.type==='group'?M.groups[sel.i]:null;
  if(g){ var area=Math.max(0.01,g.w*g.h);
    on('gn',function(){ g.n=Math.max(0,Math.min(2000,+this.value||0)); genPts(g); if($('gden')) $('gden').value=(g.n/area).toFixed(2); syncSliders(); $('gratio').innerHTML=ratioText(g); changed(); });
    on('gden',function(){ g.n=Math.max(0,Math.min(2000,Math.round((+this.value||0)*area))); genPts(g); $('gn').value=g.n; syncSliders(); $('gratio').innerHTML=ratioText(g); changed(); });
    on('gl',function(){ g.lim=Math.max(0,Math.min(100,+this.value||0)); genPts(g); $('gratio').innerHTML=ratioText(g); changed(); });
    on('gd',function(){ g.delay=+this.value||0; S=null; }); on('gs',function(){ g.speed=+this.value||1; S=null; });
    on('gz',function(){ g.z=+this.value||0; changed(); }); }
  if(sel&&sel.type==='fire'&&M.fire){
    on('fx',function(){ M.fire.x=+this.value||0; changed(); }); on('fy',function(){ M.fire.y=+this.value||0; changed(); }); on('fz',function(){ M.fire.z=+this.value||0; changed(); });
    if($('fs')) $('fs').onchange=function(){ var f=M.fire; if(this.value==='floor'){ f.nx=0; f.ny=1; f.nz=0; } else if(this.value==='ceiling'){ f.nx=0; f.ny=-1; f.nz=0; if(!(f.z>1)) f.z=2.8; } else if(Math.abs(f.nx||0)+Math.abs(f.nz||0)<0.5){ f.nx=1; f.ny=0; f.nz=0; } f.surf=this.value; changed(); renderProps(); };
  }
  on('en',function(){ M.exits[sel.i].name=this.value; S=null; redraw=true; });
  if($('delBtn')) $('delBtn').onclick=deleteSel;
  on('pa',function(){ M.p.aset=+this.value||null; });
  on('pfr',function(){ var v=parseFloat(this.value); M.p.fireR=isFinite(v)?v:1.5; S=null; });
  on('pr',function(){ M.p.smokeR=+this.value||7; S=null; });
  on('pt',function(){ M.p.smokeT=+this.value||90; S=null; });
  on('pf',function(){ M.p.flow=+this.value||1.3; S=null; });
  [['ph','handF',.6],['pm','manualAlarm',60],['pn','noAlarm',120],['pe','eps',10],['ps','sprDelay',30],['po','otkDelay',30]].forEach(function(q){ on(q[0],function(){ var v=parseFloat(this.value); M.p[q[1]]=isFinite(v)?v:q[2]; S=null; }); });
  var wsel=sel&&sel.type==='wall'?M.walls[sel.i]:null, dsel=sel&&sel.type==='door'?M.doors[sel.i]:null;
  if($('wm')&&wsel) $('wm').onchange=function(){ wsel.mat=this.value; dirty3d=true; };
  if($('dfire')&&dsel) $('dfire').onchange=function(){ dsel.fire=this.checked; S=null; dirty3d=true; redraw=true; };
  if($('fk')&&M.fire) $('fk').onchange=function(){ M.fire.kind=this.value; changed(); renderProps(); };
  var rsel=sel&&sel.type==='room'?M.rooms[sel.i]:null;
  if(rsel){ on('rc',function(){ rsel.c=this.value; redraw=true; }); on('rn',function(){ rsel.n=this.value; redraw=true; }); $('rm').onchange=function(){ rsel.mat=this.value; changed(); renderProps(); }; }
  var isel=sel&&sel.type==='item'?M.items[sel.i]:null;
  if(isel){ on('itn',function(){ isel.name=this.value; }); on('itz',function(){ isel.z=+this.value||0; dirty3d=true; }); on('itc',function(){ isel.cov=+this.value||6; S=null; redraw=true; }); }
}
function ratioText(g){ var inv=g.pts.filter(function(p){return p.lim;}).length; return 'Normální osoby: <b>'+(g.pts.length-inv)+'</b> · invalidé: <b>'+inv+'</b>'; }
function keepFocus(id){ /* panel se nepřekresluje při psaní, zachová fokus */ }
// při psaní do vlastností nechceme panel překreslovat → changed() jen pro vybrané akce
var _renderProps=renderProps;
function changedSoft(){ dirty3d=true; peopleVer++; redraw=true; S=null; updateStatus(); }
(function(){ var orig=changed; changed=function(keep){ dirty3d=true; peopleVer++; redraw=true; if(!keep) S=null; updateStatus(); updKpi(); var a=document.activeElement; if(!(a&&a.tagName==='INPUT'&&$('rightEdit').contains(a))) renderProps(); }; })();
function updateStatus(){ renderFloorBar();
  var tot=M.groups.reduce(function(a,g){return a+g.n;},0);
  $('stModel').textContent=M.walls.length+' zdí · '+M.doors.length+' dveří · '+M.exits.length+' východů · '+M.rooms.length+' místností · '+M.items.length+' prvků PBŘ'; $('stPeople').textContent=tot+' osob ve '+M.groups.length+' skupinách';
  $('stImp').textContent=imp?('Importovaný model: '+imp.name+' · '+imp.W.toFixed(1).replace('.',',')+' × '+imp.D.toFixed(1).replace('.',',')+' × '+imp.H.toFixed(1).replace('.',',')+' m'):'Bez importovaného 3D modelu';
  $('projName').textContent=M.name; $('projSub').textContent=M.sub;
}

/* ================= LOW-POLY ================= */
var LOWLIB=(function(){
const isPerson = (k) => ['osoba', 'dite', 'vozickar', 'hasic'].includes(k || '');
const SHIRTS = ['#3A6EA5', '#C8553D', '#5B8E7D', '#8E6C8A', '#D9A441', '#4F5D75', '#B56576', '#6B9080', '#E07A5F', '#457B9D'], PANTS = ['#2B2D42', '#3D405B', '#7A6460', '#6D5D4B', '#1D3557'], HAIR = ['#2B2118', '#5A3A22', '#A67B45', '#1C1C1E', '#8C8C8C'], SKIN = ['#E8B796', '#D9A07A', '#A9714B', '#F1C9A8', '#7A4E34'];
function createLowpoly(T) {
    const H = Math.PI / 2;
    /** Kvádr se zaoblenými hranami: 24 vrcholů jako BoxGeometry, normály ploch se na zkosení plynule prolínají. */
    function rbox(w, h, d, r) {
        const half = [w / 2, h / 2, d / 2], pos = [], nor = [], idx = [];
        const id = (c, a) => c * 3 + a, sg = (c, a) => ((c >> a) & 1 ? 1 : -1);
        for (let c = 0; c < 8; c++)
            for (let a = 0; a < 3; a++)
                for (let k = 0; k < 3; k++) {
                    pos.push(sg(c, k) * (k === a ? half[k] : half[k] - r));
                    nor.push(k === a ? sg(c, k) : 0);
                }
        const tri = (a, b, c) => { const q = (i, k) => pos[i * 3 + k]; const u = [0, 1, 2].map((k) => q(b, k) - q(a, k)), v = [0, 1, 2].map((k) => q(c, k) - q(a, k)); const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const o = n[0] * (q(a, 0) + q(b, 0) + q(c, 0)) + n[1] * (q(a, 1) + q(b, 1) + q(c, 1)) + n[2] * (q(a, 2) + q(b, 2) + q(c, 2)); if (o >= 0)
            idx.push(a, b, c);
        else
            idx.push(a, c, b); };
        for (let a = 0; a < 3; a++) {
            const p = (a + 1) % 3, q = (a + 2) % 3;
            for (const s of [0, 1]) {
                const o = s << a, c = [o, o | (1 << p), o | (1 << p) | (1 << q), o | (1 << q)].map((x) => id(x, a));
                tri(c[0], c[1], c[2]);
                tri(c[0], c[2], c[3]);
            }
            for (const m of [0, 1, 2, 3]) {
                const c0 = ((m & 1) << p) | ((m >> 1) << q), c1 = c0 | (1 << a);
                tri(id(c0, p), id(c1, p), id(c1, q));
                tri(id(c0, p), id(c1, q), id(c0, q));
            }
        }
        for (let c = 0; c < 8; c++)
            tri(id(c, 0), id(c, 1), id(c, 2));
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
        g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
        g.setIndex(idx);
        return g;
    }
    /** Skládá model z jednoduchých těles do jediné geometrie s barvou ve vrcholech. `floor` = model stojí na podlaze (ztmaví se u země). */
    class Kit {
        constructor(floor = false) {
            this.floor = floor;
            this.p = [];
            this.n = [];
            this.c = [];
            this.i = [];
        }
        add(g, color, at = [0, 0, 0], rot = [0, 0, 0], sc = [1, 1, 1]) { var _a; g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(...at), new T.Quaternion().setFromEuler(new T.Euler(...rot)), new T.Vector3(...sc))); const a = g.attributes.position.array, b = g.attributes.normal.array, own = (_a = g.attributes.color) === null || _a === void 0 ? void 0 : _a.array, k = new T.Color(color), o = this.p.length / 3, n = a.length / 3; for (let i = 0; i < a.length; i++) {
            this.p.push(a[i]);
            this.n.push(b[i]);
        } for (let i = 0; i < n; i++)
            this.c.push(k.r * (own ? own[i * 3] : 1), k.g * (own ? own[i * 3 + 1] : 1), k.b * (own ? own[i * 3 + 2] : 1)); if (g.index) {
            const x = g.index.array;
            for (let i = 0; i < x.length; i++)
                this.i.push(x[i] + o);
        }
        else
            for (let i = 0; i < n; i++)
                this.i.push(o + i); g.dispose(); return this; }
        box(w, h, d, c, at, rot, r) { const m = Math.min(w, h, d); return this.add(m < 0.028 && r == null ? new T.BoxGeometry(w, h, d) : rbox(w, h, d, Math.min(m * 0.45, r !== null && r !== void 0 ? r : Math.min(0.018, m * 0.22))), c, at, rot); }
        cyl(r1, r2, h, c, at, rot, s = 10) { return this.add(new T.CylinderGeometry(r1, r2, h, s), c, at, rot); }
        sph(r, c, at, sc, s = 10) { return this.add(new T.SphereGeometry(r, s, Math.max(4, Math.round(s * 0.6))), c, at, [0, 0, 0], sc); }
        tor(r, t, c, at, rot, arc = Math.PI * 2, s = 16) { return this.add(new T.TorusGeometry(r, t, 6, Math.max(4, Math.round(s * arc / (Math.PI * 2))), arc), c, at, rot); }
        /** Rotační těleso z profilu [poloměr, výška] odspodu nahoru. */
        lat(pts, c, at = [0, 0, 0], s = 12, rot, sc) { return this.add(new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(Math.max(x, 0.0001), y)), s), c, at, rot, sc); }
        /** Zaoblená končetina od y=0 dolů. */
        limb(r1, r2, l, c, at, rot, s = 7) { return this.lat([[0, -l - r2 * 0.5], [r2 * 0.8, -l - r2 * 0.15], [r2, -l + r2 * 0.5], [r1, -r1 * 0.4], [r1 * 0.75, r1 * 0.35], [0, r1 * 0.6]], c, at, s, rot); }
        /** Vytažení bočního profilu [z, y] do šířky w (osa X) s jemně sraženou hranou. */
        ext(pts, w, c, x = 0, bev = 0.03) { const s = new T.Shape(); pts.forEach(([z, y], i) => i ? s.lineTo(z, y) : s.moveTo(z, y)); const g = new T.ExtrudeGeometry(s, { depth: w - 2 * bev, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelOffset: -bev, bevelSegments: 1, steps: 1 }); g.deleteAttribute('uv'); return this.add(g, c, [x + w / 2 - bev, 0, 0], [0, -H, 0]); }
        get geo() { const m = this.p.length / 3; for (let v = 0; v < m; v++) {
            const y = this.p[v * 3 + 1], ny = this.n[v * 3 + 1];
            let k = ny < -0.4 ? 0.62 : 1;
            if (this.floor) {
                const t = Math.min(1, Math.max(0, y / 0.55));
                k *= 0.7 + 0.3 * t * (2 - t);
            }
            for (let q = 0; q < 3; q++)
                this.c[v * 3 + q] *= k;
        } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); return g; }
    }
    /** Lambertovo stínování: na 4K monitoru výrazně levnější než fyzikální materiál a u matných povrchů vypadá stejně. */
    const mat = (o = {}) => new T.MeshLambertMaterial({ vertexColors: true, ...o });
    // ---------- Osoby ----------
    /** Části postavy vysoké 1,75 m. Končetiny mají počátek v kloubu, aby se daly rozhýbat. `lite` = úsporná verze pro velké davy. */
    const parts = (lite = false) => {
        const s = lite ? 7 : 10, l = lite ? 5 : 7;
        const tube = (r1, r2, len, y, rx = 0) => new Kit().add(new T.CylinderGeometry(r1, r2, len, 5, 1, true), '#ffffff', [0, y, 0], [rx, 0, 0]);
        if (lite)
            return {
                torso: new Kit().lat([[0.01, 0.86], [0.155, 0.9], [0.15, 1.07], [0.2, 1.33], [0.15, 1.45], [0.01, 1.48]], '#ffffff', [0, 0, 0], 7, undefined, [1, 1, 0.64]).geo, head: new Kit().add(new T.CylinderGeometry(0.048, 0.056, 0.13, 5, 1, true), '#ffffff', [0, 1.49, 0]).add(new T.SphereGeometry(0.112, 7, 5), '#ffffff', [0, 1.625, 0.008], undefined, [0.86, 1.12, 0.97]).geo, hair: new Kit().add(new T.SphereGeometry(0.121, 7, 3, 0, Math.PI * 2, 0, 1.75), '#ffffff', [0, 1.643, -0.008], [-0.42, 0, 0], [0.9, 1.06, 0.98]).geo,
                arm: tube(0.052, 0.034, 0.52, -0.25).geo, hand: new Kit().add(new T.SphereGeometry(0.042, 5, 3), '#ffffff', [0, -0.545, 0.02], undefined, [0.75, 1.25, 0.95]).geo, leg: tube(0.082, 0.05, 0.84, -0.41).geo, shoe: new Kit().add(new T.BoxGeometry(0.1, 0.075, 0.25), '#ffffff', [0, -0.852, 0.045]).geo
            };
        return {
            torso: new Kit().lat([[0, 0.85], [0.135, 0.87], [0.165, 0.95], [0.15, 1.07], [0.17, 1.2], [0.2, 1.33], [0.175, 1.42], [0.07, 1.475], [0, 1.48]], '#ffffff', [0, 0, 0], s, undefined, [1, 1, 0.64]).geo,
            head: new Kit().cyl(0.048, 0.056, 0.13, '#ffffff', [0, 1.49, 0], undefined, l).sph(0.112, '#ffffff', [0, 1.625, 0.008], [0.86, 1.12, 0.97], s).box(0.026, 0.036, 0.03, '#ffffff', [0, 1.612, 0.112]).geo,
            hair: new Kit().add(new T.SphereGeometry(0.121, s, 4, 0, Math.PI * 2, 0, 1.75), '#ffffff', [0, 1.643, -0.008], [-0.42, 0, 0], [0.9, 1.06, 0.98]).geo,
            arm: new Kit().limb(0.054, 0.042, 0.27, '#ffffff', [0, 0, 0], undefined, l).limb(0.042, 0.032, 0.23, '#ffffff', [0, -0.27, 0], [-0.14, 0, 0], l).geo, hand: new Kit().sph(0.042, '#ffffff', [0, -0.565, 0.045], [0.75, 1.25, 0.95], l).geo,
            leg: new Kit().limb(0.082, 0.062, 0.42, '#ffffff', [0, 0.02, 0], undefined, l).limb(0.06, 0.05, 0.4, '#ffffff', [0, -0.4, 0], undefined, l).geo, shoe: new Kit().box(0.1, 0.075, 0.25, '#ffffff', [0, -0.852, 0.045], undefined, 0.03).geo
        };
    };
    const SHOULDER = [0.222, 1.385, 0], HIP = [0.083, 0.89, 0];
    const pick = (a, i) => a[Math.abs(Math.floor(i)) % a.length];
    /** Celá postava jako jedna geometrie (statické modely). */
    function person(kind, seed = 0, w = 0.5, h = 1.75) {
        const k = new Kit(true);
        const ff = kind === 'hasic', seat = kind === 'vozickar', sh = ff ? '#3A3230' : pick(SHIRTS, seed), pa = ff ? '#3A3230' : pick(PANTS, seed * 3 + 1), sk = pick(SKIN, seed * 7 + 2), ha = pick(HAIR, seed * 5 + 1);
        const P = parts();
        const dy = seat ? -0.42 : 0, bz = seat ? -0.08 : 0;
        k.add(P.torso, sh, [0, dy, bz]).add(P.head, sk, [0, dy, bz]);
        for (const s of [-1, 1])
            k.sph(0.013, '#2A2322', [s * 0.036, 1.645 + dy, 0.109 + bz], undefined, 5);
        if (ff) {
            k.lat([[0.2, 0], [0.2, 0.012], [0.155, 0.03], [0.15, 0.1], [0.1, 0.17], [0, 0.19]], '#F2C230', [0, 1.655, -0.015], 12).box(0.03, 0.04, 0.27, '#D9A21B', [0, 1.83, -0.015]).box(0.16, 0.075, 0.02, '#5B4A3E', [0, 1.655, 0.14]);
            for (const y of [1.0, 1.24])
                k.lat([[0.178, 0], [0.184, 0.022], [0.178, 0.045]], '#E6F04A', [0, y, 0], 10, undefined, [1.02, 1, 0.68]);
            k.limb(0.07, 0.07, 0.36, '#D9B021', [-0.075, 1.4, -0.185]).limb(0.07, 0.07, 0.36, '#D9B021', [0.075, 1.4, -0.185]).cyl(0.02, 0.02, 0.08, '#2E1C1D', [0, 1.46, -0.185]);
        }
        else {
            k.add(P.hair, ha, [0, dy, bz]);
            if (seed % 3 === 1)
                k.sph(0.075, ha, [0, 1.6 + dy, -0.115 + bz], [1, 1.5, 0.7], 8);
            k.lat([[0.168, 0], [0.171, 0.03]], '#2E1C1D', [0, 0.93 + dy, bz], 10, undefined, [1, 1, 0.65]);
        }
        for (const s of [-1, 1]) {
            const A = s > 0 ? P : parts();
            const ar = seat ? [-0.75, 0, 0] : [s * 0.14, 0, s * 0.07], sp = [SHOULDER[0] * s, SHOULDER[1] + dy, bz];
            k.add(A.arm, sh, sp, ar).add(A.hand, ff ? '#2E1C1D' : sk, sp, ar);
            const x = HIP[0] * s;
            if (seat)
                k.limb(0.078, 0.062, 0.4, pa, [x, 0.53, 0.0], [-H, 0, 0]).limb(0.06, 0.05, 0.36, pa, [x, 0.52, 0.4]).box(0.1, 0.075, 0.25, '#2E1C1D', [x, 0.12, 0.45], undefined, 0.03);
            else {
                const lr = [-s * 0.13, 0, 0];
                k.add(A.leg, pa, [x, HIP[1], 0], lr).add(A.shoe, ff ? '#1E1A19' : '#2E1C1D', [x, HIP[1], 0], lr);
                if (ff)
                    k.cyl(0.066, 0.064, 0.045, '#E6F04A', [x, 0.34, s * 0.07]);
            }
        }
        if (seat)
            wheels(k);
        const g = k.geo;
        void w;
        const s = kind === 'dite' ? h / 1.75 : seat ? h / 1.35 : h / (ff ? 1.86 : 1.75);
        g.scale(s, s, s);
        return g;
    }
    /** Invalidní vozík. */
    function wheels(k) { k.box(0.42, 0.06, 0.44, '#3B3A40', [0, 0.44, 0.02]).box(0.42, 0.44, 0.045, '#3B3A40', [0, 0.72, -0.22], [-0.08, 0, 0]); for (const s of [-1, 1]) {
        k.tor(0.285, 0.02, '#26201F', [s * 0.27, 0.305, -0.05], [0, H, 0], undefined, 20).tor(0.24, 0.009, '#C9CDD3', [s * 0.3, 0.305, -0.05], [0, H, 0], undefined, 16).cyl(0.03, 0.03, 0.06, '#C9CDD3', [s * 0.27, 0.305, -0.05], [0, 0, H]);
        for (let i = 0; i < 3; i++)
            k.box(0.008, 0.54, 0.008, '#C9CDD3', [s * 0.27, 0.305, -0.05], [i * Math.PI / 3, 0, 0]);
        k.cyl(0.07, 0.07, 0.03, '#26201F', [s * 0.2, 0.07, 0.33], [0, 0, H]).box(0.022, 0.3, 0.022, '#C9CDD3', [s * 0.2, 0.25, 0.3]).box(0.045, 0.035, 0.32, '#3B3A40', [s * 0.235, 0.66, 0.02]).box(0.022, 0.2, 0.022, '#C9CDD3', [s * 0.235, 0.55, 0.12]).box(0.03, 0.03, 0.14, '#26201F', [s * 0.19, 0.95, -0.3]);
    } k.box(0.3, 0.025, 0.18, '#8C8F96', [0, 0.07, 0.46]); return k; }
    // ---------- Zařízení ----------
    const RED = '#C0302B', DKR = '#8E211E', BLK = '#26201F', STEEL = '#C2C6CC', WHITE = '#FBFAF8', BRASS = '#C99A3B';
    /** Model zařízení; `wall` = montuje se na stěnu (zadní strana je v z=0), `ceil` = visí ze stropu (horní hrana v y=0). */
    const EQ = {
        hasicak: { mount: 'wall', build: () => new Kit().box(0.07, 0.34, 0.02, STEEL, [0, 0.02, 0.01]).lat([[0, -0.27], [0.1, -0.27], [0.112, -0.25], [0.112, 0.2], [0.095, 0.26], [0.05, 0.305], [0.034, 0.32], [0.034, 0.35], [0, 0.35]], RED, [0, 0, 0.135], 14).lat([[0.1125, -0.12], [0.1145, -0.12], [0.1145, 0.1], [0.1125, 0.1]], WHITE, [0, 0, 0.135], 14).box(0.07, 0.03, 0.012, RED, [0, 0.05, 0.252]).cyl(0.026, 0.03, 0.07, BLK, [0, 0.375, 0.135]).box(0.035, 0.022, 0.2, BLK, [0, 0.44, 0.185], [0.28, 0, 0]).box(0.035, 0.02, 0.17, BLK, [0, 0.395, 0.2]).cyl(0.026, 0.026, 0.03, WHITE, [0.045, 0.37, 0.145], [0, 0, H]).tor(0.095, 0.013, BLK, [0.1, 0.27, 0.135], [0, 0, -0.35], Math.PI * 0.95).cyl(0.013, 0.013, 0.26, BLK, [0.185, 0.13, 0.135]).cyl(0.014, 0.026, 0.09, BLK, [0.185, -0.04, 0.135]).geo },
        hydrant: { mount: 'wall', build: () => new Kit().box(0.72, 0.72, 0.2, RED, [0, 0, 0.1]).box(0.66, 0.66, 0.03, DKR, [0, 0, 0.205]).box(0.6, 0.6, 0.02, RED, [0, 0, 0.222]).box(0.42, 0.42, 0.01, '#E9EEF1', [-0.03, 0.02, 0.236]).tor(0.15, 0.022, '#F4EFE9', [-0.03, 0.02, 0.244]).tor(0.105, 0.022, '#E6DED4', [-0.03, 0.02, 0.246]).cyl(0.06, 0.06, 0.03, RED, [-0.03, 0.02, 0.246], [H, 0, 0]).box(0.03, 0.13, 0.035, STEEL, [0.255, 0, 0.245]).box(0.12, 0.08, 0.008, WHITE, [-0.2, 0.255, 0.236]).geo },
        detektor: { mount: 'ceil', build: () => new Kit().lat([[0, -0.115], [0.03, -0.113], [0.07, -0.095], [0.078, -0.07], [0.115, -0.05], [0.13, -0.03], [0.135, 0], [0, 0]], WHITE, [0, 0, 0], 16).lat([[0.081, -0.072], [0.09, -0.066], [0.1, -0.056]], '#6E6765', [0, -0.002, 0], 16).cyl(0.012, 0.012, 0.012, '#E0402E', [0.095, -0.062, 0], undefined, 6).geo },
        eps: { mount: 'wall', build: () => new Kit().box(0.26, 0.26, 0.08, RED, [0, 0, 0.04], undefined, 0.03).box(0.17, 0.17, 0.02, WHITE, [0, 0, 0.082]).cyl(0.036, 0.036, 0.02, BLK, [0, 0, 0.096], [H, 0, 0], 14).box(0.045, 0.013, 0.01, BLK, [-0.058, 0, 0.094]).box(0.045, 0.013, 0.01, BLK, [0.058, 0, 0.094]).box(0.12, 0.018, 0.006, WHITE, [0, 0.107, 0.081]).cyl(0.008, 0.008, 0.01, '#F2C230', [0, -0.107, 0.082], [H, 0, 0], 6).geo },
        sprinkler: { mount: 'ceil', build: () => { const k = new Kit().lat([[0, -0.018], [0.05, -0.016], [0.075, 0], [0, 0]], STEEL, [0, 0, 0], 14).cyl(0.022, 0.022, 0.07, BRASS, [0, -0.045, 0]).cyl(0.034, 0.034, 0.02, BRASS, [0, -0.075, 0], undefined, 6).cyl(0.011, 0.011, 0.08, '#E0402E', [0, -0.13, 0], undefined, 8).cyl(0.075, 0.075, 0.008, BRASS, [0, -0.2, 0], undefined, 14); for (const s of [-1, 1])
                k.box(0.012, 0.075, 0.018, BRASS, [s * 0.036, -0.115, 0], [0, 0, s * 0.28]).box(0.012, 0.065, 0.018, BRASS, [s * 0.028, -0.17, 0], [0, 0, -s * 0.62]); for (let i = 0; i < 6; i++)
                k.box(0.03, 0.009, 0.012, BRASS, [Math.cos(i * Math.PI / 3) * 0.085, -0.2, Math.sin(i * Math.PI / 3) * 0.085], [0, -i * Math.PI / 3, 0]); return k.geo; } },
        osvetleni: { mount: 'wall', build: () => new Kit().box(0.44, 0.17, 0.07, WHITE, [0, 0, 0.035], undefined, 0.025).box(0.39, 0.12, 0.025, '#E4FFE9', [0, 0, 0.075], undefined, 0.012).box(0.018, 0.018, 0.012, '#3FB35C', [0.195, -0.065, 0.074]).geo },
        znaceni: { mount: 'wall', build: () => { const G = '#1F8A4C', y = 0.036; return new Kit().box(0.62, 0.3, 0.035, G, [0, 0, 0.0175], undefined, 0.01).box(0.6, 0.012, 0.006, WHITE, [0, 0.138, y]).box(0.6, 0.012, 0.006, WHITE, [0, -0.138, y]).box(0.12, 0.21, 0.006, WHITE, [-0.21, -0.005, y]).box(0.1, 0.19, 0.008, G, [-0.21, -0.015, y]).box(0.15, 0.04, 0.008, WHITE, [0.14, 0, y]).add(new T.CylinderGeometry(0.075, 0.075, 0.008, 3), WHITE, [0.235, 0, y], [H, 0, -H], [1, 1, 1]).cyl(0.026, 0.026, 0.01, WHITE, [-0.07, 0.088, y], [H, 0, 0]).box(0.042, 0.1, 0.01, WHITE, [-0.095, 0.02, y], [0, 0, -0.32]).box(0.024, 0.085, 0.01, WHITE, [-0.075, -0.058, y], [0, 0, 0.55]).box(0.022, 0.07, 0.01, WHITE, [-0.052, -0.105, y], [0, 0, -0.15]).box(0.024, 0.09, 0.01, WHITE, [-0.14, -0.06, y], [0, 0, -0.75]).box(0.02, 0.085, 0.01, WHITE, [-0.045, 0.028, y], [0, 0, 1.05]).box(0.02, 0.075, 0.01, WHITE, [-0.142, 0.038, y], [0, 0, 0.95]).geo; } },
        klapka: { mount: 'ceil', build: () => { const k = new Kit().box(0.5, 0.36, 0.72, '#B9BDC6', [0, -0.2, 0]); for (const z of [-0.35, 0.35])
                k.box(0.58, 0.44, 0.035, '#8D9199', [0, -0.2, z]); k.box(0.44, 0.3, 0.02, '#4A4543', [0, -0.2, 0.365]); for (let i = 0; i < 3; i++)
                k.box(0.43, 0.02, 0.1, '#A7ABB2', [0, -0.11 - i * 0.09, 0.372], [0.7, 0, 0]); k.box(0.12, 0.2, 0.22, '#7B4B6A', [0.31, -0.2, 0]).cyl(0.03, 0.03, 0.03, '#F2C230', [0.38, -0.2, 0], [0, 0, H]); return k.geo; } },
        otk: { mount: 'ceil', build: () => { const k = new Kit(); for (const s of [-1, 1])
                k.box(0.92, 0.14, 0.07, '#8D9199', [0, -0.07, s * 0.425]).box(0.07, 0.14, 0.78, '#8D9199', [s * 0.425, -0.07, 0]); k.box(0.8, 0.03, 0.8, '#CFE7F7', [0, -0.05, 0]).box(0.78, 0.035, 0.03, WHITE, [0, -0.075, 0]).box(0.03, 0.035, 0.78, WHITE, [0, -0.075, 0]).cyl(0.022, 0.022, 0.3, STEEL, [0.24, -0.13, 0.2], [0, 0, 1.1]).box(0.1, 0.07, 0.07, RED, [0.38, -0.17, 0.2]); return k.geo; } },
        dvere: { mount: 'wall', build: () => new Kit().box(0.34, 0.5, 0.035, '#8D9199', [0, 0, 0.0175]).box(0.28, 0.45, 0.03, RED, [0, -0.012, 0.04]).box(0.07, 0.14, 0.008, '#CFE7F7', [-0.05, 0.1, 0.057]).box(0.075, 0.018, 0.03, STEEL, [0.08, 0, 0.068]).cyl(0.015, 0.015, 0.03, STEEL, [0.11, 0, 0.06], [H, 0, 0]).geo },
        vzt: { mount: 'ceil', build: () => { const k = new Kit().box(0.62, 0.03, 0.62, WHITE, [0, -0.015, 0]).box(0.54, 0.01, 0.54, '#5D5655', [0, -0.031, 0]); for (let i = 0; i < 4; i++) {
                const a = 0.25 - i * 0.06;
                for (const s of [-1, 1])
                    k.box(a * 2, 0.014, 0.034, WHITE, [0, -0.04, s * a], [s * 0.6, 0, 0]).box(0.034, 0.014, a * 2, WHITE, [s * a, -0.04, 0], [0, 0, -s * 0.6]);
            } return k.geo; } },
        jine: { mount: 'wall', build: () => new Kit().box(0.34, 0.42, 0.13, '#B8BCC3', [0, 0, 0.065], undefined, 0.02).box(0.28, 0.36, 0.015, '#E6E8EB', [0, 0, 0.13]).box(0.2, 0.1, 0.012, '#27404F', [0, 0.09, 0.139]).box(0.15, 0.012, 0.006, '#8FE0B0', [0, 0.1, 0.147]).cyl(0.02, 0.02, 0.014, '#3FB35C', [-0.06, -0.06, 0.142], [H, 0, 0]).cyl(0.02, 0.02, 0.014, '#E06B45', [0, -0.06, 0.142], [H, 0, 0]).cyl(0.02, 0.02, 0.014, '#C0302B', [0.06, -0.06, 0.142], [H, 0, 0]).geo },
        sirena: { mount: 'wall', build: () => new Kit().lat([[0, 0], [0.13, 0], [0.13, 0.05], [0.1, 0.075], [0, 0.08]], RED, [0, 0, 0], 14, [H, 0, 0]).lat([[0.085, 0.075], [0.07, 0.125], [0, 0.14]], '#FF8A7A', [0, 0, 0], 12, [H, 0, 0]).geo },
        riziko: { mount: 'free', build: () => new Kit().add(new T.CylinderGeometry(0.33, 0.33, 0.05, 3), BLK, [0, 0, 0], [H, 0, 0]).add(new T.CylinderGeometry(0.285, 0.285, 0.062, 3), '#FFCC00', [0, 0, 0], [H, 0, 0]).box(0.045, 0.16, 0.08, BLK, [0, 0.035, 0]).cyl(0.027, 0.027, 0.08, BLK, [0, -0.09, 0], [H, 0, 0]).geo },
        zavada: { mount: 'free', build: () => new Kit().box(0.54, 0.13, 0.08, RED, [0, 0, 0], [0, 0, 0.785], 0.03).box(0.54, 0.13, 0.079, RED, [0, 0, 0], [0, 0, -0.785], 0.03).geo }
    };
    // ---------- Vybavení ----------
    const W1 = '#C99F70', W2 = '#A5784C', ME = '#A9ADB4', DK = '#3F3634', LT = '#F3EEE8', BL = '#4F7396', CH = '#D9DCE1', GLASS = '#2C3E4A', CREAM = '#EFE7DC';
    const chair = (k, x, z, ry, c = BL, office = false) => {
        const co = Math.cos(ry), si = Math.sin(ry);
        const b = (w, h, d, col, dx, y, dz, rx = 0, r) => k.box(w, h, d, col, [x + dx * co + dz * si, y, z - dx * si + dz * co], [rx, ry, 0], r);
        b(0.44, 0.065, 0.43, c, 0, 0.455, 0.01, 0, 0.026);
        b(0.41, 0.36, 0.045, c, 0, 0.74, -0.215, -0.12, 0.02);
        if (office) {
            k.cyl(0.026, 0.026, 0.3, DK, [x, 0.27, z]);
            for (let i = 0; i < 5; i++) {
                const a = ry + i * 1.2566;
                k.box(0.25, 0.028, 0.045, DK, [x + Math.cos(a) * 0.13, 0.085, z - Math.sin(a) * 0.13], [0, a, 0]).cyl(0.028, 0.028, 0.03, BLK, [x + Math.cos(a) * 0.25, 0.03, z - Math.sin(a) * 0.25], [H, a, 0], 6);
            }
            b(0.05, 0.22, 0.025, DK, 0, 0.53, -0.225, -0.12);
            for (const s of [-1, 1]) {
                b(0.045, 0.03, 0.24, DK, s * 0.24, 0.65, -0.02);
                b(0.03, 0.2, 0.03, DK, s * 0.24, 0.55, -0.02);
            }
        }
        else
            for (const a of [-1, 1]) {
                b(0.032, 0.43, 0.032, W2, a * 0.185, 0.215, 0.185);
                b(0.032, 0.62, 0.032, W2, a * 0.185, 0.31, -0.2);
            }
    };
    const table = (k, w, d, h, z = 0, c = W1, leg = DK) => { k.box(w, 0.038, d, c, [0, h - 0.019, z]); for (const e of [-1, 1])
        k.box(w - 0.2, 0.05, 0.022, leg, [0, h - 0.063, z + e * (d / 2 - 0.07)]); for (const a of [-1, 1]) {
        k.box(0.022, 0.05, d - 0.16, leg, [a * (w / 2 - 0.07), h - 0.063, z]);
        for (const e of [-1, 1])
            k.box(0.048, h - 0.04, 0.048, leg, [a * (w / 2 - 0.07), (h - 0.04) / 2, z + e * (d / 2 - 0.07)]);
    } };
    /** Kohoutek: sloupek a oblouk směrem k +Z. */
    const tap = (k, x, y, z, s = 1) => k.cyl(0.016 * s, 0.02 * s, 0.13 * s, STEEL, [x, y + 0.065 * s, z], undefined, 8).tor(0.055 * s, 0.011 * s, STEEL, [x, y + 0.13 * s, z + 0.055 * s], [0, H, 0], Math.PI, 14).box(0.012, 0.012, 0.06 * s, STEEL, [x + 0.03 * s, y + 0.07 * s, z]);
    const monitor = (k, x, y, z, w, ry = 0) => { const f = Math.cos(ry); k.box(w, w * 0.58, 0.028, BLK, [x, y + 0.14 + w * 0.29, z], [0, ry, 0]).box(w - 0.03, w * 0.58 - 0.03, 0.006, '#9CCBEF', [x, y + 0.14 + w * 0.29, z + 0.0155 * f], [0, ry, 0]).box(0.045, 0.16, 0.02, DK, [x, y + 0.08, z - 0.022 * f]).box(0.24, 0.012, 0.16, DK, [x, y + 0.006, z - 0.01 * f]); };
    function furniture(kind, w, d, h, seed = 0) {
        if (isPerson(kind))
            return person(kind, seed, w, h);
        const k = new Kit(true);
        switch (kind) {
            case 'stul':
                table(k, w, d, h);
                break;
            case 'pracoviste': {
                const td = Math.min(0.8, d * 0.55), z = -d / 2 + td / 2;
                table(k, w, td, 0.75, z, W1, '#5C5654');
                monitor(k, 0, 0.75, z - td * 0.2, Math.min(0.6, w * 0.45));
                k.box(0.42, 0.018, 0.14, '#E8E9EC', [0, 0.759, z + td * 0.2]).box(0.06, 0.025, 0.1, '#E8E9EC', [0.31, 0.762, z + td * 0.2]).box(0.4, 0.52, td * 0.75, LT, [w / 2 - 0.3, 0.38, z]);
                for (let i = 0; i < 3; i++)
                    k.box(0.14, 0.014, 0.02, ME, [w / 2 - 0.3, 0.24 + i * 0.16, z + td * 0.375 + 0.01]);
                k.cyl(0.035, 0.03, 0.09, '#E06B45', [-w * 0.36, 0.795, z + td * 0.1], undefined, 10).box(0.22, 0.03, 0.3, '#FFFFFF', [-w * 0.33, 0.765, z - td * 0.15], [0, 0.15, 0]);
                chair(k, 0.02, d / 2 - 0.32, Math.PI, BL, true);
                break;
            }
            case 'jednaci': {
                const td = Math.max(0.6, d - 1.2);
                table(k, w, td, 0.75);
                const n = Math.max(1, Math.floor(w / 0.75));
                for (let i = 0; i < n; i++) {
                    const x = -w / 2 + (i + 0.5) * w / n;
                    chair(k, x, -td / 2 - 0.28, 0);
                    chair(k, x, td / 2 + 0.28, Math.PI);
                }
                if (w > 1.4)
                    k.lat([[0.05, 0], [0.13, 0.05], [0.145, 0.065], [0.12, 0.05], [0, 0.02]], '#E8DED8', [0, 0.75, 0], 14).sph(0.04, '#D0663C', [0.03, 0.81, 0.02], undefined, 7).sph(0.04, '#7FA650', [-0.04, 0.81, -0.01], undefined, 7);
                break;
            }
            case 'zidle':
                chair(k, 0, 0, 0);
                break;
            case 'skrin': {
                k.box(w, 0.06, d - 0.04, DK, [0, 0.03, -0.01]).box(w, h - 0.06, d - 0.03, W1, [0, (h + 0.06) / 2, -0.015]);
                const n = Math.max(1, Math.round(w / 0.55));
                for (let i = 0; i < n; i++) {
                    const x = -w / 2 + (i + 0.5) * w / n;
                    k.box(w / n - 0.012, h - 0.1, 0.022, '#D9B586', [x, h / 2 + 0.03, d / 2 - 0.015]).box(0.014, 0.22, 0.022, DK, [x + (i % 2 ? -1 : 1) * (w / n / 2 - 0.045) * (n > 1 ? 1 : 1), h * 0.52, d / 2 + 0.006]);
                }
                break;
            }
            case 'pult': {
                k.box(w, 0.08, d * 0.66, DK, [0, 0.04, d * 0.06]).box(w, h - 0.12, d * 0.7, LT, [0, (h - 0.12) / 2 + 0.08, d * 0.1]);
                const n = Math.max(3, Math.round(w / 0.16));
                for (let i = 0; i < n; i++)
                    k.box(0.05, h - 0.16, 0.025, W1, [-w / 2 + (i + 0.5) * w / n, (h - 0.12) / 2 + 0.08, d * 0.45 + 0.01]);
                k.box(w + 0.05, 0.045, d * 0.6, W2, [0, h - 0.022, d * 0.2]).box(w, 0.035, d * 0.42, W1, [0, 0.76, -d * 0.28]);
                monitor(k, -w * 0.2, 0.775, -d * 0.2, 0.44, Math.PI);
                break;
            }
            case 'regal': {
                const m = Math.max(1, Math.round(w / 1.8)), bl = '#2F6CA8';
                for (let a = 0; a <= m; a++) {
                    const x = -w / 2 + 0.025 + a * (w - 0.05) / m;
                    for (const e of [-1, 1])
                        k.box(0.05, h, 0.05, bl, [x, h / 2, e * (d / 2 - 0.025)]);
                    const st = Math.max(1, Math.round(h / 1));
                    for (let q = 0; q < st; q++) {
                        const L = Math.hypot(h / st, d - 0.1);
                        k.box(0.018, L, 0.018, bl, [x, (q + 0.5) * h / st, 0], [(q % 2 ? -1 : 1) * Math.atan2(d - 0.1, h / st), 0, 0]);
                    }
                }
                const n = Math.max(2, Math.round(h / 0.6));
                const C = ['#C99A6B', '#B98555', '#D8B48A', '#8FA6B8', '#D98A5C'];
                for (let i = 0; i < n; i++) {
                    const y = 0.12 + i * (h - 0.15) / n;
                    for (const e of [-1, 1])
                        k.box(w - 0.06, 0.07, 0.03, '#E0703F', [0, y, e * (d / 2 - 0.02)]);
                    k.box(w - 0.06, 0.02, d - 0.07, CH, [0, y + 0.03, 0]);
                    const c = Math.max(2, Math.floor(w / 0.5));
                    for (let q = 0; q < c; q++)
                        if ((i * 7 + q * 3 + seed) % 5) {
                            const bh = Math.min(0.36, (h - 0.15) / n - 0.13) * (0.7 + ((i + q) % 3) * 0.15), x = -w / 2 + (q + 0.5) * w / c, bw = w / c * 0.78;
                            k.box(bw, bh, d * 0.72, C[(i * 3 + q) % 5], [x, y + 0.04 + bh / 2, 0]).box(0.05, bh + 0.004, d * 0.724, '#E9D5B4', [x, y + 0.04 + bh / 2, 0]);
                        }
                }
                break;
            }
            case 'paleta': {
                for (const z of [-1, 0, 1]) {
                    k.box(w, 0.022, 0.1, W2, [0, 0.011, z * (d / 2 - 0.05)]);
                    for (const x of [-1, 0, 1])
                        k.box(0.13, 0.08, 0.1, W2, [x * (w / 2 - 0.065), 0.06, z * (d / 2 - 0.05)]);
                }
                for (let i = 0; i < 5; i++)
                    k.box(w, 0.022, d / 5 - 0.03, W1, [0, 0.112, -d / 2 + (i + 0.5) * d / 5]);
                const r = Math.max(1, Math.round((h - 0.13) / 0.35)), bh = (h - 0.13) / r;
                for (let y = 0; y < r; y++)
                    for (const x of [-1, 0, 1])
                        for (const z of [-1, 1]) {
                            const at = [x * w / 3, 0.125 + (y + 0.5) * bh, z * d / 4];
                            k.box(w / 3 - 0.012, bh - 0.01, d / 2 - 0.012, (x + z + y) % 2 ? '#C99A6B' : '#D8B48A', at);
                            if (z > 0)
                                k.box(w / 3 - 0.01, 0.045, 0.004, '#EAD9BC', [at[0], at[1], d / 2 - 0.004]);
                        }
                break;
            }
            case 'stroj': {
                const g = '#4C8575';
                k.box(w, h * 0.12, d, DK, [0, h * 0.06, 0]).box(w * 0.98, h * 0.42, d * 0.94, g, [0, h * 0.32, 0], undefined, 0.03).box(w * 0.5, h * 0.44, d * 0.86, '#6AA392', [-w * 0.22, h * 0.76, -d * 0.02], undefined, 0.04).box(w * 0.36, h * 0.28, 0.02, GLASS, [-w * 0.22, h * 0.78, d * 0.415]).box(0.02, h * 0.2, 0.03, STEEL, [-w * 0.02, h * 0.76, d * 0.425]).cyl(d * 0.15, d * 0.15, w * 0.12, STEEL, [w * 0.1, h * 0.68, 0], [0, 0, H], 16).cyl(d * 0.09, d * 0.09, w * 0.3, ME, [w * 0.22, h * 0.68, 0], [0, 0, H], 12).box(w * 0.12, h * 0.26, d * 0.4, g, [w * 0.4, h * 0.65, 0], undefined, 0.03).box(0.03, 0.34, 0.03, ME, [w * 0.44, h * 0.6, d * 0.42]).box(0.24, 0.3, 0.06, LT, [w * 0.42, h * 0.6 + 0.2, d * 0.46], [-0.2, 0, 0]).box(0.17, 0.12, 0.008, '#9CCBEF', [w * 0.42, h * 0.6 + 0.25, d * 0.46 + 0.026], [-0.2, 0, 0]).cyl(0.024, 0.024, 0.025, RED, [w * 0.42 + 0.06, h * 0.6 + 0.12, d * 0.46 + 0.055], [H - 0.2, 0, 0]).cyl(0.018, 0.018, 0.02, '#3FB35C', [w * 0.42 - 0.04, h * 0.6 + 0.12, d * 0.46 + 0.055], [H - 0.2, 0, 0]).cyl(0.03, 0.03, 0.09, '#F2B52E', [-w * 0.4, h * 1.01, -d * 0.2]).cyl(0.03, 0.03, 0.04, '#3FB35C', [-w * 0.4, h * 1.04, -d * 0.2]);
                for (let i = 0; i < 6; i++)
                    k.box(w / 13, 0.06, 0.012, '#F2C230', [-w / 2 + (i + 0.5) * w / 6, h * 0.06, d / 2 + 0.004]);
                break;
            }
            case 'rozvadec': {
                k.box(w, 0.08, d - 0.04, DK, [0, 0.04, 0]).box(w, h - 0.08, d - 0.03, '#C3C7CD', [0, (h + 0.08) / 2, -0.015]);
                const n = w > 1 ? 2 : 1;
                for (let i = 0; i < n; i++) {
                    const x = -w / 2 + (i + 0.5) * w / n;
                    k.box(w / n - 0.03, h - 0.14, 0.024, '#DADDE1', [x, h / 2 + 0.04, d / 2 - 0.015]).box(0.026, 0.16, 0.03, DK, [x + w / n / 2 - 0.07, h * 0.52, d / 2 + 0.01]);
                    for (let q = 0; q < 4; q++)
                        k.box(w / n * 0.45, 0.012, 0.008, '#7E838B', [x, 0.24 + q * 0.035, d / 2 - 0.001]);
                }
                const y = h * 0.74, z = d / 2 + 0.004;
                k.add(new T.CylinderGeometry(0.135, 0.135, 0.01, 3), BLK, [0, y, z], [H, 0, 0]).add(new T.CylinderGeometry(0.115, 0.115, 0.014, 3), '#FFCC00', [0, y, z], [H, 0, 0]).box(0.018, 0.07, 0.008, BLK, [0.012, y + 0.025, z + 0.007], [0, 0, -0.4]).box(0.045, 0.014, 0.008, BLK, [0, y - 0.005, z + 0.007], [0, 0, 0.2]).box(0.018, 0.06, 0.008, BLK, [-0.01, y - 0.03, z + 0.007], [0, 0, -0.4]);
                break;
            }
            case 'auto': {
                const c = ['#33658F', '#A83A40', '#5F6A73', '#E4DFD8'][seed % 4], L = (z, y) => [z * d, y * h];
                const tz = [0.315, -0.295], wr = h * 0.215;
                k.ext([L(-0.495, 0.2), L(-0.5, 0.42), L(-0.485, 0.58), L(-0.44, 0.63), L(0.2, 0.62), L(0.43, 0.53), L(0.485, 0.45), L(0.5, 0.34), L(0.49, 0.19)], w * 0.92, c, 0, 0.05).ext([L(-0.46, 0.13), L(-0.46, 0.24), L(0.46, 0.24), L(0.46, 0.13)], w * 0.88, BLK, 0, 0.01);
                k.ext([L(-0.43, 0.6), L(-0.3, 0.93), L(-0.22, 0.965), L(0.0, 0.965), L(0.07, 0.92), L(0.235, 0.6)], w * 0.78, GLASS, 0, 0.05).ext([L(-0.315, 0.925), L(-0.23, 0.985), L(0.0, 0.99), L(0.085, 0.925), L(0.0, 0.95), L(-0.22, 0.945)], w * 0.8, c, 0, 0.012);
                for (const a of [-1, 1]) {
                    const x = a * w * 0.396;
                    for (const [z0, y0, z1, y1, t] of [[0.235, 0.61, 0.075, 0.935, 0.05], [-0.1, 0.61, -0.1, 0.95, 0.055], [-0.42, 0.61, -0.3, 0.935, 0.09]]) {
                        const A = L(z0, y0), B = L(z1, y1), l = Math.hypot(B[0] - A[0], B[1] - A[1]);
                        k.box(0.03, l, t, c, [x - a * 0.025 * (y0 < 0.7 ? 1 : 0), (A[1] + B[1]) / 2, (A[0] + B[0]) / 2], [Math.atan2(B[0] - A[0], B[1] - A[1]), 0, a * 0.0]);
                    }
                    for (const z of tz)
                        k.cyl(wr * 1.16, wr * 1.16, 0.05, '#1E1A19', [a * (w * 0.46 - 0.018), wr * 1.05, z * d], [0, 0, H], 18).cyl(wr, wr, 0.2, BLK, [a * (w / 2 - 0.125), wr, z * d], [0, 0, H], 18).cyl(wr * 0.64, wr * 0.64, 0.206, STEEL, [a * (w / 2 - 0.125), wr, z * d], [0, 0, H], 12).cyl(wr * 0.2, wr * 0.2, 0.214, '#6E7780', [a * (w / 2 - 0.125), wr, z * d], [0, 0, H], 8);
                    k.box(0.012, 0.012, d * 0.5, '#26201F', [a * w * 0.46, h * 0.3, 0]).box(0.01, h * 0.3, 0.012, '#26201F', [a * w * 0.4605, h * 0.45, -0.1 * d]).box(0.01, h * 0.3, 0.012, '#26201F', [a * w * 0.4605, h * 0.45, 0.155 * d]);
                    for (const z of [0.0, -0.24])
                        k.box(0.025, 0.025, 0.15, c, [a * w * 0.465, h * 0.54, z * d - 0.1]);
                    k.box(0.17, 0.11, 0.1, c, [a * w * 0.47, h * 0.665, d * 0.16], undefined, 0.03).box(w * 0.2, 0.09, 0.1, '#FFF6D6', [a * w * 0.33, h * 0.46, d * 0.472], [0, a * 0.18, 0], 0.03).box(w * 0.17, 0.12, 0.06, '#C0302B', [a * w * 0.35, h * 0.53, -d * 0.486], undefined, 0.02);
                }
                k.box(w * 0.4, 0.09, 0.03, BLK, [0, h * 0.38, d * 0.497]).box(w * 0.62, 0.07, 0.03, BLK, [0, h * 0.24, d * 0.49]).box(0.48, 0.1, 0.012, WHITE, [0, h * 0.29, d * 0.504]).box(0.48, 0.1, 0.012, WHITE, [0, h * 0.42, -d * 0.503]).box(w * 0.7, 0.07, 0.04, BLK, [0, h * 0.24, -d * 0.49]);
                break;
            }
            case 'postel': {
                const two = w > 1.3, q = ['#7396B5', '#8AA58C', '#C98B6F', '#8C8FB0'][seed % 4], q2 = ['#9DB7CD', '#AEC3AF', '#DDB09A', '#AFB1CB'][seed % 4];
                for (const a of [-1, 1])
                    for (const e of [-1, 1])
                        k.box(0.06, 0.12, 0.06, W2, [a * (w / 2 - 0.07), 0.06, e * (d / 2 - 0.09)]);
                k.box(w, 0.16, d - 0.05, W1, [0, 0.19, 0.02]).box(w, h + 0.4, 0.06, W2, [0, (h + 0.4) / 2 + 0.05, -d / 2 + 0.03], undefined, 0.025).box(w - 0.08, 0.2, d - 0.16, '#FBFAF7', [0, 0.36, 0.03], undefined, 0.06).box(w - 0.01, 0.13, d * 0.6, q, [0, 0.435, d * 0.17], undefined, 0.055).box(w - 0.005, 0.135, 0.24, q2, [0, 0.44, -d * 0.115], undefined, 0.055);
                const n = two ? 2 : 1;
                for (let i = 0; i < n; i++)
                    k.box(Math.min(0.68, (w - 0.16) / n - 0.04), 0.13, 0.38, WHITE, [n > 1 ? (i - 0.5) * (w / 2) : 0, 0.52, -d / 2 + 0.31], [0.22, 0, 0], 0.055);
                break;
            }
            case 'pohovka': {
                const c = ['#5D7E9E', '#8C7A6B', '#6E8B7B'][seed % 3], c2 = ['#7696B4', '#A69384', '#86A393'][seed % 3], arm = Math.min(0.18, w * 0.12), iw = w - 2 * arm, n = Math.max(1, Math.round(iw / 0.75));
                for (const a of [-1, 1])
                    for (const e of [-1, 1])
                        k.cyl(0.022, 0.016, 0.12, W2, [a * (w / 2 - 0.09), 0.06, e * (d / 2 - 0.09)], undefined, 8);
                k.box(w - 0.02, 0.2, d - 0.04, c, [0, 0.21, 0], undefined, 0.035).box(w - 0.02, h - 0.16, 0.18, c, [0, (h - 0.16) / 2 + 0.14, -d / 2 + 0.1], undefined, 0.05);
                for (const s of [-1, 1])
                    k.box(arm, 0.44, d - 0.02, c, [s * (w / 2 - arm / 2), 0.36, 0], undefined, 0.05);
                for (let i = 0; i < n; i++) {
                    const x = -iw / 2 + (i + 0.5) * iw / n;
                    k.box(iw / n - 0.012, 0.15, d - 0.26, c2, [x, 0.375, 0.085], undefined, 0.045).box(iw / n - 0.02, 0.36, 0.15, c2, [x, 0.6, -d / 2 + 0.25], [-0.16, 0, 0], 0.055);
                }
                k.box(0.36, 0.34, 0.12, '#E08A5F', [-iw / 2 + 0.22, 0.6, -d / 2 + 0.37], [-0.3, 0.25, 0.12], 0.05);
                break;
            }
            case 'kuchyn': {
                const n = Math.max(2, Math.round(w / 0.6)), cw = w / n, ov = n > 2 ? n - 2 : n - 1, si = 0;
                const top = 0.9, front = '#E9E4DC';
                k.box(w - 0.02, 0.1, d - 0.08, DK, [0, 0.05, -0.03]).box(w, 0.76, d - 0.03, CREAM, [0, 0.48, -0.015]).box(w + 0.01, 0.04, d + 0.015, '#6E625C', [0, 0.88, 0.005]);
                for (let i = 0; i < n; i++) {
                    const x = -w / 2 + (i + 0.5) * cw;
                    if (i === ov)
                        k.box(cw - 0.014, 0.6, 0.024, BLK, [x, 0.5, d / 2 - 0.012]).box(cw - 0.12, 0.3, 0.01, '#4A5963', [x, 0.46, d / 2 + 0.003]).box(cw - 0.12, 0.018, 0.03, STEEL, [x, 0.69, d / 2 + 0.014]).box(0.1, 0.03, 0.008, '#8FE0B0', [x, 0.755, d / 2 + 0.002]);
                    else if ((i + n) % 2) {
                        for (const [y, hh] of [[0.24, 0.27], [0.52, 0.25], [0.74, 0.17]])
                            k.box(cw - 0.014, hh, 0.024, front, [x, y, d / 2 - 0.012]).box(cw * 0.42, 0.012, 0.022, ME, [x, y + hh / 2 - 0.035, d / 2 + 0.01]);
                    }
                    else
                        k.box(cw - 0.014, 0.72, 0.024, front, [x, 0.475, d / 2 - 0.012]).box(0.012, 0.16, 0.022, ME, [x + cw / 2 - 0.05, 0.72, d / 2 + 0.01]);
                }
                const sx = -w / 2 + (si + 0.5) * cw, ox = -w / 2 + (ov + 0.5) * cw;
                k.box(cw * 0.78, 0.012, d * 0.68, STEEL, [sx, top + 0.003, 0.02]).box(cw * 0.6, 0.012, d * 0.5, '#6F757C', [sx, top + 0.006, 0.03]);
                tap(k, sx, top, -d * 0.36, 1.35);
                k.box(cw * 0.92, 0.01, d * 0.8, '#1E1A19', [ox, top + 0.004, 0]);
                for (const a of [-1, 1])
                    for (const e of [-1, 1])
                        k.cyl(a * e > 0 ? 0.085 : 0.066, a * e > 0 ? 0.085 : 0.066, 0.005, '#5A5250', [ox + a * cw * 0.22, top + 0.011, e * d * 0.19], undefined, 16);
                if (h > 1.6) {
                    k.box(w, h - 0.7 - top, 0.015, '#DDE5E6', [0, (h - 0.7 + top) / 2, -d / 2 + 0.008]);
                    for (let i = 0; i < n; i++) {
                        const x = -w / 2 + (i + 0.5) * cw;
                        if (i === ov)
                            k.ext([[-d / 2 + 0.01, h - 0.62], [-d / 2 + 0.01, h - 0.42], [-d * 0.18, h - 0.5], [d * 0.12, h - 0.6], [d * 0.12, h - 0.63]], cw - 0.02, STEEL, x, 0.008).box(0.24, 0.44, 0.24, STEEL, [x, h - 0.22, -d / 2 + 0.14]);
                        else
                            k.box(cw - 0.006, 0.68, d * 0.55, CREAM, [x, h - 0.34, -d * 0.225]).box(cw - 0.014, 0.67, 0.02, front, [x, h - 0.34, d * 0.055]).box(cw * 0.42, 0.012, 0.02, ME, [x, h - 0.64, d * 0.055 + 0.018]);
                    }
                }
                k.cyl(0.075, 0.07, 0.11, '#C0502F', [ox + cw * 0.2, top + 0.07, d * 0.18], undefined, 14).box(0.15, 0.014, 0.02, BLK, [ox + cw * 0.2 + 0.13, top + 0.1, d * 0.18]);
                break;
            }
            case 'lavice': {
                for (let i = 0; i < 4; i++)
                    k.box(w, 0.035, d / 4 - 0.02, W1, [0, h - 0.018, -d / 2 + (i + 0.5) * d / 4]);
                for (const s of [-1, 1])
                    k.box(0.05, h - 0.04, 0.05, DK, [s * (w / 2 - 0.2), (h - 0.04) / 2, d * 0.34]).box(0.05, h - 0.04, 0.05, DK, [s * (w / 2 - 0.2), (h - 0.04) / 2, -d * 0.34]).box(0.05, 0.04, d * 0.86, DK, [s * (w / 2 - 0.2), h - 0.055, 0]).box(0.05, 0.03, d * 0.7, DK, [s * (w / 2 - 0.2), 0.09, 0]);
                break;
            }
            case 'wc': {
                const r = w * 0.46, sz = (d - 0.2) / 2 / r;
                k.box(w * 0.94, h - 0.4, 0.17, WHITE, [0, (h - 0.4) / 2 + 0.4, -d / 2 + 0.09], undefined, 0.035).box(w * 0.98, 0.03, 0.19, WHITE, [0, h - 0.01, -d / 2 + 0.095], undefined, 0.012).cyl(0.026, 0.026, 0.012, STEEL, [0, h + 0.01, -d / 2 + 0.095]).lat([[r * 0.62, 0], [r * 0.6, 0.08], [r * 0.68, 0.2], [r * 0.95, 0.35], [r, 0.4], [r * 0.7, 0.4], [r * 0.5, 0.3], [0, 0.26]], WHITE, [0, 0, 0.09], 16, undefined, [1, 1, sz]).box(w * 0.5, 0.36, 0.2, WHITE, [0, 0.18, -d / 2 + 0.16]).tor(r * 0.83, r * 0.17, '#F1EFEC', [0, 0.412, 0.09], [H, 0, 0], undefined, 18).box(w * 0.86, d * 0.52, 0.022, '#F7F5F2', [0, 0.41 + d * 0.27, -d / 2 + 0.205], [-0.14, 0, 0], 0.01).cyl(r * 0.5, r * 0.5, 0.01, '#A9D4EC', [0, 0.305, 0.09], undefined, 14);
                break;
            }
            case 'umyvadlo': {
                const n = w > 0.75 ? 2 : 1;
                k.box(w * 0.94, h - 0.28, d * 0.86, CREAM, [0, (h - 0.28) / 2 + 0.14, -d * 0.05]).box(w * 0.86, 0.14, d * 0.7, DK, [0, 0.07, -d * 0.08]);
                for (let i = 0; i < n; i++)
                    k.box(w * 0.94 / n - 0.012, h - 0.31, 0.02, W1, [(i - (n - 1) / 2) * w * 0.94 / n, (h - 0.28) / 2 + 0.14, d * 0.38 + 0.004]).box(w * 0.3 / n, 0.012, 0.02, ME, [(i - (n - 1) / 2) * w * 0.94 / n, h - 0.2, d * 0.38 + 0.022]);
                k.box(w, 0.13, d, WHITE, [0, h - 0.07, 0], undefined, 0.03).box(w * 0.72, 0.012, d * 0.58, '#D5E6EE', [0, h - 0.002, d * 0.06], undefined, 0.005).cyl(0.018, 0.018, 0.01, STEEL, [0, h + 0.005, d * 0.06]);
                tap(k, 0, h - 0.005, -d * 0.36, 1);
                break;
            }
            case 'vana': {
                k.box(w, h - 0.03, d, WHITE, [0, (h - 0.03) / 2, 0], undefined, 0.05);
                for (const s of [-1, 1])
                    k.box(w, 0.06, 0.09, WHITE, [0, h - 0.01, s * (d / 2 - 0.045)], undefined, 0.025).box(0.09, 0.06, d - 0.1, WHITE, [s * (w / 2 - 0.045), h - 0.01, 0], undefined, 0.025);
                k.box(w - 0.18, 0.02, d - 0.18, '#A9D4EC', [0, h - 0.02, 0], undefined, 0.008).cyl(0.02, 0.02, 0.02, STEEL, [w / 2 - 0.05, h + 0.03, 0]).cyl(0.014, 0.014, 0.16, STEEL, [w / 2 - 0.05, h + 0.1, -0.06]).cyl(0.014, 0.014, 0.16, STEEL, [w / 2 - 0.05, h + 0.1, 0.06]).box(0.05, 0.035, 0.2, STEEL, [w / 2 - 0.05, h + 0.17, 0]).box(0.14, 0.022, 0.03, STEEL, [w / 2 - 0.12, h + 0.165, 0]).box(0.1, 0.05, 0.34, '#E08A5F', [-w / 2 + 0.05, h + 0.035, d * 0.12], undefined, 0.02);
                break;
            }
            case 'sprcha': {
                k.box(w, 0.07, d, WHITE, [0, 0.035, 0], undefined, 0.02).box(w - 0.12, 0.012, d - 0.12, '#E3E8EA', [0, 0.072, 0]).cyl(0.045, 0.045, 0.008, STEEL, [0, 0.082, 0], undefined, 14);
                for (const [x, z] of [[-1, 1], [1, 1], [1, -1]])
                    k.box(0.025, h - 0.07, 0.025, STEEL, [x * (w / 2 - 0.013), (h + 0.07) / 2, z * (d / 2 - 0.013)]);
                k.box(w, 0.025, 0.025, STEEL, [0, h - 0.012, d / 2 - 0.013]).box(0.025, 0.025, d, STEEL, [w / 2 - 0.013, h - 0.012, 0]);
                for (let i = 0; i < 4; i++)
                    k.box(0.006, h - 0.12, 0.006, '#BBDDEB', [-w / 2 + (i + 1) * w / 5, (h + 0.07) / 2, d / 2 - 0.013]).box(0.006, h - 0.12, 0.006, '#BBDDEB', [w / 2 - 0.013, (h + 0.07) / 2, -d / 2 + (i + 1) * d / 5]);
                k.box(0.02, 0.24, 0.035, DK, [-w * 0.1, h * 0.52, d / 2 + 0.01]).cyl(0.012, 0.012, 1, STEEL, [0, h * 0.52 + 0.25, -d / 2 + 0.04]).box(0.03, 0.02, 0.24, STEEL, [0, h - 0.24, -d / 2 + 0.15]).cyl(0.11, 0.09, 0.025, STEEL, [0, h - 0.26, -d / 2 + 0.27], undefined, 16).box(0.2, 0.04, 0.05, STEEL, [0, h * 0.52 - 0.24, -d / 2 + 0.05]);
                break;
            }
            case 'pracka': {
                const r = Math.min(w * 0.36, h * 0.27);
                k.box(w, h - 0.02, d - 0.02, WHITE, [0, h / 2, -0.01], undefined, 0.02).box(w - 0.03, h * 0.14, 0.016, '#E4E6EA', [0, h * 0.89, d / 2 - 0.018]).box(0.17, 0.05, 0.008, GLASS, [w * 0.18, h * 0.89, d / 2 - 0.008]).cyl(0.032, 0.036, 0.03, STEEL, [-w * 0.08, h * 0.89, d / 2 - 0.002], [H, 0, 0], 14).box(0.13, 0.06, 0.008, WHITE, [-w * 0.32, h * 0.89, d / 2 - 0.008]).tor(r * 0.9, 0.028, STEEL, [0, h * 0.45, d / 2 - 0.012], undefined, undefined, 22).lat([[r * 0.86, 0], [r * 0.6, 0.03], [0, 0.045]], GLASS, [0, h * 0.45, d / 2 - 0.02], 18, [H, 0, 0]).box(0.03, 0.09, 0.03, ME, [r * 0.92, h * 0.45, d / 2 + 0.012]).box(w - 0.04, 0.05, 0.01, '#D5D8DC', [0, 0.045, d / 2 - 0.018]);
                break;
            }
            case 'lednice': {
                const c = '#D3D7DC', s = h * 0.36;
                k.box(w, h - 0.04, d - 0.05, '#BFC4CA', [0, h / 2 + 0.02, -0.025], undefined, 0.015).box(w * 0.94, 0.05, d - 0.1, DK, [0, 0.025, -0.02]).box(w - 0.006, h - s - 0.055, 0.045, c, [0, s + (h - s) / 2 + 0.02, d / 2 - 0.025], undefined, 0.014).box(w - 0.006, s - 0.03, 0.045, c, [0, s / 2 + 0.025, d / 2 - 0.025], undefined, 0.014).box(0.022, 0.42, 0.032, '#6E757D', [w / 2 - 0.06, s + 0.3, d / 2 + 0.012]).box(0.022, 0.3, 0.032, '#6E757D', [w / 2 - 0.06, s - 0.22, d / 2 + 0.012]).box(0.1, 0.05, 0.006, '#4B5A66', [-w * 0.2, h * 0.86, d / 2 - 0.001]);
                break;
            }
            case 'kotel': {
                const y0 = Math.min(0.5, h * 0.3);
                k.box(w, h - y0, d - 0.02, WHITE, [0, (h + y0) / 2, -0.01], undefined, 0.03).box(w * 0.6, 0.1, 0.012, '#30444F', [0, y0 + (h - y0) * 0.22, d / 2 - 0.014]).box(w * 0.26, 0.05, 0.006, '#8FE0B0', [0, y0 + (h - y0) * 0.22, d / 2 - 0.006]).cyl(0.022, 0.022, 0.02, ME, [w * 0.24, y0 + (h - y0) * 0.22, d / 2], [H, 0, 0], 12).cyl(0.05, 0.05, 0.5, STEEL, [0, h + 0.2, -d * 0.12], undefined, 12);
                for (let i = 0; i < 4; i++)
                    k.cyl(0.014, 0.014, y0, i % 3 ? '#C98A5A' : STEEL, [(i - 1.5) * w * 0.2, y0 / 2, -d * 0.2], undefined, 7);
                k.cyl(0.13, 0.13, 0.09, RED, [w * 0.12, y0 * 0.45, -d * 0.16], [H, 0, 0], 14);
                break;
            }
            case 'televize': {
                const t = Math.min(0.5, h * 0.42), sw = Math.min(w * 0.88, 1.7), sh = Math.min(h - t - 0.09, sw * 0.57);
                k.box(w, t - 0.08, d, W1, [0, (t - 0.08) / 2 + 0.08, 0]).box(w - 0.1, 0.08, d - 0.08, DK, [0, 0.04, -0.01]);
                const n = Math.max(2, Math.round(w / 0.6));
                for (let i = 0; i < n; i++)
                    k.box(w / n - 0.014, t - 0.11, 0.018, '#D9B586', [-w / 2 + (i + 0.5) * w / n, (t - 0.08) / 2 + 0.08, d / 2 + 0.002]);
                k.box(sw * 0.4, 0.016, d * 0.5, BLK, [0, t + 0.008, 0]).box(0.06, 0.09, 0.03, BLK, [0, t + 0.045, 0]).box(sw, sh, 0.035, BLK, [0, t + 0.08 + sh / 2, 0]).box(sw - 0.035, sh - 0.035, 0.006, '#3E5F7A', [0, t + 0.08 + sh / 2, 0.019]);
                break;
            }
            case 'rostlina': {
                const r = Math.min(w, d) / 2, ph = h * 0.26, G = ['#3F8F52', '#56A868', '#347A45', '#6BB57A'];
                k.lat([[0, 0], [r * 0.45, 0], [r * 0.62, ph * 0.92], [r * 0.66, ph * 0.93], [r * 0.66, ph], [r * 0.56, ph], [r * 0.54, ph * 0.9], [0, ph * 0.9]], '#C4694A', [0, 0, 0], 14);
                const n = 14;
                for (let i = 0; i < n; i++) {
                    const a = i * 2.4 + seed, t = i / n, y = ph + (h - ph) * (0.18 + 0.62 * t), out = r * (0.72 - 0.42 * t), l = (h - ph) * (0.42 - 0.12 * t), tilt = 1.0 - 0.72 * t;
                    k.add(new T.SphereGeometry(0.5, 6, 4), G[i % 4], [Math.sin(a) * out * 0.75, y, Math.cos(a) * out * 0.75], [tilt * Math.cos(a), 0, -tilt * Math.sin(a)], [r * 0.42, l, r * 0.42]);
                }
                k.cyl(0.018, 0.028, h * 0.45, W2, [0, ph + h * 0.2, 0], undefined, 6);
                break;
            }
            default: k.box(w, h, d, '#CDBFA9', [0, h / 2, 0]).box(w + 0.015, 0.03, d + 0.015, '#A89F91', [0, h - 0.014, 0]).box(w * 0.36, 0.014, 0.012, DK, [0, h * 0.72, d / 2 + 0.005]);
        }
        return k.geo;
    }
    /** Dveřní křídlo se zárubní a klikou (šířka × výška), střed dole. */
    function door(w, h, color, kind) {
        const k = new Kit(), f = 0.06, out = kind === 'vychod', fire = kind === 'pozarni', fr = out ? '#E9EBEE' : LT;
        for (const s of [-1, 1])
            k.box(f, h, 0.17, fr, [s * (w / 2 - f / 2), h / 2, 0]);
        k.box(w, f, 0.17, fr, [0, h - f / 2, 0]);
        const two = w > 1.3, dark = '#' + new T.Color(color).multiplyScalar(0.72).getHexString();
        const leaf = (x, lw, hx) => {
            const lh = h - f - 0.012;
            k.box(lw - 0.012, lh, 0.045, color, [x, lh / 2 + 0.006, 0]);
            for (const s of [-1, 1]) {
                const z = s * 0.024, X = x + hx * (lw / 2 - 0.075);
                if (out)
                    k.box(lw * 0.5, h * 0.34, 0.008, '#CFE7F7', [x, h * 0.68, z]).box(lw * 0.78, 0.04, 0.035, STEEL, [x, 1.02, s * 0.06]).box(0.05, 0.09, 0.05, BLK, [x - lw * 0.36, 1.02, s * 0.045]).box(0.05, 0.09, 0.05, BLK, [x + lw * 0.36, 1.02, s * 0.045]);
                else if (fire)
                    k.box(lw * 0.24, h * 0.26, 0.008, '#CFE7F7', [x, h * 0.7, z]).box(0.13, 0.05, 0.006, WHITE, [x, h * 0.86, z]);
                else
                    for (const [y, ph] of [[h * 0.27, h * 0.3], [h * 0.7, h * 0.4]])
                        k.box(lw * 0.68, ph, 0.008, dark, [x, y, z]).box(lw * 0.68 - 0.05, ph - 0.05, 0.014, color, [x, y, z]);
                if (!out)
                    k.box(0.035, 0.16, 0.01, STEEL, [X, 1.02, s * 0.028]).cyl(0.01, 0.01, 0.045, STEEL, [X, 1.05, s * 0.05], [H, 0, 0], 8).box(0.12, 0.02, 0.018, STEEL, [X - hx * 0.05, 1.05, s * 0.07]);
            }
            if (fire)
                k.box(0.22, 0.05, 0.045, STEEL, [x - hx * lw * 0.2, h - f - 0.05, 0.045]);
        };
        if (two) {
            leaf(-(w - 2 * f) / 4, (w - 2 * f) / 2, 1);
            leaf((w - 2 * f) / 4, (w - 2 * f) / 2, -1);
        }
        else
            leaf(0, w - 2 * f, 1);
        return k.geo;
    }
    /** Rám okna s příčkami, parapetem a klikou; střed otvoru je v počátku. */
    function frame(w, h) { const k = new Kit(), n = Math.max(1, Math.round(w / 0.95)), c = WHITE; for (const s of [-1, 1])
        k.box(0.06, h, 0.09, c, [s * (w / 2 - 0.03), 0, 0]).box(w, 0.06, 0.09, c, [0, s * (h / 2 - 0.03), 0]); for (let i = 0; i < n; i++) {
        const x = -w / 2 + (i + 0.5) * w / n;
        if (i)
            k.box(0.07, h, 0.08, c, [-w / 2 + i * w / n, 0, 0]);
        if (w / n > 0.5 && h > 0.7)
            k.box(0.02, 0.11, 0.05, STEEL, [x + w / n / 2 - (i === n - 1 ? 0.045 : 0.0), 0, -0.06]);
    } k.box(w + 0.1, 0.03, 0.2, '#E9E4DD', [0, -h / 2 + 0.005, 0.12]).box(w + 0.1, 0.03, 0.2, '#E9E4DD', [0, -h / 2 + 0.005, -0.12]); return k.geo; }
    /** Sekční vrata; střed otvoru je v počátku. */
    function gate(w, h) { const k = new Kit(), n = Math.max(3, Math.round(h / 0.5)); for (const s of [-1, 1])
        k.box(0.07, h, 0.14, '#E9EBEE', [s * (w / 2 - 0.035), 0, 0]); k.box(w, 0.07, 0.14, '#E9EBEE', [0, h / 2 - 0.035, 0]); for (let i = 0; i < n; i++) {
        const y = -h / 2 + (i + 0.5) * (h - 0.07) / n;
        k.box(w - 0.14, (h - 0.07) / n - 0.012, 0.05, '#8A9097', [0, y, 0], undefined, 0.012);
        if (i === n - 2)
            for (let q = 0; q < 4; q++)
                for (const s of [-1, 1])
                    k.box((w - 0.4) / 5, (h - 0.07) / n * 0.45, 0.006, '#CFE7F7', [-w / 2 + (q + 0.5) * w / 4, y, s * 0.025]);
    } for (const s of [-1, 1])
        k.box(0.18, 0.03, 0.03, BLK, [0, -h / 2 + 0.32, s * 0.035]); return k.geo; }
    /** Schodišťové rameno: stupnice, podstupnice, schodnice a zábradlí. Nástup je u +Z. `up=false` = jen zábradlí kolem otvoru v nejvyšším podlaží. */
    function stairs(w, d, H0, up = true) {
        const k = new Kit();
        const rail = '#6E625C';
        if (!up) {
            for (const s of [-1, 1]) {
                k.box(0.045, 0.04, d + 0.04, W2, [s * w / 2, 0.98, 0]).box(0.025, 0.025, d, rail, [s * w / 2, 0.1, 0]);
                const n = Math.max(3, Math.round(d / 0.13));
                for (let i = 0; i <= n; i++)
                    k.add(new T.BoxGeometry(0.014, 0.88, 0.014), rail, [s * w / 2, 0.54, -d / 2 + d * i / n]);
            }
            k.box(w, 0.04, 0.045, W2, [0, 0.98, d / 2]).box(w, 0.025, 0.025, rail, [0, 0.1, d / 2]);
            const n = Math.max(3, Math.round(w / 0.13));
            for (let i = 1; i < n; i++)
                k.add(new T.BoxGeometry(0.014, 0.88, 0.014), rail, [-w / 2 + w * i / n, 0.54, d / 2]);
            return k.geo;
        }
        const n = Math.max(3, Math.round(H0 / 0.175)), t = d / n, r = H0 / n, a = Math.atan2(H0, d), L = Math.hypot(H0, d);
        for (let i = 0; i < n; i++) {
            const y = r * (i + 1), z = d / 2 - t * (i + 0.5);
            k.box(w - 0.05, 0.04, t + 0.03, W1, [0, y - 0.02, z + 0.012]).add(new T.BoxGeometry(w - 0.06, r - 0.03, 0.016), CREAM, [0, y - r / 2 - 0.02, z + t / 2 - 0.008]);
        }
        for (const s of [-1, 1]) {
            k.box(0.035, 0.26, L, CREAM, [s * (w / 2 - 0.018), H0 / 2 - 0.03, 0], [a, 0, 0]).box(0.04, 0.035, L - 0.1, W2, [s * (w / 2 - 0.02), H0 / 2 + 0.98, 0], [a, 0, 0]);
            for (let i = 0; i < n; i += 2)
                k.add(new T.BoxGeometry(0.016, 0.92, 0.016), rail, [s * (w / 2 - 0.02), r * (i + 0.5) + 0.5, d / 2 - t * (i + 0.5)]);
        }
        return k.geo;
    }
    /** Plamen (animuje se měřítkem) a hořící podklad. */
    const flame = () => { const k = new Kit(); const f = (r, h, c, x, z, s = 8) => k.lat([[0, 0], [r * 0.7, h * 0.04], [r, h * 0.2], [r * 0.72, h * 0.48], [r * 0.3, h * 0.78], [0, h]], c, [x, 0, z], s, [x * 0.3, 0, -z * 0.3]); f(0.42, 1.45, '#FF5A00', 0, 0, 10); f(0.27, 1.0, '#FFA31A', 0.16, 0.2); f(0.23, 0.85, '#FFD60A', -0.17, 0.22); f(0.23, 0.95, '#FF7A00', -0.12, -0.25); f(0.2, 0.75, '#FFB300', 0.24, -0.12); for (let i = 0; i < 4; i++)
        k.cyl(0.05, 0.055, 0.85, i % 2 ? '#5A3D26' : '#6B4A2F', [0, 0.05 + i * 0.02, 0], [0, i * 0.8, H], 7); return k.geo; };
    return { Kit, mat, parts, person, wheelchair: () => wheels(new Kit(true)).geo, furniture, door, frame, gate, stairs, flame, EQ, SHOULDER, HIP, pick };
}

return {createLowpoly:createLowpoly,SHIRTS:SHIRTS,PANTS:PANTS,HAIR:HAIR,SKIN:SKIN}; })();
var LOW=null, PP=null, HEAD=null;
var ITEQ={ks:'detektor',kt:'detektor',th:'eps',sp:'sprinkler',hp:'hasicak',hy:'hydrant',nl:'osvetleni',ot:'otk',si:'sirena'};
/* ================= 3D ================= */
var TH=null, OrbitControls, GLTFLoader, OBJLoader, STLLoader;
var V3={ok:false,loading:false,failed:false}, imp=null;
var dirLight,scene,camera,renderer,controls,modelG,impHolder,peopleG,fxG,agentsMesh,smokeMesh,fireMesh,fireLight,peopleKey='';
async function loadThree(){
  if(TH) return;
  if(!window.PyronThree) throw new Error('Knihovna Three.js není načtena.');
  var P=window.PyronThree; TH=P.TH; OrbitControls=P.OrbitControls; GLTFLoader=P.GLTFLoader; OBJLoader=P.OBJLoader; STLLoader=P.STLLoader; LOW=LOWLIB.createLowpoly(TH);
}
var initP=null;
function init3d(){ if(!initP) initP=init3dReal(); return initP; }
async function init3dReal(){
  V3.loading=true;
  var pane=$('pane3d'), msg=document.createElement('div'); msg.className='ps-empty'; msg.id='msg3d'; msg.textContent='Načítám 3D engine (Three.js)…'; pane.appendChild(msg);
  try{ await loadThree(); }catch(err){ V3.failed=true; V3.loading=false; msg.textContent='3D zobrazení se nepodařilo spustit (WebGL není dostupné?). 2D režim funguje dál.'; return; }
  msg.remove();
  renderer=new TH.WebGLRenderer({antialias:true}); renderer.localClippingEnabled=true; renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1)); pane.appendChild(renderer.domElement);
  renderer.domElement.style.cssText='position:absolute;inset:0;width:100%;height:100%';
  scene=new TH.Scene(); scene.background=new TH.Color(PAL.bg3d);
  camera=new TH.PerspectiveCamera(50,1,0.1,5000);
  controls=new OrbitControls(camera,renderer.domElement); controls.enableDamping=true; controls.maxPolarAngle=Math.PI/2-0.02;
  scene.add(new TH.HemisphereLight('#ffffff','#D9CCC2',1.9)); dirLight=new TH.DirectionalLight('#fff7ec',1.7); dirLight.castShadow=true; dirLight.shadow.mapSize.set(2048,2048); var sc0=dirLight.shadow.camera; sc0.left=-45; sc0.right=45; sc0.top=45; sc0.bottom=-45; sc0.near=1; sc0.far=200; dirLight.shadow.bias=-0.0005; dirLight.position.set(30,50,20); scene.add(dirLight,dirLight.target);
  renderer.shadowMap.enabled=true; renderer.shadowMap.autoUpdate=false; renderer.shadowMap.type=TH.PCFSoftShadowMap; renderer.toneMapping=TH.ACESFilmicToneMapping; renderer.toneMappingExposure=1.05;
  modelG=new TH.Group(); impHolder=new TH.Group(); peopleG=new TH.Group(); fxG=new TH.Group(); scene.add(modelG,impHolder,peopleG,fxG);
  var fgeo=LOW.flame(); fgeo.translate(0,-0.9,0); fireMesh=new TH.Mesh(fgeo,new TH.MeshBasicMaterial({vertexColors:true})); fireMesh.visible=false; fireLight=new TH.PointLight('#FB923C',30,12); fireMesh.add(fireLight); fireLight.position.y=1; fxG.add(fireMesh);
  new ResizeObserver(resize3d).observe(pane);
  raycaster=new TH.Raycaster(); ndc=new TH.Vector2(); setup3dPicking();
  V3.ok=true; V3.loading=false; resize3d(); dirty3d=true; fitCamera(false);
  if(imp) impHolder.add(imp.wrap);
}
function resize3d(){ if(!V3.ok) return; var p=$('pane3d'), w=p.clientWidth, h=p.clientHeight; if(!w||!h) return; renderer.setSize(w,h,false); camera.aspect=w/h; camera.updateProjectionMatrix(); }
function sceneBounds(){ var b=contentBounds(); if(imp){ b.x0=Math.min(b.x0,0); b.y0=Math.min(b.y0,0); b.x1=Math.max(b.x1,imp.W); b.y1=Math.max(b.y1,imp.D); } return b; }
function fitCamera(top){
  if(!V3.ok) return; var b=sceneBounds(), cx=(b.x0+b.x1)/2, cz=(b.y0+b.y1)/2, sz=Math.max(b.x1-b.x0,b.y1-b.y0,10), d=sz*0.8;
  controls.target.set(cx,0,cz); if(dirLight){ dirLight.target.position.set(cx,0,cz); dirLight.position.set(cx+30,50,cz+20); var se=dirLight.shadow.camera, sr=Math.max(8,sz*0.85); se.left=se.bottom=-sr; se.right=se.top=sr; se.updateProjectionMatrix(); renderer.shadowMap.needsUpdate=true; } if(top) camera.position.set(cx,d*1.15,cz+0.01); else camera.position.set(cx+d*0.42,d*1.05,cz+d*0.95); camera.near=0.1; camera.far=sz*20+100; camera.updateProjectionMatrix(); controls.update();
}
function disposeG(g){ while(g.children.length){ var c=g.children.pop(); if(c.geometry) c.geometry.dispose(); if(c.material&&c.material.dispose) c.material.dispose(); if(c.children&&c.children.length) disposeG(c); } }
function rebuild3d(){
  disposeG(modelG); var b=contentBounds(), W=b.x1-b.x0+10, D=b.y1-b.y0+10;
  var floor=new TH.Mesh(new TH.PlaneGeometry(W,D),new TH.MeshStandardMaterial({color:PAL.floor3})); floor.rotation.x=-Math.PI/2; floor.position.set((b.x0+b.x1)/2,-0.02,(b.y0+b.y1)/2); floor.receiveShadow=true; modelG.add(floor);
  M.rooms.forEach(function(r){ var m=new TH.Mesh(new TH.PlaneGeometry(r.w,r.h),new TH.MeshStandardMaterial({color:new TH.Color((RC[r.mat||'C']||RC.C).c).lerp(new TH.Color('#ffffff'),0.72)})); m.rotation.x=-Math.PI/2; m.position.set(r.x+r.w/2,0,r.y+r.h/2); modelG.add(m); });
  var wallMat=new TH.MeshStandardMaterial({color:PAL.wall3}), doorMat=new TH.MeshStandardMaterial({color:PAL.door3}), exitMat=new TH.MeshStandardMaterial({color:PAL.exit,emissive:PAL.exit,emissiveIntensity:0.5});
  function box(s,h,y,th,mat){ var l=len(s); if(l<0.01) return; var m=new TH.Mesh(new TH.BoxGeometry(l,h,th),mat); m.position.set((s.a[0]+s.b[0])/2,y,(s.a[1]+s.b[1])/2); m.rotation.y=-Math.atan2(s.b[1]-s.a[1],s.b[0]-s.a[0]); m.castShadow=true; m.receiveShadow=true; modelG.add(m); }
  M.groups.forEach(function(g,i){ var on=sel&&sel.type==='group'&&sel.i===i; var m=new TH.Mesh(new TH.PlaneGeometry(g.w,g.h),new TH.MeshBasicMaterial({color:PAL.sel,transparent:true,opacity:on?0.4:0.2,side:TH.DoubleSide,depthWrite:false})); m.rotation.x=-Math.PI/2; m.position.set(g.x+g.w/2,(g.z||0)+0.03,g.y+g.h/2); m.userData.noPick=true; modelG.add(m); });
  var wmc={}; function wmat(k){ k=k||'beton'; if(!wmc[k]) wmc[k]=new TH.MeshStandardMaterial({color:WMAT[k]||WMAT.beton,transparent:k==='sklo',opacity:k==='sklo'?0.45:1}); return wmc[k]; }
  function leaf(s,c,k){ var l=len(s); if(l<0.2) return; var m=new TH.Mesh(LOW.door(l,2.1,c,k),new TH.MeshLambertMaterial({vertexColors:true,emissive:k==='vychod'?'#0F5B25':'#000000',emissiveIntensity:.25})); m.position.set((s.a[0]+s.b[0])/2,0,(s.a[1]+s.b[1])/2); m.rotation.y=-Math.atan2(s.b[1]-s.a[1],s.b[0]-s.a[0]); m.castShadow=true; modelG.add(m); }
  (M.furn||[]).forEach(function(f,i){ var m=new TH.Mesh(LOW.furniture(f.fk||'jine',f.w,f.d,f.h||.75,i),new TH.MeshLambertMaterial({vertexColors:true})); m.position.set(f.x,0,f.y); m.rotation.y=-(f.rot||0)*Math.PI/180; m.castShadow=true; m.receiveShadow=true; m.userData.noPick=true; modelG.add(m); });
  M.walls.forEach(function(s){ box(s,3,1.5,0.2,wmat(s.mat)); });
  var fdMat=new TH.MeshStandardMaterial({color:'#A13730',emissive:'#A13730',emissiveIntensity:0.25});
  M.doors.forEach(function(s){ box(s,0.9,2.55,0.2,wallMat); leaf(s,s.fire?'#A13730':'#A8815A',s.fire?'pozarni':'dvere'); });
  M.exits.forEach(function(s){ box(s,0.9,2.55,0.2,wallMat); leaf(s,'#3B7D4A','vychod'); });
  M.items.forEach(function(it,i){ var d=IT[it.type]; if(!d) return; var on=sel&&sel.type==='item'&&sel.i===i, col=new TH.Color(d.c);
    var q=LOW.EQ[ITEQ[it.type]]||LOW.EQ.jine, z0=it.z||d.z, x=it.x, y=it.y, ry=0;
    if(q.mount==='wall'){ var best=1.2, ws=M.walls.concat(M.doors,M.exits); ws.forEach(function(s){ var ds=distSeg(it.x,it.y,s.a,s.b); if(ds<best){ best=ds; var l2=Math.pow(len(s),2)||1, u=Math.max(0,Math.min(1,((it.x-s.a[0])*(s.b[0]-s.a[0])+(it.y-s.a[1])*(s.b[1]-s.a[1]))/l2)), nx=s.a[0]+u*(s.b[0]-s.a[0]), ny=s.a[1]+u*(s.b[1]-s.a[1]), dx=it.x-nx, dy=it.y-ny, l=Math.hypot(dx,dy); if(l<0.02){ dx=-(s.b[1]-s.a[1]); dy=s.b[0]-s.a[0]; l=Math.hypot(dx,dy)||1; } x=nx+dx/l*0.11; y=ny+dy/l*0.11; ry=Math.atan2(dx,dy); } }); }
    var m=new TH.Mesh(q.build(),new TH.MeshLambertMaterial({vertexColors:true,emissive:on?col:new TH.Color('#000000'),emissiveIntensity:on?0.45:0})); m.scale.setScalar(on?1.7:1.35); m.rotation.y=ry; m.castShadow=true;
    m.position.set(x,q.mount==='ceil'?Math.max(z0,2.7)+0.12:z0,y); m.userData.noPick=true; modelG.add(m); });
  dirty3d=false;
}
function buildPeople(list){
  if(PP){ PP.all.forEach(function(m){ peopleG.remove(m); m.geometry.dispose(); m.material.dispose(); m.dispose(); }); PP=null; } agentsMesh=null; HEAD=null; if(!list.length) return;
  var P=LOW.parts(list.length>60), n=list.length, all=[], C=new TH.Color(), wn=list.filter(Boolean).length;
  function im(g,count){ var m=new TH.InstancedMesh(g,new TH.MeshLambertMaterial({color:'#ffffff',vertexColors:true}),Math.max(1,count)); m.castShadow=true; m.frustumCulled=false; m.count=count; peopleG.add(m); all.push(m); return m; }
  PP={all:all,lim:list,torso:im(P.torso,n),head:im(P.head,n),hair:im(P.hair,n),arm:im(P.arm,2*n),hand:im(P.hand,2*n),leg:im(P.leg,2*n),shoe:im(P.shoe,2*n),chair:null};
  if(wn){ PP.chair=im(LOW.wheelchair(),wn); }
  HEAD=new Float32Array(n); var L=LOWLIB; function col(m,i,c){ C.set(c); m.setColorAt(i,C); }
  list.forEach(function(lim,i){ HEAD[i]=((i*2.399)%6.283); var sh=lim?PAL.lim:L.SHIRTS[(i*7+3)%L.SHIRTS.length], pa=L.PANTS[(i*3+1)%L.PANTS.length], sk=L.SKIN[(i*5+2)%L.SKIN.length], ha=L.HAIR[(i*11+1)%L.HAIR.length]; col(PP.torso,i,sh); col(PP.head,i,sk); col(PP.hair,i,ha); for(var k=0;k<2;k++){ col(PP.arm,2*i+k,sh); col(PP.hand,2*i+k,sk); col(PP.leg,2*i+k,pa); col(PP.shoe,2*i+k,'#2E1C1D'); } });
  all.forEach(function(m){ if(m.instanceColor) m.instanceColor.needsUpdate=true; }); agentsMesh=PP.torso;
}
/* Umístí všechny postavy: at(i) vrací [x,y,z,dx,dy] nebo null, když osoba už budovu opustila. */
function placePeople(at,t){
  if(!PP) return; var B=new TH.Matrix4(), M4=new TH.Matrix4(), T4=new TH.Matrix4(), e=new TH.Euler(), q=new TH.Quaternion(), one=new TH.Vector3(1,1,1), v=new TH.Vector3(), Z=new TH.Matrix4().makeScale(0,0,0), n=PP.lim.length, w=0; Z.setPosition(0,-50,0);
  function local(x,y,z,rx,rz){ e.set(rx,0,rz||0); q.setFromEuler(e); v.set(x,y,z); T4.compose(v,q,one); return M4.multiplyMatrices(B,T4); }
  for (var i=0;i<n;i++){ var p=at(i), lim=PP.lim[i], k;
    if(!p){ [PP.torso,PP.head,PP.hair].forEach(function(m){ m.setMatrixAt(i,Z); }); for(k=0;k<2;k++) [PP.arm,PP.hand,PP.leg,PP.shoe].forEach(function(m){ m.setMatrixAt(2*i+k,Z); }); if(lim) PP.chair.setMatrixAt(w++,Z); continue; }
    var sp=Math.hypot(p[3],p[4]), mv=sp>0.01; if(mv){ var want=Math.atan2(p[3],p[4]), df=Math.atan2(Math.sin(want-HEAD[i]),Math.cos(want-HEAD[i])); HEAD[i]+=df*0.35; }
    e.set(0,HEAD[i],0); q.setFromEuler(e); v.set(p[0],p[2],p[1]); B.compose(v,q,one); var sw=mv&&!lim?Math.sin(t*5.5+i*1.7)*0.55:0, dy=lim?-0.42:0, bz=lim?-0.08:0;
    local(0,dy,bz,0); PP.torso.setMatrixAt(i,M4); PP.head.setMatrixAt(i,M4); PP.hair.setMatrixAt(i,M4); if(lim){ local(0,0,0,0); PP.chair.setMatrixAt(w++,M4); }
    for(k=0;k<2;k++){ var s=k?1:-1, ph=k?sw:-sw; local(LOW.SHOULDER[0]*s,LOW.SHOULDER[1]+dy,bz,lim?-0.75:-ph*0.8,s*0.06); PP.arm.setMatrixAt(2*i+k,M4); PP.hand.setMatrixAt(2*i+k,M4); local(LOW.HIP[0]*s,LOW.HIP[1]+(lim?-0.36:0),0,lim?-1.35:ph,0); PP.leg.setMatrixAt(2*i+k,M4); PP.shoe.setMatrixAt(2*i+k,M4); } }
  PP.all.forEach(function(m){ m.instanceMatrix.needsUpdate=true; });
}
function buildSmoke(){
  if(smokeMesh){ fxG.remove(smokeMesh); smokeMesh.geometry.dispose(); smokeMesh.material.dispose(); smokeMesh.dispose(); smokeMesh=null; }
  if(!S||!S.smokeCells||!S.smokeCells.length) return;
  var K=S.smokeCells.length; smokeMesh=new TH.InstancedMesh(new TH.BoxGeometry(RES,1.0,RES),new TH.MeshBasicMaterial({color:PAL.smoke,transparent:true,opacity:0.32,depthWrite:false}),K);
  var m=new TH.Matrix4(), g=S.g; for (var i=0;i<K;i++){ var c=S.smokeCells[i]; m.setPosition(g.x0+((c%g.W)+.5)*RES,2.45,g.y0+(((c/g.W)|0)+.5)*RES); smokeMesh.setMatrixAt(i,m); }
  smokeMesh.count=0; smokeMesh.frustumCulled=false; fxG.add(smokeMesh);
}

/* ================= PATRA ================= */
var FK=['walls','doors','exits','groups','rooms','items','furn','fire'];
function fbase(){ return (M.fl.cur-1)*M.fl.storey; }
function snapFloor(){ var d={}; FK.forEach(function(k){ d[k]=M[k]; }); M.fl.data[M.fl.cur]=d; }
function floorEmpty(){ return !M.walls.length&&!M.doors.length&&!M.exits.length&&!M.groups.length&&!M.rooms.length&&!M.items.length&&!M.fire; }
function switchFloor(n){
  if(n===M.fl.cur||n<1||n>M.fl.n) return;
  if(mode!=='edit'){ toast('Patro lze měnit v kroku „Model a scénář“.'); return; }
  snapFloor(); var d=M.fl.data[n]||{walls:[],doors:[],exits:[],groups:[],rooms:[],items:[],fire:null};
  FK.forEach(function(k){ M[k]=d[k]===undefined?(k==='fire'?null:[]):d[k]; }); M.fl.cur=n; sel=null;
  if(imp) bakeUnder(); applyImpClip(); changed(); fitView(); if(V3.ok) fitCamera(false); renderFloorBar();
}
function addFloor(){ if(mode!=='edit'){ toast('Patro lze přidat v kroku „Model a scénář“.'); return; } snapFloor(); M.fl.n++; switchFloor(M.fl.n); }
function delFloor(){ if(M.fl.n<2||M.fl.cur!==M.fl.n){ toast('Smazat lze jen poslední patro.'); return; } if(!floorEmpty()){ toast('Patro obsahuje prvky. Nejdřív je odstraňte.'); return; } delete M.fl.data[M.fl.n]; M.fl.n--; var t=M.fl.n; M.fl.cur=t; var d=M.fl.data[t]||{}; FK.forEach(function(k){ M[k]=d[k]===undefined?(k==='fire'?null:[]):d[k]; }); sel=null; if(imp) bakeUnder(); applyImpClip(); changed(); fitView(); renderFloorBar(); }
function renderFloorBar(){
  var el=$('floorBar'); if(!el) return; var key=M.fl.n+':'+M.fl.cur; if(el.dataset.k===key&&el.children.length) return; el.dataset.k=key; var h='';
  for (var k=1;k<=M.fl.n;k++) h+='<button data-f="'+k+'" class="'+(k===M.fl.cur?'on':'')+'">'+k+'. NP</button>';
  el.innerHTML=h+'<button id="addFl" title="Přidat patro">+</button>'+(M.fl.n>1?'<button id="delFl" title="Smazat poslední prázdné patro">−</button>':'');
  el.querySelectorAll('[data-f]').forEach(function(b){ b.onclick=function(){ switchFloor(+b.dataset.f); }; });
  $('addFl').onclick=addFloor; if($('delFl')) $('delFl').onclick=delFloor;
}
function autoFloors(){ if(!imp) return; var n=Math.max(1,Math.round(imp.H/M.fl.storey)); if(n>M.fl.n){ snapFloor(); M.fl.n=n; } renderFloorBar(); }
function applyImpClip(){
  if(!imp||!TH||!V3.ok) return; var b=fbase(), top=b+M.fl.storey, pl=null;
  if(imp.view==='floor') pl=[new TH.Plane(new TH.Vector3(0,-1,0),top),new TH.Plane(new TH.Vector3(0,1,0),-b)];
  else if(imp.view!=='all') pl=[new TH.Plane(new TH.Vector3(0,-1,0),top)];
  imp.raw.traverse(function(o){ if(o.isMesh&&o.material){ [].concat(o.material).forEach(function(m){ m.clippingPlanes=pl; m.needsUpdate=true; }); } });
}
var callKey='', callEls=[];
function updCallouts(){
  var box=$('lab3d'); if(!box||!V3.ok) return; var list=[], fb0=fbase(), w=$('pane3d').clientWidth, h=$('pane3d').clientHeight;
  if(M.fire) list.push({v:[M.fire.x,(M.fire.z||0)+2.4,M.fire.y],t:M.fire.kind==='smoke'?'Zdroj kouře':'Zdroj požáru',s:(M.fire.surf==='ceiling'?'strop':M.fire.surf==='wall'?'stěna':'podlaha')+' · z '+(M.fire.z||0).toString().replace('.',','),c:'fire'});
  M.exits.forEach(function(e){ list.push({v:[(e.a[0]+e.b[0])/2,2.9,(e.a[1]+e.b[1])/2],t:e.name,s:'šířka '+len(e).toFixed(1).replace('.',',')+' m',c:''}); });
  M.items.forEach(function(it,i){ var tt=S&&S.itemT[i]; var act=S&&mode!=='edit'&&tt!=null&&isFinite(tt)&&tt<=simT, isel=sel&&sel.type==='item'&&sel.i===i; if(!(act||isel)||list.length>=10) return; list.push({v:[it.x,(it.z||2.7)+0.3,it.y],t:it.name,s:(S&&tt!=null&&isFinite(tt)&&mode!=='edit')?(tt<=simT?'aktivní od '+ms(tt):'aktivace '+ms(tt)):IT[it.type].n,c:(S&&mode!=='edit'&&tt!=null&&isFinite(tt)&&tt<=simT)?'fire':''}); });
  var key=list.map(function(l){ return l.t+'|'+l.s+'|'+l.c; }).join(';');
  if(key!==callKey){ callKey=key; box.innerHTML=''; callEls=list.map(function(l){ var d=document.createElement('div'); d.className='callout '+l.c; d.innerHTML='<b>'+esc(l.t)+'</b>'+esc(l.s); box.appendChild(d); return d; }); }
  var v=new TH.Vector3(); list.forEach(function(l,i){ v.set(l.v[0],l.v[1]+fb0,l.v[2]).project(camera); var el=callEls[i]; if(!el) return; if(v.z>1||Math.abs(v.x)>1.02||Math.abs(v.y)>1.02){ el.style.display='none'; return; } el.style.display=''; var ew=el.offsetWidth||120, px=Math.max(ew/2+8,Math.min(w-ew/2-8,(v.x+1)/2*w)); el.style.transform='translate('+Math.round(px)+'px,calc('+Math.round((1-v.y)/2*h)+'px - 100% - 26px))'; });
}
var dummy=null, g3=null, previewMesh=null, hoverMarker=null, raycaster=null, ndc=null;
function update3d(){
  if(dirty3d) rebuild3d();
  var simView=(mode!=='edit')&&S, key=simView?'S'+S.id:'E'+peopleVer;
  if(key!==peopleKey){ peopleKey=key; if(simView){ buildPeople(S.lims); buildSmoke(); } else { var l=[]; M.groups.forEach(function(g){ g.pts.forEach(function(p){ l.push(p.lim); }); }); buildPeople(l); if(smokeMesh){ fxG.remove(smokeMesh); smokeMesh=null; } } }
  var fb=fbase(); modelG.position.y=fb; peopleG.position.y=fb; fxG.position.y=fb;
  if(!dummy) dummy=new TH.Object3D();
  if(PP){
    if(simView){ var fa=frameAt(); placePeople(function(i){ var ax=fa.a[2*i], ay=fa.a[2*i+1]; if(ax!==ax) return null; var bx=fa.b[2*i], by=fa.b[2*i+1], dx=0, dy=0; if(bx===bx){ dx=bx-ax; dy=by-ay; ax+=dx*fa.k; ay+=dy*fa.k; } return [ax,ay,S.zs[i]||0,dx,dy]; },simT); }
    else { var flat=[]; M.groups.forEach(function(g){ g.pts.forEach(function(p){ flat.push([p.x,p.y,g.z||0,0,0]); }); }); placePeople(function(i){ return flat[i]||null; },0); }
  }
  if(smokeMesh) smokeMesh.count=simView&&$('lSmoke').checked?smokeCount(simT):0;
  if(smokeMesh&&simView&&S.ventC.length){ var vk=ventedCount(simT); if(vk!==smokeMesh.userData.vk){ smokeMesh.userData.vk=vk; var sg=S.g; for (var vi=0;vi<S.ventC.length;vi++){ var vc=S.ventC[vi], on=S.tOff[vc]<=simT?0:1; dummy.position.set(sg.x0+((vc%sg.W)+.5)*RES,2.45,sg.y0+(((vc/sg.W)|0)+.5)*RES); dummy.scale.set(on,on,on); dummy.updateMatrix(); smokeMesh.setMatrixAt(S.ventIdx[vi],dummy.matrix); } smokeMesh.instanceMatrix.needsUpdate=true; } }
  if(PP){ var pv=!simView||$('lPeople').checked; PP.all.forEach(function(m){ m.visible=pv; }); }
  fireMesh.visible=!!M.fire; if(M.fire){ fireMesh.material.color.set(M.fire.kind==='smoke'?'#8B98A3':'#ffffff'); fireLight.visible=M.fire.kind!=='smoke'; var ff=M.fire, tt=performance.now()/1000, sc=simView?Math.min(2,0.8+simT*0.01):1, nn=new TH.Vector3(ff.nx||0,ff.ny==null?1:ff.ny,ff.nz||0); if(nn.lengthSq()<1e-6) nn.set(0,1,0); nn.normalize();
    fireMesh.position.set(ff.x,ff.z||0,ff.y).addScaledVector(nn,0.9*sc); fireMesh.quaternion.setFromUnitVectors(new TH.Vector3(0,1,0),nn); fireMesh.scale.set(sc*(1+0.1*Math.sin(tt*11)),sc*(1+0.18*Math.sin(tt*7+1)),sc*(1+0.1*Math.cos(tt*9))); }
}


/* ---- umístění prvků přímo ve 3D ---- */
function pickRay(e){ var r=renderer.domElement.getBoundingClientRect(); ndc.set(((e.clientX-r.left)/r.width)*2-1,-((e.clientY-r.top)/r.height)*2+1); raycaster.setFromCamera(ndc,camera); }
function pickSurface(e){
  pickRay(e); var objs=modelG.children.filter(function(o){ return !o.userData.noPick; }); if(imp&&imp.show) objs.push(imp.wrap);
  var hits=raycaster.intersectObjects(objs,true);
  for (var i=0;i<hits.length;i++){ var h=hits[i], n=h.face?h.face.normal.clone().transformDirection(h.object.matrixWorld).normalize():new TH.Vector3(0,1,0); if(n.dot(raycaster.ray.direction)>0) n.negate(); return {p:h.point,n:n}; }
  return null;
}
function planePoint(e,z){ pickRay(e); var out=new TH.Vector3(); return raycaster.ray.intersectPlane(new TH.Plane(new TH.Vector3(0,1,0),-z),out)?out:null; }
function r2(v){ return Math.round(v*100)/100; }
function cancel3d(){ g3=null; if(previewMesh) previewMesh.visible=false; }
function setup3dPicking(){
  var dom=renderer.domElement, down=null;
  previewMesh=new TH.Mesh(new TH.PlaneGeometry(1,1),new TH.MeshBasicMaterial({color:PAL.sel,transparent:true,opacity:0.35,side:TH.DoubleSide,depthWrite:false})); previewMesh.rotation.x=-Math.PI/2; previewMesh.visible=false; fxG.add(previewMesh);
  hoverMarker=new TH.Mesh(new TH.SphereGeometry(0.18,12,12),new TH.MeshBasicMaterial({color:PAL.fire})); hoverMarker.visible=false; fxG.add(hoverMarker);
  dom.addEventListener('pointerdown',function(e){ down=[e.clientX,e.clientY]; });
  dom.addEventListener('pointerup',function(e){
    if(!down) return; var moved=Math.hypot(e.clientX-down[0],e.clientY-down[1])>4; down=null; if(moved||e.button!==0||mode!=='edit') return;
    if(tool==='fire'||tool==='smoke'){
      var h=pickSurface(e); if(!h){ toast('Klikněte na plochu modelu.'); return; } var n=h.n, surf=n.y>0.7?'floor':(n.y<-0.7?'ceiling':'wall');
      M.fire={x:r2(h.p.x),y:r2(h.p.z),z:r2(h.p.y-fbase()),nx:n.x,ny:n.y,nz:n.z,surf:surf,kind:tool==='smoke'?'smoke':'fire'}; sel={type:'fire'}; changed(); renderProps();
      toast('Zdroj požáru umístěn na '+(surf==='floor'?'podlahu':surf==='ceiling'?'strop':'stěnu')+' ve výšce '+r2(h.p.y).toString().replace('.',',')+' m.',3500);
    } else if(IT[tool]){ var hi=pickSurface(e); if(!hi){ toast('Klikněte na plochu modelu.'); return; } var d0=IT[tool], py=hi.p.y-fbase(), zz=hi.n.y<-0.7?py-0.05:(hi.n.y>0.7?py+d0.z:py);
      M.items.push({id:uid++,type:tool,x:r2(hi.p.x),y:r2(hi.p.z),z:r2(zz),name:d0.n+' '+(M.items.length+1),cov:d0.cov}); sel={type:'item',i:M.items.length-1}; changed(); renderProps();
    } else if(tool==='group'){
      if(!g3){ var f=pickSurface(e); if(!f||f.n.y<0.7){ toast('Plochu s osobami umístěte na vodorovnou plochu (podlahu).'); return; } g3={z:r2(f.p.y),a:[snap(f.p.x),snap(f.p.z)],b:null}; toast('Klikněte na protější roh plochy. Esc = zrušit.',4000); }
      else { var q=planePoint(e,g3.z); if(q){ var b=[snap(q.x),snap(q.z)], a=g3.a, x=Math.min(a[0],b[0]), y=Math.min(a[1],b[1]), w=Math.abs(b[0]-a[0]), hh=Math.abs(b[1]-a[1]);
        if(w>=0.5&&hh>=0.5){ var gr=newGroup(x,y,w,hh,Math.max(1,Math.round(w*hh*0.4)),60); gr.z=g3.z; M.groups.push(gr); sel={type:'group',i:M.groups.length-1}; changed(); renderProps(); }
        else toast('Plocha je příliš malá.'); cancel3d(); } }
    }
  });
  dom.addEventListener('pointermove',function(e){
    if(mode!=='edit') return;
    if(tool==='group'&&g3){ var q=planePoint(e,g3.z); if(q){ var b=[snap(q.x),snap(q.z)], a=g3.a, w=Math.abs(b[0]-a[0])||0.01, hh=Math.abs(b[1]-a[1])||0.01; previewMesh.visible=true; previewMesh.scale.set(w,hh,1); previewMesh.position.set(Math.min(a[0],b[0])+w/2,g3.z+0.05,Math.min(a[1],b[1])+hh/2); } }
    else if(tool==='fire'||tool==='smoke'||IT[tool]){ var h=pickSurface(e); hoverMarker.visible=!!h; if(h) hoverMarker.position.copy(h.p); }
    else hoverMarker.visible=false;
  });
}

/* ---- import 3D modelu ---- */
async function importFile(file){
  var ext=file.name.split('.').pop().toLowerCase();
  if(ext==='ifc'){ toast('Soubory IFC prohlížeč přímo nenačte. Exportujte je z BIM programu do formátu GLB (nebo OBJ) a naimportujte znovu.',8000); return; }
  if(['glb','gltf','obj','stl'].indexOf(ext)<0){ toast('Nepodporovaný formát. Použijte GLB, GLTF, OBJ nebo STL.'); return; }
  toast('Načítám model…',30000);
  try{
    await loadThree(); var obj;
    if(ext==='glb'||ext==='gltf'){ var buf=await file.arrayBuffer(); var gl=await new Promise(function(res,rej){ new GLTFLoader().parse(buf,'',res,rej); }); obj=gl.scene; }
    else if(ext==='obj'){ obj=new OBJLoader().parse(await file.text()); }
    else { var geo=new STLLoader().parse(await file.arrayBuffer()); obj=new TH.Mesh(geo,new TH.MeshStandardMaterial({color:'#9AA4B2'})); }
    obj.traverse(function(o){ if(o.isMesh){ if(Array.isArray(o.material)) o.material=o.material.map(function(m){return m.clone();}); else if(o.material) o.material=o.material.clone(); if(o.material&&!Array.isArray(o.material)) o.material.side=TH.DoubleSide; } });
    var raw=new TH.Box3().setFromObject(obj), size=raw.getSize(new TH.Vector3()), mx=Math.max(size.x,size.y,size.z);
    if(!isFinite(mx)||mx<=0){ toast('Model neobsahuje žádnou geometrii.'); return; }
    if(imp){ impHolder&&disposeG(impHolder); }
    imp={name:file.name,raw:obj,wrap:new TH.Group(),unit:mx>2000?0.001:(mx>200?0.01:1),zUp:false,cut:1.2,view:'upto',alpha:0.5,show:true,W:0,D:0,H:0};
    imp.wrap.add(obj);
    if(M.demo){ var nm=emptyModel(); nm.name=file.name.replace(/\.[^.]+$/,''); nm.sub='importovaný 3D model'; M=nm; sel=null; }
    else { M.sub='importovaný 3D model'; }
    await init3d(); if(!V3.ok){ toast('3D engine se nepodařilo načíst (WebGL).'); return; }
    impHolder.add(imp.wrap); applyImp(); setView(viewMode==='2d'&&!((SIMROOT.clientWidth<=820))?'split':viewMode);
    toast('Model načten. Ve 2D nad podkladem nakreslete zdi, dveře a východy.',7000);
  }catch(err){ console.error(err); toast('Import se nezdařil: '+(err&&err.message?err.message:err)+'. U GLTF s externími soubory použijte GLB.',9000); }
}
function applyImp(){
  if(!imp||!TH) return; var w=imp.wrap, o=imp.raw;
  w.position.set(0,0,0); w.scale.setScalar(imp.unit); w.rotation.set(imp.zUp?-Math.PI/2:0,0,0); w.updateMatrixWorld(true);
  var b=new TH.Box3().setFromObject(w); w.position.set(-b.min.x,-b.min.y,-b.min.z); w.updateMatrixWorld(true);
  var s=new TH.Box3().setFromObject(w).getSize(new TH.Vector3()); imp.W=s.x; imp.D=s.z; imp.H=s.y;
  autoFloors(); applyImpAlpha(); applyImpClip(); bakeUnder(); dirty3d=true; peopleVer++; updateStatus(); renderImpBox(); fitView(); fitCamera(false);
}
function applyImpAlpha(){ if(!imp) return; imp.wrap.visible=imp.show; imp.raw.traverse(function(o){ if(o.isMesh&&o.material){ [].concat(o.material).forEach(function(m){ m.transparent=imp.alpha<0.98; m.opacity=imp.alpha; m.depthWrite=imp.alpha>=0.98; m.needsUpdate=true; }); } }); }
function bakeUnder(){
  if(!imp||!TH) return;
  var ppm=Math.min(40,2048/Math.max(imp.W,imp.D,1)), cw=Math.max(16,Math.round(imp.W*ppm)), ch=Math.max(16,Math.round(imp.D*ppm));
  try{
    var r=new TH.WebGLRenderer({antialias:true,stencil:true,preserveDrawingBuffer:true}); r.setSize(cw,ch,false); r.setPixelRatio(1); r.localClippingEnabled=true; r.setClearColor('#ffffff',1);
    var sc=new TH.Scene(), cam=new TH.OrthographicCamera(-imp.W/2,imp.W/2,imp.D/2,-imp.D/2,0.1,imp.H*4+200);
    cam.position.set(imp.W/2,imp.H*2+100,imp.D/2); cam.up.set(0,0,-1); cam.lookAt(imp.W/2,0,imp.D/2);
    var fb=fbase(), pl=[new TH.Plane(new TH.Vector3(0,-1,0),fb+imp.cut),new TH.Plane(new TH.Vector3(0,1,0),-fb+0.05)];
    var fm=new TH.MeshBasicMaterial({color:'#F2F3F5',side:TH.FrontSide,clippingPlanes:pl,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1}), bm=new TH.MeshBasicMaterial({color:'#2B2B2E',side:TH.BackSide,clippingPlanes:pl}), lm=new TH.LineBasicMaterial({color:'#2E1C1D',clippingPlanes:pl});
    var cl=imp.wrap.clone(true); cl.visible=true; var ms=[]; cl.traverse(function(o){ if(o.isMesh) ms.push(o); });
    function sm(side,op){ return new TH.MeshBasicMaterial({side:side,depthWrite:false,depthTest:false,colorWrite:false,stencilWrite:true,stencilFunc:TH.AlwaysStencilFunc,stencilFail:op,stencilZFail:op,stencilZPass:op,clippingPlanes:pl}); }
    ms.forEach(function(o){ o.material=fm; var a=new TH.Mesh(o.geometry,sm(TH.BackSide,TH.IncrementWrapStencilOp)), c=new TH.Mesh(o.geometry,sm(TH.FrontSide,TH.DecrementWrapStencilOp)); a.renderOrder=1; c.renderOrder=1; o.add(a,c); o.add(new TH.LineSegments(new TH.EdgesGeometry(o.geometry,25),lm)); });   /* stencil: průřez řezaných těles se vyplní tmavě (zdi) */
    var cap=new TH.Mesh(new TH.PlaneGeometry(imp.W*4,imp.D*4),new TH.MeshBasicMaterial({color:'#2B2B2E',depthTest:false,stencilWrite:true,stencilRef:0,stencilFunc:TH.NotEqualStencilFunc,stencilFail:TH.ReplaceStencilOp,stencilZFail:TH.ReplaceStencilOp,stencilZPass:TH.ReplaceStencilOp})); cap.rotation.x=-Math.PI/2; cap.position.set(imp.W/2,fb+imp.cut,imp.D/2); cap.renderOrder=2; sc.add(cap);
    sc.add(cl); r.render(sc,cam);
    var cv=document.createElement('canvas'); cv.width=cw; cv.height=ch; cv.getContext('2d').drawImage(r.domElement,0,0); r.dispose();
    var old=M.under; M.under={canvas:cv,w:imp.W,d:imp.D,alpha:old?old.alpha:0.7,show:old?old.show:true};
  }catch(err){ console.error(err); toast('Podklad pro 2D se nepodařilo vykreslit (WebGL).'); }
  redraw=true;
}
function renderImpBox(){
  var el=$('impBox'); if(!el) return;
  if(!imp){ el.innerHTML='<div style="font-size:13px;color:var(--muted);line-height:1.5;margin-bottom:8px">Nahrajte GLB, GLTF, OBJ nebo STL. Model se zobrazí ve 3D a jeho řez ve výšce 1,2 m se použije jako podklad pro kreslení ve 2D.</div><label class="ps-btn sm" for="fileIn" style="cursor:pointer;display:inline-flex">Importovat 3D model…</label>'; return; }
  el.innerHTML='<div style="font-size:13px;font-weight:600;margin-bottom:4px">'+imp.name+'</div><div style="font-size:12px;color:var(--muted);margin-bottom:6px">'+imp.W.toFixed(1).replace('.',',')+' × '+imp.D.toFixed(1).replace('.',',')+' m · výška '+imp.H.toFixed(1).replace('.',',')+' m</div>'+
    F('Jednotky modelu','<select id="iu"><option value="1"'+(imp.unit===1?' selected':'')+'>metry</option><option value="0.01"'+(imp.unit===0.01?' selected':'')+'>centimetry</option><option value="0.001"'+(imp.unit===0.001?' selected':'')+'>milimetry</option><option value="0.0254"'+(imp.unit===0.0254?' selected':'')+'>palce</option></select>')+
    F('Osa Z míří nahoru','<input type="checkbox" id="iz"'+(imp.zUp?' checked':'')+'>')+
    F('Výška podlaží (m)','<input type="number" id="ist" min="2.2" max="6" step="0.1" value="'+M.fl.storey+'">')+F('Výška řezu nad podlahou (m)','<input type="number" id="ic" min="0.2" max="'+M.fl.storey.toFixed(1)+'" step="0.1" value="'+imp.cut+'">')+F('Model ve 3D','<select id="iv"><option value="upto"'+(imp.view==='upto'?' selected':'')+'>do aktuálního patra</option><option value="floor"'+(imp.view==='floor'?' selected':'')+'>jen aktuální patro</option><option value="all"'+(imp.view==='all'?' selected':'')+'>celá budova</option></select>')+'<div class="note">Model je rozdělen na patra podle výšky podlaží. Půdorys, osoby, požár a bezpečnostní prvky se zadávají pro aktuální patro ('+M.fl.cur+'. NP).</div>'+
    F('Průhlednost modelu ve 3D','<input type="range" id="ia" min="0.1" max="1" step="0.05" value="'+imp.alpha+'">')+
    F('Podklad ve 2D (průsvitnost)','<input type="range" id="iua" min="0.1" max="1" step="0.05" value="'+(M.under?M.under.alpha:0.7)+'">')+
    F('Zobrazit model ve 3D','<input type="checkbox" id="is"'+(imp.show?' checked':'')+'>')+
    '<div style="display:flex;gap:8px;margin-top:6px"><button class="ps-btn sm" id="ibake">Obnovit podklad</button><button class="ps-btn sm" id="irem">Odstranit model</button></div>';
  enhanceNums(el);
  $('iu').onchange=function(){ imp.unit=+this.value; applyImp(); };
  $('iz').onchange=function(){ imp.zUp=this.checked; applyImp(); };
  $('ic').oninput=function(){ imp.cut=+this.value||1.2; clearTimeout(imp.t); imp.t=setTimeout(bakeUnder,150); };
  $('ist').oninput=function(){ var v=+this.value; if(!(v>=2.2)) return; M.fl.storey=v; autoFloors(); applyImpClip(); clearTimeout(imp.t); imp.t=setTimeout(function(){ bakeUnder(); dirty3d=true; },150); };
  $('iv').onchange=function(){ imp.view=this.value; applyImpClip(); };
  $('ia').oninput=function(){ imp.alpha=+this.value; applyImpAlpha(); };
  $('iua').oninput=function(){ if(M.under){ M.under.alpha=+this.value; redraw=true; } };
  $('is').onchange=function(){ imp.show=this.checked; applyImpAlpha(); };
  $('ibake').onclick=bakeUnder;
  $('irem').onclick=function(){ if(V3.ok){ disposeG(impHolder); } imp=null; M.under=null; dirty3d=true; updateStatus(); renderImpBox(); redraw=true; };
}

/* ================= VÝSLEDKY ================= */
function renderResults(){
  var el=$('res');
  if(!S){ el.innerHTML='<div class="ps-empty">Zatím nejsou k dispozici žádné výsledky.<br><br><button class="ps-btn teal" id="goRun">Spustit simulaci</button></div>'; $('goRun').onclick=startRun; return; }
  var p=M.p, T=S.T, m=p.aset-T, ok=m>=60&&S.trapped===0;
  var wk=0; S.stats.forEach(function(s,i){ if(s.maxQ>S.stats[wk].maxQ) wk=i; });
  var axis=Math.max(p.aset*1.1,T+60), nb=Math.ceil(axis/30), bins=new Array(nb).fill(0); S.departs.forEach(function(d){ bins[Math.min(nb-1,Math.floor(d/30))]++; });
  var mx=Math.max.apply(null,bins.concat([1]));
  var rows=M.exits.map(function(e,i){ var s=S.stats[i], bad=s.maxQ>8; return '<tr><td><b>'+e.name+'</b></td><td>'+len(e).toFixed(1).replace('.',',')+' m</td><td>'+s.n+'</td><td>'+ms(s.maxQ)+'</td><td><span class="chip '+(bad?'no':'ok')+'">'+(bad?'Úzké místo':'Bez fronty')+'</span></td></tr>'; }).join('');
  var recs=[]; M.exits.forEach(function(e,i){ if(S.stats[i].maxQ>8) recs.push('Zvětšit šířku východu „'+e.name+'“ (nyní '+len(e).toFixed(1).replace('.',',')+' m) nebo přidat další východ. Největší fronta je '+ms(S.stats[i].maxQ)+'.'); });
  if(S.trapped) recs.push('Počet osob bez únikové cesty: '+S.trapped+'. Zkontrolujte, zda jsou prostory propojeny dveřmi a vedou k východu.');
  if(p.aset!=null&&m<0) recs.push('Evakuace trvá déle než zadaný čas ASET.');
  if(!recs.length) recs.push('Model nenašel fronty ani osoby bez únikové cesty. Neznamená to, že návrh splňuje předpisy.');
  el.innerHTML='<div class="rhead" style="display:flex;align-items:center;gap:16px"><div><h1 style="margin:0;font-size:26px;font-weight:800">'+M.name+' · výsledky simulace</h1><div style="font-size:13px;color:var(--muted);margin-top:4px">'+S.n+' osob · mřížka 0,25 m · zjednodušený model, nenahrazuje certifikovaný software</div></div><div class="grow"></div><button class="ps-btn pri" id="prBtn">Vytvořit PDF report</button></div>'+
   '<div class="disclaimer"><b>Orientační výpočet.</b> Zjednodušený model (mřížka 0,25 m, jednopodlažní). Výsledek nedokládá splnění požadavků předpisů a nenahrazuje odborné posouzení ani validovaný výpočetní software. Kritický čas ASET je vstup uživatele, nikoli výsledek výpočtu.</div>'+
   '<div class="kpis"><div class="ps-card"><small>Čas evakuace (RSET)</small><b>'+ms(T)+'</b><small>poslední osoba venku</small></div><div class="ps-card"><small>Čas ASET (vstup)</small><b>'+(p.aset==null?'nezadáno':ms(p.aset))+'</b><small>zadává zpracovatel</small></div><div class="ps-card"><small>Rozdíl ASET − RSET</small><b>'+(p.aset==null?'—':(m<0?'−':'+')+ms(Math.abs(m)))+'</b><small>není posouzením bezpečnosti</small></div><div class="ps-card"><small>Nejdelší fronta u východu</small><b style="color:var(--crit)">'+ms(S.stats[wk].maxQ)+'</b><small>'+M.exits[wk].name+'</small></div></div>'+
   '<div class="cols"><div class="box" style="flex:1.6"><div style="display:flex;justify-content:space-between"><b>Počet osob opouštějících podlaží v čase</b><span style="font-size:12px;color:var(--muted)">po 30 s</span></div><div class="ps-chart"><div class="ps-bars">'+bins.map(function(n){return '<i style="height:'+(n?Math.max(3,n/mx*100):1)+'%" title="'+n+' osob"></i>';}).join('')+'</div><div class="mark" style="left:'+(T/axis*100)+'%"><em>RSET '+ms(T)+'</em></div>'+(p.aset==null?'':'<div class="mark aset" style="left:'+Math.min(99,p.aset/axis*100)+'%"><em>ASET '+ms(p.aset)+'</em></div>')+'<div class="axis">'+[0,.25,.5,.75,1].map(function(f){return '<span>'+ms(axis*f)+'</span>';}).join('')+'</div></div></div>'+
   '<div style="flex:1;display:flex;flex-direction:column;gap:16px"><div class="box"><b style="display:block;margin-bottom:8px">Využití únikových cest</b><table><thead><tr><th scope="col">Cesta</th><th scope="col">Šířka</th><th scope="col">Osob</th><th scope="col">Max. fronta</th><th scope="col">Stav</th></tr></thead><tbody>'+rows+'</tbody></table></div><div class="box" style="flex:1"><b>Doporučení</b>'+recs.map(function(r){return '<p style="font-size:13px;line-height:1.5;margin:8px 0">'+r+'</p>';}).join('')+'</div></div></div>';
  var cntT={}; M.items.forEach(function(it){ cntT[it.type]=(cntT[it.type]||0)+1; });
  var itemTxt=Object.keys(IT).filter(function(k){ return cntT[k]; }).map(function(k){ return IT[k].n+': '+cntT[k]; }).join(' · ')||'žádné';
  var cl={}; M.rooms.forEach(function(r){ var k=r.mat||'C'; cl[k]=(cl[k]||0)+1; });
  var clTxt=Object.keys(cl).map(function(k){ return k+' ×'+cl[k]; }).join(', ')||'místnosti nezadány';
  var nl=0, ni=0; S.lims.forEach(function(x){ if(x) ni++; else nl++; });
  var fdn=M.doors.filter(function(d){ return d.fire; }).length;
  var rowsA=[['Patro',M.fl.cur+'. NP z '+M.fl.n+' (simulace běží pro jedno patro, schodiště zadejte jako východ)'],['Vyhýbání požáru','okruh '+(M.p.fireR!=null?M.p.fireR:1.5).toString().replace('.',',')+' m, osoby jím neprocházejí, pokud existuje jiná cesta'],['Doba do poplachu',ms(S.tAlarm)+' · '+S.alarmSrc],['Detekce čidly',isFinite(S.tDet)?ms(S.tDet):'čidla kouře nezasáhla'],['Aktivace sprinkleru',isFinite(S.tS)?ms(S.tS):'neaktivován / nezadán'],['Bezpečnostní prvky',itemTxt],['Třídy reakce na oheň místností',clTxt],['Požárně odolné dveře',fdn+' ks (zadrží kouř)'],['Osoby normální / s omezenou mobilitou',nl+' / '+ni+' (rychlost invalidů ×'+M.p.handF.toString().replace('.',',')+')'],['Zakouřená plocha na konci',Math.round(smokeArea(S.tEnd))+' m²']];
  el.insertAdjacentHTML('beforeend','<div class="box"><b>Předpoklady a bezpečnostní prvky</b><table style="margin-top:8px"><tbody>'+rowsA.map(function(r){ return '<tr><td style="color:var(--muted);width:34%">'+r[0]+'</td><td>'+esc(r[1])+'</td></tr>'; }).join('')+'</tbody></table><p style="font-size:12px;color:var(--muted);margin:10px 0 0;line-height:1.5">Hasicí přístroje, hydranty, nouzové osvětlení a sirény se v modelu zobrazují, ale nemají vliv na výpočet. Koeficienty reakce na oheň, dosahů čidel a prodlev jsou parametry modelu, nikoli hodnoty z norem (doplnit z ověřeného zdroje). Výpočet je orientační.</p></div>');
  $('prBtn').onclick=function(){ window.print(); };
}

/* ================= NAVIGACE, PŘEHRÁVÁNÍ ================= */
function setView(v){
  viewMode=v; SIMROOT.querySelectorAll('#views button').forEach(function(b){ b.classList.toggle('on',b.dataset.v===v); });
  $('pane2d').style.display=(v==='3d')?'none':''; $('pane3d').style.display=(v==='2d')?'none':'';
  if(v!=='2d') init3d(); setTimeout(function(){ resize2d(); resize3d(); if(v!=='3d') fitView(); },30);
}
function show(m){
  if(SIMROOT.dataset.mod!=='sim') setMod('sim',true);
  mode=m; SIMROOT.dataset.step=m; SIMROOT.querySelectorAll('nav button').forEach(function(b){ b.classList.toggle('on',b.dataset.tab===m); });
  var work=(m!=='res'); $('work').classList.toggle('on',work); $('res').classList.toggle('on',!work);
  $('leftSide').style.display=m==='edit'?'':'none'; $('rightEdit').style.display=m==='edit'?'':'none'; $('rightSim').style.display=m==='sim'?'':'none';
  $('dock').style.display=m==='sim'?'grid':'none'; $('subEdit').style.display=m==='edit'?'flex':'none'; $('subSim').style.display=m==='sim'?'flex':'none'; $('playBar').style.display=m==='sim'?'flex':'none';
  if(m==='res') renderResults();
  if(m==='sim'){ if(!S){ S=runSim(); if(!S){ show('edit'); return; } simT=0; peopleKey=''; initPlayback(); } }
  peopleKey=''; setTimeout(function(){ resize2d(); resize3d(); if(viewMode!=='3d') fitView(); },60); redraw=true;
  updKpi(); var hints={edit:'Nakreslete nebo importujte model, zadejte osoby a požár.',sim:'Přehrajte průběh evakuace ve 2D a 3D.',res:'Vyhodnocení RSET, ASET a východů.'}; $('stepHint').textContent=hints[m]||'';
}

/* ---- moduly: Přehled, Projekty, Simulace ---- */
function stats(){ var n=0; M.groups.forEach(function(g){ n+=g.pts?g.pts.length:g.n; }); return {n:n,ex:M.exits.length,w:M.walls.length,d:M.doors.length}; }
function mm(x){ x=Math.round(x); return Math.floor(x/60)+':'+('0'+x%60).slice(-2); }
function setMod(m,skip){
  SIMROOT.dataset.mod=m; SIMROOT.querySelectorAll('#mods button').forEach(function(b){ b.classList.toggle('on',b.dataset.mod===m); });
  if(m==='home') renderHome(); if(m==='proj') renderProj();
  if(m==='sim'&&!skip) show(mode);
}
function renderHome(){
  var st=stats(), p=M.p, has=!!S, T=has?S.T:0, marg=has?p.aset-T:0;
  var steps=[['Model','Půdorys nebo importovaný 3D model',st.w>0,'edit'],['Osoby','Plochy s osobami, počet, hustota, invalidé',st.n>0,'edit'],['Požár','Zdroj požáru na podlaze, stěně nebo stropu',!!M.fire,'edit'],['Simulace','Přehrání ve 2D a 3D',has,'sim'],['Výsledky','RSET, ASET, využití východů',has,'res']];
  $('home').innerHTML='<div class="pg"><div class="crumb">PYRON / Přehled</div><h1>'+M.name+'</h1><p class="sub2">'+M.sub+'</p><div class="pgrid">'+
   '<section class="hud isl c8"><h3>Evakuační simulace</h3>'+(has?'<div class="nums"><div><small>RSET</small><b style="color:#E0701A">'+mm(T)+'</b></div><div><small>ASET (vstup)</small><b style="color:#77B7FF">'+mm(p.aset)+'</b></div><div><small>Rezerva</small><b style="color:'+(marg>=60?'#2F8A4B':'#A13730')+'">'+(marg<0?'−':'+')+mm(Math.abs(marg))+'</b></div></div>':'<div class="nums"><div><small>Stav</small><b style="font-size:34px">Zatím nespuštěno</b></div></div>')+
   '<div class="acts"><button class="pbtn pri" id="hEdit">Otevřít editor 2D / 3D</button><button class="pbtn wh" id="hRun">'+(has?'Přehrát simulaci':'Spustit simulaci')+'</button>'+(has?'<button class="pbtn" id="hRes">Výsledky</button>':'')+'</div>'+(has?'<p style="color:#7A6460;font-size:12.5px;margin:16px 0 0">Orientační výpočet: zjednodušený model, nedokládá soulad s předpisy. ASET je vstup uživatele.</p>':'')+'</section>'+
   '<div class="c4 stk"><div class="cap hud"><div class="l"><small>Osob</small><b>'+st.n+'</b></div></div><div class="cap hud"><div class="l"><small>Východů</small><b>'+st.ex+'</b></div></div><div class="cap hud"><div class="l"><small>Zdroj požáru</small><b>'+(M.fire?'umístěn':'neumístěn')+'</b></div><span class="cc2 '+(M.fire?'ok':'')+'">'+(M.fire?'✓':'–')+'</span></div><div class="cap hud"><div class="l"><small>Prvků PBŘ</small><b>'+M.items.length+'</b></div></div><div class="cap hud"><div class="l"><small>3D model</small><b>'+(imp?'importován':'bez importu')+'</b></div></div></div>'+
   '<section class="hud isl c12"><h3>Postup práce</h3><div class="stepl">'+steps.map(function(x,i){ return '<button data-go="'+x[3]+'"><span class="cc2 '+(x[2]?'ok':'')+'">'+(x[2]?'✓':(i+1))+'</span><span class="l"><b>'+x[0]+'</b><small>'+x[1]+'</small></span><span style="color:#7A6460">›</span></button>'; }).join('')+'</div></section></div></div>';
  $('hEdit').onclick=function(){ mode='edit'; setMod('sim'); };
  $('hRun').onclick=function(){ mode='sim'; setMod('sim'); };
  if($('hRes')) $('hRes').onclick=function(){ mode='res'; setMod('sim'); };
  SIMROOT.querySelectorAll('#home [data-go]').forEach(function(b){ b.onclick=function(){ mode=b.dataset.go; setMod('sim'); }; });
}
var PKEY='pyron.projects.v1';
function pLoad(){ try{ return JSON.parse(localStorage.getItem(PKEY)||'{}')||{}; }catch(e){ return {}; } }
function pStore(o){ try{ localStorage.setItem(PKEY,JSON.stringify(o)); return true; }catch(e){ toast('Uložení do prohlížeče se nepodařilo (úložiště je plné nebo zakázané). Použijte export do souboru.',6000); return false; } }
function serializeM(){ snapFloor(); return JSON.stringify(M,function(k,v){ return k==='under'?undefined:v; }); }
function adoptModel(raw){
  var m=raw, e=emptyModel(); m.p=Object.assign(e.p,m.p||{}); ['walls','doors','exits','groups','rooms','items','furn'].forEach(function(k){ if(!Array.isArray(m[k])) m[k]=[]; });
  m.under=null; m.demo=!!m.demo; if(!m.fl||!(m.fl.n>=1)) m.fl={cur:1,n:1,storey:3,data:{}}; m.fl.cur=Math.max(1,Math.min(m.fl.n,m.fl.cur|0||1)); m.fl.storey=m.fl.storey>0?m.fl.storey:3; m.fl.data=m.fl.data||{}; if(m.fire===undefined) m.fire=null; if(!m.name) m.name='Projekt'; if(m.sub==null) m.sub='';
  var mx=0; m.groups.forEach(function(g){ mx=Math.max(mx,g.id||0); if(!g.pts) genPts(g); }); m.items.forEach(function(t){ mx=Math.max(mx,t.id||0); }); uid=mx+1;
  if(imp){ if(V3.ok) disposeG(impHolder); imp=null; }
  M=m; sel=null; S=null; changed(); fitView(); if(V3.ok) fitCamera(false);
}
function saveProject(name){ var all=pLoad(), id=(M.pid&&all[M.pid])?M.pid:('p'+Date.now()); M.pid=id; if(name) M.name=name; all[id]={id:id,name:M.name,saved:Date.now(),n:stats().n,data:serializeM()}; if(pStore(all)){ toast('Projekt „'+M.name+'“ je uložen v tomto prohlížeči.',3500); updateStatus(); return true; } return false; }
function downloadText(fn,txt){ var a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([txt],{type:'application/json'})); a.download=fn; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); },500); }
function renderProj(){
  var st=stats(), all=pLoad(), ids=Object.keys(all).sort(function(a,b){ return all[b].saved-all[a].saved; });
  var rows=ids.map(function(id){ var p=all[id], d=new Date(p.saved); return '<tr><td><b>'+esc(p.name)+'</b></td><td>'+p.n+' osob</td><td>'+d.toLocaleDateString('cs-CZ')+' '+d.toLocaleTimeString('cs-CZ',{hour:'2-digit',minute:'2-digit'})+'</td><td style="text-align:right"><button class="ps-btn sm" data-open="'+id+'">Otevřít</button> <button class="ps-btn sm" data-del="'+id+'" aria-label="Smazat projekt '+esc(p.name)+'">Smazat</button></td></tr>'; }).join('');
  $('projects').innerHTML='<div class="pg"><div class="crumb">Pyron / Projekty</div><h1>Projekty</h1><p class="sub2">Projekty se ukládají v tomto prohlížeči. Pro přenos na jiný počítač je exportujte do souboru. Importovaný 3D model se do projektu neukládá, nahrajte ho znovu.</p><div class="pgrid">'+
   '<section class="hud isl c12"><h3>Otevřený projekt</h3><div style="display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap;align-items:center"><div style="flex:1;min-width:260px"><label class="note" for="pName">Název projektu</label><input type="text" id="pName" value="'+esc(M.name)+'" style="width:100%;max-width:420px;height:40px;font-size:16px;margin-top:4px"><div class="note" style="margin-top:6px">'+esc(M.sub)+'</div></div><div class="acts"><button class="pbtn red" id="pSave">Uložit</button><button class="pbtn" id="pOpen">Otevřít v simulaci</button><button class="pbtn" id="pExp">Exportovat JSON</button><label class="pbtn" for="pImp" style="display:inline-flex;align-items:center;cursor:pointer">Importovat JSON</label><input type="file" id="pImp" accept=".json,application/json" hidden></div></div>'+
   '<div class="facts2"><div><small>Osob</small><b>'+st.n+'</b></div><div><small>Zdí / dveří / východů</small><b>'+st.w+' / '+st.d+' / '+st.ex+'</b></div><div><small>Místností</small><b>'+M.rooms.length+'</b></div><div><small>Prvků PBŘ</small><b>'+M.items.length+'</b></div><div><small>ASET (vstup)</small><b>'+mm(M.p.aset)+'</b></div><div><small>Požární výška</small><span class="todo2">doplnit</span></div><div><small>Požární úseky</small><span class="todo2">doplnit</span></div><div><small>Projektant</small><span class="todo2">doplnit</span></div></div></section>'+
   '<section class="hud isl c12"><h3>Uložené projekty</h3>'+(rows?'<table><thead><tr><th scope="col">Název</th><th scope="col">Osoby</th><th scope="col">Uloženo</th><th scope="col"></th></tr></thead><tbody>'+rows+'</tbody></table>':'<p class="note">Zatím nic uloženo.</p>')+'<div class="acts" style="margin-top:14px"><button class="pbtn" id="pDemo">Ukázková budova</button><button class="pbtn" id="pHouse">Vzorový rodinný dům</button><button class="pbtn" id="pNew">Nový prázdný půdorys</button></div></section></div></div>';
  $('pSave').onclick=function(){ var nm=$('pName').value.trim(); if(!nm){ toast('Zadejte název projektu.'); return; } if(saveProject(nm)) renderProj(); };
  $('pOpen').onclick=function(){ mode='edit'; setMod('sim'); };
  $('pExp').onclick=function(){ downloadText((M.name||'projekt').replace(/[^\w\- ]+/g,'').trim().replace(/\s+/g,'-')+'.pyron.json',serializeM()); };
  $('pImp').onchange=function(){ var f=this.files[0]; this.value=''; if(!f) return; f.text().then(function(t){ try{ var o=JSON.parse(t); if(!o||!Array.isArray(o.walls)) throw new Error('Soubor nevypadá jako projekt Pyron.'); delete o.pid; adoptModel(o); toast('Projekt „'+M.name+'“ načten ze souboru.',3500); renderProj(); }catch(err){ toast('Import se nezdařil: '+err.message,6000); } }); };
  SIMROOT.querySelectorAll('#projects [data-open]').forEach(function(b){ b.onclick=function(){ var p=pLoad()[b.dataset.open]; if(!p) return; var o=JSON.parse(p.data); o.pid=p.id; adoptModel(o); mode='edit'; setMod('sim'); }; });
  SIMROOT.querySelectorAll('#projects [data-del]').forEach(function(b){ b.onclick=function(){ var a=pLoad(); delete a[b.dataset.del]; pStore(a); renderProj(); }; });
  $('pDemo').onclick=function(){ $('demoBtn').click(); renderProj(); };
  $('pHouse').onclick=function(){ adoptModel(JSON.parse(HOUSE)); renderProj(); };
  $('pNew').onclick=function(){ $('newBtn').click(); mode='edit'; setMod('sim'); };
}
SIMROOT.querySelectorAll('#mods button').forEach(function(b){ b.onclick=function(){ setMod(b.dataset.mod); }; });

function initPlayback(){ $('scrub').max=S.tEnd; $('tEnd').textContent=mm(S.tEnd); $('totN').textContent=S.n;
  var d=S.delays.length?Math.min.apply(null,S.delays):0, first=S.departs.length?Math.min.apply(null,S.departs):0;
  var ev=[[0,M.fire&&M.fire.kind==='smoke'?'Vznik kouře':'Vznik požáru'],[S.tAlarm,'Poplach: '+S.alarmSrc],[d,'Začátek pohybu osob po předevakuační době'],[first,'První osoba opouští podlaží'],[S.T,'Poslední osoba opouští podlaží']]; if(isFinite(S.tS)) ev.push([S.tS,'Aktivace sprinkleru – šíření kouře se zastaví']); ev.sort(function(x,y){ return x[0]-y[0]; });
  $('events').innerHTML=ev.map(function(e){return '<div class="ps-ev"><b>'+ms(e[0])+'</b><span>'+e[1]+'</span></div>';}).join(''); smokeCache={key:'',cv:null}; renderDock(); }
function updKpi(){
  var p=M.p, st=stats(); $('kN').textContent=st.n; $('kEx').textContent=st.ex;
  $('kAset').textContent=p.aset==null?'nezadáno':mm(p.aset); if(p.aset==null) $('kMar').textContent='—';
  if(S){ var m=p.aset-S.T; $('kRset').textContent=mm(S.T); $('kMar').textContent=p.aset==null?'—':(m<0?'−':'+')+mm(Math.abs(m)); $('kMarB').className='kpi hud '+(p.aset!=null&&m<0?'bad':''); $('kAl').textContent=mm(S.tAlarm); if(mode!=='sim') $('kSm').textContent=Math.round(smokeArea(S.tEnd))+' m²'; }
  else { $('kRset').textContent='—'; $('kMar').textContent='—'; $('kMarB').className='kpi hud'; $('kAl').textContent='—'; $('kSm').textContent='—'; }
}
function renderDock(){
  if(!S) return; var Wd=300,Ht=120,x0=26,pw=268,y0=8,ph=92, tE=Math.max(1,S.tEnd);
  function axis(maxY,unit){ return '<line x1="'+x0+'" y1="'+(y0+ph)+'" x2="'+(x0+pw)+'" y2="'+(y0+ph)+'" stroke="#C5CED2"/><line x1="'+x0+'" y1="'+y0+'" x2="'+x0+'" y2="'+(y0+ph)+'" stroke="#C5CED2"/><text x="2" y="'+(y0+8)+'">'+maxY+'</text><text x="2" y="'+(y0+ph)+'">0</text><text x="'+x0+'" y="'+(Ht-3)+'">0</text><text x="'+(x0+pw-22)+'" y="'+(Ht-3)+'">'+mm(tE)+'</text>'; }
  function line(vals,mx,col,fill){ var pts=vals.map(function(v,i){ return (x0+i/Math.max(1,vals.length-1)*pw).toFixed(1)+','+(y0+ph-v/Math.max(1,mx)*ph).toFixed(1); }).join(' '); return (fill?'<polygon points="'+x0+','+(y0+ph)+' '+pts+' '+(x0+pw)+','+(y0+ph)+'" fill="'+col+'" opacity=".15"/>':'')+'<polyline points="'+pts+'" fill="none" stroke="'+col+'" stroke-width="1.6"/>'; }
  var step=Math.max(1,Math.floor(S.nFrames/80)), ev=[], sm=[], k;
  for (k=0;k<S.nFrames;k+=step){ ev.push(S.outCum[k]); sm.push(smokeArea(k*S.dt)); }
  var smMax=Math.max(1,Math.max.apply(null,sm)), cols=['#B94A25','#2F7FD0','#B97A06','#7B4B6A','#E0701A'];
  var d1='<svg viewBox="0 0 '+Wd+' '+Ht+'" role="img" aria-label="Počet evakuovaných osob v čase">'+axis(S.n,'')+line(ev,S.n,'#B94A25',true)+'<line id="cur1" x1="'+x0+'" x2="'+x0+'" y1="'+y0+'" y2="'+(y0+ph)+'" stroke="#2E1C1D" stroke-dasharray="3 3"/></svg>';
  var d2='<svg viewBox="0 0 '+Wd+' '+Ht+'" role="img" aria-label="Zakouřená plocha v čase">'+axis(Math.round(smMax)+' m²','')+line(sm,smMax,'#A13730',true)+'<line id="cur2" x1="'+x0+'" x2="'+x0+'" y1="'+y0+'" y2="'+(y0+ph)+'" stroke="#2E1C1D" stroke-dasharray="3 3"/></svg>';
  var ex=''; M.exits.forEach(function(e,i){ var v=[]; for (k=0;k<S.nFrames;k+=step) v.push(S.exitCum[i][k]); ex+=line(v,S.n,cols[i%cols.length],false); });
  var d3='<svg viewBox="0 0 '+Wd+' '+Ht+'" role="img" aria-label="Průchod osob východy v čase">'+axis(S.n,'')+ex+'<line id="cur3" x1="'+x0+'" x2="'+x0+'" y1="'+y0+'" y2="'+(y0+ph)+'" stroke="#2E1C1D" stroke-dasharray="3 3"/></svg>'+'<div>'+M.exits.map(function(e,i){ return '<span class="chipx"><i style="background:'+cols[i%cols.length]+'"></i>'+esc(e.name)+'</span>'; }).join('')+'</div>';
  var cnt=M.items.length;
  $('dock').innerHTML='<div class="hud"><h3 class="ptitle">Evakuace osob <i>OSOB / ČAS</i></h3>'+d1+'</div><div class="hud"><h3 class="ptitle">Zakouřená plocha <i>M² / ČAS</i></h3>'+d2+'</div><div class="hud"><h3 class="ptitle">Průchod východy <i>KUMULATIVNĚ</i></h3>'+d3+'</div><div class="hud"><h3 class="ptitle">Poplach a zařízení <i>ČASY</i></h3><div class="minfo"><div><small>Poplach</small><b>'+ms(S.tAlarm)+'</b></div><div><small>Detekce čidlem</small><b>'+(isFinite(S.tDet)?ms(S.tDet):'—')+'</b></div><div><small>Sprinkler</small><b>'+(isFinite(S.tS)?ms(S.tS):'—')+'</b></div><div><small>Prvků PBŘ</small><b>'+cnt+'</b></div></div></div>';
}
function startRun(){ S=null; show('sim'); if(S){ playing=true; lastTs=0; $('playBtn').textContent='Pozastavit'; } }
function simUi(){
  if(!S) return; var i=Math.min(S.nFrames-1,Math.floor(simT/S.dt)), out=S.outCum[i], wait=S.frames[i].waiting;
  $('outN').textContent=out; $('inN').textContent=S.n-out; $('outPct').textContent=Math.round(out/S.n*100); $('outBar').style.width=(out/S.n*100)+'%'; $('queueN').textContent=wait;
  $('smokeA').textContent=Math.round(smokeArea(simT))+' m²'; $('kSm').textContent=Math.round(smokeArea(simT))+' m²'; ['cur1','cur2','cur3'].forEach(function(id){ var e=$(id); if(e) e.setAttribute('x1',(26+simT/Math.max(1,S.tEnd)*268).toFixed(1)), e.setAttribute('x2',(26+simT/Math.max(1,S.tEnd)*268).toFixed(1)); });
  $('exitBars').innerHTML=M.exits.map(function(e,k){ var v=S.exitCum[k][i]; return '<div style="margin-bottom:10px"><div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px"><span>'+e.name+'</span><b>'+v+' osob</b></div><div class="bar" style="height:8px"><div style="width:'+(v/S.n*100)+'%"></div></div></div>'; }).join('');
  $('tNow').textContent=mm(simT); $('scrub').value=simT;
}
var wake3=0, last3=0, shad3=0; ['pointerdown','pointermove','pointerup','wheel','keydown','input','click'].forEach(function(t){ SIMROOT.addEventListener(t,function(){ wake3=performance.now()+500; },{passive:true}); });
function loop(ts){ if(__dead) return;
  requestAnimationFrame(loop);
  if(mode==='sim'&&S&&playing){ if(lastTs) simT=Math.min(S.tEnd,simT+(ts-lastTs)/1000*speed); lastTs=ts; if(simT>=S.tEnd){ playing=false; $('playBtn').textContent='Přehrát'; } redraw=true; }
  if(mode==='sim') simUi();
  if(viewMode!=='3d'&&redraw){ redraw=false; draw2d(); }
  if(viewMode!=='2d'&&V3.ok&&mode!=='res'){ var nw=performance.now(), mv=controls.update(), run=mode==='sim'&&playing; if(run||dirty3d||mv||nw<wake3||nw-last3>500||(M.fire&&nw-last3>80)){ if(run||dirty3d||nw-shad3>400){ renderer.shadowMap.needsUpdate=true; shad3=nw; } last3=nw; update3d(); renderer.render(scene,camera); updCallouts(); } }
}

/* ================= INIT ================= */
M=demoModel();

buildTools(); renderProps(); updateStatus(); updKpi();
SIMROOT.querySelectorAll('nav button').forEach(function(b){ b.onclick=function(){ show(b.dataset.tab); }; });
SIMROOT.querySelectorAll('#views button').forEach(function(b){ b.onclick=function(){ setView(b.dataset.v); }; });
$('runBtn').onclick=startRun;
$('playBtn').onclick=function(){ if(!S) return; if(simT>=S.tEnd) simT=0; playing=!playing; lastTs=0; this.textContent=playing?'Pozastavit':'Přehrát'; };
$('rewBtn').onclick=function(){ simT=0; redraw=true; };
$('scrub').oninput=function(){ simT=+this.value; redraw=true; };
$('speeds').addEventListener('click',function(e){ var b=e.target.closest('button'); if(!b) return; speed=+b.dataset.s; this.querySelectorAll('button').forEach(function(x){ x.classList.toggle('on',x===b); }); });
['lPeople','lSmoke'].forEach(function(id){ $(id).onchange=function(){ redraw=true; }; });
$('fitBtn').onclick=function(){ fitView(); fitCamera(false); };
$('newBtn').onclick=function(){ var keep=M.under; M=emptyModel(); sel=null; S=null; if(imp){ M.sub='importovaný 3D model'; M.under=keep; } changed(); fitView(); };
$('demoBtn').onclick=function(){ M=demoModel(); sel=null; S=null; if(imp){ if(V3.ok) disposeG(impHolder); imp=null; } changed(); fitView(); fitCamera(false); };
$('topBtn').onclick=function(){ if(V3.ok) fitCamera(true); };
$('isoBtn').onclick=function(){ if(V3.ok) fitCamera(false); };
$('fileIn').onchange=function(){ if(this.files[0]) importFile(this.files[0]); this.value=''; };
new ResizeObserver(function(){ resize2d(); }).observe($('pane2d'));
setView((SIMROOT.clientWidth<=820)?'2d':'split'); setTool('select'); requestAnimationFrame(loop);

/* ================= Napojení na platformu PYRON (vložení v iframe) =================
   Rodičovská stránka (stejný původ) posílá model ke stažení a přijímá uložený scénář.
   Výsledek simulace je orientační – předává se jen souhrn (počet osob, RSET, ASET). */
(function(){
  if(window.parent===window) return;
  var origin=window.location.origin;
  document.body.classList.add('embedded');
  var btn=$('pyronSave'); if(btn){ btn.hidden=false; btn.onclick=function(){
    var st=stats(); var sum={persons:st.n,exits:M.exits.length,aset_s:M.p.aset,rset_s:S?Math.round(S.T*10)/10:null,trapped:S?S.trapped:null,floors:(M.fl&&M.fl.n)||1};
    window.parent.postMessage({type:'pyron:save',model:JSON.parse(serializeM()),summary:sum,name:M.name},origin);
    btn.disabled=true; btn.textContent='Ukládám…';
  }; }
  window.addEventListener('message',function(e){
    if(e.origin!==origin||e.source!==window.parent||!e.data||typeof e.data!=='object') return;
    if(e.data.type==='pyron:load'&&e.data.model){ try{ adoptModel(e.data.model); mode='edit'; setMod('sim'); toast('Scénář načten z PYRONu.'); }catch(err){ toast('Scénář se nepodařilo načíst.'); } }
    if(e.data.type==='pyron:new'){ try{ var nm=emptyModel(); nm.name=e.data.name||'Nový scénář'; nm.sub=e.data.sub||''; adoptModel(nm); mode='edit'; setMod('sim'); }catch(err){} }
    if(e.data.type==='pyron:saved'){ if(btn){ btn.disabled=false; btn.textContent='Uložit do PYRONu'; } toast(e.data.ok?'Scénář uložen do PYRONu.':(e.data.error||'Uložení se nezdařilo.')); }
  });
  window.parent.postMessage({type:'pyron:ready'},origin);
})();
// Změna šířky (otočení tabletu, zúžení okna): na úzké ploše jen jeden pohled, překreslení plátna
var __ro=new ResizeObserver(function(){ if(__dead) return; if(SIMROOT.clientWidth<=820&&viewMode==='split') setView('2d'); resize2d(); fitView(); redraw=true; });
__ro.observe(SIMROOT);
window.__pyronSim={
  adopt:function(m){ adoptModel(m); },
  newModel:function(name,sub){ var nm=emptyModel(); nm.name=name||'Nový scénář'; nm.sub=sub||''; adoptModel(nm); },
  serialize:function(){ return JSON.parse(serializeM()); },
  summary:function(){ var st=stats(); return {persons:st.n,exits:M.exits.length,aset_s:M.p.aset,rset_s:S?Math.round(S.T*10)/10:null,trapped:S?S.trapped:null,floors:(M.fl&&M.fl.n)||1}; },
  /* Průběh evakuace pro porovnání s výsledky FDS: polohy po 1 s (cm), křivka a vyklizení místností */
  result:function(){ if(!S) return null; var st=Math.max(1,Math.round(1/S.dt)); while(S.n*Math.ceil(S.nFrames/st)>400000) st*=2; var fr=[]; for(var i=0;i<S.nFrames;i+=st) fr.push(i); if(fr[fr.length-1]!==S.nFrames-1) fr.push(S.nFrames-1); var a=new Int16Array(S.n*fr.length*2), clear=M.rooms.map(function(){return 0;}), was=M.rooms.map(function(){return 0;}); fr.forEach(function(f,k){ var F=S.frames[f]; for(var j=0;j<S.n;j++){ var x=F[2*j], y=F[2*j+1], o=(k*S.n+j)*2; if(x!==x){ a[o]=-32768; a[o+1]=-32768; } else { a[o]=Math.round(x*100); a[o+1]=Math.round(y*100); } } });
    S.frames.forEach(function(F,f){ for(var j=0;j<S.n;j++){ var x=F[2*j], y=F[2*j+1]; if(x!==x) continue; for(var r=0;r<M.rooms.length;r++){ var R=M.rooms[r]; if(x>=R.x&&x<=R.x+R.w&&y>=R.y&&y<=R.y+R.h){ clear[r]=f*S.dt; was[r]=1; } } } });
    var u=new Uint8Array(a.buffer), b=''; for(var q=0;q<u.length;q+=8192) b+=String.fromCharCode.apply(null,u.subarray(q,q+8192)); return {v:1,floor:M.fl.cur,n:S.n,t:fr.map(function(f){return Math.round(f*S.dt*100)/100;}),out:fr.map(function(f){return S.outCum[f];}),lims:S.lims.map(function(l){return l?1:0;}),rooms:M.rooms.map(function(r,i){return {name:r.n,clear:was[i]?Math.round(clear[i]*10)/10:null};}),rset:Math.round(S.T*10)/10,alarm:Math.round(S.tAlarm*10)/10,trapped:S.trapped,xy:btoa(b)}; },
  name:function(){ return M.name; },
  run:function(){ $('runBtn').click(); },
  importFile:function(){ $('fileIn').click(); },
  toast:toast,
  destroy:function(){ __dead=true; __ro.disconnect(); __ls.forEach(function(x){ window.removeEventListener(x[0],x[1]); }); try{ if(V3.ok&&renderer){ renderer.dispose(); } }catch(e){} }
};
window.__evak={adopt:adoptModel,save:saveProject,serialize:serializeM,dijkstra:dijkstra,Heap:Heap,get M(){return M;},runSim:runSim,buildGrid:buildGrid,setModel:function(m){M=m;}};
})();