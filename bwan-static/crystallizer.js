/* Evaporation and crystallisation on top of the general equilibrium solver (geochem.js).
 * Physics on a fixed 0.05 s step: heating, boiling at the solution's own boiling point (p_sat·a_w = P), natural
 * evaporation by mass transfer, volatile solutes leaving with the vapour (HCl, NH3, CO2 from their gas SI).
 * Chemistry every 1 s: nucleation by classical nucleation theory (induction time and nucleus count depend on
 * supersaturation), growth/dissolution relaxing toward the solver's equilibrium, hydrates exchanging water with air.
 * Kinetic parameters (t0, B, nucleus density, τ, heat-loss) are ESTIMATES and are labelled as such in the UI.
 */
(function(root){'use strict';
const G=typeof module==='object'?require('./geochem.js'):root.Geochem;
const S=typeof module==='object'?require('./science.js'):root.Science;
const MW=G.MW,R=8.314462618;
// Phases allowed to nucleate: the shared lab list in geochem.js (kinetically slow phases are reported, not formed).
const LAB=G.LAB;
// Crystal densities g/cm³ (CRC, rounded); others default 2.5 (estimate).
const RHO={Halite:2.17,Sylvite:1.98,Niter:2.11,Chalcanthite:2.29,Chalcocyanite:3.60,Melanterite:1.90,Epsomite:1.68,Hexahydrite:1.76,Kieserite:2.57,Mirabilite:1.46,Thenardite:2.66,Arcanite:2.66,
 Antarcticite:1.71,Nahcolite:2.20,Natron:1.46,Gypsum:2.32,Calcite:2.71,Barite:4.48,Chlorargyrite:5.56,'Cu(OH)2':3.37,'Fe(OH)3':3.4,Nitrobarite:3.24,Bischofite:1.57,Molysite:2.90};
// Visual colours (qualitative, from typical appearance).
const COLOR={Chalcanthite:'#2f7fd8',Chalcocyanite:'#ecebe4',Melanterite:'#9fd4a8','Cu(OH)2':'#6bd3eb','Fe(OH)3':'#a5532a',Molysite:'#5a3b1e',CuCl2:'#4a8b5a',Lawrencite:'#d6e8c8'};
// Nucleation barrier B per phase (estimates reflecting common lab behaviour): NaCl/KCl crystallise at slight
// supersaturation; KNO3, CuSO4·5H2O and Glauber's salt readily stay supersaturated; default for the rest.
const KIN={t0:1,B:.6,Bphase:{Halite:.05,Sylvite:.05,Niter:.3,Chalcanthite:.4,Mirabilite:.5,Epsomite:.4,Melanterite:.4,Natron:.4},Nv:1e7,tauGrow:20,tauFast:2,tauDiss:15};
const SALTS=[['NaCl','Halite'],['KCl','Sylvite'],['KNO₃','Niter'],['CuSO₄·5H₂O','Chalcanthite'],['FeSO₄·7H₂O','Melanterite'],['MgSO₄·7H₂O','Epsomite'],['Na₂SO₄ (khan)','Thenardite'],
 ['Na₂SO₄·10H₂O','Mirabilite'],['K₂SO₄','Arcanite'],['CaCl₂·6H₂O','Antarcticite'],['MgCl₂·6H₂O','Bischofite'],['FeCl₃·6H₂O','Molysite',6],['NaHCO₃','Nahcolite'],['Na₂CO₃·10H₂O','Natron'],['Ba(NO₃)₂','Nitrobarite'],['ZnSO₄·7H₂O','ZnSO4:7H2O']].filter(s=>G.PHASE[s[1]]);
const Mof=(phase,extraW=0)=>G.PHASE[phase].M+extraW*18.015;
const ionCount=p=>Object.entries(G.PHASE[p].comp).filter(([k])=>k!=='H2O'&&k!=='H+').reduce((a,[,v])=>a+Math.abs(v),0)||1;
const base=f=>f.split(':')[0];

function create({solutes=[],waterG=50,tC=25,P=101.325,area=30e-4,vesselJK=60}={}){
 const st={t:0,T:tC,P,W:waterG/1000,W0:waterG/1000,sol:{},solids:{},nuc:{},lost:{},evaporated:0,events:[],chem:null,chemClock:0,area,vesselJK,
  mode:'off',power:300,eff:.7,UA:1.0,Troom:25,RH:.6,fan:false,bath:5,oven:null,dryNoted:false};
 for(const s of solutes)addSolid(st,s.phase,s.grams,s.extraWater||0);
 chemistry(st,0);return st;}
// Undissolved solid enters as crystals that dissolve with kinetics (excess stays solid when saturated).
function addSolid(st,phase,grams,extraWater=0){const p=G.PHASE[phase];if(!p||!(grams>0))return;const mol=grams/Mof(phase,extraWater);
 if(extraWater)st.W+=mol*extraWater*MW;const c=st.solids[phase]||(st.solids[phase]={n:0,N:0,added:true});c.n+=mol;c.N+=Math.max(1,Math.round(grams/.0005));} // ~0.5 mg grains
const Psat=t=>S.waterVaporPressure(t)*1000; // Pa
function bp(st){return S.boilingPoint(st.P/Math.max(.3,st.chem?.aw??1));}
function step(st,dt){st.t+=dt;const aw=st.chem?.aw??1,Wmin=Math.max(2e-4,.005*st.W0),liquid=st.W>Wmin;
 const solidG=Object.entries(st.solids).reduce((a,[p,c])=>a+c.n*G.PHASE[p].M,0),C=st.W*4184+solidG*1.0+st.vesselJK;let dm=0; // g water evaporated
 // Heat input: hotplate (power) or oven air (h·ΔT, h ≈ 1.5 W/K est). A liquid never exceeds its boiling point;
 // surplus heat evaporates water instead.
 if(st.mode==='boil'||st.mode==='oven'){const q=(st.mode==='boil'?st.power*st.eff-st.UA*(st.T-st.Troom):1.5*((st.oven??110)-st.T)),b=bp(st);
  if(liquid&&st.T>=b-1e-6&&q>0){dm=q*dt/S.latentVap(st.T);st.T=b;}else{st.T+=q*dt/C;if(liquid&&st.T>b)st.T=b;}}
 else{const target=st.mode==='cool'?st.bath:st.Troom,tau=st.mode==='cool'?120:600;st.T+=(target-st.T)*(1-Math.exp(-dt/tau));
  if(liquid&&st.mode!=='cool'){const k=st.fan?.02:.004,dp=Psat(st.T)*aw-st.RH*Psat(st.Troom);dm=Math.max(0,k*st.area*dp*.018015/(R*(st.T+273.15)))*1000*dt;}}
 if(dm>0&&liquid){dm=Math.min(dm,(st.W-Wmin*.999)*1000);st.W-=dm/1000;st.evaporated+=dm;volatiles(st,dm);
  if(st.mode==='boil'&&st.W<.1*st.W0&&Object.values(st.solids).some(c=>c.n>0))flag(st,'bump','Gần cạn: dung dịch đặc và tinh thể làm sôi bùng, có thể bắn — giảm lửa, dùng bát sứ, tắt bếp trước khi cạn hẳn.');}
 if(!liquid&&st.mode==='boil')flag(st,'dry','Đã cạn: tiếp tục đun cốc khô làm muối quá nhiệt và có thể làm nứt thủy tinh.');
 st.chemClock+=dt;if(st.chemClock>=(st.chemInterval||1)){chemistry(st,st.chemClock);st.chemClock=0;}}
function flag(st,id,text){if(st.events.some(e=>e.id===id))return;st.events.push({id,t:st.t,text,warn:true});}
// Vapour leaving the surface carries volatile solutes in the ratio of their partial pressures (ideal gas).
function volatiles(st,dmG){const c=st.chem;if(!c?.converged)return;const pw=Psat(st.T)*c.aw/101325,nw=dmG/18.015;
 for(const[g,air]of [['HCl(g)',0],['NH3(g)',0],['CO2(g)',10**-3.38]]){const p=G.PHASE[g];if(!p||!p.idx.every(i=>(st.sol[G.COMP[i]]||0)>0||G.COMP[i]==='H+'))continue;
  const pg=10**c.SI(g);let n=nw*(pg-air)/pw;const key=Object.keys(p.comp).find(k=>k!=='H+'&&k!=='H2O');n=Math.max(-st.sol[key]*.2,Math.min(n,.3*(st.sol[key]||0)));
  if(Math.abs(n)<1e-15)continue;st.sol[key]-=n;st.lost[g]=(st.lost[g]||0)+n;}}
function chemistry(st,dt){const liquid=st.W>Math.max(2e-4,.005*st.W0);
 if(!liquid){if(!st.driedOut)dryOut(st);st.chem=null;hydrates(st,dt);solidHydrolysis(st,dt);return;}
 st.driedOut=false;
 let c=G.speciate({totals:st.sol,W:st.W,tC:st.T,guess:st.chem?.converged?{...st.chem.u,I:st.chem.I}:{}});
 st.chem=c;if(!c.converged){flag(st,'model','Dung dịch quá đặc (lực ion '+c.I.toFixed(1)+' mol/kg): ngoài vùng mô hình hoạt độ; kết quả chỉ gần đúng.');}
 // Nucleation (classical theory): induction time t0·exp(B/ln²S); nuclei per litre Nv·exp(−B/ln²S).
 for(const p of LAB){if(st.solids[p]?.N>0)continue;const si=c.SI(p);if(!(si>0)){st.nuc[p]=0;continue;}
  const lnS=si*Math.LN10/ionCount(p),x=Math.exp(-(KIN.Bphase[p]??KIN.B)/(lnS*lnS));st.nuc[p]=(st.nuc[p]||0)+dt*x/KIN.t0;
  if(st.nuc[p]>=1){st.nuc[p]=0;const N=Math.max(1,Math.round(KIN.Nv*st.W*x));st.solids[p]={n:0,N};st.events.push({id:'nuc-'+p,t:st.t,text:'Tạo mầm '+G.PHASE[p].formula+' (SI = '+si.toFixed(2)+', ≈'+N.toExponential(1)+' mầm)'});}}
 growth(st,dt);}
// At dryness the remaining solutes crystallise at once (no time to supersaturate); whatever the solver still keeps
// dissolved in the last film of water is reported as mother-liquor residue.
function dryOut(st){st.driedOut=true;const sys={...st.sol};let bound=0;for(const[p,s]of Object.entries(st.solids)){for(const[k,v]of Object.entries(G.PHASE[p].comp))if(k!=='H+'&&k!=='H2O')sys[k]=(sys[k]||0)+v*s.n;bound+=s.n*(G.PHASE[p].hydrate||0)*MW;}
 const eq=G.equilibrate({totals:sys,W:st.W+bound,tC:Math.min(st.T,100),candidates:LAB,initial:Object.keys(st.solids).filter(p=>st.solids[p].n>0)});
 if(!eq?.converged){allocateResidue(st);return;}
 for(const p of eq.assemblage){if(!G.PHASE[p]||G.PHASE[p].gas)continue;const s=st.solids[p]||(st.solids[p]={n:0,N:Math.max(1,Math.round(KIN.Nv*st.W))});s.n=Math.max(0,eq.n[p]);}
 for(const p of Object.keys(st.solids))if(!eq.assemblage.includes(p)&&!st.solids[p].added)st.solids[p].n=0;
 const sol={...sys};let b2=0;for(const[p,s]of Object.entries(st.solids)){for(const[k,v]of Object.entries(G.PHASE[p].comp))if(k!=='H+'&&k!=='H2O')sol[k]=(sol[k]||0)-v*s.n;b2+=s.n*(G.PHASE[p].hydrate||0)*MW;}
 for(const k of Object.keys(sol))if(sol[k]<1e-15)delete sol[k];st.sol=sol;st.W=Math.max(1e-6,st.W+bound-b2);
 // Dry means no solution left: what the solver still calls dissolved becomes solid salt.
 if(Object.keys(sol).length)allocateResidue(st);else st.residue=null;}
// Too concentrated for the solver: the last film is assigned to neutral salts that the dissolved ions can form
// (largest stoichiometric amount first). Anything left is reported as residue.
function allocateResidue(st){const res={...st.sol};const cands=G.DB.phases.filter(p=>!p.gas&&G.PHASE[p.name]&&!('H+'in p.comp)&&Object.keys(p.comp).some(k=>k!=='H2O')&&Object.keys(p.comp).every(k=>k==='H2O'||(res[k]||0)>0));
 for(let guard=0;guard<10;guard++){let best=null;for(const q of cands){const ions=Object.entries(q.comp).filter(([k])=>k!=='H2O');const n=Math.min(...ions.map(([k,v])=>(res[k]||0)/v));
   const w=q.comp.H2O||0;if(n>1e-12&&(!best||n*ions.length>best.n*best.k+1e-15||(Math.abs(n*ions.length-best.n*best.k)<=1e-15&&w<best.w)))best={q:q.name,n,k:ions.length,w};} // ties: least hydrated
  if(!best)break;const s=st.solids[best.q]||(st.solids[best.q]={n:0,N:Math.max(1,Math.round(KIN.Nv*st.W))});s.n+=best.n;
  for(const[k,v]of Object.entries(G.PHASE[best.q].comp))if(k!=='H2O')res[k]-=v*best.n;}
 for(const k of Object.keys(res))if(res[k]<1e-12)delete res[k];st.sol=res;st.residue=Object.keys(res).length?res:null;
 st.events.push({id:'residue',t:st.t,text:'Cạn: dịch cuối quá đặc cho mô hình hoạt độ — chất tan còn lại được gán vào muối tương ứng (gần đúng).'});}
// Dry chlorides react with water vapour: MClz(s) + H2O(g) → oxide/hydroxide(s) + HCl(g). The equilibrium HCl
// pressure comes from llnl log K of the salt, the product and HCl(g); the rate is limited by HCl leaving the surface.
const PRODUCTS=['Hematite','Fe(OH)3','MgOHCl','Brucite','Periclase','Tenorite','Zincite','Portlandite','Lime','Gibbsite','Al(OH)3(a)'].filter(p=>G.PHASE[p]);
function solidHydrolysis(st,dt){const g=G.PHASE['HCl(g)'];if(!g)return;const TK=st.T+273.15,aw=Math.min(1,st.RH*Psat(st.Troom)/Psat(st.T)),lK=p=>G.lerp(G.PHASE[p].logKdb||G.PHASE[p].logK,Math.min(st.T,200));
 for(const p of Object.keys(st.solids)){const s=st.solids[p],P=G.PHASE[p];if(!(s.n>0)||!P.comp['Cl-'])continue;const cat=Object.keys(P.comp).filter(k=>!['Cl-','H2O','H+'].includes(k));if(cat.length!==1)continue;const c=cat[0];
  let best=null;for(const q of PRODUCTS){const Q=G.PHASE[q];if(!Q.comp[c]||Object.keys(Q.comp).some(k=>![c,'Cl-','H2O','H+'].includes(k)))continue;
   const a=P.comp[c]/Q.comp[c],z=P.comp['Cl-']-a*(Q.comp['Cl-']||0);if(z<=0||Math.abs(a*(Q.comp['H+']||0)+z-(P.comp['H+']||0))>1e-6)continue;
   const beta=(P.comp.H2O||0)-a*(Q.comp.H2O||0),logK=lK(p)-a*lK(q)-z*lK('HCl(g)'),pHCl=10**((logK-beta*Math.log10(aw))/z);
   if(!best||pHCl>best.p)best={q,a,z,p:pHCl};}
  if(!best||best.p<1e-12)continue;const k=st.fan?.02:.004,rate=k*st.area*best.p*101325/(R*TK)/best.z,x=Math.min(s.n,rate*dt);if(x<1e-15)continue;
  s.n-=x;const t=st.solids[best.q]||(st.solids[best.q]={n:0,N:s.N});t.n+=best.a*x;st.lost['HCl(g)']=(st.lost['HCl(g)']||0)+best.z*x;
  const key='hydro-'+p;if(best.p>1e-4&&!st.events.some(e=>e.id===key))st.events.push({id:key,t:st.t,warn:true,text:P.formula+' khô gặp hơi nước bị thủy phân → '+G.PHASE[best.q].formula+' + HCl↑ (p(HCl) cân bằng ≈ '+best.p.toExponential(1)+' atm ở '+st.T.toFixed(0)+' °C) — cần tủ hút.'});}}
function seed(st,phase){const c=st.chem;if(!c)return null;const p=phase||LAB.filter(x=>!(st.solids[x]?.n>0)).map(x=>[x,c.SI(x)]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1])[0]?.[0];
 if(!p)return null;const s=st.solids[p]||(st.solids[p]={n:0,N:0});s.N+=50;s.n+=1e-6;st.events.push({id:'seed-'+p+st.t,t:st.t,text:'Thả mầm '+G.PHASE[p].formula+': kết tinh bắt đầu ngay, không cần thời gian cảm ứng.'});return p;}
// Growth/dissolution toward the equilibrium assemblage of the phases that already have crystals.
function growth(st,dt){const have=Object.keys(st.solids).filter(p=>st.solids[p].N>0);if(!have.length)return;
 const sys={...st.sol};let bound=0;for(const p of have){const s=st.solids[p];for(const[k,v]of Object.entries(G.PHASE[p].comp))if(k!=='H+'&&k!=='H2O')sys[k]=(sys[k]||0)+v*s.n;bound+=s.n*(G.PHASE[p].hydrate||0)*MW;}
 const Wtot=st.W+bound;let eq=G.equilibrate({totals:sys,W:Wtot,tC:st.T,candidates:have,initial:have.filter(p=>st.solids[p].n>1e-12)});
 if(!eq?.converged){eq=G.equilibrate({totals:sys,W:Wtot,tC:st.T,candidates:have,initial:[]});if(!eq?.converged)return;}
 for(const p of have){const s=st.solids[p],target=Math.max(0,eq.n[p]||0),fast=G.lerp(G.PHASE[p].logK,st.T)<-4,tau=target>s.n?(fast?KIN.tauFast:KIN.tauGrow):KIN.tauDiss;s.n+=(target-s.n)*(1-Math.exp(-dt/tau));s.nMax=Math.max(s.nMax||0,s.n);
  // A dissolving grain vanishes in finite time (shrinking particle), not asymptotically; new crystals must nucleate.
  if(s.n<1e-12||(target<1e-15&&s.n<1e-3*s.nMax)){s.n=0;s.N=0;s.added=false;s.nMax=0;}}
 const sol={...sys};let b2=0;for(const p of have){const s=st.solids[p];for(const[k,v]of Object.entries(G.PHASE[p].comp))if(k!=='H+'&&k!=='H2O')sol[k]=(sol[k]||0)-v*s.n;b2+=s.n*(G.PHASE[p].hydrate||0)*MW;}
 for(const k of Object.keys(sol))if(sol[k]<1e-18)sol[k]=0;st.sol=sol;st.W=Math.max(1e-6,Wtot-b2);}
// Dry solids exchange water with air: the stable hydrate maximises n·log a_w(air) − log K (same ions, different water).
function hydrates(st,dt){const pAir=st.RH*Psat(st.Troom);
 for(const p of Object.keys(st.solids)){const s=st.solids[p];if(!(s.n>0))continue;const fam=G.DB.phases.filter(q=>q.formula&&base(q.formula)===base(G.PHASE[p].formula)&&!q.gas&&G.PHASE[q.name]);if(fam.length<2)continue;
  const aw=Math.min(1,pAir/Psat(st.T)),best=fam.map(q=>[q.name,(G.PHASE[q.name].w||0)*Math.log10(aw)-G.lerp(G.PHASE[q.name].logK,st.T)]).sort((a,b)=>b[1]-a[1])[0][0];
  if(best===p)continue;const dw=(G.PHASE[best].w||0)-(G.PHASE[p].w||0),tau=dw<0?Math.max(5,120*Math.exp(-(st.T-50)/20)):300,x=s.n*(1-Math.exp(-dt/tau));
  s.n-=x;const t=st.solids[best]||(st.solids[best]={n:0,N:s.N});t.n+=x;t.N=Math.max(t.N,s.N);
  const key='hyd-'+p+best;if(!st.events.some(e=>e.id===key))st.events.push({id:key,t:st.t,text:G.PHASE[p].formula+(dw<0?' mất nước → ':' hút ẩm → ')+G.PHASE[best].formula+' (áp suất hơi nước của không khí '+(pAir/1000).toFixed(2)+' kPa so với cân bằng ở '+st.T.toFixed(0)+' °C)'});}}
function crystals(st){return Object.entries(st.solids).filter(([,s])=>s.n>1e-9).map(([p,s])=>{const P=G.PHASE[p],g=s.n*P.M,rho=RHO[p]||2.5,size=10*Math.cbrt(g/rho/Math.max(1,s.N));
 return{phase:p,formula:P.formula,mol:s.n,grams:g,count:s.N,sizeMm:size,color:COLOR[p]||'#f3f3f0',calibrated:P.calibrated,densityEst:!RHO[p]};}).sort((a,b)=>b.grams-a.grams);}
// Phases that are supersaturated but kinetically inhibited in the lab (not nucleated by this model).
function inhibited(st,n=4){const c=st.chem;if(!c?.converged)return[];const lab=new Set(LAB);return G.DB.phases.filter(p=>!p.gas&&!lab.has(p.name)).map(p=>[p.name,c.SI(p.name)]).filter(x=>x[1]>.5).sort((a,b)=>b[1]-a[1]).slice(0,n);}
const api={create,step,addSolid,seed,crystals,inhibited,bp,LAB,SALTS,KIN,chemistry};
if(typeof module==='object'&&module.exports)module.exports=api;else root.Crystallizer=api;
})(typeof globalThis!=='undefined'?globalThis:this);
