/* Physical operations for the finite aqueous model. Time, density and heat are illustrative. */
(function(root){'use strict';
const E=typeof module==='object'?require('./engine.js'):root.ChemEngine;
const blank=(cap=1e9)=>({schema:3,vol:0,cap,ions:{},solid:{},gas:{},water:0,origins:[],warnings:[]});
const copy=x=>JSON.parse(JSON.stringify(x));
const positive=x=>Number.isFinite(Number(x))&&Number(x)>0?Number(x):0;
function put(m,k,n){m[k]=(m[k]||0)+n;if(Math.abs(m[k])<1e-11)delete m[k]}
function moveMap(a,b,f){for(const[k,n]of Object.entries(a)){put(b,k,n*f);put(a,k,-n*f)}}
function move(from,to,ml,{suspended=false,react=true,heated=false}={}){
 if(!from||!to||from===to)return {amount:0,events:[]};
 E.prepare(from);E.prepare(to);if(from.closed||to.closed)return {amount:0,events:[]};
 const toCap=to.type==='spill'?1e9:(Number.isFinite(to.cap)?to.cap:1e9);
 const amount=Math.max(0,Math.min(positive(ml),from.vol,Math.max(0,toCap-to.vol)));
 if(!amount)return {amount:0,events:[]};const f=amount/from.vol,old=to.vol;
 moveMap(from.ions,to.ions,f);
 if(suspended){for(const[k,n]of Object.entries(from.solid)){if(to.type==='spill'&&(k==='sodium'||k==='potassium'||k==='lithium'||k==='calcium'))continue;put(to.solid,k,n*f);put(from.solid,k,-n*f)}}
 const water=from.water*f;from.water-=water;to.water+=water;
 from.vol-=amount;to.vol+=amount;to.temperature=((to.temperature||25)*old+(from.temperature||25)*amount)/to.vol;
 to.origins=[...new Set([...to.origins,...from.origins])];to.warnings=[...new Set([...to.warnings,...from.warnings])];
 from.wet=true;to.wet=true;to.dryResidue=false;
 return {amount,events:react?E.react(to,{temperature:to.temperature,heated}):[]};
}
function solid(from,to,f=1){if(!from||!to||from===to||!positive(f))return[];E.prepare(from);E.prepare(to);if(from.closed||to.closed)return[];const frac=Math.min(1,positive(f));moveMap(from.solid,to.solid,frac);if(Number.isFinite(from.massG)&&from.massG>0){const dm=from.massG*frac;from.massG=Math.max(0,from.massG-dm);if(!to.cap)to.massG=(to.massG||0)+dm;}to.origins=[...new Set([...to.origins,...from.origins])];to.warnings=[...new Set([...to.warnings,...from.warnings])];return to.type==='waste'||to.type==='spill'?[]:E.react(to,{temperature:to.temperature||25,heated:!!to.heated})}
function filter(from,receiver,paper,ml){
 if(!from||!receiver||!paper||from===receiver||from===paper||receiver===paper||from.closed||receiver.closed||paper.closed)return{amount:0,events:[]};
 E.prepare(from);E.prepare(paper);const v=from.vol;
 const r=move(from,receiver,ml,{react:false});if(r.amount&&v>0)moveMap(from.solid,paper.solid,r.amount/v);
 paper.origins=[...new Set([...paper.origins,...from.origins])];paper.wet=true;paper.warnings=[...new Set([...(paper.warnings||[]),'Lọc lý tưởng: kích thước hạt, hấp phụ và dịch mẹ bám chưa định lượng.'])];
 if(r.amount)r.events=receiver.type==='waste'?[]:E.react(receiver,{temperature:receiver.temperature||25});return r;
}
function evaporate(from,collector,ml){
 if(!from||!collector||from===collector)return 0;E.prepare(from);E.prepare(collector);if(from.closed||collector.closed)return 0;
 // Volatile solutes are explicitly excluded, so distillate is never falsely called pure.
 if(['H','OH','HCO3','CO3','I2','indicator','AcOH','CO2aq'].some(k=>(from.ions[k]||0)>1e-8))return 0;
 const n=Math.max(0,Math.min(positive(ml),from.vol,(Number.isFinite(collector.cap)?collector.cap:1e9)-collector.vol));if(!n)return 0;
 const f=n/from.vol,w=from.water*f;from.water-=w;collector.water+=w;from.vol-=n;collector.vol+=n;collector.wet=true;
 if(from.vol<1e-9){from.vol=0;from.dryResidue=Object.keys(from.ions).length>0;from.wet=false;}
 return n;
}
function evaporation(v){
 if(!v||v.vol<=0)return{enabled:false,reason:'empty',rate:0};
 if(v.closed)return{enabled:false,reason:'closed',rate:0};
 if(['H','OH','HCO3','CO3','I2','indicator','AcOH','CO2aq'].some(k=>(v.ions?.[k]||0)>1e-8))return{enabled:false,reason:'unsupported',rate:0};
 const temperature=Math.max(0,Math.min(100,v.temperature??25));
 // Accelerated classroom timing, not a vapour-pressure/airflow prediction.
 return{enabled:true,reason:'supported',rate:.002+.398*Math.pow(Math.max(0,temperature-25)/75,2)};
}
const weights={H:1.008,He:4.0026,Li:6.94,Be:9.0122,B:10.81,C:12.011,N:14.007,O:15.999,F:18.998,Ne:20.180,Na:22.990,Mg:24.305,Al:26.982,Si:28.085,P:30.974,S:32.06,Cl:35.45,Ar:39.948,K:39.098,Ca:40.078,Fe:55.845,Cu:63.546,Zn:65.38,Br:79.904,Sr:87.62,Ag:107.868,I:126.904,Ba:137.327};
function mass(v){E.prepare(v);if(!v.cap&&!(v.vol>0)&&Number.isFinite(v.massG)&&v.massG>0)return v.massG;let g=v.vol;for(const map of [v.ions,v.solid])for(const[k,n]of Object.entries(map))for(const[e,a]of Object.entries(E.species[k]?.elements||{}))g+=n*a*(weights[e]||0)/1000;return g;}
function collectGas(from,to,dt){if(!from||!to||!from.closed||to.closed||from===to||!positive(dt))return 0;E.prepare(from);E.prepare(to);let total=0;const free=Math.max(0,(positive(to.cap)-to.vol)/24.45-Object.values(to.gas).reduce((a,b)=>a+b,0));let room=free;for(const[k,n]of Object.entries(from.gas)){const take=Math.min(n,room,Math.max(.002,n)*positive(dt));put(from.gas,k,-take);put(to.gas,k,take);room-=take;total+=take;}return total;}
function thermal(o,source,dt){if(!o||!positive(dt))return false;const setpoint=Number.isFinite(source?.setpoint)?source.setpoint:100;const target=source?.power?Math.max(5,Math.min(o.vol>0?100:200,source.type==='bath'?Math.min(95,setpoint):source.type==='icebath'?5:setpoint)):25;const rate=source?.power?.12:.025;const before=Number.isFinite(o.temperature)?o.temperature:25;o.temperature=target+(before-target)*Math.exp(-Math.min(1,dt)*rate);o.heated=!!source?.power&&target>25;return Math.abs(o.temperature-before)>0.001;}
const api={blank,copy,move,solid,filter,evaporate,evaporation,mass,collectGas,thermal};if(typeof module==='object')module.exports=api;else root.LabOps=api;
})(typeof globalThis!=='undefined'?globalThis:this);
