/* BWAN scientific data tables. Every value carries a source key (see SOURCES).
 * Units: SI unless noted — kJ/mol, J/(g·K), nm, L/(mol·cm), mL, g, °C for user-facing temperatures.
 * `est:true` marks a teaching estimate: plausible magnitude, not a measured constant. Do not cite it as data.
 * Kept as a JSON-compatible object (no functions) so it can be exported to .json unchanged.
 */
(function(root){'use strict';
const DATA={
 SOURCES:{
  CRC:'CRC Handbook of Chemistry and Physics, 97th ed. — Standard thermodynamic properties; Enthalpy of solution of electrolytes; Electrochemical series',
  CODATA:'CODATA Key Values for Thermodynamics (Cox, Wagman, Medvedev 1989)',
  NIST_ASD:'NIST Atomic Spectra Database, https://physics.nist.gov/asd',
  NIST_WEBBOOK:'NIST Chemistry WebBook, https://webbook.nist.gov (water Antoine parameters)',
  GOLDBERG:'Goldberg, Kishore, Lennen, J. Phys. Chem. Ref. Data 31, 231 (2002) — ionization of buffers',
  HARRIS:'Harris, Quantitative Chemical Analysis, 9th ed. — Table of acid–base indicators',
  BAES:'Baes & Mesmer, The Hydrolysis of Cations (1976) — first hydrolysis constants at 25 °C',
  IUPAC_AW:'IUPAC Standard Atomic Weights (abridged, 2021)',
  ASTM:'ASTM E287 (burets), E969 (volumetric pipets), E1272 (graduated cylinders) — Class A tolerances',
  CLP:'EU CLP Regulation Annex VI / ECHA C&L Inventory — harmonised classification and specific concentration limits',
  SDS:'Supplier safety data sheets (e.g. Sigma-Aldrich/Merck); always check the SDS of the actual bottle',
  CIE:'Wyman, Sloan & Shirley, JCGT 2(2) 2013 — analytic fit of CIE 1931 colour matching functions',
  NBS500:'NBS Circular 500 (Rossini et al. 1952) — integral heats of solution of H2SO4',
  UBC:'University of British Columbia Ksp table at 25 °C (already used by engine.js)',
  JANAF:'NIST-JANAF Thermochemical Tables, 4th ed. (Chase 1998) — NO2, N2O4'
 },
 constants:{R:8.314462618,F:96485.33212,P0_kPa:101.325,T0:298.15,cWater:4.184,src:'CODATA'},
 atomicWeights:{H:1.008,Li:6.94,C:12.011,N:14.007,O:15.999,Na:22.990,Mg:24.305,Al:26.982,S:32.06,Cl:35.45,K:39.098,Ca:40.078,Fe:55.845,Cu:63.546,Zn:65.38,Br:79.904,Sr:87.62,Ag:107.868,I:126.904,Ba:137.327,src:'IUPAC_AW'},

 // Water autoionisation: Kw(25 °C) and ΔrH° for H2O ⇌ H+ + OH− (van 't Hoff, ΔCp neglected).
 water:{Kw25:1.008e-14,dH:55.84,src:'GOLDBERG',
  antoine:{A:8.07131,B:1730.63,C:233.426,unit:'mmHg, T in °C, valid 1–100 °C',src:'NIST_WEBBOOK'}},

 // Weak acid systems. pKa at 25 °C; dH = ionisation enthalpy kJ/mol (for van 't Hoff).
 acids:{
  acetic:{name:'Axit axetic',formula:'CH₃COOH',pKa:[4.756],dH:[-0.41],src:'GOLDBERG'},
  carbonic:{name:'Axit cacbonic (CO₂ + H₂O)',formula:'H₂CO₃*',pKa:[6.351,10.329],dH:[9.15,14.70],src:'GOLDBERG'},
  bisulfate:{name:'Hiđrosunfat',formula:'HSO₄⁻',pKa:[1.99],dH:[-22.4],src:'GOLDBERG'},
  ammonium:{name:'Amoni',formula:'NH₄⁺',pKa:[9.245],dH:[52.21],src:'GOLDBERG'}
 },
 // Aqua-ion first hydrolysis M(H2O)n z+ ⇌ MOH(z−1)+ + H+, log*β1 at 25 °C, infinite dilution.
 hydrolysis:{Fe3:-2.19,Al:-4.97,Cu:-7.95,Zn:-8.96,Fe2:-9.5,Mg:-11.44,src:'BAES'},

 indicators:{
  phenolphthalein:{name:'Phenolphthalein',pKa:9.4,protons:2,range:[8.0,9.6],acid:{label:'không màu',bands:[]},base:{label:'hồng',bands:[[553,32,2.9e4]]},stockMgPerMl:5,molarMass:318.33,src:'HARRIS',bandsEst:true},
  methylOrange:{name:'Metyl da cam',pKa:3.46,range:[3.1,4.4],acid:{label:'đỏ',bands:[[507,40,4.0e4]]},base:{label:'vàng',bands:[[464,45,2.6e4]]},stockMgPerMl:1,molarMass:327.33,src:'HARRIS',bandsEst:true},
  bromothymolBlue:{name:'Bromothymol xanh',pKa:7.1,range:[6.0,7.6],acid:{label:'vàng',bands:[[432,40,1.6e4]]},base:{label:'xanh lam',bands:[[617,45,3.8e4]]},stockMgPerMl:1,molarMass:624.38,src:'HARRIS',bandsEst:true}
 },
 // Absorption bands of coloured aqueous species: [λmax nm, σ nm, ε L·mol⁻¹·cm⁻¹]. All est: shapes are Gaussian fits.
 absorbers:{
  Cu:{bands:[[800,100,12]],note:'[Cu(H₂O)₆]²⁺, λmax ≈ 800 nm, ε ≈ 12; the band falls off steeply toward green (σ fitted to ε500 ≈ 0.1–0.3), so strong solutions stay blue, not violet',est:true},
  Fe3:{bands:[[335,55,3000]],note:'Fe(III) aqua/chloro tail into blue → yellow',est:true},
  Fe2:{bands:[[970,150,2],[300,60,8]],note:'[Fe(H₂O)₆]²⁺, very weak d–d band in the near IR plus the UV charge-transfer tail into violet → pale green',est:true},
  I2:{bands:[[460,55,750]],note:'I₂(aq); I₃⁻ not separated',est:true}
 },

 // ΔfH° kJ/mol at 298.15 K (CRC, consistent with NBS tables).
 dfH:{'H+':0,'OH-':-230.0,'H2O(l)':-285.83,'Mg2+':-466.85,'Zn2+':-153.89,'Fe2+':-89.1,'Ag+':105.58,'Cl-':-167.16,'AgCl(s)':-127.01,'Ba2+':-537.64,'SO4 2-':-909.27,'BaSO4(s)':-1473.2,'Cu2+':64.77,'Cu(OH)2(s)':-449.8,src:'CRC'},
 // Standard reduction potentials, V.
 E0:{Li:-3.0401,K:-2.931,Ca:-2.868,Na:-2.71,Mg:-2.372,Al:-1.662,Zn:-0.7618,Fe:-0.447,H:0,Cu:0.3419,Ag:0.7996,'Fe3/Fe2':0.771,'I2/I-':0.5355,src:'CRC'},
 // Integral enthalpy of solution at infinite dilution, kJ/mol (finite concentrations differ by a few %).
 dSolH:{NH4NO3:25.69,NaOH:-44.51,NH4Cl:14.78,CaCl2:-81.33,KNO3:34.89,NaCl:3.88,KCl:17.22,LiCl:-37.03,src:'CRC'},
 solids:{
  NH4NO3:{name:'Amoni nitrat',formula:'NH₄NO₃',M:80.043},NaOH:{name:'Natri hiđroxit rắn',formula:'NaOH',M:39.997},
  NH4Cl:{name:'Amoni clorua',formula:'NH₄Cl',M:53.49},CaCl2:{name:'Canxi clorua khan',formula:'CaCl₂',M:110.98},
  KNO3:{name:'Kali nitrat',formula:'KNO₃',M:101.10},NaCl:{name:'Natri clorua',formula:'NaCl',M:58.44}
 },
 // H2SO4 + n H2O: integral heat of solution, kJ per mol H2SO4.
 sulfuricDilution:{points:[[0,0],[0.5,-15.73],[1,-28.07],[2,-41.92],[3,-48.99],[5,-58.03],[10,-67.03],[20,-71.50],[50,-73.35],[100,-73.97],[1000,-78.58],[1e6,-96.19]],conc:{wtPct:98,density:1.84,M:98.079},cpConc:1.42,src:'NBS500',cpEst:true},

 // Metal + acid kinetics. k25 in mmol·s⁻¹·cm⁻²·M⁻ⁿ. All est: demonstrations vary with surface, purity and oxide layer.
 metals:{
  Mg:{name:'Magie',formula:'Mg',ion:'Mg2+',M:24.305,density:1.738,Ea:30,order:1,k25:0.012,forms:{ribbon:{label:'dải (0,2 mm)',areaPerG:57},powder:{label:'bột',areaPerG:600}},est:true},
  Zn:{name:'Kẽm',formula:'Zn',ion:'Zn2+',M:65.38,density:7.14,Ea:48,order:1,k25:0.00045,forms:{granule:{label:'hạt',areaPerG:2.5},powder:{label:'bột',areaPerG:150}},est:true},
  Fe:{name:'Sắt',formula:'Fe',ion:'Fe2+',M:55.845,density:7.874,Ea:55,order:1,k25:0.00012,forms:{filings:{label:'mạt',areaPerG:20},powder:{label:'bột',areaPerG:120}},est:true},
  Cu:{name:'Đồng',formula:'Cu',ion:'Cu2+',M:63.546,density:8.96,Ea:0,order:1,k25:0,forms:{turnings:{label:'phoi',areaPerG:15}},note:'E°(Cu²⁺/Cu) > 0: không đẩy H₂ khỏi axit không oxi hóa'}
 },

 // Precipitation exercises: particle radius and density for Stokes settling (est), ΔsolH for Ksp(T).
 precipitates:{
  agCl:{name:'AgCl',M:143.32,density:5.56,radiusUm:6,dSolH:65.43,photo:'Để ngoài sáng AgCl xám dần do quang phân',est:'radius'},
  baSO4:{name:'BaSO₄',M:233.39,density:4.50,radiusUm:1,dSolH:26.3,photo:'',est:'radius'},
  cuOH2:{name:'Cu(OH)₂',M:97.56,density:1.4,radiusUm:20,dSolH:null,photo:'Đun nóng chuyển thành CuO đen',est:'radius, floc density'}
 },
 fluid:{viscosity25:0.890e-3,density25:997.05,src:'CRC'},

 // Flame emission: atomic lines (NIST ASD) and molecular bands (est width/intensity). [λ nm, relative intensity, σ nm]
 flames:{
  Li:{salt:'LiCl',lines:[[670.8,1,1.2],[610.4,.05,1.2]],colour:'đỏ thẫm',src:'NIST_ASD'},
  Na:{salt:'NaCl',lines:[[589.0,1,1],[589.6,.5,1]],colour:'vàng cam',src:'NIST_ASD'},
  K:{salt:'KCl',lines:[[766.5,1,1.2],[769.9,.5,1.2],[404.4,.08,1],[404.7,.04,1]],colour:'tím hoa cà',src:'NIST_ASD'},
  Ca:{salt:'CaCl₂',lines:[[622,1,9],[554,.6,6],[422.7,.15,1]],colour:'đỏ cam (dải CaOH)',src:'NIST_ASD',bandsEst:true},
  Sr:{salt:'SrCl₂',lines:[[606,.7,6],[646,.8,8],[682,1,9],[460.7,.15,1]],colour:'đỏ tươi (dải SrOH/SrCl)',src:'NIST_ASD',bandsEst:true},
  Ba:{salt:'BaCl₂',lines:[[513,.8,8],[524,1,8],[487,.4,6],[553.5,.4,1]],colour:'lục vàng (dải BaOH/BaCl)',src:'NIST_ASD',bandsEst:true},
  Cu:{salt:'CuCl₂',lines:[[435,.9,12],[452,.7,10],[525,.8,12],[510.6,.3,1],[521.8,.3,1]],colour:'xanh lam–lục (dải CuCl)',src:'NIST_ASD',bandsEst:true}
 },
 // Copper without chloride (sulfate, nitrate): Cu I lines 510.6 / 515.3 / 521.8 nm (NIST ASD) plus CuOH green bands ≈ 525–555 nm (positions est.).
 copperGreen:{lines:[[510.6,.7,1],[515.3,.6,1],[521.8,.9,1],[535,.8,12],[553,.6,12]],colour:'xanh lục (vạch Cu, dải CuOH; không có Cl⁻)',src:'NIST_ASD',bandsEst:true},
 // Cobalt glass: strong absorption 550–650 nm (est transmission).
 cobaltGlass:{bands:[[590,45,1]],maxAbsorbance:2.2,est:true},

 // 2NO2(g) ⇌ N2O4(g): ΔfH° kJ/mol and S° J/(mol·K) at 298.15 K (NIST-JANAF). NO2 visible band est.
 no2:{NO2:{dfH:33.10,S:240.04},N2O4:{dfH:9.079,S:304.38},band:[410,70,157],src:'JANAF',bandEst:true,relaxS:0.5},
 // Water phase data (CRC). Heater efficiency and losses are est.
 phase:{cpWater:4.184,cpIce:2.09,dFusH:333.6,dVapH100:2257,Kb:0.512,iNaCl:1.8,src:'CRC',iNote:'van \'t Hoff factor of NaCl at ~1 mol/kg (est.)'},
 // Electrochemistry: electrons per metal; internal resistance of a salt-bridge cell and overpotentials are est.
 electro:{n:{Cu:2,Zn:2,Ag:1,Mg:2,Fe:2},rInternal:40,waterDecomp:1.23,overpotentialO2:0.45,overpotentialH2:0.1,cellR:8,est:'rInternal, overpotentials, cellR'},
 // 2H2O2 → 2H2O + O2. dH per mol H2O2 from ΔfH° H2O2(aq) −191.17 and H2O(l) (CRC). Kinetic constants are textbook-order estimates.
 h2o2:{dH:-94.66,M:34.015,src:'CRC',
  catalysts:{none:{label:'Không xúc tác',k25:1e-7,Ea:75,order:'1'},KI:{label:'KI 0,1 M',k25:0.017,Ea:56,order:'k[H2O2][I-]'},MnO2:{label:'MnO₂ bột 0,1 g',k25:0.02,Ea:58,order:'1'},catalase:{label:'Catalase (1 mL dịch gan)',vmax25:0.3,Km:0.05,Ea:23,Tden:55,dHden:300,pKa1:5.2,pKa2:9.0,order:'Michaelis–Menten'}},est:true},
 // Class A tolerances (ASTM) and typical instrument specs.
 instruments:{
  buret50:{label:'Buret 50 mL loại A',tolerance:0.05,readability:0.01,unit:'mL',src:'ASTM'},
  pipet25:{label:'Pipet bầu 25 mL loại A',tolerance:0.03,readability:0.01,unit:'mL',src:'ASTM'},
  cylinder50:{label:'Ống đong 50 mL loại A',tolerance:0.25,readability:0.5,unit:'mL',src:'ASTM'},
  cylinder100:{label:'Ống đong 100 mL loại A',tolerance:0.5,readability:1,unit:'mL',src:'ASTM'},
  balance:{label:'Cân phân tích',tolerance:0.0002,readability:0.0001,unit:'g',src:'SDS'},
  topBalance:{label:'Cân kỹ thuật',tolerance:0.02,readability:0.01,unit:'g',src:'SDS'},
  thermometer:{label:'Nhiệt kế số',tolerance:0.2,readability:0.1,unit:'°C',src:'SDS'},
  phMeter:{label:'Máy đo pH (đã hiệu chuẩn 2 điểm)',tolerance:0.02,readability:0.01,unit:'',src:'SDS'},
  gasSyringe:{label:'Xi lanh khí 100 mL',tolerance:0.5,readability:1,unit:'mL',src:'SDS',cap:100},
  voltmeter:{label:'Vôn kế số',tolerance:0.002,readability:0.001,unit:'V',src:'SDS'},
  ammeter:{label:'Ampe kế số',tolerance:0.0004,readability:0.0001,unit:'A',src:'SDS'},
  manometer:{label:'Áp kế',tolerance:0.2,readability:0.1,unit:'kPa',src:'SDS'}
 },

 // GHS. scl = specific concentration limits by mass % (CLP Annex VI). Pictograms: GHS01..GHS09.
 ghs:{
  HCl:{name:'Axit clohiđric',M:36.46,scl:[[25,['GHS05','GHS07'],['H290','H314','H335']],[10,['GHS07'],['H315','H319','H335']]],waste:'Trung hòa đến pH 6–9 rồi thải theo quy định địa phương',src:'CLP'},
  NaOH:{name:'Natri hiđroxit',M:40.00,scl:[[5,['GHS05'],['H290','H314']],[2,['GHS05'],['H290','H314']],[0.5,['GHS07'],['H315','H319']]],waste:'Trung hòa đến pH 6–9',src:'CLP'},
  CH3COOH:{name:'Axit axetic',M:60.05,scl:[[90,['GHS02','GHS05'],['H226','H314']],[25,['GHS05'],['H314']],[10,['GHS07'],['H315','H319']]],waste:'Trung hòa đến pH 6–9',src:'CLP'},
  H2SO4:{name:'Axit sunfuric',M:98.08,scl:[[15,['GHS05'],['H290','H314']],[5,['GHS07'],['H315','H319']]],waste:'Pha loãng vào nước, trung hòa',src:'CLP'},
  AgNO3:{name:'Bạc nitrat',solid:['GHS03','GHS05','GHS09'],H:['H272','H290','H314','H410'],waste:'Thu hồi vào bình chất thải bạc; không đổ ra cống',src:'SDS'},
  BaCl2:{name:'Bari clorua',solid:['GHS06'],H:['H301','H332'],waste:'Chuyển Ba²⁺ thành BaSO₄ không tan, thu vào chất thải kim loại nặng',src:'SDS'},
  Na2SO4:{name:'Natri sunfat',solid:[],H:[],waste:'Không phân loại nguy hại',src:'SDS'},
  NaCl:{name:'Natri clorua',solid:[],H:[],waste:'Không phân loại nguy hại',src:'SDS'},
  CuSO4:{name:'Đồng(II) sunfat',solid:['GHS07','GHS09'],H:['H302','H315','H319','H410'],waste:'Chất thải kim loại nặng, không đổ ra cống',src:'SDS'},
  Mg:{name:'Magie (dải)',solid:['GHS02'],H:['H228','H261'],waste:'Kim loại dư: rửa, làm khô, cất lại',src:'SDS'},
  Zn:{name:'Kẽm (hạt)',solid:[],H:[],waste:'Kim loại dư: rửa, làm khô, cất lại',src:'SDS'},
  Fe:{name:'Sắt (mạt)',solid:[],H:[],waste:'Kim loại dư: rửa, làm khô',src:'SDS'},
  H2:{name:'Khí hiđro',solid:['GHS02','GHS04'],H:['H220','H280'],waste:'Thông gió; tránh ngọn lửa',src:'SDS'},
  NH4NO3:{name:'Amoni nitrat',solid:['GHS03','GHS07'],H:['H272','H319'],waste:'Dung dịch loãng: thải theo quy định về nitrat',src:'SDS'},
  CaCl2:{name:'Canxi clorua',solid:['GHS07'],H:['H319'],waste:'Không phân loại nguy hại cho môi trường',src:'SDS'},
  NH4Cl:{name:'Amoni clorua',solid:['GHS07'],H:['H302','H319'],waste:'Dung dịch loãng thải theo quy định',src:'SDS'},
  KNO3:{name:'Kali nitrat',solid:['GHS03'],H:['H272'],waste:'Dung dịch loãng thải theo quy định',src:'SDS'},
  LiCl:{name:'Liti clorua',solid:['GHS07'],H:['H302','H315','H319'],waste:'Thu gom',src:'SDS'},
  KCl:{name:'Kali clorua',solid:[],H:[],waste:'Không phân loại nguy hại',src:'SDS'},
  SrCl2:{name:'Stronti clorua',solid:['GHS05'],H:['H318'],waste:'Thu gom',src:'SDS'},
  CuCl2:{name:'Đồng(II) clorua',solid:['GHS05','GHS07','GHS09'],H:['H302','H312','H315','H318','H410'],waste:'Chất thải kim loại nặng',src:'SDS'},
  HNO3:{name:'Axit nitric',M:63.01,scl:[[65,['GHS03','GHS05','GHS06'],['H272','H290','H314','H331']],[20,['GHS05'],['H290','H314']],[5,['GHS05'],['H314']]],waste:'Trung hòa; khí NOₓ phải thoát qua tủ hút',src:'CLP'},
  H2O2:{name:'Hiđro peoxit',M:34.01,scl:[[70,['GHS03','GHS05','GHS07'],['H271','H302','H314','H332','H335']],[50,['GHS03','GHS05','GHS07'],['H272','H302','H314','H332','H335']],[35,['GHS05','GHS07'],['H302','H315','H318','H332','H335']],[8,['GHS05'],['H318']],[5,['GHS07'],['H319']]],waste:'Pha loãng nhiều nước; dung dịch đặc phân hủy có kiểm soát',src:'CLP'},
  NO2:{name:'Nitơ đioxit',solid:['GHS03','GHS04','GHS05','GHS06'],H:['H270','H280','H314','H330'],waste:'Chỉ dùng ống hàn kín; không mở ngoài tủ hút',src:'SDS'},
  ZnSO4:{name:'Kẽm sunfat',solid:['GHS05','GHS07','GHS09'],H:['H302','H318','H410'],waste:'Chất thải kim loại nặng',src:'SDS'},
  KI:{name:'Kali iodua',solid:[],H:[],waste:'Thu gom (iot/iodua)',src:'SDS'},
  MnO2:{name:'Mangan đioxit',solid:['GHS07'],H:['H302','H332'],waste:'Lọc, thu hồi chất rắn',src:'SDS'}
 },
 // SDS section 4 (first aid) and 5 (fire) summaries keyed by hazard statement.
 sdsByHazard:{
  eye:{codes:['H314','H318','H319'],text:'Mắt: rửa ngay dưới vòi rửa mắt ≥ 15 phút, mở mí mắt; gọi y tế.'},
  skin:{codes:['H314','H315','H312'],text:'Da: cởi đồ nhiễm bẩn, xả nước ≥ 15 phút.'},
  inhal:{codes:['H330','H331','H332','H335'],text:'Hít phải: đưa ra chỗ thoáng khí, giữ ấm, theo dõi khó thở (NO₂ có thể gây phù phổi muộn).'},
  ingest:{codes:['H301','H302'],text:'Nuốt phải: súc miệng, KHÔNG gây nôn, gọi trung tâm chống độc.'},
  fire:{codes:['H220','H226','H228','H261'],text:'Cháy: dùng CO₂/bột khô; kim loại hoạt động (Mg) dùng cát khô, không dùng nước.'},
  oxid:{codes:['H270','H271','H272'],text:'Chất oxi hóa: tránh xa chất hữu cơ, giấy, kim loại bột; có thể làm đám cháy mạnh hơn.'}
 },
 hazardText:{H270:'Có thể gây cháy; chất oxi hóa',H271:'Có thể gây cháy hoặc nổ; chất oxi hóa mạnh',H330:'Gây tử vong nếu hít phải',H331:'Độc nếu hít phải',H220:'Khí cực kỳ dễ cháy',H226:'Chất lỏng và hơi dễ cháy',H228:'Chất rắn dễ cháy',H261:'Gặp nước sinh khí dễ cháy',H272:'Có thể làm cháy mạnh thêm; chất oxi hóa',H280:'Chứa khí nén',H290:'Có thể ăn mòn kim loại',H301:'Độc nếu nuốt phải',H302:'Có hại nếu nuốt phải',H312:'Có hại khi tiếp xúc da',H314:'Gây bỏng da nặng và tổn thương mắt',H315:'Gây kích ứng da',H318:'Gây tổn thương mắt nghiêm trọng',H319:'Gây kích ứng mắt nghiêm trọng',H332:'Có hại nếu hít phải',H335:'Có thể gây kích ứng hô hấp',H410:'Rất độc cho thủy sinh, ảnh hưởng lâu dài'},
 pictograms:{GHS01:'Chất nổ',GHS02:'Dễ cháy',GHS03:'Chất oxi hóa',GHS04:'Khí nén',GHS05:'Ăn mòn',GHS06:'Độc cấp tính',GHS07:'Có hại / kích ứng',GHS08:'Nguy hại sức khỏe',GHS09:'Môi trường'}
};
if(typeof module!=='undefined'&&module.exports)module.exports=DATA;else root.ScienceData=DATA;
})(typeof globalThis!=='undefined'?globalThis:this);
