// Converts a PHREEQC-format database (llnl.dat, USGS phreeqc3, public domain) into the JSON the solver loads.
// Usage: node build-thermo.cjs thermo-db/raw/llnl.dat
// Every species/phase is rewritten in terms of component (master) species. Redox is DECOUPLED: each valence
// state is its own component, so electron transfer never happens by equilibrium alone (it needs a kinetic rule).
// Species that only exist through an electron-transfer relation are excluded and listed in the output.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const src=process.argv[2];if(!src)throw Error('usage: node build-thermo.cjs <llnl.dat>');
const text=fs.readFileSync(src,'utf8'),lines=text.split(/\r?\n/);
const TGRID=Array.from({length:41},(_,i)=>i*5); // 0–200 °C

// Components available in the lab model (llnl master species). Valence states are separate components.
const COMPONENTS=['H+','H2O','O2','Na+','K+','Li+','Ca+2','Mg+2','Ba+2','Sr+2','Al+3','SiO2','B(OH)3','HPO4-2','F-','Cl-','Br-','I-',
 'SO4-2','HS-','HCO3-','NO3-','NO2-','NH3','Fe+2','Fe+3','Mn+2','MnO4-','Cu+2','Cu+','Zn+2','Ag+','Pb+2','Ni+2','Co+2','Cr+3','CrO4-2','HAcetate'];
const norm=n=>n.trim().replace(/\+1$/,'+').replace(/-1$/,'-');
const charge=n=>{const m=norm(n).match(/([+-])(\d*\.?\d*)$/);return m?(m[1]==='+'?1:-1)*(m[2]?Number(m[2]):1):0;};
function terms(side){const out={};for(let t of side.split(/\s+\+\s+/)){t=t.trim();if(!t)continue;const m=t.match(/^(\d*\.?\d+)\s*(.+)$/);
 const[c,n]=m&&!/^\d/.test(m[2])&&!(m[2].startsWith('(')&&/^\d/.test(t)&&!/\s/.test(t))?[Number(m[1]),m[2]]:[1,t];out[norm(n)]=(out[norm(n)]||0)+c;}return out;}
function parseReaction(s){const[l,r]=s.split('=');return{lhs:terms(l),rhs:terms(r)};}
// llnl.dat log K(T) analytic: A1 + A2·T + A3/T + A4·log10 T + A5/T²  (T in K)
const analytic=(a,T)=>a[0]+a[1]*T+a[2]/T+a[3]*Math.log10(T)+a[4]/(T*T);
function grid(rec){const T0=298.15,R=8.314462618;return TGRID.map(t=>{const T=t+273.15;
 if(rec.analytic)return analytic(rec.analytic,T)+(rec.addLogK||[]).reduce((a,[c,an])=>a+c*analytic(an,T),0);
 return rec.logK-(rec.dH||0)*1000/(Math.LN10*R)*(1/T-1/T0);});}

// ---- read sections ----
let section='',masters=[],named={},species=[],phases=[],model={},cur=null,pendingPhase=null,lastModelKey=null;
const optionsOf=(rec,l)=>{const m=l.trim().match(/^-?(\w+)\s*(.*)$/);if(!m)return;const key=m[1].toLowerCase(),val=m[2].replace(/#.*$/,'').trim();
 if(key==='log_k')rec.logK=Number(val.split(/\s+/)[0]);
 else if(key==='delta_h'){const[v,u]=val.split(/\s+/);rec.dH=Number(v)*(/kcal/i.test(u||'')?4.184:1);}
 else if(key==='analytic'||key==='analytical_expression'){const a=val.split(/\s+/).map(Number).filter(Number.isFinite);while(a.length<5)a.push(0);rec.analytic=a.slice(0,5);}
 else if(key==='llnl_gamma')rec.a0=Number(val);else if(key==='co2_llnl_gamma')rec.co2=true;
 else if(key==='add_logk'){const[n,c]=val.split(/\s+/);(rec.addLogKNames||(rec.addLogKNames=[])).push([Number(c||1),n]);}
 else if(key==='mass_balance')rec.massBalance=true;};
for(const raw of lines){const l=raw.replace(/\s+$/,'');if(!l.trim()||l.trim().startsWith('#'))continue;
 // Explicit keyword list: some mineral names (e.g. UOFOH) are also all-caps.
 if(/^(LLNL_AQUEOUS_MODEL_PARAMETERS|NAMED_EXPRESSIONS|SOLUTION_MASTER_SPECIES|SOLUTION_SPECIES|PHASES|EXCHANGE_MASTER_SPECIES|EXCHANGE_SPECIES|SURFACE_MASTER_SPECIES|SURFACE_SPECIES|RATES|END)\s*$/.test(l)){section=l.trim();cur=null;pendingPhase=null;continue;}
 if(section==='LLNL_AQUEOUS_MODEL_PARAMETERS'){const t=l.trim();if(/^-[a-z]/i.test(t)){lastModelKey=t.slice(1).toLowerCase();model[lastModelKey]=[];}else model[lastModelKey].push(...t.split(/\s+/).map(Number));continue;}
 if(section==='NAMED_EXPRESSIONS'){const t=l.trim();if(!t.startsWith('-')&&!/^log_k\s/i.test(t)){cur={name:t};named[t]=cur;}else optionsOf(cur,t);continue;}
 if(section==='SOLUTION_MASTER_SPECIES'){const p=l.trim().split(/\s+/);masters.push({element:p[0],species:norm(p[1]),gfw:Number(p[4])});continue;}
 if(section==='SOLUTION_SPECIES'){if(l.includes('=')&&!l.trim().startsWith('-')){const r=parseReaction(l.replace(/#.*$/,''));cur={...r,line:l.trim()};cur.name=Object.keys(r.rhs)[0];species.push(cur);}else if(cur)optionsOf(cur,l);continue;}
 if(section==='PHASES'){if(!/^\s/.test(l)){pendingPhase={name:l.trim()};cur=null;continue;}
  if(pendingPhase&&l.includes('=')&&!l.trim().startsWith('-')){const r=parseReaction(l.replace(/#.*$/,''));cur={...r,name:pendingPhase.name,formula:Object.keys(r.lhs)[0],line:l.trim()};phases.push(cur);pendingPhase=null;}else if(cur)optionsOf(cur,l);continue;}}
for(const rec of [...species,...phases])if(rec.addLogKNames)rec.addLogK=rec.addLogKNames.map(([c,n])=>[c,named[n].analytic]);

// ---- rewrite to components ----
const compSet=new Set(COMPONENTS),def=new Map();for(const s of species)if(!def.has(s.name))def.set(s.name,s);
const allMasters=new Set(masters.map(m=>m.species).concat(['H+','H2O','O2']));
const add=(a,b,k)=>{for(const[n,c]of Object.entries(b))a[n]=(a[n]||0)+k*c;return a;};
const memo=new Map();
// Returns {comp:{component:coef}, logK:[grid]} for log a(S) = logK + Σ coef·log a(component), or null.
function expand(name,stack=new Set()){if(compSet.has(name))return{comp:{[name]:1},logK:TGRID.map(()=>0)};
 if(allMasters.has(name))return null; // master species of an element outside the lab component set
 if(memo.has(name))return memo.get(name);const r=def.get(name);if(!r||stack.has(name))return null;stack.add(name);
 const out={comp:{},logK:grid(r)};let ok=true;
 const use=(n,k)=>{if(n===name)return;const e=allMasters.has(n)&&!compSet.has(n)?null:expand(n,stack);if(!e){ok=false;return;}add(out.comp,e.comp,k);e.logK.forEach((v,i)=>out.logK[i]+=k*v);};
 for(const[n,c]of Object.entries(r.lhs))use(n,c);for(const[n,c]of Object.entries(r.rhs))if(n!==name)use(n,-c);
 stack.delete(name);const res=ok?out:null;memo.set(name,res);return res;}
// Raw relation of a valence component to the other components (e.g. Fe+3 = Fe+2 + 0.25 O2 + H+ − 0.5 H2O).
function rawRelation(c){const r=def.get(c);if(!r)return null;const out={comp:{},logK:grid(r)};
 for(const[n,k]of Object.entries(r.lhs)){const e=expand(n);if(!e)return null;add(out.comp,e.comp,k);e.logK.forEach((v,i)=>out.logK[i]+=k*v);}
 for(const[n,k]of Object.entries(r.rhs))if(n!==c){const e=expand(n);if(!e)return null;add(out.comp,e.comp,-k);e.logK.forEach((v,i)=>out.logK[i]-=k*v);}return out;}
const ELEMENT_OF={};for(const m of masters){const el=m.element.replace(/\(.*\)$/,'');if(compSet.has(m.species))ELEMENT_OF[m.species]=el;}
ELEMENT_OF['O2']='O';
// Remove O2 (electron carrier) by switching to another valence component of the same element.
function decouple(e,selfName){const O=e.comp.O2||0;if(Math.abs(O)<1e-9){delete e.comp.O2;return e;}
 // Dissolved/gaseous O2 itself (O(0)) is a real component, not an electron carrier.
 if(Object.keys(e.comp).every(k=>k==='O2'||k==='H2O'||k==='H+')&&(selfName==='O2'||selfName===null))return e;
 for(const[m,a]of Object.entries(e.comp)){if(m==='O2'||m==='H+'||m==='H2O')continue;const el=ELEMENT_OF[m];
  for(const m2 of COMPONENTS)if(m2!==m&&ELEMENT_OF[m2]===el){const rel=rawRelation(m2);if(!rel||!rel.comp[m])continue;const k=a/rel.comp[m],o=k*(rel.comp.O2||0);
   if(Math.abs(o-O)<1e-6){const comp=add({...e.comp},rel.comp,-k);comp[m2]=(comp[m2]||0)+k;const out={comp,logK:e.logK.map((v,i)=>v-k*rel.logK[i])};
    for(const n of Object.keys(out.comp))if(Math.abs(out.comp[n])<1e-9)delete out.comp[n];if(!out.comp.O2)return out;}}}
 return null;}
const clean=c=>Object.fromEntries(Object.entries(c).filter(([,v])=>Math.abs(v)>1e-9).map(([k,v])=>[k,+v.toFixed(6)]));

// ---- molar mass from formula text ----
const AW={H:1.008,Li:6.94,B:10.81,C:12.011,N:14.007,O:15.999,F:18.998,Na:22.990,Mg:24.305,Al:26.982,Si:28.085,P:30.974,S:32.06,Cl:35.45,K:39.098,Ca:40.078,Cr:51.996,Mn:54.938,Fe:55.845,Co:58.933,Ni:58.693,Cu:63.546,Zn:65.38,Br:79.904,Sr:87.62,Ag:107.868,I:126.904,Ba:137.327,Pb:207.2};
function molarMass(f){let total=0;for(const part of f.split(':')){const m=part.match(/^(\d*\.?\d+)?(.*)$/),k=m[1]?Number(m[1]):1;const v=formulaMass(m[2]);if(v==null)return null;total+=k*v;}return +total.toFixed(3);}
function formulaMass(s){let i=0;const parse=()=>{let sum=0;while(i<s.length){const ch=s[i];if(ch==='('){i++;const v=parse();if(v==null)return null;i++;const n=num();sum+=v*n;}else if(ch===')')return sum;
 else{const m=s.slice(i).match(/^([A-Z][a-z]?)/);if(!m||AW[m[1]]==null)return null;i+=m[1].length;sum+=AW[m[1]]*num();}}return sum;};const num=()=>{const m=s.slice(i).match(/^\d*\.?\d+/);if(!m)return 1;i+=m[0].length;return Number(m[0]);};
 const v=parse();return v;}

// ---- assemble ----
const excluded={species:[],phases:[]},outSpecies=[],outPhases=[];
const inScope=c=>Object.keys(c).every(k=>compSet.has(k));
for(const s of species){if(s.massBalance){excluded.species.push(s.name+' (polysulfide mass balance)');continue;}
 const e0=compSet.has(s.name)?{comp:{[s.name]:1},logK:TGRID.map(()=>0)}:expand(s.name);if(!e0)continue;if(!inScope(e0.comp))continue;
 const e=decouple({comp:{...e0.comp},logK:e0.logK.slice()},s.name);if(!e){excluded.species.push(s.name+' (redox-coupled)');continue;}
 if(outSpecies.some(x=>x.name===s.name))continue;
 outSpecies.push({name:s.name,z:charge(s.name),a0:s.a0??null,co2:!!s.co2,comp:clean(e.comp),logK:e.logK.map(v=>+v.toFixed(4)),tData:!!s.analytic||!!s.dH});}
for(const p of phases){const r={...p.rhs};for(const[n,c]of Object.entries(p.lhs))if(n!==p.formula)r[n]=(r[n]||0)-c;
 const e={comp:{},logK:grid(p).map(v=>v)};let ok=true;
 // log IAP = Σ r·log a; SI = log IAP − logK(phase). Express r in components; component logK shifts move into the phase constant.
 for(const[n,c]of Object.entries(r)){const x=expand(n);if(!x){ok=false;break;}add(e.comp,x.comp,c);x.logK.forEach((v,i)=>e.logK[i]-=c*v);}
 if(!ok||!inScope(e.comp))continue;const d=decouple(e,null);if(!d){excluded.phases.push(p.name+' (redox: needs electron transfer)');continue;}
 const hyd=p.formula.match(/:(\d*\.?\d+)?H2O$/);
 outPhases.push({name:p.name,formula:p.formula,gas:/\(g\)$/.test(p.name),comp:clean(d.comp),logK:d.logK.map(v=>+v.toFixed(4)),M:molarMass(p.formula),hydrate:hyd?Number(hyd[1]||1):0,tData:!!p.analytic||!!p.dH});}
// Supplements for lab phases missing from llnl.dat, each with its own source. Fresh Cu(OH)₂ is the blue precipitate
// students see; without it the model would wrongly give black tenorite (CuO) at room temperature.
const OHs=outSpecies.find(s=>s.name==='OH-'),CO3s=outSpecies.find(s=>s.name==='CO3-2'),ten=phases.find(p=>p.name==='Tenorite');
const vh=(k25,dH)=>TGRID.map(t=>+(k25-(dH||0)*1000/(Math.LN10*8.314462618)*(1/(t+273.15)-1/298.15)).toFixed(4));
const UBC='UBC Ksp table at 25 °C (as engine.js)',WISC='UW–Madison Ksp table at 25 °C (as engine.js)';
// Ksp-based supplements: log K in component form; T-dependence only through Kw / carbonate (constant Ksp) — estimates.
const SUP=[
 // ΔH unknown: log K held at its 25 °C value. Borrowing tenorite's ΔH made hot CuSO4 solutions "precipitate" Cu(OH)2,
 // which does not happen in practice; on heating, the Cu(OH)2 → CuO rule handles the real change.
 {name:'Cu(OH)2',formula:'Cu(OH)2',comp:{'Cu+2':1,'H2O':2,'H+':-2},logK:vh(Math.log10(1.6e-19)-2*OHs.logK[5]),source:WISC+'; temperature dependence unknown (held at 25 °C)'},
 {name:'Al(OH)3(a)',formula:'Al(OH)3',comp:{'Al+3':1,'H2O':3,'H+':-3},logK:vh(10.8,-26.5*4.184),source:'phreeqc.dat (USGS): amorphous Al(OH)3, the fresh precipitate (gibbsite forms only slowly)'},
 {name:'AgBr',formula:'AgBr',comp:{'Ag+':1,'Br-':1},logK:vh(Math.log10(5.4e-13)),source:UBC},
 {name:'AgI',formula:'AgI',comp:{'Ag+':1,'I-':1},logK:vh(Math.log10(8.5e-17)),source:UBC},
 {name:'Ag2SO4',formula:'Ag2SO4',comp:{'Ag+':2,'SO4-2':1},logK:vh(Math.log10(1.7e-5)),source:WISC},
 {name:'Ag2CO3',formula:'Ag2CO3',comp:{'Ag+':2,'HCO3-':1,'H+':-1},logK:CO3s.logK.map(k=>+(Math.log10(8.5e-12)-k).toFixed(4)),source:UBC},
 {name:'Ag2O',formula:'Ag2O',comp:{'Ag+':2,'H2O':1,'H+':-2},logK:OHs.logK.map(k=>+(Math.log10(4e-16)-2*k).toFixed(4)),source:WISC+' ((Ag+)(OH-))² convention'}];
for(const s of SUP)outPhases.push({...s,gas:false,M:molarMass(s.formula),hydrate:0,tData:false,supplement:true});
const comps=COMPONENTS.map(c=>{const m=masters.find(x=>x.species===c&&/\(/.test(x.element))||masters.find(x=>x.species===c);return{name:c,element:m?m.element:c,z:charge(c),gfw:m&&m.gfw?m.gfw:null};});
const out={meta:{source:'llnl.dat (thermo.com.V8.R6.230, LLNL; PHREEQC format by USGS, usgs-coupled/phreeqc3)',file:path.basename(src),md5:crypto.createHash('md5').update(text).digest('hex'),built:new Date().toISOString().slice(0,10),
 redox:'decoupled: each valence state is a component; electron transfer only through kinetic rules',tgrid:TGRID},
 model:{T:model.temperatures,A:model.dh_a,B:model.dh_b,bdot:model.bdot,co2:model.co2_coefs},components:comps,species:outSpecies,phases:outPhases,excluded};
const dir=path.join(__dirname,'dist','data');fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(path.join(dir,'thermo-llnl.json'),JSON.stringify(out));
fs.writeFileSync(path.join(__dirname,'dist','thermo-llnl.js'),'/* Generated by build-thermo.cjs from '+out.meta.file+' (md5 '+out.meta.md5+'). Do not edit. */\n(function(r){var d='+JSON.stringify(out)+';if(typeof module!=="undefined"&&module.exports)module.exports=d;else r.ThermoDB=d;})(typeof globalThis!=="undefined"?globalThis:this);\n');
console.log(`components ${comps.length}, species ${outSpecies.length}, phases ${outPhases.length} (gases ${outPhases.filter(p=>p.gas).length}), excluded species ${excluded.species.length}, phases ${excluded.phases.length}`);
