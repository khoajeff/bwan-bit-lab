// General equilibrium solver (llnl.dat) and evaporation/crystallisation vs measured data and conservation laws.
const G=require('./dist/geochem.js'),X=require('./dist/crystallizer.js'),assert=require('node:assert/strict');
let checks=0;const near=(a,b,tol,label)=>{assert.ok(Math.abs(a-b)<=tol,`${label}: got ${a}, expected ${b} ± ${tol}`);checks++;};
const ok=(c,label)=>{assert.ok(c,label);checks++;};
const run=(st,secs,dt=.05)=>{for(let i=0;i<secs/dt;i++)X.step(st,dt);return st;};
const grams=(st,f)=>X.crystals(st).filter(c=>c.formula===f).reduce((a,c)=>a+c.grams,0);

// --- database build ---
ok(G.DB.species.length>300&&G.DB.phases.length>400,'llnl.dat imported');
ok([...G.DB.species,...G.DB.phases].every(x=>Object.keys(x.comp).length),'every entry rewritten to components');
ok(!G.PHASE.Cu&&!G.PHASE.Fe&&!G.PHASE.Zn,'metals excluded from decoupled-redox equilibrium (need kinetic rules)');

// --- speciation vs known values ---
near(G.speciate({totals:{}}).pH,7.00,.02,'pure water pH 25 °C');
near(G.speciate({totals:{'Cl-':.01}}).pH,2.04,.02,'0.01 m HCl pH (activity)');
near(G.speciate({totals:{HAcetate:.1}}).pH,2.88,.03,'0.1 m acetic acid pH');
{const r=G.speciate({totals:{'Na+':.05,'Cl-':.03,'SO4-2':.01,'HCO3-':.002,'Ca+2':.001}});for(const c of ['Na+','Cl-','SO4-2','HCO3-','Ca+2']){const tot=G.SPECIES.filter(s=>s.comp[c]&&r.molal[s.name]!=null).reduce((a,s)=>a+s.comp[c]*r.molal[s.name],0);near(tot,{'Na+':.05,'Cl-':.03,'SO4-2':.01,'HCO3-':.002,'Ca+2':.001}[c],1e-9,'mass balance '+c);}
 const q=Object.entries(r.molal).reduce((a,[n,m])=>a+(G.SPECIES.find(s=>s.name===n)?.z||0)*m,0);near(q,0,1e-12,'charge balance');}
{const r=G.equilibrate({totals:G.recipe('Calcite',.01).totals,candidates:['Calcite'],fixed:{'CO2(g)':-3.5}});near(r.pH,8.27,.08,'calcite + air pH (PHREEQC ≈ 8.27)');near((.01-r.n.Calcite)*1000,.48,.08,'calcite + air Ca mmol/kg');}
{const r=G.equilibrate({totals:G.recipe('Gypsum',.1).totals,candidates:['Gypsum']});near((.1-r.n.Gypsum)/r.Wfree*1000,15.3,1.5,'gypsum solubility mmol/kg (measured 15.3)');}
{const r=G.equilibrate({totals:G.recipe('Chlorargyrite',.01).totals,candidates:['Chlorargyrite']});near((.01-r.n.Chlorargyrite)*1e5,1.33,.15,'AgCl solubility ×1e5 mol/kg');}

// --- calibrated solubility of very soluble salts ---
const sat=(ph,t,m0)=>{const r=G.equilibrate({totals:G.recipe(ph,m0).totals,W:1,tC:t,candidates:[ph]});return(m0-(r.n[ph]||0))/r.Wfree;};
near(sat('Halite',25,8),6.153,.01,'NaCl solubility 25 °C mol/kg');near(sat('Halite',80,8),6.490,.01,'NaCl 80 °C');
near(sat('Niter',20,6),3.126,.01,'KNO3 20 °C');near(sat('Niter',60,15),10.88,.02,'KNO3 60 °C');near(sat('Sylvite',40,8),5.379,.01,'KCl 40 °C');
{const at=t=>G.equilibrate({totals:G.recipe('Thenardite',5).totals,W:1,tC:t,candidates:['Mirabilite','Thenardite']}).assemblage[0];
 ok(at(25)==='Mirabilite'&&at(40)==='Thenardite','Na2SO4·10H2O below / Na2SO4 above the 32.4 °C transition (emerges from data)');}

// --- evaporation & crystallisation ---
{const st=X.create({solutes:[{phase:'Niter',grams:40}],waterG:50});st.T=70;st.mode='oven';st.oven=70;run(st,300);ok(!X.crystals(st).length,'40 g KNO3 dissolves in 50 g water at 70 °C');
 st.mode='cool';st.bath=5;run(st,900);const expect=40-17.0/100*st.W*1000;near(grams(st,'KNO3'),expect,1,'KNO3 crop on cooling to 5 °C matches the solubility curve');}
{const st=X.create({solutes:[{phase:'Niter',grams:30},{phase:'Halite',grams:10}],waterG:50});st.T=80;st.mode='oven';st.oven=80;run(st,300);st.mode='cool';st.bath=5;run(st,900);
 ok(grams(st,'KNO3')>15&&grams(st,'NaCl')===0,'fractional crystallisation: KNO3 crystallises, NaCl stays dissolved');}
{const st=X.create({solutes:[{phase:'Nahcolite',grams:3}],waterG:50});st.mode='boil';run(st,400);ok(st.lost['CO2(g)']>.01&&st.chem.pH>9.5,'boiling NaHCO3 loses CO2 and becomes carbonate (pH > 9.5)');}
{const st=X.create({solutes:[{phase:'Molysite',grams:8.1,extraWater:6}],waterG:50}),fe=8.1/(G.PHASE.Molysite.M+6*18.015);st.mode='boil';run(st,1100);st.mode='oven';st.oven=200;run(st,1800,1);
 ok(!grams(st,'FeCl3')&&grams(st,'Fe2O3')>0,'evaporating FeCl3 does not give FeCl3 back: Fe2O3 forms');near(st.lost['HCl(g)'],3*fe,.05*fe,'HCl released ≈ 3 per Fe');}
{const st=X.create({solutes:[{phase:'Bischofite',grams:10}],waterG:20});st.mode='boil';run(st,700);st.mode='oven';st.oven=200;run(st,3600,1);ok(grams(st,'MgOHCl')>0&&st.lost['HCl(g)']>0,'MgCl2·6H2O hydrolyses to MgOHCl + HCl on heating');}
{const st=X.create({solutes:[{phase:'Halite',grams:5}],waterG:20});st.mode='boil';run(st,700);st.mode='oven';st.oven=200;run(st,1800,1);near(grams(st,'NaCl'),5,.01,'NaCl survives drying at 200 °C');ok(!(st.lost['HCl(g)']>1e-6),'no HCl from NaCl');}
{const st=X.create({solutes:[{phase:'Chalcanthite',grams:15}],waterG:50});st.mode='boil';run(st,1000);ok(grams(st,'CuSO4:5H2O')>10,'evaporating CuSO4 gives blue CuSO4·5H2O');
 st.mode='oven';st.oven=110;run(st,1800,1);ok(grams(st,'CuSO4')>9&&!grams(st,'CuSO4:5H2O'),'oven 110 °C: white anhydrous CuSO4');
 st.mode='off';st.RH=.8;run(st,3*3600,2);ok(grams(st,'CuSO4:5H2O')>14,'anhydrous CuSO4 turns blue again in humid air');}
{const a=X.create({solutes:[{phase:'Halite',grams:5}],waterG:20,area:50e-4});a.mode='natural';a.RH=.5;a.chemInterval=30;run(a,30*3600,5);
 const b=X.create({solutes:[{phase:'Halite',grams:5}],waterG:20,area:50e-4});b.mode='boil';run(b,300);
 ok(X.crystals(a)[0].sizeMm>3*X.crystals(b)[0].sizeMm,'slow evaporation gives larger crystals than boiling');}
// Element conservation over a whole evaporation with volatile loss: solution + solids + gas = initial.
{const st=X.create({solutes:[{phase:'Molysite',grams:5,extraWater:6},{phase:'Halite',grams:3}],waterG:40});st.mode='boil';run(st,600);
 const tot=k=>(st.sol[k]||0)+Object.entries(st.solids).reduce((a,[p,s])=>a+(G.PHASE[p].comp[k]||0)*s.n,0)+(k==='Cl-'?st.lost['HCl(g)']||0:0);
 const fe=5/(G.PHASE.Molysite.M+6*18.015),na=3/G.PHASE.Halite.M;near(tot('Fe+3'),fe,1e-9,'Fe conserved');near(tot('Na+'),na,1e-9,'Na conserved');near(tot('Cl-'),3*fe+na,1e-9,'Cl conserved (incl. HCl lost)');}
console.log(`PASS: ${checks} general-solver checks (llnl.dat speciation, calibrated solubility, phase transition, evaporation, hydrolysis, hydrates, crystal size, conservation).`);
