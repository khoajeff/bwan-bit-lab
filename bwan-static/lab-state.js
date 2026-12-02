/* Validate persisted state and equipment links without discarding finite material. */
(function(root){'use strict';
const E=typeof module==='object'?require('./engine.js'):root.ChemEngine;
const finite=(x,fallback)=>typeof x==='number'&&Number.isFinite(x)?x:fallback;
const liquidTypes=new Set(['bottle','beaker','flask','tube','pipette','micropipette','burette','cylinder','volumetric','funnel','sep','washbottle','waste']);
const solidTypes=new Set(['sample','spatula','weighboat','mortar','filterpaper']);
const canReceive=(o,solid=false)=>!!o&&(liquidTypes.has(o.type)||(solid&&solidTypes.has(o.type)));
function links(items){const byId=new Map(items.map(o=>[o.uid,o]));for(const o of items){
 for(const key of ['attachedTo','receiverUid','sourceUid','paperUid','targetUid','ownerUid'])if(o[key]!=null&&(!byId.has(o[key])||o[key]===o.uid))delete o[key];
 const seen=new Set([o.uid]);let p=o;while(p?.attachedTo){if(seen.has(p.attachedTo)){delete o.attachedTo;break}seen.add(p.attachedTo);p=byId.get(p.attachedTo)}
 if(o.paperUid&&byId.get(o.paperUid)?.type!=='filterpaper')delete o.paperUid;
 o.filterPaper=!!o.paperUid;o.stirbar=items.some(i=>i.type==='stirbar'&&i.attachedTo===o.uid);
 }return items;}
function normalize(s){if(!s||!Array.isArray(s.items))throw new Error('Invalid saved bench');const seen=new Set();let seq=Math.max(1,Math.floor(finite(s.seq,1)));let repaired=false;
 const clean=(input,isSample=false)=>{if(!input||typeof input!=='object')throw new Error('Invalid specimen');const o=JSON.parse(JSON.stringify(input));E.prepare(o);
 if(!isSample){if(!Number.isSafeInteger(o.uid)||o.uid<1||seen.has(o.uid)){while(seen.has(seq))seq++;o.uid=seq++;repaired=true}seen.add(o.uid);seq=Math.max(seq,o.uid+1);o.x=finite(o.x,500);o.y=finite(o.y,460);o.name=String(o.name||o.formula||'Mẫu');o.formula=String(o.formula||'');}
 o.temperature=Math.max(0,Math.min(200,finite(o.temperature,25)));o.angle=0;o.bubble=0;o.heated=false;o.power=false;o.valve=0;o.squeezed=false;o.airDrying=false;
 o.cap=o.type==='sample'||o.type==='spill'||solidTypes.has(o.type)?0:Math.max(o.vol,0,finite(o.cap,o.vol||100));if(o.type==='spill')delete o.aroundUid;if(o.type==='sample'&&!Number.isFinite(o.massG))o.massG=100;o.closed=typeof o.closed==='boolean'?o.closed:o.type==='bottle'||o.type==='gasjar';
 o.settling=Math.max(0,Math.min(1,finite(o.settling,1)));o.volumeSetting=Math.max(.1,Math.min(o.cap||5,finite(o.volumeSetting,o.type==='micropipette'?.5:5)));o.setpoint=Math.max(5,Math.min(o.type==='bath'?95:200,finite(o.setpoint,o.type==='icebath'?5:100)));return o;};
 const items=s.items.map(o=>clean(o));const sampleIds=new Set();const samples=(Array.isArray(s.samples)?s.samples:[]).map((o,i)=>{const v=clean(o,true);v.name=String(v.name||'Mẫu');if(!v.sampleId||sampleIds.has(v.sampleId))v.sampleId='recovered-'+i+'-'+seq++;sampleIds.add(v.sampleId);return v});links(items);
 const extra=s.physical&&typeof s.physical==='object'?s.physical:null;
 const camera=extra?.camera||{};const physical={env:extra?.env||{schema:3,vol:0,ions:{},solid:{},gas:{},water:0},mode:extra?.mode==='real'?'real':'study',view:extra?.view==='academic'?'academic':'explore',camera:{yaw:Math.max(-1.2,Math.min(1.2,finite(camera.yaw,0))),zoom:Math.max(.7,Math.min(3,finite(camera.zoom,1))),x:Math.max(-1500,Math.min(1500,finite(camera.x,0))),y:Math.max(-800,Math.min(800,finite(camera.y,0)))}};E.prepare(physical.env);
 return {items,samples,seq,log:Array.isArray(s.log)?s.log.filter(x=>typeof x==='string').slice(0,35):[],discoveries:s.discoveries&&typeof s.discoveries==='object'&&!Array.isArray(s.discoveries)?s.discoveries:{},stocks:s.stocks||{},physical:extra?physical:null,repaired};
}
const api={normalize,links,canReceive};if(typeof module==='object')module.exports=api;else root.LabState=api;
})(typeof globalThis!=='undefined'?globalThis:this);
