const assert=require('node:assert/strict'),E=require('./dist/engine.js'),O=require('./dist/lab-ops.js');
let n=0;
function totals(vs){const r={vol:0,e:{},charge:0};for(const v of vs){const a=E.inventory(v);r.vol+=v.vol;r.charge+=a.charge;for(const[k,x]of Object.entries(a.elements))r.e[k]=(r.e[k]||0)+x}return r}
function same(before,vs,volume=true){const a=totals(vs);if(volume)assert.ok(Math.abs(a.vol-before.vol)<1e-7,'solvent volume conservation');assert.ok(Math.abs(a.charge-before.charge)<1e-6,'charge');for(const k of new Set([...Object.keys(a.e),...Object.keys(before.e)]))assert.ok(Math.abs((a.e[k]||0)-(before.e[k]||0))<1e-6,'atoms '+k);n++}
let a=E.create('copper',100,.1),pip=O.blank(1);let b=totals([a,pip]);assert.equal(O.move(a,pip,5).amount,1);assert.equal(a.vol,99);same(b,[a,pip]);
let cap=O.blank(10);cap.closed=true;b=totals([a,cap]);assert.equal(O.move(a,cap,5).amount,0);same(b,[a,cap]);
let cup=E.create('copper',10,.1),base=E.create('base',20,.1);cup.cap=250;O.move(base,cup,20);assert.ok(cup.solid.cuOH2>.99);
let recv=O.blank(250),paper=O.blank(0);b=totals([cup,recv,paper]);O.filter(cup,recv,paper,15);same(b,[cup,recv,paper]);assert.ok(paper.solid.cuOH2>.49);assert.ok(cup.solid.cuOH2>.49);assert.ok(!recv.solid.cuOH2);O.filter(cup,recv,paper,99);same(b,[cup,recv,paper]);assert.ok(paper.solid.cuOH2>.99);
// Dissolved ions pass the filter rather than turning into an invented pure reagent.
assert.ok(recv.ions.Na>1.99&&recv.ions.SO4>.99);
const acid=E.create('acid',30,.1);acid.cap=250;b=totals([paper,acid]);O.solid(paper,acid);same(b,[paper,acid]);assert.ok(acid.ions.Cu>.99);assert.ok((acid.solid.cuOH2||0)<1e-5);
let suspended=O.blank(100);suspended.solid={cuOH2:1};suspended.vol=10;recv=O.blank(100);b=totals([suspended,recv]);O.move(suspended,recv,5,{suspended:true});same(b,[suspended,recv]);assert.ok(recv.solid.cuOH2>.49);
// A settled decant retains the solid and its dissolved portion still follows the liquid.
let settled=O.blank(100);settled.solid={cuOH2:1};settled.vol=10;recv=O.blank(100);O.move(settled,recv,5);assert.equal(settled.solid.cuOH2,1);assert.ok(!recv.solid.cuOH2);
let salt=E.create('salt',10,1),distillate=O.blank(100);b=totals([salt,distillate]);O.evaporate(salt,distillate,10);same(b,[salt,distillate]);assert.equal(salt.vol,0);assert.equal(salt.ions.Na,10);assert.equal(salt.ions.Cl,10);assert.deepEqual(distillate.ions,{});assert.ok(salt.dryResidue);
// Rehydration restores the same ion inventory, without duplicating dry residue.
let water=E.create('water',10);b=totals([water,salt]);O.move(water,salt,10);same(b,[water,salt]);assert.equal(salt.ions.Na,10);
let volatile=E.create('acid',10,1);b=totals([volatile,distillate]);assert.equal(O.evaporate(volatile,distillate,1),0);same(b,[volatile,distillate]);
const source=O.blank(100),collector=O.blank(10);source.closed=true;source.gas.H2=1;b=totals([source,collector]);for(let i=0;i<100;i++)O.collectGas(source,collector,.1);same(b,[source,collector]);assert.ok(collector.gas.H2*24.45<=10+1e-7);assert.ok(source.gas.H2>0.5);
const hot=O.blank(100);hot.temperature=25;hot.vol=10;O.thermal(hot,{type:'hotplate',power:true,setpoint:200},1);assert.ok(hot.temperature>25&&hot.temperature<100);const temp=hot.temperature;O.thermal(hot,null,1);assert.ok(hot.temperature<temp&&hot.temperature>25);n++;
const boat=O.blank(0);boat.solid={metalCopper:1};assert.ok(Math.abs(O.mass(boat)-.063546)<1e-8);n++;
for(const bad of [-1,NaN,Infinity]){const source=E.create('salt',10,1),target=O.blank(100),paper=O.blank(0),before=totals([source,target,paper]);assert.equal(O.move(source,target,bad).amount,0);assert.equal(O.evaporate(source,target,bad),0);assert.equal(O.collectGas(source,target,bad),0);O.solid(source,target,bad);same(before,[source,target,paper]);}
const sealed=O.blank(100);sealed.closed=true;const evaporating=E.create('salt',10,1);b=totals([sealed,evaporating]);assert.equal(O.evaporate(evaporating,sealed,1),0);same(b,[sealed,evaporating]);
assert.equal(salt.dryResidue,false,'rehydration clears dry-residue label');n++;
const cold=O.blank(100);cold.temperature=5;O.thermal(cold,null,1);assert.ok(cold.temperature>5&&cold.temperature<25);n++;
const warm=E.create('water',10);warm.temperature=80;const cool=E.create('water',10);cool.cap=100;cool.temperature=20;O.move(warm,cool,10);assert.equal(cool.temperature,50);assert.equal(cool.lastConditions.temperature,50,'reaction uses mixed temperature');n++;
console.log(`PASS: ${n} physical checks: finite pipetting, lids, filtration chain, suspension/decant, dry residue, condensation, gas capacity, gradual temperature, invalid input and mixed-temperature conservation.`);
