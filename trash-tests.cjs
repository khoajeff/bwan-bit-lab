// Trash bin: deleting removes the object with its mounted assembly and loose caps, keeps everything else,
// and moves the contents into the waste ledger so atoms, charge and solvent are conserved.
const assert=require('node:assert/strict'),E=require('./dist/engine.js'),O=require('./dist/lab-ops.js'),S=require('./dist/lab-state.js'),{discard}=require('./dist/trash.js');
let n=0;
function totals(vs){const r={vol:0,e:{},charge:0};for(const v of vs){const a=E.inventory(v);r.vol+=v.vol;r.charge+=a.charge;for(const[k,x]of Object.entries(a.elements))r.e[k]=(r.e[k]||0)+x}return r}
function same(a,b,label){assert.ok(Math.abs(a.vol-b.vol)<1e-9,label+': solvent');assert.ok(Math.abs(a.charge-b.charge)<1e-9,label+': charge');for(const k of new Set([...Object.keys(a.e),...Object.keys(b.e)]))assert.ok(Math.abs((a.e[k]||0)-(b.e[k]||0))<1e-9,label+': atoms '+k);n++}
const bench=()=>{const plate={...O.blank(0),uid:1,type:'hotplate'},cup={...E.create('copper',20,.1),uid:2,type:'beaker',cap:250,attachedTo:1},bar={...O.blank(0),uid:3,type:'stirbar',attachedTo:2},
 cap={...O.blank(0),uid:4,type:'loosecap',ownerUid:2},bottle={...E.create('base',100,.1),uid:5,type:'bottle'},tube={...O.blank(0),uid:6,type:'tubing',sourceUid:2,receiverUid:5};cup.solid={cuOH2:.3};cup.gas={CO2:.1};return[plate,cup,bar,cap,bottle,tube];};
{const items=bench(),env=O.blank(),before=totals([...items,env]);const r=discard(items[0],items,env);
 assert.deepEqual(r.removed.map(i=>i.uid).sort(),[1,2,3,4],'hotplate takes its beaker, the stir bar inside and the beaker cap');n++;
 assert.deepEqual(r.items.map(i=>i.uid),[5,6],'unrelated items stay');n++;
 same(before,totals([...r.items,...r.removed,env]),'matter conserved into the waste ledger');
 assert.ok(env.ions.Cu>1.99&&env.solid.cuOH2===.3&&env.gas.CO2===.1&&env.vol===20,'contents logged as waste');n++;
 const kept=S.links(r.items);assert.equal(kept.find(i=>i.uid===6).sourceUid,undefined,'tubing link to the deleted beaker is cleared');n++;}
{const items=bench(),env=O.blank();const r=discard(items[1],items,env);assert.deepEqual(r.removed.map(i=>i.uid).sort(),[2,3,4],'deleting the beaker leaves the hotplate it sat on');n++;}
{const items=bench(),env=O.blank(),loose={...E.create('acid',5,.1),uid:99,type:'sample'},before=totals([...items,loose,env]);const r=discard(loose,items,env);
 assert.equal(r.items.length,items.length,'object not on the bench (e.g. from the sample library) removes nothing else');same(before,totals([...r.items,loose,env]),'library sample matter goes to waste');}
console.log(`PASS: ${n} trash checks (assembly, caps, links, waste ledger conservation).`);
