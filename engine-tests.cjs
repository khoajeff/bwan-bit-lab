const E=require('./dist/engine.js'),assert=require('node:assert/strict');
let checks=0;
function inv(v){return E.inventory(v)}
function same(a,b,label){for(const k of new Set([...Object.keys(a.elements),...Object.keys(b.elements)]))assert.ok(Math.abs((a.elements[k]||0)-(b.elements[k]||0))<2e-6,`${label}: ${k} ${a.elements[k]} != ${b.elements[k]}`);assert.ok(Math.abs(a.charge-b.charge)<2e-6,label+': charge');checks++}
function addTotals(...states){const t={elements:{},charge:0};for(const s of states){for(const[k,n]of Object.entries(s.elements))t.elements[k]=(t.elements[k]||0)+n;t.charge+=s.charge}return t}
function mix(a,b){const before=addTotals(inv(a),inv(b));if(b.vol){a.cap=10000;E.transfer(b,a,b.vol)}else E.addSolid(b,a);same(before,addTotals(inv(a),inv(b)),'mix');return a}
// Every supported stock pair must remain finite, nonnegative and conserve atoms + charge.
for(let i=0;i<E.catalogue.length;i++)for(let j=i;j<E.catalogue.length;j++){
let a=E.create(E.catalogue[i].id,10),b=E.create(E.catalogue[j].id,10);const label=E.catalogue[i].id+' + '+E.catalogue[j].id;const before=addTotals(inv(a),inv(b));
if(a.vol||b.vol){if(a.vol===0){const temp=a;a=b;b=temp}a.cap=10000;if(b.vol)E.transfer(b,a,b.vol);else E.addSolid(b,a)}
same(before,addTotals(inv(a),inv(b)),label);for(const v of [a,b])for(const map of [v.ions,v.solid,v.gas])for(const n of Object.values(map))assert.ok(Number.isFinite(n)&&n>=0,label+': amount');
}
// Check every reaction equation, including water solvent bookkeeping.
for(const r of E.rules){const v={schema:3,vol:10,ions:{},solid:{},gas:{},water:0};for(const[k,n]of Object.entries(r.input)){if(k==='water')continue;const[p,id]=k.split(':');(p==='aq'?v.ions:p==='s'?v.solid:v.gas)[id]=n}const a=inv(v);for(const[k,n]of Object.entries(r.input)){if(k==='water'){v.water-=n;continue}const[p,id]=k.split(':');(p==='aq'?v.ions:p==='s'?v.solid:v.gas)[id]-=n}for(const[k,n]of Object.entries(r.output)){if(k==='water'){v.water+=n;continue}const[p,id]=k.split(':');const m=p==='aq'?v.ions:p==='s'?v.solid:v.gas;m[id]=(m[id]||0)+n}same(a,inv(v),r.id+' balanced')}
let cu=mix(E.create('copper',10,.1),E.create('base',20,.1));assert.ok(cu.solid.cuOH2>.99,'blue copper precipitate');mix(cu,E.create('acid',30,.1));assert.ok((cu.solid.cuOH2||0)<1e-4,'acid redissolves copper hydroxide');mix(cu,E.create('zinc',0));assert.ok(cu.solid.metalCopper>.99,'recovered copper ions react again');mix(cu,E.create('base',40,.1));assert.ok((cu.solid.znOH2||0)>.5||(cu.ions.ZnOH4||0)>.5,'new zinc ions keep reacting');
// Amphoteric hydroxides by equilibrium: fresh Al(OH)3 dissolves in dilute excess NaOH; Zn(OH)2 needs concentrated NaOH
// (Zn(OH)2 + 2OH⁻ ⇌ Zn(OH)4²⁻ has K ≈ 0.1, so 0.05 M excess OH⁻ dissolves almost none of it).
for(const[id,ppt,complex,baseVol,excess]of [['aluminiumChloride','alOH3','AlOH4',30,['base',40,.1]],['zincChloride','znOH2','ZnOH4',20,['base',10,6]]]){let v=mix(E.create(id,10,.1),E.create('base',baseVol,.1));assert.ok(v.solid[ppt]>.98,id+' limited base precipitate');mix(v,E.create(...excess));assert.ok((v.solid[ppt]||0)<1e-3&&v.ions[complex]>.98,id+' excess base dissolves');mix(v,E.create('acid',excess[2]>1?20:100,excess[2]>1?6:.1));assert.ok((v.ions[complex]||0)<1e-3&&(v.solid[ppt]||0)<1e-3,id+' excess acid redissolves')}
{const z=mix(mix(E.create('zincChloride',10,.1),E.create('base',20,.1)),E.create('base',40,.1));assert.ok(z.solid.znOH2>.9,'Zn(OH)2 survives dilute excess NaOH (real solubility)');}
// Carbonate: one H⁺ equivalent gives HCO3⁻ (≈2 % disproportionates to CO3²⁻ + CO2); the second gives dissolved CO2,
// which is below saturation at 0.03 M and leaves an open beaker over minutes.
let gas=mix(E.create('sodiumCarbonate',10,.1),E.create('acid',10,.1));assert.ok((gas.gas.CO2||0)<1e-6&&gas.ions.HCO3>.95&&gas.ions.CO2aq<.03,'one proton equivalent');mix(gas,E.create('acid',10,.1));assert.ok((gas.ions.CO2aq||0)+(gas.gas.CO2||0)>.99&&E.ph(gas)<5,'second equivalent gives CO2');
E.react(gas,{temperature:25,dt:1800});assert.ok(gas.gas.CO2>.95,'dissolved CO2 escapes from an open vessel');
{const fizz=mix(E.create('sodiumCarbonate',10,1),E.create('acid',30,1));assert.ok(fizz.gas.CO2>3&&fizz.gas.CO2<10,'1 M carbonate + acid fizzes at once (CO2 above 1 atm saturation)');}
// General-equilibrium behaviour on the bench (geochem.js): selective hydroxide precipitation, hydrates, hydrolysis.
{const v=mix(mix(E.create('ironIIIChloride',10,.1),E.create('copper',10,.1)),E.create('base',30,.1));assert.ok(v.solid.feOH3>.99&&(v.solid.cuOH2||0)<.2,'3 OH⁻ per Fe³⁺: Fe(OH)3 precipitates first, Cu²⁺ stays (lower pH of precipitation)');
 mix(v,E.create('base',20,.1));assert.ok(v.solid.cuOH2>.95,'more base then precipitates Cu(OH)2');}
{const v=mix(E.create('calciumChloride',10,1),E.create('sodiumSulfate',10,1)),before=inv(v);assert.ok(v.solid.g_Gypsum>5,'CaSO4·2H2O (gypsum), not anhydrite, from solution');assert.ok(v.vol<20,'water of crystallisation leaves the solvent');}
assert.ok(E.ph(E.create('ironIIIChloride',10,.1))<2.5,'FeCl3 solution is acidic by hydrolysis');
assert.ok(E.ph(E.create('sodiumCarbonate',10,.1))>11,'Na2CO3 basic');
{const v=mix(E.create('silverNitrate',10,.1),E.create('sodiumBromide',10,.1));assert.ok(v.solid.agBr>.99,'AgBr precipitates');const ev=E.react(v,{temperature:25});assert.equal(ev.length,0,'no events when nothing changes (cached equilibrium)');}
let no=mix(E.create('acid',10,.1),E.create('metalCopper',0));assert.ok(!no.gas.H2&&no.solid.metalCopper===1,'Cu with nonoxidizing dilute HCl');let yes=mix(E.create('acid',20,.1),E.create('zinc',0));assert.ok(yes.gas.H2>.99,'Zn + acid yields H2');
let heated=mix(E.create('copper',10,.1),E.create('base',20,.1));E.react(heated,{heated:true,temperature:25});assert.ok(heated.solid.cuOH2>.98,'25 C no thermal decomposition');let before=inv(heated);E.react(heated,{heated:true,temperature:100});same(before,inv(heated),'heat conservation');assert.ok(heated.solid.cuO>.98,'heat creates black CuO');mix(heated,E.create('acid',30,.1));assert.ok((heated.solid.cuO||0)<1e-5&&heated.ions.Cu>.98,'CuO product dissolves');
let dry={schema:3,vol:0,ions:{},solid:{cuOH2:1},gas:{}};before=inv(dry);E.react(dry,{heated:true,temperature:200});same(before,inv(dry),'dry heat');assert.ok(dry.solid.cuO>.99);
const src=E.create('salt',100,1),pip=E.create('water',0);pip.cap=5;before=addTotals(inv(src),inv(pip));E.transfer(src,pip,100);assert.equal(pip.vol,5);assert.equal(src.vol,95);same(before,addTotals(inv(src),inv(pip)),'pipette transfer');
let cl=mix(E.create('copper',20,.1),E.create('acid',20,6));assert.ok(E.copperState(cl).fraction>.35,'concentrated chloride green');mix(cl,E.create('water',200));assert.ok(E.copperState(cl).fraction<.01,'dilution reverses green');
let legacy={mix:{copper:1,acid:1},solid:{precip:.5},vol:20,chloride:1};E.prepare(legacy);assert.equal(legacy.schema,3);assert.equal(legacy.solid.cuOH2,.5);assert.ok(Math.abs(inv(legacy).charge)<1e-6);assert.ok(legacy.warnings.length);
// CO₂ from room air: open limewater clouds (CaCO₃) and its pH falls; closed or neutral solutions take up nothing; the air ledger keeps atoms balanced.
{const lime=E.create('calciumHydroxide',50);lime.type='beaker';E.react(lime,{temperature:25});const b=inv(lime),pH0=E.ph(lime);
 const x0=E.absorbCO2(lime,1);assert.ok(x0>5e-6&&x0<5e-5,'two-film uptake ≈ 1.8e-5 mmol/s for 0.02 M OH⁻ over 20 cm²: '+x0);E.react(lime,{temperature:25});
 for(let s=0;s<120;s++){E.absorbCO2(lime,60);E.react(lime,{temperature:25});}
 assert.ok(lime.solid.caCO3>.05&&E.ph(lime)<pH0,'limewater turns cloudy and less basic');same(b,inv(lime),'CO2 uptake ledger');
 const shut=E.create('calciumHydroxide',50);shut.type='beaker';shut.closed=true;assert.equal(E.absorbCO2(shut,60),0,'closed vessel');
 const brine=E.create('salt',50);E.react(brine,{temperature:25});assert.equal(E.absorbCO2(brine,60),0,'neutral solution: physical uptake not modelled');}
// HCl over its solution (Perry Tables 2-9/2-10): azeotrope ≈20 %/108.6 °C, 37 % acid ≈19 kPa HCl at 20 °C (SDS), dilute acid does not fume;
// releasing HCl conserves atoms (H⁺ + Cl⁻ → HCl gas) and only an open vessel loses it.
{const az=E.hclVapour(E.create('acid',100,6));assert.ok(Math.abs(az.w-20.2)<1&&Math.abs(az.bp-108.6)<3,'6 M ≈ azeotrope ('+az.bp.toFixed(1)+' °C)');
 const conc=E.hclVapour(E.create('acid',100,12),20);assert.ok(conc.pHCl>12&&conc.pHCl<30&&conc.mist>.9,'12 M fumes, p(HCl) '+conc.pHCl.toFixed(1)+' kPa');assert.ok(conc.bp>45&&conc.bp<65,'37 % boils ≈ 48–61 °C');
 assert.equal(E.hclVapour(E.create('acid',100,1)).mist,0,'1 M does not fume');assert.equal(E.hclVapour(E.create('base',100,1)),null,'no HCl, no model');
 const v=E.create('acid',100,12);v.type='beaker';const before=inv(v);const r=E.releaseHCl(v,600);assert.ok(r.hcl>1&&v.gas.HClg===r.hcl,'HCl leaves as gas');same(before,inv(v),'HCl release');
 const shut=E.create('acid',100,12);shut.closed=true;assert.equal(E.releaseHCl(shut,600).hcl,0,'closed vessel keeps HCl');
 const hot=E.create('acid',100,1);hot.type='beaker';hot.temperature=100;const h0=inv(hot);for(let i=0;i<100;i++)E.releaseHCl(hot,60,{heated:true});same(h0,inv(hot),'heated release');assert.ok(hot.ions.H/hot.vol>1.2,'dilute acid concentrates toward the azeotrope while boiling down');checks+=5;}
console.log(`PASS: ${E.catalogue.length} stocks, ${E.rules.length} reaction rules, ${checks} atom/charge checks, chains/conditions/transfers/migration.`);
