// Quantitative models vs textbook theory and literature values. Tolerances state what "agrees" means.
const S=require('./dist/science.js'),E=require('./dist/engine.js'),assert=require('node:assert/strict');
let checks=0;const near=(a,b,tol,label)=>{assert.ok(Math.abs(a-b)<=tol,`${label}: got ${a}, expected ${b} ± ${tol}`);checks++;};
const ideal={activity:false};

// --- Acid–base (ideal solutions reproduce the textbook formulas exactly) ---
const tp=(o,a=false)=>S.titrationPH({Ca:.1,Va:25,Cb:.1,activity:a,...o});
near(tp({Vb:0}),1.000,.001,'0.1 M HCl ideal pH');
near(tp({Vb:25}),7.00,.01,'strong acid equivalence pH');
near(tp({acid:'acetic',Vb:0}),2.88,.01,'0.1 M acetic acid pH = ½(pKa − log C)');
near(tp({acid:'acetic',Vb:12.5}),4.756,.005,'half-equivalence pH = pKa');
near(tp({acid:'acetic',Vb:25}),8.73,.01,'acetate equivalence pH (Kb = Kw/Ka)');
near(tp({Vb:0},true),1.10,.03,'0.1 M HCl with Davies activity (measured ≈ 1.09–1.10)');
for(const acid of ['HCl','acetic'])near(S.equivalenceFromCurve(S.titrationCurve({acid,Ca:.1,Va:25,Cb:.1},40,.05)).volume,25,.05,acid+' equivalence volume from dpH/dV');
near(S.solvePH({cations:.2,carbonic:.1},25,ideal).pH,11.66,.02,'0.1 M Na2CO3');
near(S.solvePH({cations:.1,carbonic:.1},25,ideal).pH,8.34,.02,'NaHCO3 ≈ ½(pKa1 + pKa2)');
near(S.solvePH({},25,ideal).pH,7.00,.005,'pure water 25 °C');
near(-Math.log10(S.Kw(50)),13.26,.05,'pKw at 50 °C (lit. 13.26)');
near(-Math.log10(S.Kw(0)),14.94,.06,'pKw at 0 °C (lit. 14.94)');

// --- Engine uses the exact solver ---
let v=E.create('aceticAcid',25,.1);v.cap=1e4;E.transfer(E.create('base',12.5,.1),v,12.5);const half=E.ph(v);assert.ok(half>4.6&&half<4.76,'engine half-equivalence (activity lowers apparent pKa): '+half);checks++;
v=E.create('copper',10,.1);assert.ok(E.ph(v)>3.5&&E.ph(v)<5.5,'CuSO4 is acidic by hydrolysis');checks++;
v=E.create('sodiumCarbonate',10,.1);assert.ok(E.ph(v)>11&&E.ph(v)<12,'Na2CO3 basic');checks++;
// CH3COOH + HCO3⁻ ⇌ CH3COO⁻ + CO2 has K ≈ 40: incomplete at 0.05 M; CO2 above 1 atm saturation bubbles at once.
v=E.create('aceticAcid',10,.1);v.cap=1e4;E.transfer(E.create('sodiumBicarbonate',10,.1),v,10);assert.ok(v.gas.CO2>.1&&v.gas.CO2+v.ions.CO2aq>.85&&v.ions.HCO3>.05,'vinegar + bicarbonate gives CO2 (incomplete, weak acid)');checks++;
v=E.create('aceticAcid',20,.1);E.addSolid(E.create('magnesium'),v);assert.ok(v.gas.H2>.99&&v.ions.Ac>1.99,'Mg + acetic acid gives H2 and acetate');checks++;
// Phenolphthalein colour comes from the spectrum: colourless in acid, pink (R,B > G) in base.
const pp=(id,vol)=>{const x=E.create(id,vol,.1);x.cap=1e4;E.transfer(E.create('indicator',1,.001),x,1);return E.appearance(x).color;};
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
// The indicator stock itself is colourless (two-proton change); Fe²⁺ is pale green; strong Cu²⁺ stays deep blue, not violet.
{const water=rgb(E.appearance(E.create('water',100)).color),stock=rgb(E.appearance(E.create('indicator',100)).color);assert.ok(stock.every((x,i)=>Math.abs(x-water[i])<4),'phenolphthalein stock is colourless');checks++;
 const fe=rgb(E.appearance(E.create('ironIIChloride',100,1)).color);assert.ok(fe[1]>fe[2]&&fe[1]>fe[0],'Fe2+ is pale green');checks++;
 const cu=rgb(E.appearance(E.create('copper',100,1)).color);assert.ok(cu[1]>cu[0]+40&&cu[2]>cu[1],'1 M Cu2+ is deep blue, not violet');checks++;}
const acidC=rgb(pp('acid',20)),baseC=rgb(pp('base',20));assert.ok(baseC[1]<acidC[1]-30&&baseC[0]>baseC[1],'phenolphthalein pink only in base');checks++;

// --- Precipitation: stoichiometry + Ksp, Ksp(T) ---
v=E.create('silverNitrate',25,.1);v.cap=1e4;E.transfer(E.create('salt',30,.1),v,30);near(v.solid.agCl,2.5,1e-4,'AgCl from limiting Ag+ (mmol)');
// Total dissolved Ag in 9 mM Cl⁻ includes AgCl° and AgCl2⁻ (measured AgCl solubility minimum ≈ 4–6e-7 M), far above Ksp/[Cl⁻].
{const agM=v.ions.Ag/55;assert.ok(agM>3e-7&&agM<1.2e-6,'dissolved Ag with chloro complexes: '+agM);checks++;}near(v.solid.agCl*143.32/1000,.3583,1e-4,'AgCl mass (g)');
near(S.solubilityMolL({Ag:1,Cl:1},1.8e-10),1.34e-5,.01e-5,'AgCl molar solubility √Ksp');
const k50=S.kspAt(1.8e-10,65.43,50);assert.ok(k50>1.1e-9&&k50<1.6e-9,'AgCl Ksp at 50 °C (lit. ≈ 1.3e-9): '+k50);checks++;
v=E.create('silverNitrate',20,.1);v.cap=1e4;v.temperature=60;E.transfer(E.create('salt',20,.1),v,20,{temperature:60});const hot=(v.ions.Ag||0)/v.vol;
v=E.create('silverNitrate',20,.1);v.cap=1e4;E.transfer(E.create('salt',20,.1),v,20,{temperature:25});assert.ok(hot>3*((v.ions.Ag||0)/v.vol),'hotter solution keeps more Ag+ dissolved');checks++;

// --- Thermochemistry ---
near(S.thermo.neutralStrong().dH,-55.8,.1,'strong neutralisation ΔH');
near(S.thermo.neutralStrong().dG,-79.9,.1,'neutralisation ΔG = −RT ln(1/Kw)');
near(S.thermo.metalAcid('Mg').dG,-457.7,.2,'Mg + 2H+ ΔG = −2FE°');assert.ok(S.thermo.metalAcid('Cu').dG>0,'Cu + H+ not spontaneous');checks++;
near(S.thermo.precipitate('agCl',1.8e-10).dH,-65.4,.1,'AgCl precipitation ΔH from ΔfH°');
// Calorimeter: 50 mL 1 M HCl + 50 mL 1 M NaOH in a foam cup; extrapolation recovers ΔH within 3 %.
{const st={T:22,Tamb:22,massG:100,cp:4.18,Ccal:10,h:.0006},series=[];let prog=0;
 for(let i=0;i<=12000;i++){const t=i*.05;let heat=0;if(t>=60){const dp=(1-prog)*(1-Math.exp(-.05/2));prog+=dp;heat=55830*.05*dp;}S.calorimeterStep(st,.05,heat);if(i%40===0)series.push([t,st.T]);}
 const peak=series.reduce((b,p)=>p[1]>b[1]?p:b),fit=S.extrapolateDeltaT(series,60,peak[0]+60),dT=fit.Tmix-22,dH=-(100*4.18+10)*dT/.05/1000,idealDT=55830*.05/(100*4.18+10);
 near(dH,-55.83,55.83*.03,'calorimetry ΔH by extrapolation');assert.ok(peak[1]-22<idealDT,'peak below the adiabatic ΔT because of heat loss');checks++;}
assert.ok(S.sulfuricMixTemp(10*1.84*.98/98.079,1/18.015,22)>60,'water into conc. H2SO4 overheats');checks++;
assert.ok(S.sulfuricMixTemp(1.84*.98/98.079,100/18.015,22)<27,'acid into water stays mild');checks++;

// --- Gases & kinetics ---
near(S.gasVolume(1),24465,5,'molar volume 25 °C, 101.325 kPa (mL)');
near(S.waterVaporPressure(25),3.17,.03,'water vapour pressure 25 °C (kPa)');
near(S.boilingPoint(101.325),100,.1,'boiling point at 1 atm');near(S.boilingPoint(70),89.9,.6,'boiling point at 70 kPa (lit. ≈ 90 °C)');
{let left=.05,n=0,t=0;while(left>1e-7&&t<900){const dn=Math.min(S.metalAcidRate('Mg',{massG:left,mass0G:.05,form:'ribbon',h:1-2*n/50,tC:25})*.05,left/24.305*1000);left-=dn*24.305/1000;n+=dn;t+=.05;}
 assert.ok(t<300,'0.05 g Mg ribbon dissolves in 1 M HCl within minutes: '+t.toFixed(0)+' s');checks++;near(S.gasVolume(n/1000),50.3,.3,'H2 from 0.050 g Mg (mL)');}
assert.ok(S.arrhenius(1,30,35)>1.4*S.arrhenius(1,30,25),'Arrhenius: +10 K speeds up ~1.5×');checks++;

// --- Colour ---
const cu=rgb(S.transmittedColor([{bands:S.D.absorbers.Cu.bands,c:.1}],2));assert.ok(cu[2]>cu[0]+60,'Cu2+ is blue (Beer–Lambert)');checks++;
near(S.absorbance([{bands:[[500,30,100]],c:.02}],500,1)*2,S.absorbance([{bands:[[500,30,100]],c:.04}],500,1),1e-12,'absorbance linear in concentration');
const na=rgb(S.flameColor('Na')),naCo=rgb(S.flameColor('Na',{cobalt:true})),k=rgb(S.flameColor('K')),li=rgb(S.flameColor('Li')),ba=rgb(S.flameColor('Ba'));
assert.ok(na[0]>200&&na[1]>100&&na[2]<40,'sodium flame yellow-orange');assert.ok(Math.max(...naCo)<40,'cobalt glass blocks sodium');assert.ok(k[2]>k[1],'potassium lilac');assert.ok(li[0]>200&&li[1]<60,'lithium crimson');assert.ok(ba[1]>ba[0],'barium green');checks+=5;

// --- Instruments & safety ---
{const r=S.rng(7),xs=Array.from({length:2000},()=>S.measure('balance',1.23456,r).value);const m=xs.reduce((a,b)=>a+b,0)/xs.length,sd=Math.sqrt(xs.reduce((a,b)=>a+(b-m)**2,0)/xs.length);
 assert.ok(xs.every(x=>Math.abs(x*1e4-Math.round(x*1e4))<1e-6),'balance reads to 0.0001 g');near(m,1.2346,.00005,'balance unbiased');assert.ok(sd>.00005&&sd<.00015,'balance noise ≈ tolerance/2: '+sd);checks+=2;}
assert.deepEqual(S.ghs('NaOH',1).H,['H290','H314'],'1 M NaOH (4 %) is Skin Corr. 1');assert.deepEqual(S.ghs('NaOH',.1).H,[],'0.1 M NaOH below CLP limits');
assert.deepEqual(S.ghs('HCl',6).H,['H315','H319','H335'],'6 M HCl (≈22 %) irritant band');assert.ok(S.ghs('HCl',12).H.includes('H314'),'conc. HCl corrosive');checks+=4;
assert.ok(S.ppeFor([S.ghs('NaOH',1)]).includes('gloves')&&S.ppeFor([S.ghs('H2')]).includes('noflame'),'PPE derived from hazards');checks++;
near(S.electrodePotential('Cu',.01),.3419-0.0592/2*2,.001,'Nernst: 0.01 M Cu2+');

// --- Phase-1b: electrochemistry, equilibrium, phase change, catalysis, nitric acid ---
near(S.cellEMF('Cu',1,'Zn',1),1.1037,.001,'Daniell cell E°');near(S.cellEMF('Cu',1,'Zn',1)-S.cellEMF('Cu',.1,'Zn',1),.02958,.0005,'Nernst: 10× dilution of Cu2+ lowers E by RT ln10/2F');
near(S.faradayMass(1,600,63.546,2),.1976,.0002,'Faraday: 1 A × 600 s Cu');
near(S.no2Kp(25),6.76,.15,'Kp(2NO2 ⇌ N2O4) at 25 °C from ΔfH°, S° (lit. ≈ 6.8 bar⁻¹)');
{const n=1.2e-3,a=S.no2Equilibrium(n,40,0),b=S.no2Equilibrium(n,40,80),c=S.no2Equilibrium(n,20,25),d=S.no2Equilibrium(n,40,25);
 assert.ok(b.alpha>a.alpha,'Le Chatelier: heating favours NO2 (exothermic forward)');assert.ok(c.alpha<d.alpha&&c.P<2*d.P,'compression favours N2O4; P rises less than 2×');checks+=2;
 near(d.nNO2+2*d.nN2O4,n,1e-12,'nitrogen conserved');near(d.pN2O4/100/(d.pNO2/100)**2,d.Kp,1e-6*d.Kp,'equilibrium satisfies Kp');}
near(S.boilingPoint(S.barometric(1500)),95.0,.3,'boiling point at 1500 m');near(S.boilingPoint(200),120.2,.5,'boiling point at 200 kPa (lit. 120.2 °C)');
near(S.boilingPointSolution(101.325,1,2)-100,1.024,.01,'ebullioscopy ΔT = i·Kb·m');
{const st={ice:100,water:0,vapor:0,T:-10},plateau=[];for(let i=0;i<4000;i++){S.phaseHeat(st,50,100);if(st.ice>0&&st.water>0)plateau.push(st.T);}
 assert.ok(plateau.length>100&&plateau.every(T=>Math.abs(T)<1e-9),'temperature held at 0 °C while melting');checks++;
 near(st.vapor+st.water+st.ice,100,1e-6,'water mass conserved');const E0=100*2.09*10+100*333.6+100*4.184*100;assert.ok(st.vapor>0,'boiling reached');near(4000*50,E0+st.vapor*S.latentVap(100),1,'energy balance through the heating curve');}
{const rate=c=>S.h2o2Rate('catalase',{c,VmL:10});near(rate(S.D.h2o2.catalysts.catalase.Km)/rate(100),.5,.002,'Michaelis–Menten: v = Vmax/2 at [S] = Km');
 assert.ok(S.h2o2Rate('MnO2',{c:.88,VmL:10})>1e4*S.h2o2Rate('none',{c:.88,VmL:10}),'catalyst speeds decomposition by orders of magnitude');checks++;
 assert.ok(S.h2o2Rate('catalase',{c:.88,VmL:10,pH:3})<.1*S.h2o2Rate('catalase',{c:.88,VmL:10,pH:7}),'enzyme pH optimum');checks++;
 assert.ok(Math.LN2/S.denatureRate(37)>3600&&Math.LN2/S.denatureRate(70)<5,'denaturation stable at 37 °C, fast at 70 °C');checks++;}
for(const[c,gas]of[[1,'NO'],[15,'NO2']]){const v=E.create('nitricAcid',20,c);v.cap=1e4;E.addSolid(E.create('metalCopper'),v);assert.ok(v.gas[gas]>0&&!v.gas[gas==='NO'?'NO2':'NO']&&v.ions.Cu>.99,c+' M HNO3 + Cu gives '+gas);checks++;}
{const v=E.create('nitricAcid',20,1);v.cap=1e4;E.addSolid(E.create('metalCopper'),v);near(v.gas.NO,2/3,1e-9,'3Cu + 8H+ + 2NO3− → 2NO stoichiometry');}
assert.deepEqual(S.sdsSummary(S.ghs('NO2')).length>=2,true,'SDS summary for NO2');checks++;
// JSON data files must match the modules the browser loads.
{const {D:Dj,catalogue}=require('./export-data.cjs'),fs=require('node:fs');assert.deepEqual(JSON.parse(fs.readFileSync('./dist/data/science-data.json','utf8')),JSON.parse(JSON.stringify(Dj)),'science-data.json in sync — run node export-data.cjs');assert.deepEqual(JSON.parse(fs.readFileSync('./dist/data/substances-reactions.json','utf8')),JSON.parse(JSON.stringify(catalogue)),'substances-reactions.json in sync — run node export-data.cjs');checks+=2;}

console.log(`PASS: ${checks} quantitative checks vs theory/literature (pH, titration, Ksp(T), thermochemistry, calorimetry, gases, kinetics, colour, instruments, GHS).`);
