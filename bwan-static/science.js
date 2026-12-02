/* BWAN quantitative models. Pure functions over ScienceData; no DOM.
 * Concentrations mol/L, volumes mL, temperatures °C at the API, kelvin internally.
 * Approximations (stated, not hidden): activities = concentrations, ΔCp = 0 in van 't Hoff,
 * ideal gas, dilute aqueous heat capacity ≈ water. Each function says what it omits.
 */
(function(root){'use strict';
const D=typeof module==='object'?require('./science-data.js'):root.ScienceData;
const R=D.constants.R,F=D.constants.F,T0=D.constants.T0;
const K=tC=>tC+273.15;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

/* ---------- Temperature dependence ---------- */
// ln(K2/K1) = −ΔH/R (1/T2 − 1/T1); ΔH in kJ/mol. ΔCp neglected: fine within ~±30 K of 25 °C.
function vantHoff(K25,dH,tC){return K25*Math.exp(-dH*1000/R*(1/K(tC)-1/T0));}
function Kw(tC=25){return vantHoff(D.water.Kw25,D.water.dH,tC);}
function Ka(system,i=0,tC=25){const a=D.acids[system];return vantHoff(10**-a.pKa[i],a.dH[i],tC);}
function kspAt(ksp25,dSolH,tC=25){return dSolH==null?ksp25:vantHoff(ksp25,dSolH,tC);}

/* ---------- Acid–base: exact charge balance ---------- */
// Systems are written from the fully protonated form with charge z0. Fraction that has lost i protons:
// α_i = Π(Ka_1..Ka_i)/h^i / Σ. Mean protons lost n̄ = Σ i·α_i; charge per mole = z0 − n̄.
const SYSTEMS={acetic:{z0:0},carbonic:{z0:0},bisulfate:{z0:-1},ammonium:{z0:1}};
function fractions(kas,h){const terms=[1];let p=1;for(const k of kas){p*=k/h;terms.push(p);}const s=terms.reduce((a,b)=>a+b,0);return terms.map(t=>t/s);}
function meanLost(kas,h){return fractions(kas,h).reduce((a,f,i)=>a+i*f,0);}
const METAL_Z={Fe3:3,Al:3,Cu:2,Zn:2,Fe2:2,Mg:2};
// Davies activity coefficient; reasonable to ionic strength ≈ 0.5 M, A(T) taken at 25 °C.
function davies(z,I){if(!z)return 1;const s=Math.sqrt(I);return 10**(-0.509*z*z*(s/(1+s)-0.3*I));}
/* comp: {cations:eq/L, anions:eq/L, fixed:eq/L, strongI (½Σcz² of non-reacting ions), acetic, carbonic, bisulfate, ammonium (total mol/L), metals:{Cu:…}}
 * Solves h + Σ positive = Kw/h + Σ negative by bisection on log h (monotonic). With activity, constants become
 * conditional (Ka' = Ka·γ(HA)/(γH·γA)) and ionic strength is iterated; reported pH = −log(γH·[H⁺]). */
function solvePH(comp,tC=25,{activity=true}={}){
 const sys=Object.keys(SYSTEMS).filter(s=>comp[s]>0),metals=Object.entries(comp.metals||{}).filter(([,c])=>c>0);
 const strongI=comp.strongI??.5*((comp.cations||0)+(comp.anions||0)+Math.abs(comp.fixed||0));
 let I=strongI,res;
 for(let iter=0;iter<(activity?6:1);iter++){
  const gm=z=>activity?davies(z,I):1,g1=gm(1),kw=Kw(tC)/(g1*g1),kas={},betas={};
  for(const s of sys)kas[s]=D.acids[s].pKa.map((_,i)=>{const z=SYSTEMS[s].z0-i;return Ka(s,i,tC)*gm(z)/(g1*gm(z-1));});
  for(const[m]of metals){const z=METAL_Z[m];betas[m]=10**D.hydrolysis[m]*gm(z)/(g1*gm(z-1));}
  const f=h=>{let q=h-kw/h+(comp.cations||0)-(comp.anions||0)+(comp.fixed||0);
   for(const s of sys)q+=comp[s]*(SYSTEMS[s].z0-meanLost(kas[s],h));
   for(const[m,c]of metals)q+=c*(METAL_Z[m]-betas[m]/(betas[m]+h));return q;};
  let lo=-16,hi=2;for(let i=0;i<90;i++){const mid=(lo+hi)/2;if(f(10**mid)>0)hi=mid;else lo=mid;}
  const h=10**((lo+hi)/2);res={pH:-Math.log10(g1*h),h,oh:kw/h,pKw:-Math.log10(Kw(tC)),I,gammaH:g1};
  // Recompute ionic strength from the speciated solution.
  let nI=strongI+.5*(h+kw/h);
  for(const s of sys)fractions(kas[s],h).forEach((a,i)=>{const z=SYSTEMS[s].z0-i;nI+=.5*comp[s]*a*z*z;});
  for(const[m,c]of metals){const z=METAL_Z[m],a=betas[m]/(betas[m]+h);nI+=.5*c*((1-a)*z*z+a*(z-1)**2);}
  if(Math.abs(nI-I)<1e-6*Math.max(1,I))break;I=Math.min(nI,1);
 }
 return res;
}
const STRONG_CAT={Na:1,K:1,Ca:2,Ba:2,Sr:2,Ag:1,Li:1},STRONG_AN={Cl:1,Br:1,I:1,NO3:1};
// Engine vessel (mmol, mL) → composition. Stored H⁺/OH⁻ are implied by electroneutrality, so they are not read.
function compositionFromVessel(v){
 if(!v||!(v.vol>0))return null;const i=v.ions||{},c=k=>(i[k]||0)/v.vol;
 const comp={cations:0,anions:0,fixed:0,metals:{},acetic:c('AcOH')+c('Ac'),carbonic:c('CO3')+c('HCO3'),bisulfate:c('SO4'),ammonium:c('NH4')};
 let I=0;
 for(const[k,z]of Object.entries(STRONG_CAT)){comp.cations+=z*c(k);I+=.5*c(k)*z*z;}
 for(const[k,z]of Object.entries(STRONG_AN)){comp.anions+=z*c(k);I+=.5*c(k)*z*z;}
 for(const m of Object.keys(METAL_Z))if(c(m)>0)comp.metals[m]=c(m);
 comp.fixed=-c('AlOH4')-2*c('ZnOH4');comp.strongI=I+.5*c('AlOH4')+2*c('ZnOH4');
 // A colourless trace indicator (≈1e-5 M) is neglected in the charge balance.
 return comp;
}
function vesselPH(v,tC){const comp=compositionFromVessel(v);return comp?solvePH(comp,tC??v.temperature??25).pH:null;}

/* Titration of acid (strong 'HCl' or weak 'acetic') with NaOH. Volumes mL, concentrations M. */
function titrationPH({acid='HCl',Ca,Va,Cb,Vb,tC=25,activity=true}){
 const V=Va+Vb,na=Ca*Va,nb=Cb*Vb,comp={cations:nb/V,anions:acid==='HCl'?na/V:0,acetic:acid==='acetic'?na/V:0};
 comp.strongI=.5*(comp.cations+comp.anions);return solvePH(comp,tC,{activity}).pH;
}
function titrationCurve(opts,maxVb,step=0.05){const out=[];for(let vb=0;vb<=maxVb+1e-9;vb+=step)out.push([+vb.toFixed(4),titrationPH({...opts,Vb:vb})]);return out;}
// Equivalence from the steepest slope (what a student does with dpH/dV).
function equivalenceFromCurve(pts){let best=null;for(let i=1;i<pts.length;i++){const d=(pts[i][1]-pts[i-1][1])/(pts[i][0]-pts[i-1][0]);if(!best||d>best.slope)best={slope:d,volume:(pts[i][0]+pts[i-1][0])/2,pH:(pts[i][1]+pts[i-1][1])/2};}return best;}

/* ---------- Colour: Beer–Lambert + CIE 1931 ---------- */
const g=(l,mu,s1,s2)=>{const t=(l-mu)/(l<mu?s1:s2);return Math.exp(-.5*t*t);};
function cmf(l){return[1.056*g(l,599.8,37.9,31.0)+.362*g(l,442.0,16.0,26.7)-.065*g(l,501.1,20.4,26.2),.821*g(l,568.8,46.9,40.5)+.286*g(l,530.9,16.3,31.1),1.217*g(l,437.0,11.8,36.0)+.681*g(l,459.0,26.0,13.8)];}
function xyzOf(spec){let X=0,Y=0,Z=0;for(let l=380;l<=780;l+=5){const p=spec(l),[x,y,z]=cmf(l);X+=p*x;Y+=p*y;Z+=p*z;}return[X,Y,Z];}
function linRGB([X,Y,Z]){return[3.2406*X-1.5372*Y-.4986*Z,-.9689*X+1.8758*Y+.0415*Z,.0557*X-.2040*Y+1.0570*Z];}
const WHITE=linRGB(xyzOf(()=>1));
const gamma=u=>{u=clamp(u,0,1);return u<=.0031308?12.92*u:1.055*u**(1/2.4)-.055;};
const hex=rgb=>'#'+rgb.map(u=>Math.round(gamma(u)*255).toString(16).padStart(2,'0')).join('');
const band=(l,[mu,s,eps])=>eps*Math.exp(-.5*((l-mu)/s)**2);
// absorbers: [{bands, c (M)}]; path cm. White light, equal-energy illuminant normalised to white (no D65 tint).
function absorbance(absorbers,l,path){return absorbers.reduce((a,x)=>a+x.bands.reduce((b,bd)=>b+band(l,bd),0)*x.c*path,0);}
function transmittedColor(absorbers,path=2){const lin=linRGB(xyzOf(l=>10**-absorbance(absorbers,l,path)));return hex(lin.map((u,i)=>u/WHITE[i]));}
// protons: phenolphthalein turns pink only after losing two protons (lactone → In²⁻), so it stays colourless at pH 7 and the change is sharp.
function indicatorState(id,pH){const d=D.indicators[id],fBase=1/(1+10**((d.protons||1)*(d.pKa-pH)));return{fBase,label:fBase<.1?d.acid.label:fBase>.9?d.base.label:'chuyển màu',range:d.range};}
function indicatorAbsorbers(id,pH,cTotal){const d=D.indicators[id],f=indicatorState(id,pH).fBase;return[{bands:d.acid.bands,c:cTotal*(1-f)},{bands:d.base.bands,c:cTotal*f}].filter(x=>x.bands.length);}
// Ion colours from the engine's vessel (Cu²⁺, Fe³⁺, Fe²⁺, I₂) by Beer–Lambert.
function vesselAbsorbers(v){const out=[];if(!(v?.vol>0))return out;for(const[k,a]of Object.entries(D.absorbers)){const n=v.ions?.[k]||0;if(n>0)out.push({bands:a.bands,c:n/v.vol});}return out;}

/* Flame emission: sum of Gaussian lines → XYZ → sRGB, normalised to the brightest channel.
 * cobalt: viewed through cobalt-blue glass (absorbs ~550–650 nm). */
function emissionSpectrum(el,{cobalt=false,naTrace=0,noCl=false}={}){
 const lines=[...(el==='Cu'&&noCl?D.copperGreen:D.flames[el]).lines,...(naTrace>0&&el!=='Na'?D.flames.Na.lines.map(([l,i,s])=>[l,i*naTrace,s]):[])];
 const glass=l=>cobalt?10**-(D.cobaltGlass.maxAbsorbance*Math.exp(-.5*((l-590)/45)**2)):1;
 return l=>lines.reduce((a,[mu,i,s])=>a+i*Math.exp(-.5*((l-mu)/s)**2),0)*glass(l);
}
// Brightness is normalised to the unfiltered flame, so cobalt glass visibly dims what it absorbs.
function flameColor(el,opts={}){const rgb=o=>linRGB(xyzOf(emissionSpectrum(el,o))).map((u,i)=>Math.max(0,u/WHITE[i]));const ref=Math.max(...rgb({...opts,cobalt:false}),1e-12);return hex(rgb(opts).map(u=>u/ref));}

/* ---------- Gases ---------- */
function waterVaporPressure(tC){const a=D.water.antoine;return 10**(a.A-a.B/(a.C+tC))*0.133322;} // kPa
function boilingPoint(PkPa){const a=D.water.antoine;return a.B/(a.A-Math.log10(PkPa/0.133322))-a.C;}
function gasVolume(nMol,tC=25,PkPa=D.constants.P0_kPa){return nMol*R*K(tC)/(PkPa*1000)*1e6;} // mL
function gasMoles(VmL,tC=25,PkPa=D.constants.P0_kPa){return PkPa*1000*VmL*1e-6/(R*K(tC));}

/* ---------- Kinetics ---------- */
function arrhenius(k25,EaKJ,tC){return k25*Math.exp(-EaKJ*1000/R*(1/K(tC)-1/T0));}
// Metal + 2H⁺ → M²⁺ + H₂. rate (mmol/s) = k(T)·A·[H⁺]^n; A shrinks as (m/m0)^(2/3). Passivation/oxide omitted.
function metalAcidRate(metal,{massG,mass0G,form,h,tC}){const m=D.metals[metal];if(!m.k25||massG<=0||h<=0)return 0;const A=m.forms[form].areaPerG*mass0G*(massG/mass0G)**(2/3);return arrhenius(m.k25,m.Ea,tC)*A*h**m.order;}

/* ---------- Thermochemistry ---------- */
const sumH=(list)=>list.reduce((a,[n,s])=>a+n*D.dfH[s],0);
const thermo={
 neutralStrong:()=>({dH:sumH([[1,'H2O(l)']])-sumH([[1,'H+'],[1,'OH-']]),dG:-R*T0*Math.log(1/D.water.Kw25)/1000}),
 neutralAcetic:()=>{const dH=D.acids.acetic.dH[0]-D.water.dH,lnK=Math.log(10**-D.acids.acetic.pKa[0]/D.water.Kw25);return{dH,dG:-R*T0*lnK/1000};},
 metalAcid:metal=>{const ion={Mg:'Mg2+',Zn:'Zn2+',Fe:'Fe2+',Cu:'Cu2+'}[metal];return{dH:D.dfH[ion],dG:2*F*D.E0[metal]/1000};},
 precipitate:(id,ksp)=>{const map={agCl:[['Ag+','Cl-'],'AgCl(s)'],baSO4:[['Ba2+','SO4 2-'],'BaSO4(s)'],cuOH2:[['Cu2+','OH-','OH-'],'Cu(OH)2(s)']}[id];const dH=D.dfH[map[1]]-map[0].reduce((a,s)=>a+D.dfH[s],0);return{dH,dG:R*T0*Math.log(ksp)/1000};}
};
function withEntropy(t){return{...t,dS:(t.dH-t.dG)*1000/T0,K:Math.exp(-t.dG*1000/(R*T0))};}
function dGat(t,tC){const s=withEntropy(t);return s.dH-K(tC)*s.dS/1000;}

/* Calorimeter: lumped heat capacity with Newton cooling. heatJ > 0 warms the contents. */
function calorimeterStep(st,dt,heatJ=0){const C=st.massG*st.cp+st.Ccal;st.T+=heatJ/C;st.T+=(st.Tamb-st.T)*(1-Math.exp(-st.h*dt));return st;}
// Linear back-extrapolation of the cooling line to the mixing time (standard calorimetry correction).
function extrapolateDeltaT(series,tMix,fitFrom){const pts=series.filter(([t])=>t>=fitFrom);if(pts.length<3)return null;const n=pts.length,sx=pts.reduce((a,p)=>a+p[0],0),sy=pts.reduce((a,p)=>a+p[1],0),sxx=pts.reduce((a,p)=>a+p[0]*p[0],0),sxy=pts.reduce((a,p)=>a+p[0]*p[1],0);const b=(n*sxy-sx*sy)/(n*sxx-sx*sx),a=(sy-b*sx)/n;return{Tmix:a+b*tMix,slope:b};}
// H2SO4 integral heat of solution (kJ/mol H2SO4) at water:acid mole ratio r; log-linear interpolation.
function sulfuricHeat(r){const p=D.sulfuricDilution.points;if(r<=0)return 0;for(let i=1;i<p.length;i++)if(r<=p[i][0]){const[a,ya]=p[i-1],[b,yb]=p[i];if(a===0)return yb*r/b;const t=(Math.log(r)-Math.log(a))/(Math.log(b)-Math.log(a));return ya+(yb-ya)*t;}return p[p.length-1][1];}
// Adiabatic mixture temperature after mixing nAcid mol H2SO4 with nWater mol water (both from tC).
function sulfuricMixTemp(nAcid,nWater,tC=25){const sd=D.sulfuricDilution,mAcid=nAcid*sd.conc.M,mWater=nWater*18.015,w=mAcid/(mAcid+mWater),cp=sd.cpConc*w+D.constants.cWater*(1-w);
 // The 98 % stock already contains 2 % water: subtract its own heat of mixing.
 const stockWater=nAcid*sd.conc.M*(100/sd.conc.wtPct-1)/18.015,r0=stockWater/nAcid,q=-(sulfuricHeat((nWater+stockWater)/nAcid)-sulfuricHeat(r0))*nAcid*1000;
 return tC+q/((mAcid+mWater)*cp);}

/* ---------- Precipitates ---------- */
function stokesVelocity(id,tC=25){const p=D.precipitates[id],r=p.radiusUm*1e-6;const mu=D.fluid.viscosity25*Math.exp(-0.0205*(tC-25));return 2/9*(p.density*1000-D.fluid.density25)*9.81*r*r/mu;} // m/s; viscosity T-fit est.
function solubilityMolL(stoich,ksp){const n=Object.values(stoich),tot=n.reduce((a,b)=>a+b,0);return(ksp/n.reduce((a,b)=>a*b**b,1))**(1/tot);}

/* ---------- Measurement ---------- */
function rng(seed=1){let a=seed>>>0;return()=>{a=a+0x6D2B79F5>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};}
function gauss(r){let u=0;while(!u)u=r();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*r());}
const decimals=step=>Math.max(0,-Math.floor(Math.log10(step)+1e-9));
// Reading = true value + systematic bias + random noise (σ = tolerance/2), rounded to readability.
function measure(key,trueValue,r,{bias=0}={}){const ins=D.instruments[key],raw=trueValue+bias+gauss(r)*ins.tolerance/2,q=Math.round(raw/ins.readability)*ins.readability,dp=decimals(ins.readability);return{value:+q.toFixed(dp),text:q.toFixed(dp)+(ins.unit?' '+ins.unit:''),uncertainty:ins.tolerance,instrument:ins.label};}
function sig(x,n=3){if(!Number.isFinite(x))return'—';if(x===0)return'0';return Number(x.toPrecision(n)).toString();}

/* ---------- Electrochemistry ---------- */
// E = E° − (RT/nF) ln Q for Mⁿ⁺ + ne⁻ → M with activity of solid = 1.
function electrodePotential(metal,cIon,n=2,tC=25){return D.E0[metal]+R*K(tC)/(n*F)*Math.log(Math.max(cIon,1e-30));}

const nOf=m=>D.electro.n[m];
function cellEMF(cathode,cCat,anode,cAn,tC=25){return electrodePotential(cathode,cCat,nOf(cathode),tC)-electrodePotential(anode,cAn,nOf(anode),tC);}
function faradayMass(I,tS,M,n){return I*tS/(n*F)*M;} // g

/* ---------- Gas equilibrium 2NO2 ⇌ N2O4 (Le Chatelier) ---------- */
function no2Thermo(){const d=D.no2;return{dH:d.N2O4.dfH-2*d.NO2.dfH,dS:d.N2O4.S-2*d.NO2.S};}
function no2Kp(tC){const t=no2Thermo();return Math.exp(-(t.dH*1000-K(tC)*t.dS)/(R*K(tC)));} // bar⁻¹, ΔG = ΔH − TΔS with ΔCp = 0
// nTot = mol NO2 equivalents in V mL. Kp = b·V·P°/(a²RT) ⇒ a + 2c·a² = nTot with c = Kp·RT/(V·P°).
function no2Equilibrium(nTot,VmL,tC){const V=VmL*1e-6,c=no2Kp(tC)*R*K(tC)/(V*1e5),a=(-1+Math.sqrt(1+8*c*nTot))/(4*c),b=(nTot-a)/2,p=n=>n*R*K(tC)/V/1000;
 return{nNO2:a,nN2O4:b,pNO2:p(a),pN2O4:p(b),P:p(a+b),Kp:no2Kp(tC),alpha:a/nTot};}

/* ---------- Phase change of water ---------- */
function barometric(hM){return 101.325*(1-2.25577e-5*hM)**5.25588;} // kPa, standard atmosphere
function boilingPointSolution(PkPa,molality=0,i=D.phase.iNaCl){return boilingPoint(PkPa)+i*D.phase.Kb*molality;}
function latentVap(tC){return D.phase.dVapH100*((647.1-K(tC))/(647.1-373.15))**0.38;} // J/g, Watson correlation
// Apply heat Q (J, may be negative) to {ice, water, vapor (g), T}. Phase changes hold T constant until complete.
function phaseHeat(st,Q,bp){const p=D.phase;let q=Q;
 for(let guard=0;guard<8&&Math.abs(q)>1e-9;guard++){
  if(q>0){
   if(st.ice>0&&st.T<0){const C=st.ice*p.cpIce+st.water*p.cpWater,dT=Math.min(q/C,-st.T);st.T+=dT;q-=dT*C;continue;}
   if(st.ice>0){const m=Math.min(st.ice,q/p.dFusH);st.ice-=m;st.water+=m;q-=m*p.dFusH;continue;}
   if(st.water>0&&st.T<bp){const C=st.water*p.cpWater,dT=Math.min(q/C,bp-st.T);st.T+=dT;q-=dT*C;continue;}
   if(st.water>0){const L=latentVap(st.T),m=Math.min(st.water,q/L);st.water-=m;st.vapor+=m;q-=m*L;continue;}
   break; // dry vessel: heating the glass is not modelled
  }
  if(st.water>0&&st.T>0){const C=st.water*p.cpWater,dT=Math.max(q/C,-st.T);st.T+=dT;q-=dT*C;continue;}
  if(st.water>0){const m=Math.min(st.water,-q/p.dFusH);st.water-=m;st.ice+=m;q+=m*p.dFusH;continue;}
  if(st.ice>0){st.T+=q/(st.ice*p.cpIce);q=0;continue;}
  break;}
 return st;}

/* ---------- Catalysis & enzyme: 2H2O2 → 2H2O + O2 ---------- */
const phBell=(pH,a,b)=>1/(1+10**(a-pH)+10**(pH-b));
// Rate in mmol H2O2/s for c (M) in V mL. Catalase: Michaelis–Menten × Arrhenius × pH bell × active fraction.
function h2o2Rate(cat,{c,VmL,tC=25,amount=1,iodide=.1,pH=7,active=1}){const d=D.h2o2.catalysts[cat];if(c<=0)return 0;
 if(cat==='catalase'){const best=phBell((d.pKa1+d.pKa2)/2,d.pKa1,d.pKa2);return arrhenius(d.vmax25,d.Ea,tC)*amount*active*phBell(pH,d.pKa1,d.pKa2)/best*c/(d.Km+c);}
 const k=arrhenius(d.k25,d.Ea,tC);return(cat==='KI'?k*c*iodide:k*c*(cat==='MnO2'?amount:1))*VmL;}
// First-order thermal denaturation; half-life 60 s at Tden (est), steep in T via a large activation enthalpy.
function denatureRate(tC){const d=D.h2o2.catalysts.catalase;return Math.LN2/60*Math.exp(d.dHden*1000/R*(1/K(d.Tden)-1/K(tC)));}

/* ---------- Safety ---------- */
// Mass % of a dilute solution from molarity (density ≈ 1 g/mL: underestimates % for concentrated stock).
function ghs(key,molarity){const d=D.ghs[key];if(!d)return null;if(d.scl&&molarity!=null){const wt=molarity*d.M/10;const hit=d.scl.find(([lim])=>wt>=lim);return{name:d.name,wt,pictograms:hit?hit[1]:[],H:hit?hit[2]:[],waste:d.waste,note:hit?'':'Dưới ngưỡng phân loại GHS ở nồng độ này — vẫn đeo kính bảo hộ.'};}return{name:d.name,pictograms:d.solid||[],H:d.H||[],waste:d.waste,note:'Phân loại của chất rắn/hóa chất gốc; dung dịch loãng có thể nhẹ hơn.'};}
function sdsSummary(g){if(!g)return[];return Object.values(D.sdsByHazard).filter(s=>s.codes.some(c=>g.H.includes(c))).map(s=>s.text);}
function ppeFor(list){const p=new Set(['goggles','coat']);for(const g of list){if(!g)continue;if(g.pictograms.some(x=>['GHS05','GHS06','GHS07'].includes(x)))p.add('gloves');if(g.H.includes('H335')||g.H.includes('H332'))p.add('hood');if(g.pictograms.includes('GHS02'))p.add('noflame');}return[...p];}

const api={D,K,vantHoff,Kw,Ka,kspAt,fractions,davies,solvePH,compositionFromVessel,vesselPH,titrationPH,titrationCurve,equivalenceFromCurve,
 cmf,transmittedColor,absorbance,indicatorState,indicatorAbsorbers,vesselAbsorbers,emissionSpectrum,flameColor,
 waterVaporPressure,boilingPoint,gasVolume,gasMoles,arrhenius,metalAcidRate,thermo,withEntropy,dGat,calorimeterStep,extrapolateDeltaT,
 sulfuricHeat,sulfuricMixTemp,stokesVelocity,solubilityMolL,rng,gauss,measure,sig,decimals,electrodePotential,ghs,ppeFor,sdsSummary,
 cellEMF,faradayMass,no2Thermo,no2Kp,no2Equilibrium,barometric,boilingPointSolution,latentVap,phaseHeat,h2o2Rate,denatureRate};
if(typeof module==='object'&&module.exports)module.exports=api;else root.Science=api;
})(typeof globalThis!=='undefined'?globalThis:this);
