/* BWAN general aqueous equilibrium solver. Data: ThermoDB built from llnl.dat by build-thermo.cjs.
 * Law of mass action + mass balance per component + charge balance (fixes pH), solved by Newton–Raphson
 * in log10 activities. Phases (minerals, salts, hydrates, gases at fixed pressure) join the system through
 * SI = 0 constraints; the assemblage is found by adding the most supersaturated candidate and dropping
 * phases whose amount turns negative (same strategy as PHREEQC).
 * Activity: B-dot (Helgeson 1969, llnl parameters), Drummond (1981) for neutral CO2/O2, other neutrals γ = 1,
 * a(H2O) ≈ 1 − 0.017·Σm. Trustworthy to I ≈ 1 mol/kg; above that results are flagged.
 * Redox is decoupled (each valence state is its own component): electron transfer needs a kinetic rule.
 * Units: mol, kg water, °C.
 */
(function(root){'use strict';
const DB=typeof module==='object'?require('./thermo-llnl.js'):root.ThermoDB;
const LN10=Math.LN10,MW=0.018015;
const COMP=DB.components.map(c=>c.name),CI=Object.fromEntries(COMP.map((c,i)=>[c,i])),HI=CI['H+'];
const pack=x=>{const idx=[],nu=[];let w=0;for(const[k,v]of Object.entries(x.comp)){if(k==='H2O'){w=v;continue;}idx.push(CI[k]);nu.push(v);}return{...x,idx,nu,w};};
const SPECIES=DB.species.filter(s=>s.name!=='H2O').map(pack),PHASES=DB.phases.map(pack),PHASE=Object.fromEntries(PHASES.map(p=>[p.name,p]));
// Very soluble salts use a molality-based solubility product Km(T) measured on binary saturated solutions
// (calibrate-solubility.cjs): SI = Σν·log m(free ion) − log Km. B-dot activities are not valid in those brines.
let CAL=null;try{CAL=typeof module==='object'?require('./solubility-calibration.js'):root.SolubilityCalibration;}catch(e){CAL=null;}
function applyCalibration(cal){for(const p of PHASES){p.logKdb=p.logKdb||p.logK;const c=cal?.phases?.[p.name];p.molal=!!c;p.logK=c?c.logKm:p.logKdb;p.calibrated=c?{src:c.src,est:c.est,range:c.range}:null;}}
applyCalibration(CAL);
const lerp=(a,t)=>{const x=Math.max(0,Math.min(199.999,t))/5,i=Math.floor(x);return a[i]+(a[i+1]-a[i])*(x-i);};
function dhParams(t){const T=DB.model.T;let i=0;while(i<T.length-2&&t>T[i+1])i++;const f=(t-T[i])/(T[i+1]-T[i]),g=k=>DB.model[k][i]+(DB.model[k][i+1]-DB.model[k][i])*f;return{A:g('A'),B:g('B'),bdot:g('bdot')};}
function logGamma(s,I,p,TK){
 if(s.z){const q=Math.sqrt(I);return -p.A*s.z*s.z*q/(1+(s.a0||4)*p.B*q)+p.bdot*I;}
 if(s.co2){const c=DB.model.co2;return((c[0]+c[1]*TK+c[2]/TK)*I-(c[3]+c[4]*TK)*I/(I+1))/LN10;}
 return 0;}
function gauss(A,b){const n=b.length;for(let k=0;k<n;k++){let p=k;for(let i=k+1;i<n;i++)if(Math.abs(A[i][k])>Math.abs(A[p][k]))p=i;
 if(Math.abs(A[p][k])<1e-300)A[p][k]=1e-300;[A[k],A[p]]=[A[p],A[k]];[b[k],b[p]]=[b[p],b[k]];
 for(let i=k+1;i<n;i++){const f=A[i][k]/A[k][k];if(!f)continue;for(let j=k;j<n;j++)A[i][j]-=f*A[k][j];b[i]-=f*b[k];}}
 const x=new Array(n).fill(0);for(let i=n-1;i>=0;i--){let s=b[i];for(let j=i+1;j<n;j++)s-=A[i][j]*x[j];x[i]=s/A[i][i];}return x;}

/* Speciate with a fixed assemblage.
 * totals: {component: mol} (system totals incl. what sits in assemblage phases); W: kg solvent water.
 * assemblage: phase names held at SI = target (0, or log p for entries in fixed{}). */
function speciate({totals,W=1,tC=25,assemblage=[],fixed={},guess={}}){
 const active=COMP.map((c,i)=>i).filter(i=>i!==HI&&i!==CI.H2O&&(totals[COMP[i]]||0)>1e-20);
 const on=new Set([...active,HI]);
 const sp=SPECIES.filter(s=>s.idx.every(i=>on.has(i)));
 const ph=assemblage.map(n=>PHASE[n]).filter(p=>p&&p.idx.every(i=>on.has(i)));
 const ui=[...active,HI],nU=ui.length,nP=ph.length,pos=Object.fromEntries(ui.map((c,k)=>[c,k]));
 const compSp=Object.fromEntries(ui.map(c=>[c,sp.findIndex(s=>s.name===COMP[c])])); // identity species of each component
 const logK=sp.map(s=>lerp(s.logK,tC)),pK=ph.map(p=>lerp(p.logK,tC)),TK=tC+273.15,dp=dhParams(tC);
 const u=ui.map(c=>guess[COMP[c]]??(c===HI?-7:Math.log10(Math.max(totals[COMP[c]],1e-30)/W)-.3));
 const n=ph.map(p=>guess['n:'+p.name]??0);
 let I=guess.I??0,aw=1,lg=sp.map(()=>0),m=sp.map(()=>0),converged=false,iter=0,err=Infinity;
 for(;iter<500;iter++){
  const law=Math.log10(aw);
  for(let i=0;i<sp.length;i++){const s=sp[i];let la=logK[i]+s.w*law;for(let k=0;k<s.idx.length;k++)la+=s.nu[k]*u[pos[s.idx[k]]];m[i]=10**Math.min(la-lg[i],3);}
  // Residuals: mass balance per component, charge balance (H+ row), SI rows for assemblage phases.
  const N=nU+nP,F=new Array(N).fill(0),J=Array.from({length:N},()=>new Array(N).fill(0)),scale=new Array(N).fill(0);
  for(let i=0;i<sp.length;i++){const s=sp[i],mi=m[i]*W;
   for(let a=0;a<s.idx.length;a++){const r=pos[s.idx[a]];if(r===nU-1)continue;F[r]+=s.nu[a]*mi;scale[r]+=Math.abs(s.nu[a]*mi);for(let b=0;b<s.idx.length;b++)J[r][pos[s.idx[b]]]+=LN10*s.nu[a]*s.nu[b]*mi;}
   if(s.z){F[nU-1]+=s.z*mi;scale[nU-1]+=Math.abs(s.z*mi);for(let b=0;b<s.idx.length;b++)J[nU-1][pos[s.idx[b]]]+=LN10*s.z*s.nu[b]*mi;}}
  for(let r=0;r<nU-1;r++){const c=COMP[ui[r]];F[r]-=totals[c];scale[r]=Math.max(scale[r],totals[c],1e-30);}
  for(let k=0;k<nP;k++){const p=ph[k];for(let a=0;a<p.idx.length;a++){const r=pos[p.idx[a]];if(r===nU-1)continue;F[r]+=p.nu[a]*n[k];J[r][nU+k]+=p.nu[a];}
   let si=(p.molal?0:p.w*law)-pK[k]-(fixed[p.name]??0);for(let a=0;a<p.idx.length;a++){const c=p.idx[a];si+=p.nu[a]*(u[pos[c]]-(p.molal?lg[compSp[c]]||0:0));J[nU+k][pos[c]]=p.nu[a];}F[nU+k]=si;scale[nU+k]=1;}
  scale[nU-1]=Math.max(scale[nU-1],1e-14*W);
  err=0;for(let r=0;r<N;r++){const e=Math.abs(F[r])/scale[r];if(e>err)err=e;}
  if(err<1e-10&&iter>1){converged=true;break;}
  for(let r=0;r<N;r++){F[r]/=scale[r];for(let c=0;c<N;c++)J[r][c]/=scale[r];}
  const d=gauss(J,F.map(v=>-v));let mx=0;for(let k=0;k<nU;k++)mx=Math.max(mx,Math.abs(d[k]));const lim=I>1?.5:1,f=mx>lim?lim/mx:1;
  for(let k=0;k<nU;k++)u[k]+=f*d[k];for(let k=0;k<nP;k++)n[k]+=f*d[nU+k];
  // Ionic strength, water activity and γ lag one iteration (fixed point), under-relaxed so concentrated brines
  // do not oscillate between Newton steps.
  let sumM=0,In=0;for(let i=0;i<sp.length;i++){sumM+=m[i];In+=.5*m[i]*sp[i].z*sp[i].z;}
  I=iter===0?Math.min(In,20):Math.min(20,I+.5*(Math.min(In,2*I+.1)-I));aw=Math.max(.2,aw+.5*(Math.max(.2,1-.017*sumM)-aw));
  for(let i=0;i<sp.length;i++)lg[i]=logGamma(sp[i],I,dp,TK);
 }
 const out={converged,iter,err,tC,W,I,aw,pH:-u[nU-1]-0,logaH:u[nU-1],u:{},n:{},molal:{},species:sp,totals};
 ui.forEach((c,k)=>out.u[COMP[c]]=u[k]);ph.forEach((p,k)=>out.n[p.name]=n[k]);sp.forEach((s,i)=>out.molal[s.name]=m[i]);
 out.gamma=Object.fromEntries(sp.map((s,i)=>[s.name,10**lg[i]]));
 out.SI=name=>{const p=PHASE[name];if(!p||!p.idx.every(i=>on.has(i)))return -Infinity;let si=(p.molal?0:p.w*Math.log10(aw))-lerp(p.logK,tC);for(let a=0;a<p.idx.length;a++){const c=p.idx[a];si+=p.nu[a]*(u[pos[c]]-(p.molal?lg[compSp[c]]||0:0));}return si;};
 out.validity=I<=1?'ok':I<=3?'approx':'outside';
 return out;}

/* Full equilibrium: find which candidate phases precipitate (or which existing ones dissolve).
 * Water of crystallisation (·nH2O in the formula) is taken from the solvent (outer iteration); the H2O in a
 * hydroxide's dissolution reaction is not bound water. */
function equilibrate({totals,W=1,tC=25,candidates=[],fixed={},initial=[]}){
 let asm=[...new Set([...initial,...Object.keys(fixed)])],res=null,Wfree=W;
 for(let outer=0;outer<4;outer++){
  for(let k=0;k<60;k++){
   res=speciate({totals,W:Wfree,tC,assemblage:asm,fixed,guess:res?{...res.u,...Object.fromEntries(Object.entries(res.n).map(([p,v])=>['n:'+p,v])),I:res.I}:{}});
   if(!res.converged){const last=asm.filter(p=>!(p in fixed)).pop();if(last){asm=asm.filter(p=>p!==last);continue;}break;}
   const neg=asm.filter(p=>!(p in fixed)&&res.n[p]<-1e-14*(1+Math.abs(res.n[p]))).sort((a,b)=>res.n[a]-res.n[b]);
   if(neg.length){asm=asm.filter(p=>p!==neg[0]);continue;}
   let best=null;for(const p of candidates){if(asm.includes(p))continue;const si=res.SI(p);if(si>1e-7&&(!best||si>best.si))best={p,si};}
   if(!best)break;asm.push(best.p);}
  const bound=asm.filter(p=>!(p in fixed)).reduce((a,p)=>a+(res?.n[p]||0)*(PHASE[p].hydrate||0)*MW,0),next=Math.max(W*1e-3,W-bound);
  if(Math.abs(next-Wfree)<1e-9*W)break;Wfree=next;}
 if(res)res.assemblage=asm,res.Wfree=Wfree;return res;}

// Phases that actually form within a lab session (nucleate and grow in seconds to hours). Thermodynamically stable but
// kinetically slow phases (hematite or goethite from solution, tenorite at room temperature, gibbsite, anhydrite,
// basic copper salts, quartz, dolomite…) are not offered as precipitates; they are reported as "kinetically inhibited".
const LAB=['Halite','Sylvite','Niter','Chalcanthite','Melanterite','Epsomite','Hexahydrite','Kieserite','Mirabilite','Thenardite','Arcanite','Antarcticite','Hydrophilite',
 'Nahcolite','Natron','Thermonatrite','Na2CO3:7H2O','Bischofite','Carnallite','Nitrobarite','Gypsum','Calcite','Barite','Celestite','Witherite','Strontianite',
 'Chlorargyrite','AgBr','AgI','Ag2SO4','Ag2CO3','Ag2O','Cu(OH)2','Fe(OH)2','Fe(OH)3','Al(OH)3(a)','Brucite','Portlandite','Zn(OH)2(epsilon)','ZnSO4:7H2O','ZnSO4:6H2O',
 'Molysite','Lawrencite','CuCl2','Glauberite','Chalcocyanite','MgSO4'].filter(p=>PHASE[p]);
// Composition of a phase or named solid as component totals (H+ is implicit through charge balance).
function recipe(name,mol){const p=PHASE[name];if(!p)return null;const t={};for(const[k,v]of Object.entries(p.comp))if(k!=='H+'&&k!=='H2O')t[k]=v*mol;return{totals:t,water:(p.comp.H2O||0)*mol*MW};}
function addTotals(a,b,k=1){for(const[c,v]of Object.entries(b))a[c]=(a[c]||0)+k*v;return a;}
function phaseTotals(name,mol){return recipe(name,mol)?.totals||{};}
function topSpecies(res,n=8){return Object.entries(res.molal).filter(([s])=>s!=='H2O').sort((a,b)=>b[1]-a[1]).slice(0,n);}

const api={DB,COMP,PHASE,SPECIES,LAB,applyCalibration,speciate,equilibrate,recipe,addTotals,phaseTotals,topSpecies,lerp,MW,logK:(name,t)=>lerp(PHASE[name].logK,t)};
if(typeof module==='object'&&module.exports)module.exports=api;else root.Geochem=api;
})(typeof globalThis!=='undefined'?globalThis:this);
