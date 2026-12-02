// Sodium, ice, ethanol combustion and the H2 pop test: conditions, products and conservation (incl. O2 drawn from air).
const assert=require('node:assert/strict'),E=require('./dist/engine.js');
let n=0;const ok=(c,m)=>{assert.ok(c,m);n++;};
const tot=vs=>{const t={};for(const v of vs){const a=E.inventory(v);for(const[k,x]of Object.entries(a.elements))t[k]=(t[k]||0)+x;}return t;};
const same=(a,b,m)=>{for(const k of new Set([...Object.keys(a),...Object.keys(b)]))assert.ok(Math.abs((a[k]||0)-(b[k]||0))<1e-7,m+': '+k);n++;};
const run=(v,s,dt=.25)=>{for(let i=0;i<s/dt;i++)E.react(v,{temperature:v.temperature??25,dt});};
{const w=E.create('water',50);w.cap=250;w.temperature=25;const na=E.create('sodium'),b=tot([w,na]);E.addSolid(na,w);run(w,20);
 ok(!w.solid.sodium&&Math.abs(w.gas.H2-.5)<1e-9&&E.ph(w)>12,'2Na + 2H2O → 2NaOH + H2: 1 mmol Na gives 0.5 mmol H2, alkaline');ok(w.temperature>25.5,'exothermic (184 kJ/mol Na)');same(b,tot([w,na]),'Na + water conserved');}
{const e=E.create('ethanol',50,16.4),na=E.create('sodium');e.cap=250;E.addSolid(na,e);run(e,2);const w=E.create('water',50);w.cap=250;E.addSolid(E.create('sodium'),w);run(w,2);
 ok(e.solid.sodium>w.solid.sodium,'Na reacts more slowly in 96 % ethanol than in water');}
{const dry=E.create('sodium');E.react(dry,{});ok(dry.solid.sodium===1&&/^Thiếu điều kiện/.test(E.unknownStatus(dry).message),'dry Na: no reaction, reported as a missing condition');}
{const w=E.create('water',50);w.cap=250;w.temperature=25;const ice=E.create('ice'),b=tot([w,ice]);E.addSolid(ice,w);
 const C=50*4.184+60,expect=(C*25-5*333.6)/(C+5*4.184);ok(!w.solid.ice&&Math.abs(w.temperature-expect)<1e-6&&Math.abs(w.vol-55)<1e-9,'5 g ice melts in 50 mL at 25 °C: energy balance');same(b,tot([w,ice]),'ice melting conserved');}
{const w=E.create('water',10);w.cap=250;w.temperature=2;E.addSolid(E.create('ice'),w);ok(w.solid.ice>0&&w.temperature===0,'not enough heat: ice remains, mixture at 0 °C');}
{const e=E.create('ethanol',20,16.4);e.temperature=25;const b=tot([e]);const r=E.ignite(e);ok(r.result==='burning','96 % ethanol ignites at 25 °C (flash point ≈ 14 °C)');run(e,30,1);
 ok(e.gas.CO2>0&&e.gas.waterVapor>0&&e.temperature<=80,'burns to CO2 + H2O; liquid stays below the mixture boiling point');same(b,tot([e]),'combustion conserved with O2 from air');
 e.closed=true;E.react(e,{temperature:e.temperature,dt:1});ok(!e.burning,'covering the vessel puts the flame out');}
// Burning uses the ethanol up: the liquid shrinks by the ethanol burned, 2 CO2 per ethanol, and the flame goes out with only a little water left.
{const e=E.create('ethanol',10,16.4);e.temperature=25;const v0=e.vol,et0=e.ions.EtOH;E.ignite(e);run(e,900,1);const burned=et0-(e.ions.EtOH||0);
 ok(!e.burning&&e.vol<v0*.15,'burns down until only a little water is left ('+e.vol.toFixed(2)+' mL)');ok(Math.abs(e.gas.CO2-2*burned)<1e-6&&Math.abs(e.vol-(v0-burned*46.07/.789/1000))<1e-9,'2 CO2 per ethanol; the liquid shrinks by the ethanol burned');}
ok(E.ignite(Object.assign(E.create('ethanol',20,1.71),{temperature:25})).result==='too-dilute','10 % ethanol does not ignite at 25 °C (flash point ≈ 49 °C)');
ok(E.ignite(E.create('salt',20,.5)).result==='no-fuel','salt solution does not burn');
{const jar={...E.create('water',0),type:'gasjar',gas:{H2:1}},b=tot([jar]);ok(E.ignite(jar).result==='pop'&&!jar.gas.H2,'H2 pop test');same(b,tot([jar]),'pop test conserved');}
// Bunsen burner + flame tests (dist/fire.js on a stubbed bench): lit with the air hole closed → yellow flame that hides ion colours;
// open air hole → blue flame showing Li crimson; an unclean loop carries Na; HCl cleans it.
{const vm=require('node:vm'),fs=require('node:fs'),S=require('./dist/science.js'),said=[],logged=[];
 const ctx=vm.createContext({console,Math,JSON,Date,Set,performance:{now:()=>Date.now()},ChemEngine:E,I18n:{language:'vi',addTranslations(){}},TOOLS:[],EquipmentArt:{dimensions:{}},items:[],drag:null,selected:null,
  say:s=>said.push(s),event:s=>logged.push(s),Workbench:{checkpoint(){}},save(){},info(){},handleReactions(){},sprite(){},drop(){},rect(){},height:()=>90,stop(){},inventory(){},document:{getElementById:()=>null},addEventListener(){}});
 ctx.window=ctx;ctx.Science=S;vm.runInContext(fs.readFileSync('dist/fire.js','utf8'),ctx);const F=ctx.FireFX;
 const at=(o,uid,type,x)=>Object.assign(o,{uid,type,x,y:450}),burner=at(E.create('water',0),1,'bunsen',500),lighter=at(E.create('water',0),2,'lighter',700),loop=at(E.create('water',0),3,'loop',300),
  li=at(E.create('lithiumChloride',10,1),4,'tube',900),na=at(E.create('salt',10,1),5,'tube',1100),hcl=at(E.create('acid',10,1),6,'beaker',1300);ctx.items=[burner,lighter,loop,li,na,hcl];
 const dropOn=(o,t)=>{o.x=t.x+5;ctx.drag={o};ctx.drop();ctx.drag=null};
 dropOn(lighter,burner);ok(burner.power&&F.bunsen(burner).kind==='yellow','lighter lights the burner; air hole closed → yellow flame');lighter.x=700;
 dropOn(loop,li);ok(loop.sample.join()==='Li','loop picks up Li from LiCl');
 dropOn(loop,burner);ok(/che màu/.test(logged.at(-1))&&/Mở lỗ khí/.test(said.at(-1)),'yellow flame hides the colour and says to open the air hole');
 burner.air=1;ok(F.bunsen(burner).kind==='blue','open air hole → blue flame');dropOn(loop,burner);ok(/Li → đỏ thẫm/.test(logged.at(-1))&&F.hold(loop)&&F.bunsen(burner).tint,'blue flame: Li crimson, loop held in the flame, flame tinted');
 dropOn(loop,na);ok(loop.sample.includes('Li')&&loop.sample.includes('Na'),'an unclean loop keeps the old sample');dropOn(loop,hcl);ok(!loop.sample.length,'HCl cleans the loop');
 // Burning ethanol with copper: green without chloride (CuSO₄: Cu lines + CuOH bands), blue–green/blue with chloride (CuCl bands).
 const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),burnWith=salt=>{const v=E.create('ethanol',27,16.4);E.transfer(E.create(salt,3,1),v,3);return rgb(F.burnColor(v))};
 const so4=burnWith('copper'),cl=burnWith('copperChloride');ok(so4[1]>so4[2]&&so4[1]>so4[0],'CuSO₄ in burning ethanol: green flame');ok(cl[2]>cl[1],'CuCl₂: bluer flame (CuCl bands)');}
console.log(`PASS: ${n} sodium/ice/combustion/Bunsen checks (conditions, flame tests, energy balance, flash point, pop test, conservation).`);
