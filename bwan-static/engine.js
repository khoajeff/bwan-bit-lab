/* BITLAB aqueous teaching engine. Quantities: mmol; volume: mL.
 * Finite supported chemistry, not an exhaustive thermodynamic simulator.
 * See CHEMISTRY-SOURCES.md for provenance, assumptions and API.
 */
(function(root){'use strict';
// Optional quantitative layer (pH, colour, Ksp(T)); the engine still runs without it.
const Sci=typeof module==='object'?require('./science.js'):root.Science;
const EPS=1e-9, species={};
function sp(id,name,formula,charge,elements,phase='aq',color='#b8dce0'){species[id]={id,name,formula,charge,elements,phase,color};}
sp('H','Ion hiđro','H⁺',1,{H:1});sp('OH','Ion hiđroxit','OH⁻',-1,{O:1,H:1});
sp('Na','Ion natri','Na⁺',1,{Na:1});sp('K','Ion kali','K⁺',1,{K:1});sp('Li','Ion liti','Li⁺',1,{Li:1});
sp('Cl','Ion clorua','Cl⁻',-1,{Cl:1});sp('Br','Ion bromua','Br⁻',-1,{Br:1});sp('I','Ion iodua','I⁻',-1,{I:1});
sp('NO3','Ion nitrat','NO₃⁻',-1,{N:1,O:3});sp('SO4','Ion sunfat','SO₄²⁻',-2,{S:1,O:4});
sp('CO3','Ion cacbonat','CO₃²⁻',-2,{C:1,O:3});sp('HCO3','Ion hiđrocacbonat','HCO₃⁻',-1,{H:1,C:1,O:3});
for(const [id,name,formula,z,col] of [['Cu','đồng(II)','Cu²⁺',2,'#58a9df'],['Fe2','sắt(II)','Fe²⁺',2,'#bed6b2'],['Fe3','sắt(III)','Fe³⁺',3,'#dbb25e'],['Zn','kẽm','Zn²⁺',2],['Mg','magie','Mg²⁺',2],['Ca','canxi','Ca²⁺',2],['Ba','bari','Ba²⁺',2],['Sr','stronti','Sr²⁺',2],['Ag','bạc','Ag⁺',1],['Al','nhôm','Al³⁺',3]])sp(id,'Ion '+name,formula,z,{[id.replace(/[23]/g,'')]:1},'aq',col);
sp('AlOH4','Ion tetrahiđroxoaluminat','[Al(OH)₄]⁻',-1,{Al:1,O:4,H:4});
sp('ZnOH4','Ion tetrahiđroxozincat','[Zn(OH)₄]²⁻',-2,{Zn:1,O:4,H:4});
sp('I2','Iốt trong dung dịch','I₂',0,{I:2},'aq','#a77442');
sp('AcOH','Axit axetic (phân tử)','CH₃COOH',0,{C:2,H:4,O:2});sp('Ac','Ion axetat','CH₃COO⁻',-1,{C:2,H:3,O:2});
sp('indicator','Phenolphthalein (chỉ thị)','Phenolphthalein',0,{C:20,H:14,O:4},'aq','#ed98c3');
sp('H2O','Nước','H₂O',0,{H:2,O:1},'liquid');
for(const [id,el,name,col] of [
 ['zinc','Zn','Kẽm','#a8bccb'],
 ['iron','Fe','Sắt','#6e7782'],
 ['metalCopper','Cu','Đồng','#d4744a'],
 ['magnesium','Mg','Magie','#dfe5ec'],
 ['silver','Ag','Bạc','#f2f5fa'],
 ['lithium','Li','Liti','#b8bec8'],
 ['beryllium','Be','Beri','#9aa4b0'],
 ['boron','B','Bo','#5a524c'],
 ['carbon','C','Cacbon (Than chì)','#2d3138'],
 ['aluminium','Al','Nhôm','#d6dde6'],
 ['silicon','Si','Silic','#7c8594'],
 ['phosphorus','P','Photpho đỏ','#b84a39'],
 ['sulfur','S','Lưu huỳnh','#ebd84b'],
 ['potassium','K','Kali','#d4dce8'],
 ['calcium','Ca','Canxi','#d8d4c8']
])sp(id,name,el,0,{[el]:1},'solid',col);
sp('bicarb','Natri hiđrocacbonat rắn','NaHCO₃',0,{Na:1,H:1,C:1,O:3},'solid','#f8f0e6');
sp('naclCrystal','Tinh thể natri clorua','NaCl',0,{Na:1,Cl:1},'solid','#e7edff');
sp('kno3Crystal','Tinh thể kali nitrat','KNO₃',0,{K:1,N:1,O:3},'solid','#daeafa');
sp('na2CO3','Natri cacbonat khan','Na₂CO₃',0,{Na:2,C:1,O:3},'solid','#f0efe7');
sp('waterVapor','Hơi nước','H₂O',0,{H:2,O:1},'gas');
species.naclCrystal.crystal=true;species.kno3Crystal.crystal=true;
sp('cuO','Đồng(II) oxit','CuO',0,{Cu:1,O:1},'solid','#343444');
sp('mgO','Magie oxit','MgO',0,{Mg:1,O:1},'solid','#f5f1e8');
sp('CO2','Cacbon đioxit','CO₂',0,{C:1,O:2},'gas');sp('H2','Hiđro','H₂',0,{H:2},'gas');
sp('He','Khí heli','He',0,{He:1},'gas');sp('N2','Khí nitơ','N₂',0,{N:2},'gas');sp('O2','Khí oxi','O₂',0,{O:2},'gas');
sp('F2','Khí flo','F₂',0,{F:2},'gas');sp('Ne','Khí neon','Ne',0,{Ne:1},'gas');sp('Cl2','Khí clo','Cl₂',0,{Cl:2},'gas');sp('Ar','Khí argon','Ar',0,{Ar:1},'gas');
sp('CH4','Khí metan','CH₄',0,{C:1,H:4},'gas');sp('C2H4','Khí etilen','C₂H₄',0,{C:2,H:4},'gas');
sp('sodium','Natri','Na',0,{Na:1},'solid','#e6dfd5');sp('ice','Nước đá','H₂O(r)',0,{H:2,O:1},'solid','#e6f4ff');sp('EtOH','Etanol','C₂H₅OH',0,{C:2,H:6,O:1});
sp('Glc','Glucozơ','C₆H₁₂O₆',0,{C:6,H:12,O:6});sp('Suc','Saccarozơ','C₁₂H₂₂O₁₁',0,{C:12,H:22,O:11});sp('Acetone','Axeton','(CH₃)₂CO',0,{C:3,H:6,O:1});
sp('NO','Nitơ monoxit','NO',0,{N:1,O:1},'gas');sp('NO2','Nitơ đioxit','NO₂',0,{N:1,O:2},'gas','#a0522d');
const UBC='https://groups.chem.ubc.ca/courseware/pH/kspdata.html', WISC='https://www2.chem.wisc.edu/deptfiles/genchem/tables/KspTable.htm';
const precipitates=[];
function ppt(id,name,formula,ions,ksp,color,elements,source=UBC){sp(id,name,formula,0,elements,'solid',color);precipitates.push({id,ions,ksp,source});}
ppt('agCl','Bạc clorua','AgCl',{Ag:1,Cl:1},1.8e-10,'#fff9f0',{Ag:1,Cl:1});
ppt('agBr','Bạc bromua','AgBr',{Ag:1,Br:1},5.4e-13,'#f2edc0',{Ag:1,Br:1});
ppt('agI','Bạc iodua','AgI',{Ag:1,I:1},8.5e-17,'#eee18c',{Ag:1,I:1});
ppt('baSO4','Bari sunfat','BaSO₄',{Ba:1,SO4:1},1.1e-10,'#fff9ef',{Ba:1,S:1,O:4});
ppt('srSO4','Stronti sunfat','SrSO₄',{Sr:1,SO4:1},3.4e-7,'#fff9ef',{Sr:1,S:1,O:4});
ppt('caSO4','Canxi sunfat','CaSO₄',{Ca:1,SO4:1},7.1e-5,'#f6f1e8',{Ca:1,S:1,O:4});
ppt('agSO4','Bạc sunfat','Ag₂SO₄',{Ag:2,SO4:1},1.7e-5,'#fff9ef',{Ag:2,S:1,O:4},WISC);
ppt('caCO3','Canxi cacbonat','CaCO₃',{Ca:1,CO3:1},5e-9,'#fffbef',{Ca:1,C:1,O:3});
ppt('baCO3','Bari cacbonat','BaCO₃',{Ba:1,CO3:1},2.6e-9,'#fffbef',{Ba:1,C:1,O:3});
ppt('srCO3','Stronti cacbonat','SrCO₃',{Sr:1,CO3:1},5.6e-10,'#fffbef',{Sr:1,C:1,O:3});
ppt('agCO3','Bạc cacbonat','Ag₂CO₃',{Ag:2,CO3:1},8.5e-12,'#e4dda0',{Ag:2,C:1,O:3});
ppt('cuOH2','Đồng(II) hiđroxit','Cu(OH)₂',{Cu:1,OH:2},1.6e-19,'#6bd3eb',{Cu:1,O:2,H:2},WISC);
ppt('feOH2','Sắt(II) hiđroxit','Fe(OH)₂',{Fe2:1,OH:2},4.9e-17,'#b2caa0',{Fe:1,O:2,H:2});
ppt('feOH3','Sắt(III) hiđroxit','Fe(OH)₃',{Fe3:1,OH:3},2.6e-39,'#b78253',{Fe:1,O:3,H:3});
ppt('mgOH2','Magie hiđroxit','Mg(OH)₂',{Mg:1,OH:2},5.6e-12,'#fff9ef',{Mg:1,O:2,H:2});
ppt('znOH2','Kẽm hiđroxit','Zn(OH)₂',{Zn:1,OH:2},4.5e-17,'#fffcf0',{Zn:1,O:2,H:2},WISC);
ppt('alOH3','Nhôm hiđroxit','Al(OH)₃',{Al:1,OH:3},1.9e-33,'#f7f4ed',{Al:1,O:3,H:3},WISC);
ppt('caOH2','Canxi hiđroxit','Ca(OH)₂',{Ca:1,OH:2},7.9e-6,'#faf6eb',{Ca:1,O:2,H:2},WISC);
ppt('agO','Bạc(I) oxit','Ag₂O',{Ag:2,OH:2},4e-16,'#73574e',{Ag:2,O:1},WISC);
sp('cuI','Đồng(I) iodua','CuI',0,{Cu:1,I:1},'solid','#fff5df');
sp('cu2O','Đồng(I) oxit','Cu₂O',0,{Cu:2,O:1},'solid','#d94e34');
sp('Br2','Brom trong dung dịch','Br₂',0,{Br:2},'aq','#c85a28');
sp('cuGlc','Phức đồng(II)–glucozơ','[Cu(C₆H₁₁O₆)₂]',0,{Cu:1,C:12,H:22,O:12},'aq','#1e62d0');
sp('cuSuc','Phức đồng(II)–saccarozơ','[Cu(C₁₂H₂₁O₁₁)₂]',0,{Cu:1,C:24,H:42,O:22},'aq','#1e62d0');
sp('Gluconate','Axit gluconic','C₆H₁₂O₇',0,{C:6,H:12,O:7},'aq','#dff2ea');
sp('C2H4Br2','1,2-Đibrometan','C₂H₄Br₂',0,{C:2,H:4,Br:2},'aq','#dcecf8');
sp('C2H4Cl2','1,2-Đicloetan','C₂H₄Cl₂',0,{C:2,H:4,Cl:2},'aq','#dcecf8');
const catalogue=[];
function reagent(id,name,formula,ions,defaultM=.1,options=[.01,.1,.5,1],extra={}){const colored=ions.Cu?'#65a8dd':ions.Fe2?'#b9cda7':ions.Fe3?'#deb76c':'#badde0';catalogue.push({id,name,formula,category:'solution',color:colored,ions,defaultM,options,...extra});}
catalogue.push({id:'water',name:'Nước cất',formula:'H₂O',category:'solution',color:'#c5e7eb',ions:{}});
reagent('acid','Axit clohiđric','HCl',{H:1,Cl:1},.1,[.01,.1,.5,1,3,6,12]);
reagent('aceticAcid','Axit axetic','CH₃COOH',{AcOH:1},.1,[.01,.1,.5,1],{isOrganic:true});
reagent('nitricAcid','Axit nitric','HNO₃',{H:1,NO3:1},1,[.1,1,3,6,15]);
reagent('base','Natri hiđroxit','NaOH',{Na:1,OH:1},.1,[.01,.1,.5,1,2,6]);reagent('copper','Đồng(II) sunfat','CuSO₄',{Cu:1,SO4:1});reagent('salt','Natri clorua','NaCl',{Na:1,Cl:1});
reagent('potassiumHydroxide','Kali hiđroxit','KOH',{K:1,OH:1});reagent('potassiumChloride','Kali clorua','KCl',{K:1,Cl:1});reagent('lithiumChloride','Liti clorua','LiCl',{Li:1,Cl:1});
reagent('calciumChloride','Canxi clorua','CaCl₂',{Ca:1,Cl:2});reagent('bariumChloride','Bari clorua','BaCl₂',{Ba:1,Cl:2});reagent('strontiumChloride','Stronti clorua','SrCl₂',{Sr:1,Cl:2});
reagent('silverNitrate','Bạc nitrat','AgNO₃',{Ag:1,NO3:1});reagent('potassiumIodide','Kali iodua','KI',{K:1,I:1});reagent('sodiumBromide','Natri bromua','NaBr',{Na:1,Br:1});
reagent('sodiumCarbonate','Natri cacbonat','Na₂CO₃',{Na:2,CO3:1});reagent('sodiumBicarbonate','Natri hiđrocacbonat','NaHCO₃',{Na:1,HCO3:1},.1,[.01,.1,.5]);
reagent('sodiumSulfate','Natri sunfat','Na₂SO₄',{Na:2,SO4:1});reagent('potassiumNitrate','Kali nitrat','KNO₃',{K:1,NO3:1});reagent('sodiumNitrate','Natri nitrat','NaNO₃',{Na:1,NO3:1});
reagent('ironIIChloride','Sắt(II) clorua','FeCl₂',{Fe2:1,Cl:2});reagent('ironIIIChloride','Sắt(III) clorua','FeCl₃',{Fe3:1,Cl:3});reagent('aluminiumChloride','Nhôm clorua','AlCl₃',{Al:1,Cl:3});
reagent('zincChloride','Kẽm clorua','ZnCl₂',{Zn:1,Cl:2});reagent('magnesiumChloride','Magie clorua','MgCl₂',{Mg:1,Cl:2});reagent('copperChloride','Đồng(II) clorua','CuCl₂',{Cu:1,Cl:2});
reagent('zincSulfate','Kẽm sunfat','ZnSO₄',{Zn:1,SO4:1});reagent('magnesiumSulfate','Magie sunfat','MgSO₄',{Mg:1,SO4:1});
reagent('copperNitrate','Đồng(II) nitrat','Cu(NO₃)₂',{Cu:1,NO3:2});reagent('calciumNitrate','Canxi nitrat','Ca(NO₃)₂',{Ca:1,NO3:2});
reagent('calciumHydroxide','Nước vôi trong','Ca(OH)₂',{Ca:1,OH:2},.01,[.005,.01]);
reagent('indicator','Chất chỉ thị phenolphthalein','PP',{indicator:1},.001,[.001],{isOrganic:true});
const METAL_IDS=['zinc','iron','metalCopper','magnesium','silver','sodium','lithium','beryllium','aluminium','potassium','calcium'];
for(const id of ['zinc','iron','metalCopper','magnesium','silver','sodium','lithium','beryllium','boron','carbon','aluminium','silicon','phosphorus','sulfur','potassium','calcium','bicarb','caCO3','cuO','mgO','naclCrystal','kno3Crystal','na2CO3']){const s=species[id];catalogue.push({id,name:s.name,formula:s.formula,category:METAL_IDS.includes(id)?'metal':'solid',color:s.color,solid:{[id]:1}});}
// First 20 elements gases (Z = 1, 2, 7, 8, 9, 10, 17, 18) + CO₂
for(const [id,name,formula,gasKey,col] of [
 ['hydrogenGas','Khí hiđro (Z=1)','H₂','H2','#dbeeff'],
 ['heliumGas','Khí heli (Z=2)','He','He','#fde8d7'],
 ['nitrogenGas','Khí nitơ (Z=7)','N₂','N2','#d8e4ff'],
 ['oxygenGas','Khí oxi (Z=8)','O₂','O2','#bfe3ff'],
 ['fluorineGas','Khí flo (Z=9)','F₂','F2','#eef5a6'],
 ['neonGas','Khí neon (Z=10)','Ne','Ne','#ffcab8'],
 ['chlorineGas','Khí clo (Z=17)','Cl₂','Cl2','#d9f296'],
 ['argonGas','Khí argon (Z=18)','Ar','Ar','#e2d4ff'],
 ['carbonDioxideGas','Khí cacbon đioxit','CO₂','CO2','#e3ecf8']
])catalogue.push({id,name,formula,category:'gas',color:col,gas:{[gasKey]:4.09}});
// Ethanol by % v/v (10, 30, 50, 70, 96 %: 1 % v/v = 0.789·10/46.07 M) + Organic substances; ice as a 5 g piece.
reagent('ethanol','Cồn etylic','C₂H₅OH',{EtOH:1},16.4,[1.71,5.14,8.56,12,16.4],{isOrganic:true});
catalogue.push({id:'glucose',name:'Dung dịch glucozơ',formula:'C₆H₁₂O₆',category:'organic',isOrganic:true,color:'#dff2ea',ions:{Glc:1},defaultM:.5,options:[.1,.5,1]});
catalogue.push({id:'sucrose',name:'Dung dịch saccarozơ',formula:'C₁₂H₂₂O₁₁',category:'organic',isOrganic:true,color:'#e8f4e5',ions:{Suc:1},defaultM:.5,options:[.1,.5,1]});
catalogue.push({id:'acetone',name:'Axeton',formula:'(CH₃)₂CO',category:'organic',isOrganic:true,color:'#dcecf8',ions:{Acetone:1},defaultM:1,options:[.5,1,2]});
catalogue.push({id:'methaneGas',name:'Khí metan',formula:'CH₄',category:'organic',isOrganic:true,isGas:true,color:'#d6f5e8',gas:{CH4:4.09}});
catalogue.push({id:'ethyleneGas',name:'Khí etilen',formula:'C₂H₄',category:'organic',isOrganic:true,isGas:true,color:'#dcf0ff',gas:{C2H4:4.09}});
catalogue.push({id:'ice',name:'Nước đá (5 g)',formula:'H₂O (rắn)',category:'solid',color:'#e6f4ff',solid:{ice:5000/18.015}});
const rules=[], reactionBook=[];
function rule(id,title,equation,input,output,observation,sourceUrls,options={}){const r={id,title,equation,input,output,observation,sourceUrls,conditions:options.conditions||'Dung dịch nước, điều kiện thường',...options};rules.push(r);reactionBook.push({...r});return r;}
const BIC='https://chem.washington.edu/lecture-demos/bicarbonate-fizz', AMPH='https://www.colorado.edu/lab/lecture-demo-manual/e760-acid-base-amphoterism-aluminum-hydroxide', SYD='https://blogs.helsinki.fi/inorganic-kvali/water-and-hydroxide-ion/';
rule('neutral','Trung hòa','H⁺ + OH⁻ → H₂O',{'aq:H':1,'aq:OH':1},{water:1},'Axit và bazơ trung hòa rất nhanh; tỏa nhiệt nhẹ, không tự tạo bọt khí.',['https://www.colorado.edu/lab/lecture-demo-manual/general-reactions'],{heat:true});
rule('carbonate-proton','Cacbonat nhận proton','CO₃²⁻ + H⁺ → HCO₃⁻',{'aq:CO3':1,'aq:H':1},{'aq:HCO3':1},'Cacbonat chuyển thành hiđrocacbonat trước khi axit dư tạo khí.',[BIC]);
rule('bicarbonate-acid','Hiđrocacbonat gặp axit','HCO₃⁻ + H⁺ → CO₂↑ + H₂O',{'aq:HCO3':1,'aq:H':1},{'aq:CO2aq':0,'gas:CO2':1,water:1},'Có bọt khí CO₂ sủi mạnh thoát khỏi bình hở.',[BIC],{gas:'CO2'});
delete rules.at(-1).output['aq:CO2aq'];delete reactionBook.at(-1).output['aq:CO2aq'];
// Acetic acid (pKa 4.76): proton transfers below are effectively complete (K ≥ 10¹), so the stoichiometric
// rules are a good approximation; the final pH is solved exactly by science.js.
const ACETIC='https://openstax.org/books/chemistry-2e/pages/14-3-relative-strengths-of-acids-and-bases';
rule('acetic-base','Axit yếu gặp bazơ mạnh','CH₃COOH + OH⁻ → CH₃COO⁻ + H₂O',{'aq:AcOH':1,'aq:OH':1},{'aq:Ac':1,water:1},'Axit axetic bị trung hòa nhanh; tạo ion axetat (dung dịch sau điểm tương đương có tính kiềm nhẹ).',[ACETIC]);
rule('acetate-acid','Axit mạnh đẩy axit yếu','CH₃COO⁻ + H⁺ → CH₃COOH',{'aq:Ac':1,'aq:H':1},{'aq:AcOH':1},'Ion axetat nhận proton thành axit axetic (mùi giấm).',[ACETIC]);
rule('acetic-carbonate','Axit axetic gặp cacbonat','CH₃COOH + CO₃²⁻ → CH₃COO⁻ + HCO₃⁻',{'aq:AcOH':1,'aq:CO3':1},{'aq:Ac':1,'aq:HCO3':1},'Cacbonat nhận proton trước khi có khí.',[ACETIC]);
rule('acetic-bicarbonate','Giấm gặp hiđrocacbonat','CH₃COOH + HCO₃⁻ → CH₃COO⁻ + CO₂↑ + H₂O',{'aq:AcOH':1,'aq:HCO3':1},{'aq:Ac':1,'gas:CO2':1,water:1},'Sủi bọt CO₂ đều đặn (K ≈ 40).',[ACETIC],{gas:'CO2'});
rule('bicarbonate-base','Hiđrocacbonat gặp bazơ','HCO₃⁻ + OH⁻ → CO₃²⁻ + H₂O',{'aq:HCO3':1,'aq:OH':1},{'aq:CO3':1,water:1},'Hiđrocacbonat chuyển thành cacbonat; không tạo CO₂ ở bước này.',[SYD]);
for(const p of precipitates){const s=species[p.id],lhs=Object.entries(p.ions).map(([k,n])=>(n===1?'':n)+species[k].formula).join(' + ');reactionBook.push({id:'ppt-'+p.id,title:'Kết tủa '+s.name,equation:lhs+' ⇌ '+s.formula+'↓'+(p.id==='agO'?' + H₂O':''),conditions:'25 °C; tích nồng độ ion Q vượt Ksp',observation:'Xuất hiện '+s.name+' ngay lập tức; lượng phụ thuộc nồng độ và chất giới hạn.',sourceUrls:[p.source]});
if(p.ions.OH){const metal=Object.keys(p.ions).find(k=>k!=='OH'),n=p.ions.OH;rule('acid-'+p.id,'Axit hòa tan '+s.name,s.formula+' + '+n+'H⁺ → '+(p.ions[metal]>1?p.ions[metal]:'')+species[metal].formula+' + '+(p.id==='agO'?1:n)+'H₂O',{['s:'+p.id]:1,'aq:H':n},{['aq:'+metal]:p.ions[metal],water:p.id==='agO'?1:n},'Kết tủa '+s.name+' tan khi còn đủ axit.',[p.source]);}
if(p.ions.CO3){const metal=Object.keys(p.ions).find(k=>k!=='CO3');rule('acid-'+p.id,'Axit hòa tan '+s.name,s.formula+' + 2H⁺ → '+(p.ions[metal]>1?p.ions[metal]:'')+species[metal].formula+' + CO₂↑ + H₂O',{['s:'+p.id]:1,'aq:H':2},{['aq:'+metal]:p.ions[metal],'gas:CO2':1,water:1},s.name+' tan và giải phóng khí CO₂ sủi bọt.',[BIC,p.source],{gas:'CO2'});}}
for(const [s,m] of [['cuO','Cu'],['mgO','Mg']])rule('acid-'+s,'Oxit bazơ gặp axit',species[s].formula+' + 2H⁺ → '+species[m].formula+' + H₂O',{['s:'+s]:1,'aq:H':2},{['aq:'+m]:1,water:1},species[s].name+' tan trong axit tạo dung dịch muối.',['https://chemistry.ucdavis.edu/sites/g/files/dgvnsk196/files/inline-files/CHE%202B%20Student%20Lab%20Manual%20S2022.pdf']);
for(const [s,c,m,n]of [['alOH3','AlOH4','Al',1],['znOH2','ZnOH4','Zn',2]]){rule('excess-'+s,'Hiđroxit lưỡng tính gặp kiềm dư',species[s].formula+' + '+(n===1?'':n)+'OH⁻ → '+species[c].formula,{['s:'+s]:1,'aq:OH':n},{['aq:'+c]:1},'Kết tủa trắng tan trong kiềm dư; tạo phức hiđroxo hòa tan trong suốt.',[s==='alOH3'?AMPH:SYD],{conditions:'Kiềm dư, mô hình định tính theo lượng chất'});rule('reverse-'+s,'Axit hóa phức hiđroxo',species[c].formula+' + '+(n===1?'':n)+'H⁺ → '+species[s].formula+'↓ + '+n+'H₂O',{['aq:'+c]:1,'aq:H':n},{['s:'+s]:1,water:n},'Axit hóa tạo lại kết tủa keo trắng; thêm axit nữa sẽ hòa tan.',[s==='alOH3'?AMPH:SYD]);}
rule('heat-copper','Nhiệt phân hiđroxit đồng','Cu(OH)₂ → CuO + H₂O',{'s:cuOH2':1},{'s:cuO':1,water:1},'Kết tủa xanh lam Cu(OH)₂ chuyển dần sang CuO màu đen khi đun nóng.', ['https://chemistry.ucdavis.edu/sites/g/files/dgvnsk196/files/inline-files/CHE%202B%20Student%20Lab%20Manual%20S2022.pdf'],{heat:true,conditions:'Bật gia nhiệt và chọn từ 80–100 °C'});
const THERMAL_SRC='https://alameda.edu/hubfs/2025-website-alameda/Chem%201B/Wednesday%20Chem%201A%20Experiments%20Schedule/Chem-1A-Exp.-7-Decomposition-of-Sodium-Carbonate.pdf';
rule('heat-bicarbonate','Nhiệt phân natri hiđrocacbonat','2NaHCO₃(s) → Na₂CO₃(s) + CO₂↑ + H₂O(g)',{'s:bicarb':2},{'s:na2CO3':1,'gas:CO2':1,'gas:waterVapor':1},'Mẫu rắn giảm dần; còn Na₂CO₃ trắng, CO₂ và hơi nước thoát ra.',[THERMAL_SRC],{heat:true,gas:'CO2',conditions:'Mẫu khô, bình mở, đang gia nhiệt từ 110 °C'});
rule('acid-na2CO3','Sản phẩm nhiệt phân gặp axit','Na₂CO₃(s) + 2H⁺ → 2Na⁺ + CO₂↑ + H₂O',{'s:na2CO3':1,'aq:H':2},{'aq:Na':2,'gas:CO2':1,water:1},'Na₂CO₃ rắn tan mạnh và sủi bọt khí CO₂ khi gặp axit.',[THERMAL_SRC],{gas:'CO2'});
const METAL_SRC='https://edu.rsc.org/experiments/microscale-reactions-of-metals-with-acids/509.article';
for(const [s,m,obs] of [
 ['magnesium','Mg','Magie phản ứng khá nhanh với axit axetic, sủi bọt khí H₂ đều và tỏa nhiệt nhẹ.'],
 ['zinc','Zn','Kẽm tan chậm hơn so với trong HCl cùng nồng độ vì [H⁺] thấp; có bọt khí H₂ thoát ra.'],
 ['iron','Fe2','Sắt phản ứng chậm với axit axetic loãng, bọt khí H₂ nhỏ thoát ra từ bề mặt kim loại.'],
 ['calcium','Ca','Canxi phản ứng mạnh với axit axetic, sủi bọt khí H₂ và tỏa nhiệt.']
])rule('metal-acetic-'+s,'Kim loại phản ứng với axit axetic',species[s].formula+' + 2CH₃COOH → '+species[m].formula+' + 2CH₃COO⁻ + H₂↑',{['s:'+s]:1,'aq:AcOH':2},{['aq:'+m]:1,'aq:Ac':2,'gas:H2':1},obs,[METAL_SRC],{gas:'H2',conditions:'Dung dịch axit yếu CH₃COOH'});
for(const [s,m] of [['sodium','Na'],['potassium','K'],['lithium','Li']])rule('metal-acetic-'+s,'Kim loại kiềm phản ứng mãnh liệt với axit axetic','2'+species[s].formula+' + 2CH₃COOH → 2'+species[m].formula+' + 2CH₃COO⁻ + H₂↑',{['s:'+s]:2,'aq:AcOH':2},{['aq:'+m]:2,'aq:Ac':2,'gas:H2':1},species[s].name+' phản ứng mãnh liệt với axit, giải phóng H₂ nhanh và tỏa nhiều nhiệt.',[METAL_SRC],{gas:'H2',heat:true});
rule('metal-acetic-aluminium','Nhôm phản ứng với axit axetic','2Al + 6CH₃COOH → 2Al³⁺ + 6CH₃COO⁻ + 3H₂↑',{'s:aluminium':2,'aq:AcOH':6},{'aq:Al':2,'aq:Ac':6,'gas:H2':3},'Nhôm tan chậm trong axit axetic, giải phóng bọt khí H₂.',[METAL_SRC],{gas:'H2'});
for(const p of precipitates.filter(p=>p.ions.OH||p.ions.CO3)){const s=species[p.id],metal=Object.keys(p.ions).find(k=>k!=='OH'&&k!=='CO3'),nm=p.ions[metal],carb=!!p.ions.CO3,n=carb?2:p.ions.OH,w=carb?1:p.id==='agO'?1:n;
 rule('acetic-'+p.id,'Axit axetic hòa tan '+s.name,s.formula+' + '+n+'CH₃COOH → '+(nm>1?nm:'')+species[metal].formula+' + '+n+'CH₃COO⁻'+(carb?' + CO₂↑':'')+' + '+(w>1?w:'')+'H₂O',{['s:'+p.id]:1,'aq:AcOH':n},{['aq:'+metal]:nm,'aq:Ac':n,water:w,...(carb?{'gas:CO2':1}:{})},s.name+' tan trong axit axetic dư.',[ACETIC,p.source],carb?{gas:'CO2'}:{});}
// Nitric acid oxidises Cu and Ag by nitrate, not H⁺: dilute → NO, concentrated → NO₂ (condition-dependent product).
const NITRIC='https://edu.rsc.org/experiments/the-reaction-between-copper-and-nitric-acid/1904.article',NITRIC_CONC=8; // M H⁺; mixtures between ~6–10 M give both gases (est. boundary)
rule('nitric-dilute-metalCopper','Đồng tan trong HNO₃ loãng','3Cu + 8H⁺ + 2NO₃⁻ → 3Cu²⁺ + 2NO↑ + 4H₂O',{'s:metalCopper':3,'aq:H':8,'aq:NO3':2},{'aq:Cu':3,'gas:NO':2,water:4},'Đồng tan dần, dung dịch chuyển xanh lam; khí NO không màu thoát ra và hóa nâu đỏ (NO₂) khi gặp oxi không khí.',[NITRIC],{gas:'NO',nitric:'dilute',conditions:'HNO₃ loãng ([H⁺] < 8 M)'});
rule('nitric-conc-metalCopper','Đồng tan trong HNO₃ đặc','Cu + 4H⁺ + 2NO₃⁻ → Cu²⁺ + 2NO₂↑ + 2H₂O',{'s:metalCopper':1,'aq:H':4,'aq:NO3':2},{'aq:Cu':1,'gas:NO2':2,water:2},'Phản ứng xảy ra rất mãnh liệt, tỏa nhiệt, dung dịch xanh lam và khí nâu đỏ NO₂ đặc ngầu thoát ra mạnh.',[NITRIC],{gas:'NO2',heat:true,nitric:'conc',conditions:'HNO₃ đặc ([H⁺] ≥ 8 M)'});
rule('nitric-dilute-silver','Bạc tan trong HNO₃ loãng','3Ag + 4H⁺ + NO₃⁻ → 3Ag⁺ + NO↑ + 2H₂O',{'s:silver':3,'aq:H':4,'aq:NO3':1},{'aq:Ag':3,'gas:NO':1,water:2},'Bạc tan dần; khí NO không màu thoát ra hóa nâu trong không khí.',[NITRIC],{gas:'NO',nitric:'dilute',conditions:'HNO₃ loãng'});
rule('sodium-water','Natri tác dụng với nước','2Na + 2H₂O → 2Na⁺ + 2OH⁻ + H₂↑',{'s:sodium':2,water:2},{'aq:Na':2,'aq:OH':2,'gas:H2':1},'Mẩu Na nóng chảy thành giọt cầu trắng bạc chạy vọt trên mặt nước, sủi khí H₂ mạnh, tỏa nhiệt lớn (ΔH = −184 kJ/mol) làm H₂ bốc cháy với ngọn lửa vàng, tóe tia lửa và phát tiếng nổ; dung dịch tạo thành có tính kiềm mạnh.',['https://openstax.org/details/books/chemistry-2e'],
 {gas:'H2',heat:true,conditions:'Phản ứng mãnh liệt ngay ở nhiệt độ thường. ΔH = −184 kJ/mol Na.'});
rule('lithium-water','Liti tác dụng với nước','2Li + 2H₂O → 2Li⁺ + 2OH⁻ + H₂↑',{'s:lithium':2,water:2},{'aq:Li':2,'aq:OH':2,'gas:H2':1},'Mẩu Li nổi và di chuyển trên mặt nước, phản ứng êm dịu hơn Na, sủi bọt khí H₂ đều đặn, tỏa nhiệt và kết thúc với tiếng lách tách nhẹ.',['https://openstax.org/details/books/chemistry-2e'],{gas:'H2',heat:true});
rule('potassium-water','Kali tác dụng với nước','2K + 2H₂O → 2K⁺ + 2OH⁻ + H₂↑',{'s:potassium':2,water:2},{'aq:K':2,'aq:OH':2,'gas:H2':1},'Phản ứng cực kỳ mãnh liệt! Mẩu K nóng chảy ngay lập tức, chạy vọt trên mặt nước, tự bốc cháy với ngọn lửa tím hoa cà, tóe nhiều tia lửa và nổ mạnh!',['https://openstax.org/details/books/chemistry-2e'],{gas:'H2',heat:true});
rule('calcium-water','Canxi tác dụng với nước','Ca + 2H₂O → Ca²⁺ + 2OH⁻ + H₂↑',{'s:calcium':1,water:2},{'aq:Ca':1,'aq:OH':2,'gas:H2':1},'Mẩu Ca chìm xuống đáy cốc, phản ứng tốc độ trung bình, sủi bọt khí H₂ liên tục, tỏa nhiệt và làm nước vẩn đục trắng do tạo Ca(OH)₂ ít tan.',['https://openstax.org/details/books/chemistry-2e'],{gas:'H2',heat:true});
rule('magnesium-hotwater','Magie tác dụng với nước nóng','Mg + 2H₂O → Mg(OH)₂↓ + H₂↑',{'s:magnesium':1,water:2},{'s:mgOH2':1,'gas:H2':1},'Trong nước nóng (≥ 60 °C), Mg phản ứng chậm giải phóng bọt khí H₂ và tạo lớp Mg(OH)₂ trắng.',['https://openstax.org/details/books/chemistry-2e'],{gas:'H2',heat:true,conditions:'Nước nóng ≥ 60 °C'});
rule('nitric-conc-silver','Bạc tan trong HNO₃ đặc','Ag + 2H⁺ + NO₃⁻ → Ag⁺ + NO₂↑ + H₂O',{'s:silver':1,'aq:H':2,'aq:NO3':1},{'aq:Ag':1,'gas:NO2':1,water:1},'Bạc tan nhanh; khí nâu đỏ NO₂ thoát ra.',[NITRIC],{gas:'NO2',heat:true,nitric:'conc',conditions:'HNO₃ đặc'});
for(const [s,m,obs] of [
 ['magnesium','Mg','Magie phản ứng rất mạnh và nhanh với axit, sủi bọt khí H₂ mãnh liệt và tỏa nhiều nhiệt.'],
 ['zinc','Zn','Kẽm tan nhanh vừa phải trong axit, bọt khí H₂ sủi đều từ bề mặt kim loại.'],
 ['iron','Fe2','Sắt tan chậm trong axit loãng, tạo dung dịch lục nhạt Fe²⁺ và bọt khí H₂.'],
 ['calcium','Ca','Canxi phản ứng rất mạnh với axit, sủi bọt khí H₂ mãnh liệt và tỏa nhiệt lớn.']
])rule('metal-acid-'+s,'Kim loại phản ứng với axit loãng',species[s].formula+' + 2H⁺ → '+species[m].formula+' + H₂↑',{['s:'+s]:1,'aq:H':2},{['aq:'+m]:1,'gas:H2':1},obs,[METAL_SRC],{gas:'H2',heat:s==='magnesium'||s==='calcium',nonOxidizingAcid:true});
for(const [s,m] of [['sodium','Na'],['potassium','K'],['lithium','Li']])rule('metal-acid-'+s,'Kim loại kiềm phản ứng nổ với axit','2'+species[s].formula+' + 2H⁺ → 2'+species[m].formula+' + H₂↑',{['s:'+s]:2,'aq:H':2},{['aq:'+m]:2,'gas:H2':1},species[s].name+' phản ứng cực kỳ mãnh liệt với axit trước khi tác dụng với nước, tỏa nhiệt lớn và gây nổ!',[METAL_SRC],{gas:'H2',heat:true,nonOxidizingAcid:true});
rule('metal-acid-aluminium','Nhôm phản ứng với axit loãng','2Al + 6H⁺ → 2Al³⁺ + 3H₂↑',{'s:aluminium':2,'aq:H':6},{'aq:Al':2,'gas:H2':3},'Nhôm tan mạnh trong axit, giải phóng nhiều bọt khí H₂ và tỏa nhiệt.',[METAL_SRC],{gas:'H2',heat:true,nonOxidizingAcid:true});
// Amphoteric metals dissolving in strong base (NaOH, KOH)
rule('base-metal-aluminium','Nhôm tan trong dung dịch kiềm','2Al + 2OH⁻ + 6H₂O → 2[Al(OH)₄]⁻ + 3H₂↑',{'s:aluminium':2,'aq:OH':2,water:6},{'aq:AlOH4':2,'gas:H2':3},'Nhôm tan trong dung dịch kiềm mạnh, sủi bọt khí H₂ đều và tạo phức hiđroxoaluminat trong suốt.',[AMPH],{gas:'H2',heat:true});
rule('base-metal-zinc','Kẽm tan trong dung dịch kiềm','Zn + 2OH⁻ + 2H₂O → [Zn(OH)₄]²⁻ + H₂↑',{'s:zinc':1,'aq:OH':2,water:2},{'aq:ZnOH4':1,'gas:H2':1},'Kẽm là kim loại lưỡng tính, tan dần trong dung dịch kiềm giải phóng khí H₂ và tạo phức zincat.',[SYD],{gas:'H2'});
// Metal displacement series (Mg, Al, Zn, Fe, Cu)
for(const [s,m,targets]of [['magnesium','Mg',['Zn','Fe2','Cu','Ag']],['zinc','Zn',['Fe2','Cu','Ag']],['iron','Fe2',['Cu','Ag']],['metalCopper','Cu',['Ag']]])for(const t of targets){const coef=t==='Ag'?2:1,outMetal=t==='Ag'?'silver':t==='Cu'?'metalCopper':t==='Fe2'?'iron':'zinc';rule('displace-'+s+'-'+t,'Phản ứng thế kim loại',species[s].formula+' + '+(coef===1?'':coef)+species[t].formula+' → '+species[m].formula+' + '+(coef===1?'':coef)+species[outMetal].formula,{['s:'+s]:1,['aq:'+t]:coef},{['aq:'+m]:1,['s:'+outMetal]:coef},'Kim loại hoạt động mạnh hơn đẩy '+species[outMetal].name+' ra khỏi dung dịch muối; màu dung dịch biến đổi theo nồng độ ion mới.', ['https://chem.washington.edu/lecture-demos/replacement-reaction-copper-zinc','https://chem.washington.edu/lecture-demos/replacement-reaction-silver-copper']);}
for(const [t,cAl,cT,outMetal] of [['Zn',2,3,'zinc'],['Fe2',2,3,'iron'],['Cu',2,3,'metalCopper'],['Ag',1,3,'silver']])rule('displace-aluminium-'+t,'Nhôm đẩy kim loại yếu hơn khỏi muối',(cAl===1?'':cAl)+'Al + '+cT+species[t].formula+' → '+(cAl===1?'':cAl)+'Al³⁺ + '+cT+species[outMetal].formula,{'s:aluminium':cAl,['aq:'+t]:cT},{'aq:Al':cAl,['s:'+outMetal]:cT},'Nhôm đẩy '+species[outMetal].name+' kết tủa bám lên bề mặt kim loại.',['https://openstax.org/books/chemistry-2e/pages/17-3-electrode-and-cell-potentials']);
for(const [s,m]of [['magnesium','Mg'],['zinc','Zn'],['iron','Fe2'],['metalCopper','Cu']])rule('ferric-'+s,'Sắt(III) oxi hóa kim loại',species[s].formula+' + 2Fe³⁺ → '+species[m].formula+' + 2Fe²⁺',{['s:'+s]:1,'aq:Fe3':2},(m==='Fe2'?{'aq:Fe2':3}:{['aq:'+m]:1,'aq:Fe2':2}),'Fe³⁺ màu vàng nâu bị khử thành Fe²⁺ lục nhạt trong phản ứng oxi hóa–khử.',[SYD]);
rule('ferric-aluminium','Sắt(III) oxi hóa nhôm','Al + 3Fe³⁺ → Al³⁺ + 3Fe²⁺',{'s:aluminium':1,'aq:Fe3':3},{'aq:Al':1,'aq:Fe2':3},'Nhôm khử Fe³⁺ thành Fe²⁺ và tan dần vào dung dịch.',[SYD]);
rule('copper-iodide','Đồng(II) và iodua','2Cu²⁺ + 4I⁻ → 2CuI↓ + I₂',{'aq:Cu':2,'aq:I':4},{'s:cuI':2,'aq:I2':1},'Xuất hiện kết tủa CuI màu trắng kem và giải phóng I₂ làm dung dịch chuyển màu nâu; CuI₂ không bền.',[SYD]);
rule('ferric-iodide','Sắt(III) và iodua','2Fe³⁺ + 2I⁻ → 2Fe²⁺ + I₂',{'aq:Fe3':2,'aq:I':2},{'aq:Fe2':2,'aq:I2':1},'I⁻ bị Fe³⁺ oxi hóa thành I₂ màu nâu; Fe³⁺ bị khử thành Fe²⁺.',[SYD]);
// Halogens, gases & organic chemistry rules
rule('cl2-bromide','Clo đẩy brom khỏi muối bromua','Cl₂ + 2Br⁻ → 2Cl⁻ + Br₂',{'gas:Cl2':1,'aq:Br':2},{'aq:Cl':2,'aq:Br2':1},'Khí Cl₂ oxi hóa Br⁻ tạo dung dịch Br₂ có màu vàng cam / đỏ nâu.',['https://openstax.org/books/chemistry-2e/pages/18-11-occurrence-preparation-and-properties-of-halogens']);
rule('cl2-iodide','Clo đẩy iốt khỏi muối iodua','Cl₂ + 2I⁻ → 2Cl⁻ + I₂',{'gas:Cl2':1,'aq:I':2},{'aq:Cl':2,'aq:I2':1},'Khí Cl₂ oxi hóa I⁻ ngay lập tức tạo I₂ màu nâu sẫm.',['https://openstax.org/books/chemistry-2e/pages/18-11-occurrence-preparation-and-properties-of-halogens']);
rule('br2-iodide','Brom đẩy iốt khỏi muối iodua','Br₂ + 2I⁻ → 2Br⁻ + I₂',{'aq:Br2':1,'aq:I':2},{'aq:Br':2,'aq:I2':1},'Brom oxi hóa I⁻ thành I₂ màu nâu.',['https://openstax.org/books/chemistry-2e/pages/18-11-occurrence-preparation-and-properties-of-halogens']);
rule('cl2-fe2','Clo oxi hóa sắt(II) thành sắt(III)','Cl₂ + 2Fe²⁺ → 2Fe³⁺ + 2Cl⁻',{'gas:Cl2':1,'aq:Fe2':2},{'aq:Fe3':2,'aq:Cl':2},'Khí Cl₂ oxi hóa dung dịch Fe²⁺ lục nhạt chuyển sang Fe³⁺ màu vàng nâu.',[SYD]);
rule('br2-fe2','Brom oxi hóa sắt(II) thành sắt(III)','Br₂ + 2Fe²⁺ → 2Fe³⁺ + 2Br⁻',{'aq:Br2':1,'aq:Fe2':2},{'aq:Fe3':2,'aq:Br':2},'Nước brom oxi hóa Fe²⁺ thành Fe³⁺ và nhạt màu dần.',[SYD]);
rule('co2-base','Khí CO₂ hấp thụ vào dung dịch kiềm','CO₂ + 2OH⁻ → CO₃²⁻ + H₂O',{'gas:CO2':1,'aq:OH':2},{'aq:CO3':1,water:1},'Khí CO₂ phản ứng với kiềm tạo ion cacbonat (nếu có Ca²⁺/Ba²⁺/Sr²⁺ sẽ xuất hiện kết tủa trắng).',[BIC]);
rule('co2-carbonate','Khí CO₂ dư chuyển cacbonat thành hiđrocacbonat','CO₂ + CO₃²⁻ + H₂O → 2HCO₃⁻',{'gas:CO2':1,'aq:CO3':1,water:1},{'aq:HCO3':2},'CO₂ dư hòa tan cacbonat tạo hiđrocacbonat.',[BIC]);
rule('no-o2','Khí NO hóa nâu khi gặp oxi','2NO + O₂ → 2NO₂',{'gas:NO':2,'gas:O2':1},{'gas:NO2':2},'Khí NO không màu kết hợp ngay với O₂ tạo khí NO₂ màu nâu đỏ.',[NITRIC],{gas:'NO2'});
rule('ethylene-br2','Etilen làm mất màu nước brom','C₂H₄ + Br₂ → C₂H₄Br₂',{'gas:C2H4':1,'aq:Br2':1},{'aq:C2H4Br2':1},'Khí etilen cộng hợp vào liên kết đôi C=C, làm mất màu vàng cam của dung dịch brom.',['https://openstax.org/books/chemistry-2e/pages/20-1-hydrocarbons']);
rule('ethylene-cl2','Etilen cộng hợp clo','C₂H₄ + Cl₂ → C₂H₄Cl₂',{'gas:C2H4':1,'gas:Cl2':1},{'aq:C2H4Cl2':1},'Khí etilen phản ứng cộng với khí clo tạo 1,2-đicloetan.',['https://openstax.org/books/chemistry-2e/pages/20-1-hydrocarbons']);
rule('glucose-cuoh2-complex','Glucozơ hòa tan Cu(OH)₂ tạo phức xanh lam thẫm','Cu(OH)₂ + 2C₆H₁₂O₆ → [Cu(C₆H₁₁O₆)₂] + 2H₂O',{'s:cuOH2':1,'aq:Glc':2},{'aq:cuGlc':1,water:2},'Ở nhiệt độ thường, glucozơ hòa tan kết tủa Cu(OH)₂ tạo dung dịch phức đồng(II)–glucozơ màu xanh lam thẫm đặc trưng của poliol.',['https://openstax.org/books/chemistry-2e/pages/20-3-aldehydes-ketones-carboxylic-acids-and-esters']);
rule('sucrose-cuoh2-complex','Saccarozơ hòa tan Cu(OH)₂ tạo phức xanh lam thẫm','Cu(OH)₂ + 2C₁₂H₂₂O₁₁ → [Cu(C₁₂H₂₁O₁₁)₂] + 2H₂O',{'s:cuOH2':1,'aq:Suc':2},{'aq:cuSuc':1,water:2},'Saccarozơ có nhiều nhóm –OH liền kề nên hòa tan Cu(OH)₂ tạo dung dịch xanh lam thẫm (nhưng không tạo kết tủa đỏ gạch khi đun nóng).',['https://openstax.org/books/chemistry-2e/pages/20-3-aldehydes-ketones-carboxylic-acids-and-esters']);
rule('heat-glucose-cu','Glucozơ khử Cu(II) khi đun nóng tạo kết tủa đỏ gạch Cu₂O','2[Cu(C₆H₁₁O₆)₂] + 2H₂O → Cu₂O↓ + C₆H₁₂O₇ + 3C₆H₁₂O₆',{'aq:cuGlc':2,water:2},{'s:cu2O':1,'aq:Gluconate':1,'aq:Glc':3},'Khi đun nóng (≥ 60 °C), nhóm –CHO của glucozơ khử Cu(II) tạo kết tủa đồng(I) oxit Cu₂O↓ màu đỏ gạch!',['https://openstax.org/books/chemistry-2e/pages/20-3-aldehydes-ketones-carboxylic-acids-and-esters'],{heat:true,conditions:'Đun nóng từ 60 °C'});
rule('heat-cuoh2-glucose','Glucozơ khử Cu(OH)₂ khi đun nóng','2Cu(OH)₂ + C₆H₁₂O₆ → Cu₂O↓ + C₆H₁₂O₇ + 2H₂O',{'s:cuOH2':2,'aq:Glc':1},{'s:cu2O':1,'aq:Gluconate':1,water:2},'Khi đun nóng, glucozơ khử Cu(OH)₂ tạo kết tủa Cu₂O↓ màu đỏ gạch.',['https://openstax.org/books/chemistry-2e/pages/20-3-aldehydes-ketones-carboxylic-acids-and-esters'],{heat:true,conditions:'Đun nóng từ 60 °C'});
rule('tollens-glucose','Phản ứng tráng bạc của glucozơ','Ag₂O + C₆H₁₂O₆ → 2Ag↓ + C₆H₁₂O₇',{'s:agO':1,'aq:Glc':1},{'s:silver':2,'aq:Gluconate':1},'Khi đun ấm, glucozơ khử bạc(I) tạo lớp bạc kim loại Ag↓ sáng bóng (phản ứng tráng gương).',['https://openstax.org/books/chemistry-2e/pages/20-3-aldehydes-ketones-carboxylic-acids-and-esters'],{heat:true,conditions:'Đun ấm từ 50 °C'});
rule('aluminium-carbonate','Nhôm(III) và cacbonat – thủy phân hoàn toàn','2Al³⁺ + 3CO₃²⁻ + 3H₂O → 2Al(OH)₃↓ + 3CO₂↑',{'aq:Al':2,'aq:CO3':3,water:3},{'s:alOH3':2,'gas:CO2':3},'Tạo kết tủa keo trắng Al(OH)₃ và sủi bọt khí CO₂ do thủy phân hoàn toàn.',[AMPH],{gas:'CO2'});
reactionBook.push({id:'copper-chloride',title:'Đổi màu phức đồng–clorua',equation:'[Cu(H₂O)₆]²⁺ + 4Cl⁻ ⇌ [CuCl₄]²⁻ + 6H₂O',conditions:'Clorua đủ đậm đặc; pha loãng làm màu trở về xanh lam',observation:'Xanh lam → xanh lục/vàng lục. Chỉ màu minh họa, không phải định lượng cân bằng.',sourceUrls:['https://chem.washington.edu/lecture-demos/copper-complexes']});
// Curated primary-source links, distinct from the generic equilibrium data tables.
const electro='https://openstax.org/books/chemistry-2e/pages/17-3-electrode-and-cell-potentials';
for(const r of [...rules,...reactionBook]){
if(r.id==='neutral')r.sourceUrls=['https://openstax.org/books/chemistry-2e/pages/14-2-ph-and-poh'];
if(r.id==='bicarbonate-base'||r.id==='carbonate-proton')r.sourceUrls=['https://openstax.org/books/chemistry-2e/pages/14-3-relative-strengths-of-acids-and-bases'];
if(r.id.startsWith('ferric-')&&r.id!=='ferric-iodide')r.sourceUrls=[electro,'https://www.cambridgeinternational.org/images/164950-2016-specimen-paper-4.pdf'];
if(r.id==='ferric-iodide')r.sourceUrls=['https://www2.chem.wisc.edu/deptfiles/genchem/lab/ccaold/main/fe3x/page1.htm'];
if(r.id==='copper-iodide')r.sourceUrls=['https://qualifications.pearson.com/content/dam/pdf/A%20Level/Chemistry/2015/Specification%20and%20sample%20assessments/A-level-Chemistry-2015-SAMs.pdf'];
if(r.id.startsWith('displace-'))r.sourceUrls=[...new Set([...r.sourceUrls,electro])];
}
rule('ferric-carbonate','Sắt(III) và cacbonat – thủy phân','2Fe³⁺ + 3CO₃²⁻ + 3H₂O → 2Fe(OH)₃↓ + 3CO₂↑',{'aq:Fe3':2,'aq:CO3':3,water:3},{'s:feOH3':2,'gas:CO2':3},'Tạo kết tủa sắt(III) hiđroxit nâu đỏ, sủi bọt khí CO₂; không tạo muối Fe₂(CO₃)₃ bền.',['https://www2.chem.wisc.edu/deptfiles/genchem/lab/ccaold/main/fe3x/page1.htm'],{gas:'CO2',conditions:'Dung dịch nước; rút gọn thủy phân'});
function cleanMap(m,v){const out={};for(const[k,n]of Object.entries(m||{})){if(!Number.isFinite(n)||n<0){(v.warnings||(v.warnings=[])).push('Đã loại lượng chất không hợp lệ: '+k);continue;}if(n>1e-12)out[k]=n;}return out;}
function put(m,k,n){m[k]=(m[k]||0)+n;if(Math.abs(m[k])<1e-12)delete m[k];}
function empty(vol=0){return{schema:3,vol:Math.max(0,vol),ions:{},solid:{},gas:{},water:0,origins:[],warnings:[]};}
function create(id,volumeML=100,concentrationM){const d=catalogue.find(c=>c.id===id);if(!d)throw new Error('Chất chưa được hỗ trợ: '+id);const isLiq=d.category==='solution'||(d.category==='organic'&&d.ions);const v=empty(isLiq?Math.max(0,Number(volumeML)||0):0);v.origins=[id];if(isLiq){const c=concentrationM===undefined?(d.defaultM||0):Number(concentrationM);if(!Number.isFinite(c)||c<0)throw new Error('Nồng độ không hợp lệ');for(const[k,n]of Object.entries(d.ions))v.ions[k]=n*c*v.vol;}else if(d.gas){v.gas={...d.gas};v.closed=true;}else v.solid={...d.solid};return v;}
function prepare(v){if(!v||typeof v!=='object')throw new Error('Bình không hợp lệ');if(v.schema!==3){const old=v.mix||{},s=v.solid||{};v.ions={};v.solid={};v.gas={};v.water=0;v.origins=[];v.warnings=['Mẫu cũ đã chuyển sang ion; ion đi kèm thiếu trong bản cũ được khôi phục để cân bằng điện tích.'];for(const[k,n]of Object.entries(old)){const d=catalogue.find(c=>c.id===k);if(d?.ions){for(const[i,a]of Object.entries(d.ions))put(v.ions,i,n*a);v.origins.push(k);}else if(k==='zincSalt'||k==='ironSalt'){put(v.ions,k==='zincSalt'?'Zn':'Fe2',n);put(v.ions,'SO4',n);}else if(n>0)put(v.ions,k,n);}for(const[k,n]of Object.entries(s))put(v.solid,k==='precip'?'cuOH2':k,n);if(Number.isFinite(v.chloride))v.ions.Cl=Math.max(0,v.chloride);let q=0;for(const[k,n]of Object.entries(v.ions))q+=(species[k]?.charge||0)*n;if(q>EPS)put(v.ions,'Cl',q);else if(q< -EPS)put(v.ions,'Na',-q);v.schema=3;}
v.vol=Number.isFinite(v.vol)?Math.max(0,v.vol):0;v.ions=cleanMap(v.ions,v);v.solid=cleanMap(v.solid,v);v.gas=cleanMap(v.gas,v);v.water=Number.isFinite(v.water)?v.water:0;v.origins=Array.isArray(v.origins)?v.origins:[];v.warnings=Array.isArray(v.warnings)?[...new Set(v.warnings)].slice(-8):[];return v;}
function read(v,key){if(key==='water')return Infinity;const[p,k]=key.split(':');return (p==='aq'?v.ions:p==='s'?v.solid:v.gas)[k]||0;}
function change(v,key,n){if(key==='water'){v.water+=n;return;}const[p,k]=key.split(':');put(p==='aq'?v.ions:p==='s'?v.solid:v.gas,k,n);}
function apply(v,r,events,maxExtent=Infinity){let n=maxExtent;for(const[k,c]of Object.entries(r.input))n=Math.min(n,read(v,k)/c);if(!Number.isFinite(n)||n<EPS)return 0;for(const[k,c]of Object.entries(r.input))change(v,k,-n*c);for(const[k,c]of Object.entries(r.output))change(v,k,n*c);emit(events,r,n);return n;}
function emit(events,r,amount){if(amount<1e-7)return;const prev=events.find(x=>x.id===r.id);if(prev){prev.amount+=amount;return;}events.push({id:r.id,equation:r.equation,observation:r.observation,products:Object.keys(r.output||{}).filter(k=>k!=='water').map(k=>k.split(':')[1]),amount,gas:r.gas,heat:r.heat});}
// Ksp(T) by van 't Hoff where ΔsolH is tabulated (science-data precipitates); otherwise the 25 °C value.
function kspNow(p,v){const d=Sci?.D.precipitates[p.id]?.dSolH,t=v.lastConditions?.temperature??v.temperature??25;return d!=null?Sci.kspAt(p.ksp,d,t):p.ksp;}
function equilibrate(v,p,events){if(v.vol<=0)return 0;const ksp=kspNow(p,v),entries=Object.entries(p.ions);const solid=v.solid[p.id]||0;const prod=x=>entries.reduce((q,[k,a])=>q*Math.pow(Math.max(0,(v.ions[k]||0)-a*x)/v.vol,a),1);let x=0;const q=prod(0);if(q>ksp*(1+1e-8)){let lo=0,hi=Math.min(...entries.map(([k,a])=>(v.ions[k]||0)/a));for(let j=0;j<65;j++){const mid=(lo+hi)/2;if(prod(mid)>ksp)lo=mid;else hi=mid;}x=(lo+hi)/2;}else if(solid>EPS&&q<ksp*(1-1e-8)){let lo=-solid,hi=0;if(prod(lo)<=ksp)x=lo;else{for(let j=0;j<65;j++){const mid=(lo+hi)/2;if(prod(mid)>ksp)lo=mid;else hi=mid;}x=(lo+hi)/2;}}
if(Math.abs(x)<1e-12)return 0;for(const[k,a]of entries)put(v.ions,k,-a*x);put(v.solid,p.id,x);if(p.id==='agO')v.water+=x;
if(Math.abs(x)>1e-5){const b=reactionBook.find(r=>r.id==='ppt-'+p.id);emit(events,{...b,id:(x<0?'dissolve-':'ppt-')+p.id,equation:x<0?species[p.id].formula+' ⇌ '+entries.map(([k,n])=>(n===1?'':n)+species[k].formula).join(' + '):b.equation,observation:x<0?species[p.id].name+' tan một phần theo cân bằng độ tan.':b.observation,output:x<0?Object.fromEntries(entries.map(([k,n])=>['aq:'+k,n])):{['s:'+p.id]:1}},Math.abs(x));}return Math.abs(x);}
// Solubility values are per 100 g WATER, never per 100 g solution.
const crystalModels=[
 {id:'kno3Crystal',ions:{K:1,NO3:1},molarMass:101.103,points:[[0,13.3],[10,20.9],[20,31.6],[30,45.8],[40,63.9],[50,85.55],[60,110],[70,138],[80,169],[90,202],[100,246]],source:'https://intranetua.uantof.cl/salitre/Nitrato%20K.pdf'},
 {id:'naclCrystal',ions:{Na:1,Cl:1},molarMass:58.44,points:[[0,6.0997],[10,6.1123],[20,6.1407],[25,6.1534],[30,6.1755],[40,6.2232],[50,6.2774],[60,6.3383],[70,6.4092],[80,6.4903],[90,6.5818],[100,6.6707]].map(([t,m])=>[t,m*58.44/10]),source:'https://pubs.acs.org/doi/10.1021/acs.jced.0c00402'}
];
for(const m of crystalModels)reactionBook.push({id:'crystal-'+m.id,title:'Kết tinh / hòa tan '+species[m.id].formula,equation:Object.keys(m.ions).map(k=>species[k].formula).join(' + ')+' ⇌ '+species[m.id].formula+'(s)',conditions:'Một muối trong nước, 0–100 °C. Nội suy bảng g/100 g nước; 1 mL dung môi ≈ 1 g nước trong mô hình.',observation:'Hạ nhiệt hoặc giảm lượng nước có thể tạo tinh thể; thêm nước hoặc đun ấm có thể hòa tan lại. Chưa tính tạo mầm, hydrat và hỗn hợp nhiều muối.',sourceUrls:[m.source]});
function solubility(m,t){if(!m||!Number.isFinite(t)||t<0||t>100)return null;let n=m.points.findIndex(p=>p[0]>=t);if(n<=0)return m.points[0][1];const a=m.points[n-1],b=m.points[n];return a[1]+(b[1]-a[1])*(t-a[0])/(b[0]-a[0])}
function crystalState(v,temperature=v.temperature??25){
 const ionKeys=Object.keys(v.ions||{}).filter(k=>v.ions[k]>1e-7),solidKeys=Object.keys(v.solid||{}).filter(k=>v.solid[k]>1e-7);
 if(!ionKeys.length&&!solidKeys.length)return{status:'empty'};
 const model=crystalModels.find(m=>ionKeys.every(k=>k in m.ions)&&solidKeys.every(k=>k===m.id)&&Object.keys(m.ions).some(k=>(v.ions[k]||0)>EPS)||!ionKeys.length&&solidKeys.length===1&&solidKeys[0]===m.id);
 if(!model)return{status:'unsupported'};
 const entries=Object.entries(model.ions),amounts=entries.map(([k,n])=>(v.ions[k]||0)/n),dissolved=Math.min(...amounts);
 if(Math.max(...amounts)-dissolved>1e-6)return{status:'unsupported'};
 const grams=solubility(model,temperature);if(grams===null&&v.vol>0)return{status:'out-of-range',model};
 const capacity=(grams||0)*Math.max(0,v.vol)*10/model.molarMass,solid=v.solid[model.id]||0;
 return{status:v.vol<=EPS?'dry':solid>1e-6?'solid-liquid':dissolved>capacity*(1+1e-5)?'supersaturated':dissolved>=capacity*(1-1e-5)?'saturated':'unsaturated',model,temperature,solubility:grams,capacity,dissolved,solid,saturation:capacity>EPS?dissolved/capacity:0,solidGrams:solid*model.molarMass/1000,dissolvedGrams:dissolved*model.molarMass/1000};
}
function crystallize(v,temperature,events=[]){
 const st=crystalState(v,temperature);if(!st.model||st.status==='out-of-range')return 0;
 const x=st.dissolved>st.capacity?st.dissolved-st.capacity:-Math.min(st.solid,st.capacity-st.dissolved);if(Math.abs(x)<1e-8)return 0;
 for(const[k,n]of Object.entries(st.model.ions))put(v.ions,k,-n*x);put(v.solid,st.model.id,x);v.dryResidue=false;
 const b=reactionBook.find(r=>r.id==='crystal-'+st.model.id);emit(events,{...b,id:(x>0?'crystal-':'redissolve-')+st.model.id,observation:x>0?'Tinh thể '+species[st.model.id].formula+' xuất hiện khi lượng hòa tan vượt độ tan ở nhiệt độ hiện tại.':'Tinh thể '+species[st.model.id].formula+' hòa tan lại vào nước.',output:x>0?{['s:'+st.model.id]:1}:Object.fromEntries(Object.entries(st.model.ions).map(([k,n])=>['aq:'+k,n]))},Math.abs(x));return Math.abs(x);
}
function dissolveNewSolids(v,temperature,events){
 if(v.vol<=EPS)return 0;let moved=0;
 // A small amount may dissolve in a dilute mixed sample and then react. This is
 // deliberately bounded; binary solubility curves cannot predict mixed-salt crystals.
 for(const m of [...crystalModels,{id:'na2CO3',ions:{Na:2,CO3:1}}]){
  if(!(v.solid[m.id]>EPS))continue;if(m.points&&crystalState(v,temperature).model?.id===m.id)continue;
  const ionSum=Object.values(v.ions).reduce((a,n)=>a+n,0),budget=Math.max(0,.3*v.vol-ionSum)/Object.values(m.ions).reduce((a,n)=>a+n,0),amount=Math.min(v.solid[m.id],budget);if(amount<EPS)continue;
  put(v.solid,m.id,-amount);for(const[k,n]of Object.entries(m.ions))put(v.ions,k,n*amount);moved+=amount;
  emit(events,{id:'dissolve-'+m.id,equation:species[m.id].formula+'(s) → '+Object.entries(m.ions).map(([k,n])=>(n===1?'':n)+species[k].formula).join(' + '),observation:'Một phần '+species[m.id].formula+' hòa tan trong mẫu loãng để phản ứng tiếp; chưa dự đoán bão hòa hỗn hợp nhiều muối.',output:Object.fromEntries(Object.entries(m.ions).map(([k,n])=>['aq:'+k,n]))},amount);
 }return moved;
}
function thermalReactions(v,conditions,events){if(!conditions.heated)return;const temperature=Number.isFinite(conditions.temperature)?conditions.temperature:25;
 if(temperature>=80)apply(v,rules.find(r=>r.id==='heat-copper'),events);
 if(v.vol<=EPS&&!v.closed&&temperature>=110){const dt=conditions.dt===undefined?.25:Number.isFinite(conditions.dt)?Math.max(0,Math.min(10,conditions.dt)):0;apply(v,rules.find(r=>r.id==='heat-bicarbonate'),events,(v.solid.bicarb||0)/2*(1-Math.exp(-dt*.2)))}
}
// Rule-only engine: used when geochem.js is not loaded, and per pass as a fallback if the solver does not converge.
function reactRules(v,conditions={}){prepare(v);const events=[];v.lastConditions={temperature:Number.isFinite(conditions.temperature)?conditions.temperature:25,heated:!!conditions.heated};if(v.vol<=0){crystallize(v,v.lastConditions.temperature,events);thermalReactions(v,conditions,events);v.lastEvents=events;return events;}
// Priorities represent classroom single-pair chemistry, not a global equilibrium solver.
const by=id=>rules.find(r=>r.id===id);const acidRules=rules.filter(r=>r.id.startsWith('acid-')),aceticRules=rules.filter(r=>r.id.startsWith('acetic-')&&r.input['aq:AcOH']>1||r.id.startsWith('metal-acetic-'));const metals=rules.filter(r=>r.id.startsWith('displace-')||r.id.startsWith('ferric-'));
for(let pass=0;pass<8;pass++){let n=crystallize(v,v.lastConditions.temperature,events);n+=dissolveNewSolids(v,v.lastConditions.temperature,events);n+=apply(v,by('neutral'),events);n+=apply(v,by('acetate-acid'),events);n+=apply(v,by('acetic-base'),events);n+=apply(v,by('carbonate-proton'),events);n+=apply(v,by('bicarbonate-acid'),events);n+=apply(v,by('acetic-carbonate'),events);n+=apply(v,by('acetic-bicarbonate'),events);n+=apply(v,by('bicarbonate-base'),events);
for(const r of rules.filter(r=>r.id.startsWith('reverse-')))n+=apply(v,r,events);for(const r of acidRules)n+=apply(v,r,events);for(const r of aceticRules)n+=apply(v,r,events);
// Readily soluble bicarbonate sample, with approximate room-temperature cap.
if(v.solid.bicarb>EPS){const a=Math.min(v.solid.bicarb,Math.max(0,1.05*v.vol-(v.ions.HCO3||0)));if(a>EPS){put(v.solid,'bicarb',-a);put(v.ions,'Na',a);put(v.ions,'HCO3',a);n+=a;emit(events,{id:'dissolve-bicarb',equation:'NaHCO₃(s) → Na⁺ + HCO₃⁻',observation:'Mẫu NaHCO₃ hòa tan vào nước; lượng dư có thể còn rắn.',output:{'aq:Na':1,'aq:HCO3':1}},a);}}
n+=apply(v,by('ferric-carbonate'),events);n+=apply(v,by('aluminium-carbonate'),events);for(const p of precipitates.filter(p=>!p.ions.OH))n+=equilibrate(v,p,events);
n+=apply(v,by('copper-iodide'),events);n+=apply(v,by('ferric-iodide'),events);for(const r of metals)n+=apply(v,r,events);
{const conc=(v.ions.H||0)/v.vol>=NITRIC_CONC?'conc':'dilute';for(const r of rules.filter(r=>r.nitric===conc))n+=apply(v,r,events);}
for(const r of rules.filter(r=>r.nonOxidizingAcid)){if((v.ions.NO3||0)>EPS&&(v.ions.H||0)>EPS)continue;n+=apply(v,r,events);}
for(const p of precipitates.filter(p=>p.ions.OH))n+=equilibrate(v,p,events);
for(const r of rules.filter(r=>r.id.startsWith('excess-')))n+=apply(v,r,events);
n+=redoxRules(v,conditions,events);
if(conditions.heated&&Number(conditions.temperature)>=80)n+=apply(v,by('heat-copper'),events);if(n<EPS)break;}
crystallize(v,v.lastConditions.temperature,events);
// Capture qualitative Cu/Cl color reversibility without consuming or inventing ions.
const cs=copperState(v),stage=cs.fraction>.35?'chloride':'aqua';if(cs.copper>1e-10&&stage!==v.copperStage&&(stage==='chloride'||v.copperStage==='chloride'))events.push({id:'copper-chloride',equation:reactionBook.find(r=>r.id==='copper-chloride').equation,observation:stage==='chloride'?'Đồng–clorua ngả xanh lục / vàng lục (màu định tính).':'Pha loãng làm màu đồng trở về xanh lam (màu định tính).',products:['Cu'],amount:0});v.copperStage=stage;v.lastEvents=events;return events;}
/* ===== General equilibrium layer (geochem.js, data llnl.dat) =====
 * Acid–base, precipitation/dissolution, complexation, crystallisation and CO2 exsolution come from the solver.
 * The rules above are kept only for electron transfer (metals, Fe³⁺/I⁻, Cu²⁺/I⁻, HNO3) and thermal steps
 * (Cu(OH)2 → CuO, dry NaHCO3 → Na2CO3). Engine ions map to solver components; H⁺/OH⁻ follow from the charge
 * balance (vessels are always electroneutral), so the solver's proton condition is exactly the vessel's.
 */
const Geo=(()=>{try{return typeof module==='object'?require('./geochem.js'):root.Geochem||null}catch(e){return null}})();
sp('CO2aq','Cacbon đioxit hòa tan','CO₂(aq)',0,{C:1,O:2});sp('HClg','Hiđro clorua (khí)','HCl',0,{H:1,Cl:1},'gas');
const ION_COMP={Na:'Na+',K:'K+',Li:'Li+',Cl:'Cl-',Br:'Br-',I:'I-',NO3:'NO3-',SO4:'SO4-2',CO3:'HCO3-',HCO3:'HCO3-',CO2aq:'HCO3-',Cu:'Cu+2',Fe2:'Fe+2',Fe3:'Fe+3',Zn:'Zn+2',ZnOH4:'Zn+2',
 Mg:'Mg+2',Ca:'Ca+2',Ba:'Ba+2',Sr:'Sr+2',Ag:'Ag+',Al:'Al+3',AlOH4:'Al+3',AcOH:'HAcetate',Ac:'HAcetate'};
const COMP_ION={'Na+':'Na','K+':'K','Li+':'Li','Cl-':'Cl','Br-':'Br','I-':'I','NO3-':'NO3','SO4-2':'SO4','Cu+2':'Cu','Fe+2':'Fe2','Fe+3':'Fe3','Mg+2':'Mg','Ca+2':'Ca','Ba+2':'Ba','Sr+2':'Sr','Ag+':'Ag'};
const SPECTATOR=new Set(['I2','Br2','indicator','Glc','Suc','Acetone','EtOH','cuGlc','cuSuc','Gluconate','C2H4Br2','C2H4Cl2']);
const PHASE_OF={agCl:'Chlorargyrite',agBr:'AgBr',agI:'AgI',baSO4:'Barite',srSO4:'Celestite',caSO4:'Anhydrite',agSO4:'Ag2SO4',caCO3:'Calcite',baCO3:'Witherite',srCO3:'Strontianite',
 agCO3:'Ag2CO3',cuOH2:'Cu(OH)2',feOH2:'Fe(OH)2',feOH3:'Fe(OH)3',mgOH2:'Brucite',znOH2:'Zn(OH)2(epsilon)',alOH3:'Al(OH)3(a)',caOH2:'Portlandite',agO:'Ag2O',
 naclCrystal:'Halite',kno3Crystal:'Niter',bicarb:'Nahcolite',na2CO3:'Na2CO3',cuO:'Tenorite',mgO:'Periclase'};
const ID_OF={};
// Lab phases without an engine id get one generated from the database formula (elements, display formula, colour).
const PHASE_VN={Gypsum:'Thạch cao',Chalcanthite:'Đồng(II) sunfat ngậm nước',Melanterite:'Sắt(II) sunfat ngậm nước',Epsomite:'Magie sunfat ngậm nước',Hexahydrite:'Magie sunfat ·6H₂O',Kieserite:'Magie sunfat ·H₂O',
 Mirabilite:'Muối Glauber',Thenardite:'Natri sunfat khan',Sylvite:'Kali clorua',Arcanite:'Kali sunfat',Antarcticite:'Canxi clorua ngậm nước',Hydrophilite:'Canxi clorua khan',Natron:'Natri cacbonat ·10H₂O',
 Thermonatrite:'Natri cacbonat ·H₂O','Na2CO3:7H2O':'Natri cacbonat ·7H₂O',Bischofite:'Magie clorua ngậm nước',Carnallite:'Carnalit',Nitrobarite:'Bari nitrat',Molysite:'Sắt(III) clorua',Lawrencite:'Sắt(II) clorua',
 CuCl2:'Đồng(II) clorua',Glauberite:'Glauberit',Chalcocyanite:'Đồng(II) sunfat khan',MgSO4:'Magie sunfat khan','ZnSO4:7H2O':'Kẽm sunfat ·7H₂O','ZnSO4:6H2O':'Kẽm sunfat ·6H₂O'};
const PHASE_COLOR={Chalcanthite:'#2f7fd8',Melanterite:'#9fd4a8',Molysite:'#5a3b1e',CuCl2:'#4a8b5a',Lawrencite:'#d6e8c8',Bischofite:'#f4f4f0'};
const SUBS='₀₁₂₃₄₅₆₇₈₉',sub=s=>s.replace(/\d/g,d=>SUBS[d]);
function prettyFormula(f){const[a,h]=f.split(':');return sub(a)+(h?'·'+h.replace(/^(\d*\.?\d*)(.*)$/,(m,n,r)=>n+sub(r)):'');}
function formulaElements(f){const out={};const add=(e,n)=>out[e]=(out[e]||0)+n;
 for(const part of f.split(':')){const m=part.match(/^(\d*\.?\d+)?(.*)$/),k=m[1]?Number(m[1]):1,s=m[2];let i=0;
  const parse=mult=>{const local={};while(i<s.length){const c=s[i];if(c==='('){i++;const inner=parse(1);i++;const n=num();for(const[e,x]of Object.entries(inner))local[e]=(local[e]||0)+x*n;}else if(c===')')return local;else{const e=s.slice(i).match(/^[A-Z][a-z]?/)[0];i+=e.length;local[e]=(local[e]||0)+num();}}return local;};
  const num=()=>{const q=s.slice(i).match(/^\d*\.?\d+/);if(!q)return 1;i+=q[0].length;return Number(q[0]);};
  for(const[e,x]of Object.entries(parse(1)))add(e,x*k);}
 return out;}
if(Geo){for(const[id,p]of Object.entries(PHASE_OF)){if(Geo.PHASE[p])ID_OF[p]=id;else delete PHASE_OF[id];}
 for(const p of Geo.LAB){if(ID_OF[p])continue;const id='g_'+p.replace(/[^A-Za-z0-9]/g,'_'),f=Geo.PHASE[p].formula;sp(id,PHASE_VN[p]||p,prettyFormula(f),0,formulaElements(f),'solid',PHASE_COLOR[p]||'#f3f1ea');species[id].mineral=p;ID_OF[p]=id;PHASE_OF[id]=p;}}
const GEO_KEY=new WeakMap(),PH_CACHE=new WeakMap();
function geoState(v,withSolids=true){const totals={};
 for(const[k,n]of Object.entries(v.ions)){if(k==='H'||k==='OH'||!(n>0))continue;const c=ION_COMP[k];if(c)totals[c]=(totals[c]||0)+n/1000;else if(!SPECTATOR.has(k)&&species[k]?.charge)return null;}
 const solids={};let bound=0;if(!withSolids)return{totals,solids,W:v.vol/1000};
 for(const[k,n]of Object.entries(v.solid)){const p=PHASE_OF[k];if(!p||!(n>0))continue;const P=Geo.PHASE[p];solids[p]=(solids[p]||0)+n/1000;bound+=n/1000*(P.hydrate||0)*Geo.MW;
  for(const[c,nu]of Object.entries(P.comp))if(c!=='H+'&&c!=='H2O')totals[c]=(totals[c]||0)+nu*n/1000;}
 return{totals,solids,W:v.vol/1000+bound};}
function elementsOf(v){const e={};for(const map of [v.ions,v.solid,v.gas])for(const[k,n]of Object.entries(map))for(const[el,a]of Object.entries(species[k]?.elements||{}))e[el]=(e[el]||0)+n*a;return e;}
const ION_LABEL=c=>species[COMP_ION[c]]?.formula||{'HCO3-':'HCO₃⁻','HAcetate':'CH₃COOH','Al+3':'Al³⁺','Zn+2':'Zn²⁺'}[c]||c;
// Ionic equation of precipitation written from the phase's component formula (OH⁻ for hydroxides, CO₃²⁻ for carbonates).
function phaseEquation(p){const P=Geo.PHASE[p],c=P.comp;let h=c['H+']||0;const lhs=[];
 for(const[k,nu]of Object.entries(c)){if(k==='H+'||k==='H2O')continue;let label=ION_LABEL(k);if(k==='HCO3-'&&h<=-nu){label='CO₃²⁻';h+=nu;}else if(k==='HAcetate'&&h<=-nu){label='CH₃COO⁻';h+=nu;}lhs.push((nu===1?'':nu)+label);}
 if(h<0)lhs.push((-h===1?'':-h)+'OH⁻');const w=(c.H2O||0)-(h<0?-h:0);if(w>0)lhs.push((w===1?'':w)+'H₂O');
 return lhs.join(' + ')+' → '+prettyFormula(P.formula)+'↓'+(w<0?' + '+(-w===1?'':-w)+'H₂O':'');}
// Split a component's dissolved total into engine species by the solver's speciation.
function splitComponent(r,comp,classify){const s={};for(const x of Geo.SPECIES){const nu=x.comp[comp];if(!nu||r.molal[x.name]==null)continue;const k=classify(x);s[k]=(s[k]||0)+nu*r.molal[x.name];}return s;}
const CLASSIFY={'HCO3-':x=>{const h=x.comp['H+']||0;return h<=-1?'CO3':h>=1?'CO2aq':'HCO3';},HAcetate:x=>(x.comp['H+']||0)<=-1?'Ac':'AcOH',
 // Only anionic hydroxo complexes count as aluminate/zincate (anionic chloro complexes such as ZnCl4²⁻ stay "Zn").
 'Al+3':x=>x.z<0&&(x.comp['H+']||0)<0?'AlOH4':'Al','Zn+2':x=>x.z<0&&(x.comp['H+']||0)<0?'ZnOH4':'Zn'};
/* One equilibrium solve. Returns >0 if the vessel changed, 0 if unchanged/skipped, −1 if the solver failed. */
function solverStep(v,T,events){
 if(!(v.vol>EPS))return 0;if(T<0||T>100){v.geoNote='temperature';return 0;}
 const key=JSON.stringify([+v.vol.toFixed(9),+T.toFixed(2),v.ions,v.solid]);if(GEO_KEY.get(v)===key)return 0;
 const g=geoState(v);if(!g){v.geoNote='ion';GEO_KEY.set(v,key);return 0;}
 const present=new Set(Object.keys(g.totals).filter(c=>g.totals[c]>0));if(!present.size&&!Object.keys(g.solids).length){GEO_KEY.set(v,key);return 0;}
 const fits=p=>Object.keys(Geo.PHASE[p].comp).every(c=>c==='H+'||c==='H2O'||present.has(c));
 // Above I ≈ 3 mol/kg B-dot activities are not trustworthy: only salts calibrated on measured solubility may newly form
 // there (existing solids can still grow or dissolve); this avoids spurious hydroxide "precipitates" in hot brines.
 const solve=lab=>Geo.equilibrate({totals:g.totals,W:g.W,tC:T,candidates:[...new Set([...lab.filter(fits),...Object.keys(g.solids),...(present.has('HCO3-')?['CO2(g)']:[])])],initial:Object.keys(g.solids)});
 let r=solve(Geo.LAB);
 if(r?.converged&&r.I>3&&r.assemblage.some(p=>!Geo.PHASE[p].molal&&!Geo.PHASE[p].gas&&!(p in g.solids)))r=solve(Geo.LAB.filter(p=>Geo.PHASE[p].molal));
 if(!r?.converged){v.geoNote='failed';GEO_KEY.set(v,key);return -1;}
 const snap={ions:{...v.ions},solid:{...v.solid},gas:{...v.gas},vol:v.vol,water:v.water},before=elementsOf(v);
 const amt=p=>Math.max(0,r.n[p]||0),dis={...g.totals};
 for(const p of r.assemblage){const P=Geo.PHASE[p];for(const[c,nu]of Object.entries(P.comp))if(c!=='H+'&&c!=='H2O')dis[c]=(dis[c]||0)-nu*amt(p);}
 // Solids and gas.
 for(const id of Object.keys(v.solid))if(PHASE_OF[id]&&!r.assemblage.includes(PHASE_OF[id]))delete v.solid[id];
 for(const p of r.assemblage){if(Geo.PHASE[p].gas)continue;const id=ID_OF[p];if(!id){Object.assign(v,snap);return -1;}if(amt(p)*1000>1e-12)v.solid[id]=amt(p)*1000;else delete v.solid[id];}
 const co2=amt('CO2(g)')*1000;if(co2>1e-12)put(v.gas,'CO2',co2);
 // Dissolved ions (mmol), speciation-weighted splits, spectators, then H⁺/OH⁻ from the charge balance.
 const ions={};for(const k of Object.keys(v.ions))if(SPECTATOR.has(k)||(!ION_COMP[k]&&k!=='H'&&k!=='OH'))ions[k]=v.ions[k];
 for(const[c,x]of Object.entries(dis)){if(!(x>1e-15))continue;const mm=x*1000;
  if(CLASSIFY[c]){const s=splitComponent(r,c,CLASSIFY[c]),sum=Object.values(s).reduce((a,b)=>a+b,0);for(const[k,f]of Object.entries(s))if(f>0&&sum>0)put(ions,k,mm*f/sum);}
  else if(COMP_ION[c])put(ions,COMP_ION[c],mm);}
 const q=Object.entries(ions).reduce((a,[k,n])=>a+(species[k]?.charge||0)*n,0);if(q<-1e-12)ions.H=-q;else if(q>1e-12)ions.OH=q;
 v.ions=ions;v.vol=Math.max(0,r.Wfree*1000);
 // Conservation: non-water elements must match exactly; the H/O difference is water made or used.
 const after=elementsOf(v),dO=(after.O||0)-(before.O||0),dH=(after.H||0)-(before.H||0);
 const bad=Object.keys({...before,...after}).some(e=>e!=='H'&&e!=='O'&&Math.abs((after[e]||0)-(before[e]||0))>1e-7*(1+Math.abs(before[e]||0)))||Math.abs(dH-2*dO)>1e-6*(1+Math.abs(dH));
 if(bad){Object.assign(v,snap);v.geoNote='balance';return -1;}
 v.water-=dO;v.geo={pH:r.pH,I:r.I,validity:r.validity,T};v.geoNote=null;
 // Events from what changed.
 let changed=0;
 if((snap.ions.H||0)>EPS&&(snap.ions.OH||0)>EPS){emit(events,rules.find(x=>x.id==='neutral'),Math.min(snap.ions.H,snap.ions.OH));changed++;}
 // Journal only what a student would notice: a solid appearing or disappearing. Gradual growth/dissolution while
 // the temperature drifts changes the amounts silently instead of logging one line per degree.
 for(const id of new Set([...Object.keys(snap.solid),...Object.keys(v.solid)])){const p=PHASE_OF[id];if(!p)continue;const was=snap.solid[id]||0,now=v.solid[id]||0,d=now-was;if(Math.abs(d)<1e-5)continue;changed++;
  if(was>1e-5&&now>1e-5)continue;
  const s=species[id],soluble=Geo.lerp(Geo.PHASE[p].logK,T)>-4&&Geo.PHASE[p].molal;
  emit(events,d>0?{id:'ppt-'+id,equation:phaseEquation(p),observation:soluble?'Tinh thể '+s.name+' ('+s.formula+') tách ra khi vượt độ tan ở '+T.toFixed(0)+' °C.':'Xuất hiện kết tủa '+s.name+' ('+s.formula+').',output:{['s:'+id]:1}}
   :{id:'dissolve-'+id,equation:s.formula+' ⇌ ion',observation:s.name+' tan hết.',output:{}},Math.abs(d));}
 if(co2>1e-5){emit(events,{id:'gas-CO2',equation:'HCO₃⁻ + H⁺ → CO₂↑ + H₂O',observation:'Sủi bọt CO₂: CO₂ hòa tan vượt độ tan ở 1 atm.',output:{'gas:CO2':1},gas:'CO2'},co2);changed++;}
 GEO_KEY.set(v,JSON.stringify([+v.vol.toFixed(9),+T.toFixed(2),v.ions,v.solid]));
 return changed||1e-9;}
// Dry vessel: dissolved ions become anhydrous salts (largest stoichiometric amount first); the rest stays as residue.
function dryAllocate(v,events){if(!Geo)return 0;const res={};for(const[k,n]of Object.entries(v.ions)){const c=ION_COMP[k];if(c&&n>0)res[c]=(res[c]||0)+n/1000;}
 if(!Object.keys(res).length)return 0;const before=elementsOf(v),snap={ions:{...v.ions},solid:{...v.solid}};
 const cands=Geo.DB.phases.filter(p=>!p.gas&&Geo.PHASE[p.name]&&!p.comp.H2O&&!('H+'in p.comp)&&ID_OF[p.name]&&Object.keys(p.comp).every(k=>(res[k]||0)>0));let moved=0;
 for(let guard=0;guard<10;guard++){let best=null;for(const p of cands){const ions=Object.entries(p.comp),n=Math.min(...ions.map(([k,x])=>(res[k]||0)/x));if(n>1e-15&&(!best||n*ions.length>best.n*best.k))best={p:p.name,n,k:ions.length};}
  if(!best)break;put(v.solid,ID_OF[best.p],best.n*1000);moved+=best.n*1000;for(const[k,x]of Object.entries(Geo.PHASE[best.p].comp))res[k]-=x*best.n;
  emit(events,{id:'ppt-'+ID_OF[best.p],equation:phaseEquation(best.p),observation:'Cạn khô: '+species[ID_OF[best.p]].name+' kết tinh từ phần dung dịch cuối.',output:{['s:'+ID_OF[best.p]]:1}},best.n*1000);}
 const ions={};for(const[k,n]of Object.entries(v.ions))if(!ION_COMP[k]&&k!=='H'&&k!=='OH')ions[k]=n;for(const[c,x]of Object.entries(res)){if(x>1e-15&&COMP_ION[c])ions[COMP_ION[c]]=x*1000;else if(x>1e-15&&c==='HCO3-')ions.HCO3=x*1000;else if(x>1e-15&&c==='HAcetate')ions.AcOH=x*1000;else if(x>1e-15&&c==='Zn+2')ions.Zn=x*1000;else if(x>1e-15&&c==='Al+3')ions.Al=x*1000;}
 const q=Object.entries(ions).reduce((a,[k,n])=>a+(species[k]?.charge||0)*n,0);if(q<-1e-12)ions.H=-q;else if(q>1e-12)ions.OH=q;v.ions=ions;
 const after=elementsOf(v),dO=(after.O||0)-(before.O||0),dH=(after.H||0)-(before.H||0);
 if(Object.keys({...before,...after}).some(e=>e!=='H'&&e!=='O'&&Math.abs((after[e]||0)-(before[e]||0))>1e-7*(1+Math.abs(before[e]||0)))||Math.abs(dH-2*dO)>1e-6*(1+Math.abs(dH))){Object.assign(v,snap);return 0;}
 v.water-=dO;v.dryResidue=Object.keys(v.ions).some(k=>!SPECTATOR.has(k));return moved;}
// Open vessels lose dissolved CO2 toward air (pCO2 ≈ 10^-3.4 atm, kH ≈ 0.034 mol/(L·atm)); τ ≈ 60 s stirred, 300 s still (estimates).
function outgas(v,conditions,events){const dt=Number(conditions.dt);if(v.closed||!(dt>0)||!((v.ions.CO2aq||0)>EPS))return;
 const eq=.034*10**-3.4*v.vol,x=Math.max(0,(v.ions.CO2aq-eq)*(1-Math.exp(-dt/(v.stirring?60:300))));if(x<1e-9)return;
 put(v.ions,'CO2aq',-x);put(v.gas,'CO2',x);emit(events,{id:'gas-CO2',equation:'CO₂(aq) → CO₂↑',observation:'CO₂ hòa tan thoát dần khỏi bình hở.',output:{'gas:CO2':1},gas:'CO2'},x);}
// Open alkaline solutions take up CO₂ from room air (two-film model). Interface CO₂(aq) = kH·pCO₂ (same constants as outgas);
// liquid film enhanced by CO₂ + OH⁻ → HCO₃⁻: E·kL = √(kL² + D·k·[OH⁻]), k = 8.4e3 L/(mol·s) (Pinsent 1956), D = 1.9e-9 m²/s;
// kL = 2e-6 m/s (still surface) and gas film kG = 0.004 m/s (still air, as crystallizer.js) are estimates; KH(cc) = 0.83.
// Below pH 8 uptake is physical only (≤ 1.4e-5 M) and not modelled. Returns mmol taken from the air (ledger v.airCO2).
const AIR_TIME=60,AIR_AREA={beaker:20,tube:2,flask:4,bottle:5,cylinder:6,volumetric:1.5}; // bench seconds ×60; open surface cm² at 100 mL
function absorbCO2(v,seconds){prepare(v);const T=v.lastConditions?.temperature??v.temperature??25;if(v.closed||!(v.vol>EPS)||!(seconds>0)||T<0||T>100)return 0;
 const p=ph(v);if(p==null||p<8)return 0;const Cs=.034*10**-3.4*1000,C=(v.ions.CO2aq||0)/v.vol*1000,OH=10**(p-14)*1000; // mol/m³
 const J=Math.max(0,Cs-C)/(1/Math.sqrt(4e-12+1.9e-9*8.4*OH)+.83/.004),area=(AIR_AREA[v.type]??10)*(v.type==='beaker'?Math.cbrt(((v.cap||100)/100)**2):1);
 const x=Math.min(J*area*1e-4*seconds*1000,(Cs-C)/1000*v.vol+OH/1000*v.vol+(v.ions.CO3||0));if(!(x>1e-12))return 0;
 put(v.ions,'CO2aq',x);v.airCO2=(v.airCO2||0)+x;return x;}
// Volatile HCl over its own solution. Perry's Chemical Engineers' Handbook (7th ed.) Tables 2-10 (HCl) and 2-9 (H₂O):
// log10 p[mmHg] = A − B/T[K] for each wt% HCl (the printed fit is within ≈5–20 % of the tables).
const PERRY_HCL=[[2,11.8037,4736],[4,11.64,4471],[6,11.2144,4202],[8,11.0406,4042],[10,10.9311,3908],[12,10.79,3765],[14,10.6954,3636],[16,10.6261,3516],[18,10.4957,3376],[20,10.3833,3245],[22,10.3172,3125],[24,10.2185,2995],[26,10.1303,2870],[28,10.0115,2732],[30,9.8763,2593],[32,9.7523,2457],[34,9.6061,2316],[36,9.5262,2229],[38,9.467,2094],[40,9.2156,1939],[42,8.9925,1800],[44,8.8621,1681]];
const PERRY_H2O=[[6,8.99156,2282],[10,8.99864,2295],[14,8.97075,2300],[18,8.98014,2323],[20,8.97877,2334],[22,9.02708,2363],[24,8.96022,2356],[26,9.01511,2390],[28,8.97611,2395],[30,9.00117,2422],[32,9.03317,2453],[34,9.07143,2487],[36,9.11815,2526],[38,9.20783,2579],[40,9.33923,2647],[42,9.44953,2709]];
function perryLog(rows,w,T){const K=T+273.15,f=r=>r[1]-r[2]/K;if(w<=rows[0][0])return f(rows[0]);for(let i=1;i<rows.length;i++)if(w<=rows[i][0]){const a=rows[i-1],b=rows[i],k=(w-a[0])/(b[0]-a[0]);return f(a)+k*(f(b)-f(a))}return f(rows.at(-1));}
const waterLog=T=>Math.log10(.61094*Math.exp(17.625*T/(T+243.04))*7.50062);
// Free acid as an equivalent binary HCl solution: √(H⁺·Cl⁻) keeps HCl + NaCl / H₂SO₄ + NaCl mixtures volatile (approximation).
function hclVapour(v,T=v?.temperature??25){if(!v?.ions||!(v.vol>EPS))return null;const c=Math.sqrt(Math.max(0,v.ions.H||0)*Math.max(0,v.ions.Cl||0))/v.vol;if(!(c>.05))return null;
 const w=Math.min(44,3.646*c/(1+.0158*c)),hcl=t=>10**(w<2?perryLog(PERRY_HCL,2,t)+2*Math.log10(w/2):perryLog(PERRY_HCL,w,t)),h2o=t=>10**(w<6?waterLog(t)+w/6*(perryLog(PERRY_H2O,6,t)-waterLog(t)):perryLog(PERRY_H2O,w,t));
 let lo=20,hi=130;for(let i=0;i<32;i++){const m=(lo+hi)/2;if(hcl(m)+h2o(m)>760)hi=m;else lo=m;}
 const pHCl=hcl(T),mist=Math.max(0,Math.min(1,Math.log10(pHCl/3)/Math.log10(100/3)));/* visible fumes: illustrative threshold ≈3 mmHg HCl (≈26–28 % at 25 °C) */
 return{c,w,pHCl:pHCl*.133322,pH2O:h2o(T)*.133322,bp:(lo+hi)/2,mist};}
// Open vessel: HCl (and, when heated, water) leave by gas-phase transfer J = k·A·p/(RT), k ≈ 3 mm/s for still room air (estimate),
// on the same accelerated clock as CO₂ uptake. HCl goes to v.gas (vented to the room); each mmol takes ≈0.020 mL of solution volume with it.
function releaseHCl(v,seconds,{heated=false}={}){prepare(v);if(v.closed||!(seconds>0))return{hcl:0,water:0};const T=Math.max(0,Math.min(110,v.temperature??25)),hv=hclVapour(v,T);if(!hv)return{hcl:0,water:0};
 const area=(AIR_AREA[v.type]??10)*(v.type==='beaker'?Math.cbrt(((v.cap||100)/100)**2):1)*1e-4,k=.003*area*seconds/(8.314*(T+273.15))*1000; // mmol per Pa
 const free=Math.min(v.ions.H||0,v.ions.Cl||0),x=Math.min(free*.5,hv.pHCl*1000*k),room=.5*.61094*Math.exp(17.625*25/(25+243.04))*1000;
 const ml=heated?Math.min(v.vol*.5,Math.max(0,hv.pH2O*1000-room)*k*.018015):0;
 if(x>1e-12){put(v.ions,'H',-x);put(v.ions,'Cl',-x);put(v.gas,'HClg',x);v.vol-=x*.020;}
 if(ml>1e-12){v.water-=v.water*ml/v.vol;v.vol-=ml;}
 return{hcl:x>1e-12?x:0,water:ml>1e-12?ml:0};}
const ruleById=id=>rules.find(r=>r.id===id);
const ALKALI_ACID=new Set(['metal-acid-sodium','metal-acid-potassium','metal-acid-lithium','metal-acetic-sodium','metal-acetic-potassium','metal-acetic-lithium']);
// Electron-transfer, gas-solution, amphoteric metal and organic rules (kinetic).
function redoxRules(v,conditions,events){let n=0;const T=Number(conditions.temperature??v.temperature??25),hot=!!conditions.heated||T>=60;
 n+=apply(v,ruleById('copper-iodide'),events);n+=apply(v,ruleById('ferric-iodide'),events);
 for(const id of ['cl2-bromide','cl2-iodide','br2-iodide','cl2-fe2','br2-fe2','co2-base','co2-carbonate','no-o2','ethylene-br2','ethylene-cl2'])n+=apply(v,ruleById(id),events);
 for(const r of rules.filter(r=>r.id.startsWith('displace-')||(r.id.startsWith('ferric-')&&r.id!=='ferric-iodide'&&r.id!=='ferric-carbonate')))n+=apply(v,r,events);
 {const conc=(v.ions.H||0)/Math.max(v.vol,EPS)>=NITRIC_CONC?'conc':'dilute';for(const r of rules.filter(r=>r.nitric===conc))n+=apply(v,r,events);}
 for(const r of rules.filter(r=>r.nonOxidizingAcid&&!ALKALI_ACID.has(r.id))){if((v.ions.NO3||0)>EPS&&(v.ions.H||0)>EPS)continue;n+=apply(v,r,events);}
 for(const r of rules.filter(r=>r.id.startsWith('metal-acetic-')&&!ALKALI_ACID.has(r.id)))n+=apply(v,r,events);
 if((v.ions.OH||0)>EPS){n+=apply(v,ruleById('base-metal-aluminium'),events);n+=apply(v,ruleById('base-metal-zinc'),events);}
 if(hot&&T>=60){n+=apply(v,ruleById('heat-cuoh2-glucose'),events);n+=apply(v,ruleById('heat-glucose-cu'),events);n+=apply(v,ruleById('magnesium-hotwater'),events);}
 if((hot||T>=50)&&T>=50)n+=apply(v,ruleById('tollens-glucose'),events);
 if(!hot||T<60){n+=apply(v,ruleById('glucose-cuoh2-complex'),events);n+=apply(v,ruleById('sucrose-cuoh2-complex'),events);}
 else n+=apply(v,ruleById('sucrose-cuoh2-complex'),events);
 if(conditions.heated&&T>=80)n+=apply(v,ruleById('heat-copper'),events);return n;}
// Acid–base/precipitation rules of the rule engine, used for one pass only if the solver cannot converge.
function legacyNonRedox(v,events){const T=v.lastConditions.temperature;let n=crystallize(v,T,events);n+=dissolveNewSolids(v,T,events);
 for(const id of ['neutral','acetate-acid','acetic-base','carbonate-proton','bicarbonate-acid','acetic-carbonate','acetic-bicarbonate','bicarbonate-base'])n+=apply(v,ruleById(id),events);
 for(const r of rules.filter(r=>r.id.startsWith('reverse-')||r.id.startsWith('acid-')||(r.id.startsWith('acetic-')&&r.input['aq:AcOH']>1)))n+=apply(v,r,events);
 n+=apply(v,ruleById('ferric-carbonate'),events);n+=apply(v,ruleById('aluminium-carbonate'),events);for(const p of precipitates)n+=equilibrate(v,p,events);for(const r of rules.filter(r=>r.id.startsWith('excess-')))n+=apply(v,r,events);return n;}
/* Alkali/alkaline-earth metals in water, ice and burning ethanol: kinetic/physical steps with data sources.
 * Na + H2O: ΔH = −184.3 kJ/mol Na (ΔfH° NaOH(aq), H2O(l), CRC). Ethanol ΔcH° = −1367 kJ/mol (NIST WebBook); only ~10 % of
 * the flame's heat is assumed to enter the liquid (estimate). Ice ΔfusH = 333.6 J/g (CRC). Rates are estimates. */
const NA_RATE=.32,ETOH_ML=46.07/.789/1000; // mmol/s baseline for a pea-sized alkali piece in water; mL ethanol per mmol
function ethanolPct(v){return v.vol>EPS?Math.min(100,100*(v.ions.EtOH||0)*ETOH_ML/v.vol):0;}
// Flash point of ethanol–water mixtures by % v/v (published values, rounded; linear between points).
const FLASH=[[5,62],[10,49],[20,36],[30,29],[40,26],[50,24],[70,21],[96,14],[100,13]];
function flashPoint(p){if(p<FLASH[0][0])return Infinity;for(let i=1;i<FLASH.length;i++)if(p<=FLASH[i][0]){const[a,fa]=FLASH[i-1],[b,fb]=FLASH[i];return fa+(fb-fa)*(p-a)/(b-a);}return 13;}
// Boiling point of ethanol–water by % v/v (published values, rounded): the liquid cannot be heated past it.
const BP=[[0,100],[10,92],[20,87],[30,85],[50,82],[70,80],[96,78.2],[100,78.4]];
function bpMix(p){for(let i=1;i<BP.length;i++)if(p<=BP[i][0]){const[a,fa]=BP[i-1],[b,fb]=BP[i];return fa+(fb-fa)*(p-a)/(b-a);}return 78.4;}
function warm(v,J){const C=Math.max(1,v.vol*4.184+60);v.temperature=Math.min(v.vol>EPS?bpMix(ethanolPct(v)):400,(v.temperature??25)+J/C);}
function physical(v,conditions,events){let n=0;const dt=Number.isFinite(conditions.dt)?Math.max(0,Math.min(5,conditions.dt)):.25,T=v.temperature??conditions.temperature??25;
 const acidBoost=((v.ions.H||0)>1e-3||(v.ions.AcOH||0)>1e-3)?1.85:1;
 // Sodium (Na): vigorous skittering silvery sphere, golden flame, sparks, medium-strong pop (power = 1.15)
 if((v.solid.sodium||0)>EPS&&v.vol>EPS){const water=Math.max(.1,1-ethanolPct(v)/100),rem=v.solid.sodium,step=rem<.045?rem/2:NA_RATE*1.35*water*acidBoost*dt/2,x=apply(v,ruleById('sodium-water'),events,step);
  if(x>0){n+=x;warm(v,184.3*2*x);const now=Date.now();v.bubbleAt=now;v.naReactAt=now;v.naExplodePower=acidBoost>1?1.35:1.15;
   if(water>.3){v.naSparkAt=now;if(!v.naPopped||!(v.solid.sodium>EPS)||v.solid.sodium<.28){v.popAt=now;v.naExplodeAt=now;if(!v.naPopped){v.naPopped=true;events.push({id:'sodium-pop',observation:'Bốp! Nhiệt lượng lớn (ΔH = −184 kJ/mol) làm giọt Na nóng chảy bốc cháy cùng khí H₂ thoát ra, tóe tia lửa vàng rực và phát tiếng nổ!',products:[],amount:0,heat:true});}}}
   if(v.solid.sodium>5&&!v.naWarned){v.naWarned=true;events.push({id:'sodium-large',observation:'Cảnh báo: mẩu Na lớn (> 0,1 g) có thể làm H₂ bốc cháy và bắn kiềm — thực tế chỉ dùng mẩu bằng hạt đậu, có tấm chắn.',products:[],amount:0});}}}
 // Potassium (K): extremely violent & fast reaction (rate 2.6×), immediate lilac-violet flame, intense sparks & strong explosion (power = 1.65)
 if((v.solid.potassium||0)>EPS&&v.vol>EPS){const water=Math.max(.1,1-ethanolPct(v)/100),rem=v.solid.potassium,step=rem<.055?rem/2:NA_RATE*2.6*water*acidBoost*dt/2,x=apply(v,ruleById('potassium-water'),events,step);
  if(x>0){n+=x;warm(v,196*2*x);const now=Date.now();v.bubbleAt=now;v.naReactAt=now;v.naSparkAt=now;v.naExplodePower=acidBoost>1?1.85:1.65;
   if(!v.kPopped||!(v.solid.potassium>EPS)||v.solid.potassium<.35){v.popAt=now;v.naExplodeAt=now;if(!v.kPopped){v.kPopped=true;events.push({id:'sodium-pop',observation:'BÙM! Kali phản ứng cực kỳ mãnh liệt với nước, tự bốc cháy ngay với ngọn lửa tím hoa cà, tóe mưa tia lửa và nổ mạnh!',products:[],amount:0,heat:true});}}}}
 // Lithium (Li): moderate/steady skittering on surface (rate 0.78×), fizzing H₂, mild pop at completion (power = 0.48)
 if((v.solid.lithium||0)>EPS&&v.vol>EPS){const water=Math.max(.1,1-ethanolPct(v)/100),rem=v.solid.lithium,step=rem<.04?rem/2:NA_RATE*.78*water*acidBoost*dt/2,x=apply(v,ruleById('lithium-water'),events,step);
  if(x>0){n+=x;warm(v,222*2*x);const now=Date.now();v.bubbleAt=now;v.naReactAt=now;v.naExplodePower=.48;
   if(!(v.solid.lithium>EPS)&&!v.liPopped){v.liPopped=true;v.popAt=now;v.naExplodeAt=now;events.push({id:'sodium-pop',observation:'Tách! Mẩu Liti tan hết trên mặt nước kèm tiếng nổ lách tách nhẹ.',products:[],amount:0,heat:true});}}}
 // Clean up alkali reaction flags immediately once all floating alkali metal is consumed
 if((v.solid.sodium||0)<=EPS&&(v.solid.potassium||0)<=EPS&&(v.solid.lithium||0)<=EPS){v.naReactAt=0;v.naSparkAt=0;v.naPopped=false;v.kPopped=false;v.liPopped=false;}
 // Calcium (Ca): sinks to bottom, steady reaction (rate 0.65×), vigorous H₂ bubbles and white Ca(OH)₂ turbidity
 if((v.solid.calcium||0)>EPS&&v.vol>EPS){const water=Math.max(.1,1-ethanolPct(v)/100),rem=v.solid.calcium,step=rem<.04?rem:NA_RATE*.65*water*acidBoost*dt,x=apply(v,ruleById('calcium-water'),events,step);
  if(x>0){n+=x;warm(v,430*x);v.bubbleAt=Date.now();}}
 if((v.solid.ice||0)>EPS){const g=v.solid.ice*18.015/1000;let melt=0,Tf=0;
  if(v.vol>EPS){const C=v.vol*4.184+60,Q=C*Math.max(0,T);if(Q>=g*333.6){melt=g;Tf=(Q-g*333.6)/(C+g*4.184);}else melt=Q/333.6;}
  else melt=Math.min(g,.5*Math.max(0,(conditions.room??25))*dt/333.6); // dry: slow warming from room air, 0.5 W/K (estimate)
  if(melt>1e-9){const mm=melt/18.015*1000;put(v.solid,'ice',-mm);v.water+=mm;v.vol+=melt;v.temperature=Tf;n+=mm;
   emit(events,{id:'ice-melt',equation:'H₂O(r) → H₂O(l)',observation:'Nước đá tan, thu nhiệt 333,6 J/g làm lạnh mẫu (giữ ≈ 0 °C khi còn đá).',output:{}},mm);}}
 if(v.burning){const p=ethanolPct(v),fp=flashPoint(p);
  if(v.closed||(v.ions.EtOH||0)<EPS||T<fp){v.burning=false;events.push({id:'flame-out',observation:v.closed?'Đậy nắp: ngọn lửa tắt vì thiếu oxi.':'Ngọn lửa tắt: cồn còn '+p.toFixed(0)+' %, dưới mức cháy được ở '+T.toFixed(0)+' °C.',products:[],amount:0});}
  // Pool burning rate: ethanol m″ ≈ 0.015 kg/(m²·s) = 0.033 mmol/(s·cm²) (Babrauskas, SFPE Handbook); water in the fuel slows it (estimate).
  // area = open liquid surface in cm² from the bench geometry (the mouth for a narrow neck); fallback per vessel type.
  else{const area=Number.isFinite(conditions.area)?conditions.area:v.type==='tube'?3:v.type==='flask'?8:20,x=Math.min(v.ions.EtOH,.033*area*p/100*dt);
   put(v.ions,'EtOH',-x);v.vol=Math.max(0,v.vol-x*ETOH_ML);put(v.gas,'CO2',2*x);put(v.gas,'waterVapor',3*x);v.airO2=(v.airO2||0)+3*x;warm(v,.1*1367*x);n+=x;
   emit(events,{id:'ethanol-burn',equation:'C₂H₅OH + 3O₂ → 2CO₂ + 3H₂O',observation:'Cồn cháy với ngọn lửa xanh nhạt gần như không màu, tỏa nhiệt; cồn vơi dần, CO₂ và hơi nước bay đi, hết cồn thì lửa tắt. Ion kim loại trong dung dịch nhuộm màu ngọn lửa (phát xạ), muối tự nó không cháy.',output:{'gas:CO2':1,'gas:waterVapor':1},heat:true},x);}}
 return n;}
// Bring a flame to a vessel. Combustion needs fuel above its flash point; collected H2 pops; salts and water do not burn.
function ignite(v){prepare(v);const T=v.temperature??25;
 if((v.gas.H2||0)>EPS&&(v.type==='gasjar'||v.vol<=EPS)){const h=v.gas.H2;put(v.gas,'H2',-h);put(v.gas,'waterVapor',h);v.airO2=(v.airO2||0)+h/2;
  return{result:'pop',events:[{id:'h2-pop',equation:'2H₂ + O₂ → 2H₂O',observation:'Tiếng nổ "bốp" nhỏ: H₂ cháy với oxi không khí — phép thử nhận biết khí hiđro.',products:['waterVapor'],amount:h,gas:'H2'}]};}
 if(v.burning)return{result:'already',events:[]};if(v.closed)return{result:'closed',events:[]};
 const p=ethanolPct(v);if(!(p>0))return{result:'no-fuel',events:[]};const fp=flashPoint(p);if(T<fp)return{result:'too-dilute',pct:p,flash:fp,events:[]};
 v.burning=true;return{result:'burning',pct:p,flash:fp,events:[{id:'ignite',observation:'Châm lửa: cồn '+p.toFixed(0)+' % ở '+T.toFixed(0)+' °C (trên điểm chớp cháy ≈ '+fp.toFixed(0)+' °C) bắt cháy.',products:[],amount:0}]};}
function react(v,conditions={}){if(!Geo){const ev=reactRules(v,conditions);physical(v,conditions,ev);return ev;}
 prepare(v);const events=[],T=Number.isFinite(conditions.temperature)?conditions.temperature:25;v.lastConditions={temperature:T,heated:!!conditions.heated};
 physical(v,conditions,events);
 if(v.vol<=0){dryAllocate(v,events);thermalReactions(v,conditions,events);v.lastEvents=events;return events;}
 for(let pass=0;pass<8;pass++){const s=solverStep(v,T,events);let n=s<0?legacyNonRedox(v,events):s;n+=redoxRules(v,conditions,events);if(n<EPS)break;}
 outgas(v,conditions,events);if(!v.closed&&(v.gas.CO2||0)>0)GEO_KEY.delete(v);
 const cs=copperState(v),stage=cs.fraction>.35?'chloride':'aqua';if(cs.copper>1e-10&&stage!==v.copperStage&&(stage==='chloride'||v.copperStage==='chloride'))events.push({id:'copper-chloride',equation:reactionBook.find(r=>r.id==='copper-chloride').equation,observation:stage==='chloride'?'Đồng–clorua ngả xanh lục / vàng lục (màu định tính).':'Pha loãng làm màu đồng trở về xanh lam (màu định tính).',products:['Cu'],amount:0});v.copperStage=stage;
 v.lastEvents=events;return events;}
reactionBook.unshift({id:'general-equilibrium',title:'Cân bằng tổng quát (axit–bazơ, kết tủa, tạo phức, khí)',equation:'Σ cân bằng tác dụng khối lượng + bảo toàn nguyên tố + trung hòa điện',
 conditions:'Dung dịch nước 0–100 °C; số liệu llnl.dat (LLNL/USGS); hoạt độ B-dot; muối rất dễ tan hiệu chỉnh theo độ tan đo',observation:'Sản phẩm (kết tủa, ion phức, CO₂) được suy ra từ hằng số cân bằng, không viết luật riêng cho từng cặp chất. Oxi hóa–khử và kim loại vẫn theo luật động học.',
 sourceUrls:['https://github.com/usgs-coupled/phreeqc3/tree/master/database']});
function transfer(from,to,ml,conditions={}){prepare(from);prepare(to);if(from.vol<=EPS&&Object.keys(from.gas).some(k=>from.gas[k]>EPS)){const f=Math.min(1,Math.max(0,(Number(ml)||100)/100));let moved=0;for(const[k,n]of Object.entries(from.gas)){if(n>EPS){const dm=n*f;put(to.gas,k,dm);put(from.gas,k,-dm);moved+=dm;}}to.origins=[...new Set([...to.origins,...from.origins])];return{amount:moved,events:react(to,conditions)};}const cap=Number.isFinite(to.cap)?Math.max(0,to.cap):Infinity;const amount=Math.max(0,Math.min(Number(ml)||0,from.vol,cap-to.vol));if(amount<=0)return{amount:0,events:[]};const f=amount/from.vol;for(const[k,n]of Object.entries(from.ions)){put(to.ions,k,n*f);put(from.ions,k,-n*f);}const w=from.water*f;to.water+=w;from.water-=w;from.vol-=amount;to.vol+=amount;to.origins=[...new Set([...to.origins,...from.origins])];to.warnings=[...new Set([...to.warnings,...from.warnings])];return{amount,events:react(to,conditions)};}
function addSolid(from,to,conditions={}){prepare(from);prepare(to);for(const[k,n]of Object.entries(from.solid)){put(to.solid,k,n);delete from.solid[k];}to.origins=[...new Set([...to.origins,...from.origins])];return react(to,conditions);}
function copperState(v){prepare(v);const cu=v.vol>0?(v.ions.Cu||0)/v.vol:0,chloride=v.vol>0?(v.ions.Cl||0)/v.vol:0;if(cu<=1e-10)return{copper:cu,chloride,freeChloride:chloride,fraction:0,tone:'Không có Cu²⁺ hòa tan',color:'#b9dfe4'};let lo=0,hi=chloride;for(let j=0;j<55;j++){const c=(lo+hi)/2,w=.015*c**4,f=w/(1+w);if(c+4*cu*f>chloride)hi=c;else lo=c;}const free=(lo+hi)/2,w=.015*free**4,f=w/(1+w),strength=Math.min(1,Math.sqrt(cu/.07)),water=[195,229,232],blue=[66,153,213],yellow=[211,194,50];const color='#'+blue.map((a,i)=>Math.round(water[i]+(a*(1-f)+yellow[i]*f-water[i])*strength).toString(16).padStart(2,'0')).join('');return{copper:cu,chloride,freeChloride:free,fraction:f,color,tone:f<.08?'Xanh lam':f<.35?'Xanh lam ngả lục':f<.8?'Xanh lục':'Vàng lục'};}
function conditionHints(v){const h=[],s=v.solid,i=v.ions,T=v.temperature??v.lastConditions?.temperature??25;
 if(((s.sodium||0)>EPS||(s.potassium||0)>EPS||(s.lithium||0)>EPS)&&!(v.vol>EPS))h.push('Kim loại kiềm cần nước hoặc dung dịch để phản ứng');
 if((i.EtOH||0)>EPS&&!v.burning){const p=ethanolPct(v),fp=flashPoint(p);h.push(T>=fp?'cồn '+p.toFixed(0)+' % cháy được: kéo bật lửa đến bình để châm':'cồn '+p.toFixed(0)+' % không cháy ở '+T.toFixed(0)+' °C (điểm chớp cháy '+(Number.isFinite(fp)?'≈ '+fp.toFixed(0)+' °C':'quá cao')+')');}
 if((i.cuGlc||0)>EPS&&T<60)h.push('Đun nóng phức đồng(II)–glucozơ (≥ 60 °C) để tạo kết tủa Cu₂O đỏ gạch');
 if((s.cuOH2||0)>EPS&&!(v.lastConditions?.heated&&T>=80))h.push('Cu(OH)₂ chuyển thành CuO đen khi đun ≥ 80 °C');
 if((s.bicarb||0)>EPS&&!(v.vol>EPS)&&!(v.lastConditions?.heated&&T>=110))h.push('NaHCO₃ khô nhiệt phân khi đun trên 110 °C');
 if(['zinc','iron','magnesium','aluminium'].some(k=>(s[k]||0)>EPS)&&!['H','AcOH','OH','Cu','Ag','Fe3'].some(k=>(i[k]||0)>EPS))h.push('kim loại cần axit, kiềm (với Al/Zn) hoặc ion của kim loại yếu hơn để phản ứng');
 return h;}
function unknownStatus(v){prepare(v);const i=v.ions,s=v.solid,notes=[...(v.warnings||[])];const unknown=[...Object.keys(i),...Object.keys(s)].filter(k=>!species[k]);if(unknown.length)return{level:'unmodelled',message:'Chưa được mô phỏng: chưa có dữ liệu cho '+unknown.join(', ')};
if(Geo&&v.vol>0){const g=v.geo;
 if(v.geoNote==='temperature')notes.push('Dung dịch ở ngoài 0–100 °C: bộ giải cân bằng tạm dừng, giữ trạng thái trước đó');
 else if(v.geoNote==='failed'||v.geoNote==='balance')notes.push('Bộ giải cân bằng không hội tụ cho hệ này; tạm dùng luật axit–bazơ/kết tủa đơn giản');
 else if(g&&g.I>3)notes.push('Lực ion '+g.I.toFixed(1)+' mol/kg: vượt vùng tin cậy của hệ số hoạt độ B-dot, kết quả gần đúng');
 else if(g&&g.I>1)notes.push('Lực ion '+g.I.toFixed(1)+' mol/kg: hoạt độ B-dot gần đúng (muối rất dễ tan dùng độ tan đo)');}
if(!Geo&&(i.CO3||i.HCO3)&&['Cu','Fe2','Fe3','Mg','Zn','Al'].some(k=>i[k]>1e-6))notes.push('Cacbonat với ion kim loại này cần mô hình thủy phân / kết tủa bazơ bổ sung');
if((i.H||0)>EPS&&(i.NO3||0)>EPS&&['magnesium','zinc','iron'].some(k=>s[k]>EPS))notes.push('Mg/Zn/Fe trong HNO₃ cho hỗn hợp NO, N₂O, N₂, NH₄⁺ tùy nồng độ — chưa mô hình');
if((i.H||0)/Math.max(v.vol,1e-9)>=6&&(i.H||0)/v.vol<10&&(i.NO3||0)>EPS&&(v.gas.NO||v.gas.NO2))notes.push('HNO₃ 6–10 M thực tế cho hỗn hợp NO và NO₂; mô hình chọn một sản phẩm theo ngưỡng 8 M');
if(!Geo&&(i.Cl||0)/Math.max(v.vol,1e-9)>.5&&((i.Ag||0)>EPS||(s.agCl||0)>EPS))notes.push('Phức clorua bạc ở clorua đậm đặc chưa mô hình hóa');
if(v.lastConditions?.heated&&!crystalState(v).model&&!(s.cuO||s.cu2O||s.cuOH2||s.bicarb||s.na2CO3)&&Object.keys(i).length)notes.push('Nhiệt phân hệ này chưa được mô phỏng; bay hơi nước phụ thuộc thành phần mẫu');
if(s.bicarb&&v.lastConditions?.heated)notes.push(v.vol>0?'Nhiệt phân NaHCO₃ trong dung dịch chưa hỗ trợ':v.closed?'Mở nắp để mô phỏng nhiệt phân NaHCO₃; chưa tính áp suất hệ kín':v.lastConditions.temperature<110?'NaHCO₃ khô: chọn bếp 200 °C và chờ mẫu vượt 110 °C':'Tốc độ nhiệt phân NaHCO₃ là minh họa');
if(!Geo&&crystalState(v).status==='unsupported'&&Object.keys(i).length)notes.push('Kết tinh của hỗn hợp này chưa có mô hình; không tự suy ra tinh thể tinh khiết');
if(!Geo&&v.lastConditions?.temperature&&Math.abs(v.lastConditions.temperature-25)>1&&!crystalState(v).model&&Object.keys(s).some(k=>precipitates.some(p=>p.id===k)&&Sci?.D.precipitates[k]?.dSolH==null))notes.push('Ksp của một số kết tủa dùng giá trị 25 °C; chưa có ΔH hòa tan để hiệu chỉnh');
if((i.I2||0)>EPS)notes.push('Màu iốt định tính; chưa tính cân bằng I₂/I₃⁻');
if(!Geo&&Sci&&v.vol>0&&(Sci.compositionFromVessel(v).strongI||0)>.5)notes.push('Lực ion > 0,5 M: hệ số hoạt độ Davies ngoài vùng tin cậy, pH chỉ gần đúng');
if(notes.length)return{level:'partial',message:'Chưa được mô phỏng đầy đủ: '+notes.join('. ')+'. Có thể có hiện tượng ngoài phạm vi mô hình.'};
// Three distinct answers for the student: something is missing (condition), nothing new happens, or not modelled.
const hints=conditionHints(v);if(hints.length)return{level:'condition',message:'Thiếu điều kiện: '+hints.join('; ')+'.'};
return{level:'modelled',message:'Không có hiện tượng mới. '+(Geo?'Axit–bazơ, kết tủa, tạo phức và khí được giải bằng bộ giải cân bằng tổng quát (llnl.dat); oxi hóa–khử và kim loại theo luật động học. Ngoài các luật đó, hệ không tự trao đổi electron.':'Đã xét các quy tắc được hỗ trợ ở điều kiện này. Không thấy hiện tượng mới trong mô hình không đồng nghĩa mọi phản ứng ngoài mô hình đều bị loại trừ.')};}
// Exact charge-balance pH (weak acids, carbonate, sulfate, metal hydrolysis, Davies activity) when science.js is loaded.
function ph(v){if(v.vol<=0)return null;
 if(Geo){const g=geoState(v,false),T=v.lastConditions?.temperature??v.temperature??25;if(g&&T>=0&&T<=100){const key=JSON.stringify([+v.vol.toFixed(9),+T.toFixed(2),v.ions]),hit=PH_CACHE.get(v);if(hit?.key===key)return hit.pH;
  const r=Geo.speciate({totals:g.totals,W:v.vol/1000,tC:T}),pH=r.converged?r.pH:null;PH_CACHE.set(v,{key,pH,I:r.I});return pH;}}
 if(Sci)return Sci.vesselPH(v,v.lastConditions?.temperature??v.temperature);const i=v.ions;if(['CO3','HCO3','Cu','Fe2','Fe3','Zn','Mg','Al','AlOH4','ZnOH4','AcOH','Ac'].some(k=>(i[k]||0)>1e-7))return null;const d=((i.H||0)-(i.OH||0))/v.vol,h=d>=0?(d+Math.sqrt(d*d+4e-14))/2:2e-14/(Math.sqrt(d*d+4e-14)-d);return-Math.log10(h);}
const VIEW_PATH_CM=2;
function appearance(v){prepare(v);const p=ph(v),cs=copperState(v);let color='#b9dfe4';
if(Sci&&v.vol>0){const abs=Sci.vesselAbsorbers(v);if((v.ions.indicator||0)>EPS&&p!==null)abs.push(...Sci.indicatorAbsorbers('phenolphthalein',p,v.ions.indicator/v.vol));if(abs.length){const t=Sci.transmittedColor(abs,VIEW_PATH_CM);// Multiply onto the bench's water/glass tint.
 color='#'+[1,3,5].map(i=>Math.round(parseInt(t.slice(i,i+2),16)*parseInt(color.slice(i,i+2),16)/255).toString(16).padStart(2,'0')).join('');}
 // Cu–Cl complexes have no calibrated spectrum here: keep the qualitative green when they dominate.
 if(cs.copper>1e-8&&cs.fraction>.08)color=cs.color;
 if(((v.ions.cuGlc||0)+(v.ions.cuSuc||0))>1e-6)color='#2464d4';
 if((v.ions.Br2||0)>1e-6)color='#c86428';}
else{if(((v.ions.cuGlc||0)+(v.ions.cuSuc||0))>1e-6)color='#2464d4';else if(cs.copper>1e-8)color=cs.color;else if((v.ions.Fe3||0)>EPS)color='#dcb365';else if((v.ions.Fe2||0)>EPS)color='#b7cda8';if((v.ions.Br2||0)>1e-6)color='#c86428';if((v.ions.I2||0)>1e-7)color='#a77b4b';if((v.ions.indicator||0)>EPS&&p!==null&&p>8.2)color='#ed86bb';}const precip=Object.entries(v.solid).filter(([,n])=>n>1e-5).map(([id,amount])=>({id,amount,color:species[id]?.color||'#b7b8c1'}));const status=unknownStatus(v);return{color,precipitates:precip,gas:Object.keys(v.gas).filter(k=>v.gas[k]>EPS).join(', ')||undefined,ph:p,notice:status.message+(cs.chloride>.1&&cs.copper>EPS?' Màu phức Cu–Cl chỉ minh họa định tính.':'')};}
// Trace amounts (e.g. the Cu²⁺ left over a Cu(OH)₂ precipitate) are shown in scientific notation, not as 0.000.
const mmolText=n=>(n<1e-3?n.toExponential(1):n.toFixed(3))+' mmol';
function describe(v){prepare(v);const a=Object.entries(v.ions).filter(([,n])=>n>1e-9).map(([k,n])=>(species[k]?.formula||k)+' '+mmolText(n));const s=Object.entries(v.solid).filter(([,n])=>n>1e-5).map(([k,n])=>(species[k]?.formula||k)+'(rắn) '+mmolText(n));return[...a,...s,...(v.airCO2>1e-6?['CO₂ đã hấp thụ từ không khí '+mmolText(v.airCO2)]:[])].join(' · ')||(v.vol?'Nước / dung môi':'Bình rỗng');}
function inventory(v){prepare(v);const totals={},charge=Object.entries(v.ions).reduce((a,[k,n])=>a+(species[k]?.charge||0)*n,0);for(const map of [v.ions,v.solid,v.gas])for(const[k,n]of Object.entries(map))for(const[e,a]of Object.entries(species[k]?.elements||{}))totals[e]=(totals[e]||0)+n*a;totals.H=(totals.H||0)+2*v.water;totals.O=(totals.O||0)+v.water-2*(v.airO2||0)-2*(v.airCO2||0);if(v.airCO2)totals.C=(totals.C||0)-v.airCO2;return{elements:totals,charge};} // airO2/airCO2: O2 and CO2 drawn from room air
const api={crystalModels,crystalState,crystallize,solubility,catalogue,species,reactionBook,precipitates,rules,create,prepare,react,transfer,addSolid,describe,appearance,unknownStatus,copperState,ph,inventory,absorbCO2,AIR_TIME,hclVapour,releaseHCl,ignite,ethanolPct,flashPoint,lookup:id=>species[id]||catalogue.find(c=>c.id===id),schema:3};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ChemEngine=api;
})(typeof globalThis!=='undefined'?globalThis:this);
