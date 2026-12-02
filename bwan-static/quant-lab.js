/* BWAN quantitative lab: phase-1 experiments driven by science.js on a fixed timestep.
 * Every displayed number is computed from a model; instrument readings add the instrument's own error.
 * Model limits are shown in each experiment's "Mô hình gần đúng" box rather than hidden.
 */
(()=>{'use strict';
const S=window.Science,D=S.D,E=window.ChemEngine,L=(vi,en)=>window.I18n?.language==='en'?en:vi;
const DT=0.05; // s of simulated time per engine step
const el=(tag,attrs={},...kids)=>{const n=document.createElement(tag);for(const[k,v]of Object.entries(attrs||{})){if(k==='class')n.className=v;else if(k==='style')n.style.cssText=v;else if(k.startsWith('on'))n[k]=v;else if(v===true)n.setAttribute(k,'');else if(v!==false&&v!=null)n.setAttribute(k,v);}for(const c of kids.flat())if(c!=null&&c!==false)n.append(c.nodeType?c:String(c));return n;};
// Native append would print null for skipped optional blocks.
const put=(root,...k)=>root.append(...k.flat().filter(c=>c!=null&&c!==false));
const fmt=(x,d=2)=>Number.isFinite(x)?x.toFixed(d):'—';
const r=S.rng((Date.now()%2147483647)>>>0);
const between=(a,b)=>a+(b-a)*r();

/* ---------- shared state ---------- */
const lab={tab:'titr',mode:'guided',speed:1,ppe:{goggles:false,coat:false,gloves:false,hood:false,noflame:false},notebook:[],violations:new Set()};
const PPE_LABEL={goggles:['Kính bảo hộ','Safety goggles'],coat:['Áo blouse','Lab coat'],gloves:['Găng nitrile','Nitrile gloves'],hood:['Tủ hút','Fume hood'],noflame:['Không có ngọn lửa gần','No open flame nearby']};
const PPE_RISK={goggles:['Không đeo kính: một giọt kiềm/axit bắn vào mắt có thể gây tổn thương giác mạc trong vài giây.','No goggles: one splash of alkali/acid can damage the cornea within seconds.'],
 coat:['Không mặc áo blouse: hóa chất thấm vào quần áo và tiếp xúc da lâu.','No lab coat: chemicals soak into clothing and stay on skin.'],
 gloves:['Không đeo găng: chất ăn mòn/kích ứng hoặc muối kim loại nặng tiếp xúc trực tiếp với da.','No gloves: corrosive/irritant or heavy-metal salts contact skin.'],
 hood:['Không dùng tủ hút: hít phải hơi hoặc bụi gây kích ứng hô hấp.','No fume hood: vapour or dust irritates the airways.'],
 noflame:['Có ngọn lửa gần: H₂ trong không khí ở 4–75 % thể tích là hỗn hợp nổ.','Open flame nearby: H₂ in air at 4–75 % by volume is explosive.']};
function note(exp,text){lab.notebook.push({time:new Date().toLocaleTimeString(),exp,text});renderNotebook();}
function ppeOk(required){return required.every(k=>lab.ppe[k]);}
// Guided mode blocks unsafe actions; free mode allows them but records the consequence.
function safetyGate(exp,required){const missing=required.filter(k=>!lab.ppe[k]);if(!missing.length)return true;
 if(lab.mode==='guided'){toast(L('Chưa đủ bảo hộ: ','Missing protection: ')+missing.map(k=>L(...PPE_LABEL[k])).join(', '));return false;}
 for(const k of missing){const key=exp+':'+k;if(lab.violations.has(key))continue;lab.violations.add(key);note(exp,'⚠ '+L(...PPE_RISK[k]));}return true;}
function toast(t){const n=document.getElementById('qlToast');if(!n)return;n.textContent=t;n.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>n.hidden=true,4200);}

/* ---------- chart ---------- */
function chart(cv,{series,xLabel,yLabel,x0,x1,y0,y1,marks=[]}){
 const dpr=window.devicePixelRatio||1,w=cv.clientWidth||520,h=cv.clientHeight||240;if(cv.width!==Math.round(w*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);}
 const c=cv.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);
 const pts=series.flatMap(s=>s.pts);if(x0==null)x0=Math.min(0,...pts.map(p=>p[0]));if(x1==null)x1=Math.max(x0+1,...pts.map(p=>p[0]));
 if(y0==null)y0=Math.min(...pts.map(p=>p[1]),0);if(y1==null)y1=Math.max(...pts.map(p=>p[1]),y0+1);if(!pts.length){y0=y0??0;y1=y1??1;}
 const pad={l:44,r:10,t:10,b:30},X=x=>pad.l+(x-x0)/(x1-x0)*(w-pad.l-pad.r),Y=y=>h-pad.b-(y-y0)/(y1-y0)*(h-pad.t-pad.b);
 const ink=getComputedStyle(cv).color||'#ccc';c.strokeStyle=ink;c.globalAlpha=.25;c.lineWidth=1;c.font='10px system-ui,sans-serif';c.fillStyle=ink;
 const ticks=(a,b)=>{const span=b-a,step=10**Math.floor(Math.log10(span/5)),m=[1,2,5,10].find(k=>span/(k*step)<=6)*step;const out=[];for(let v=Math.ceil(a/m)*m;v<=b+1e-9;v+=m)out.push(+v.toFixed(6));return out;};
 for(const t of ticks(x0,x1)){c.beginPath();c.moveTo(X(t),pad.t);c.lineTo(X(t),h-pad.b);c.stroke();c.globalAlpha=.8;c.fillText(String(t),X(t)-6,h-pad.b+12);c.globalAlpha=.25;}
 for(const t of ticks(y0,y1)){c.beginPath();c.moveTo(pad.l,Y(t));c.lineTo(w-pad.r,Y(t));c.stroke();c.globalAlpha=.8;c.fillText(String(t),4,Y(t)+3);c.globalAlpha=.25;}
 c.globalAlpha=.9;c.fillText(xLabel,w-pad.r-c.measureText(xLabel).width,h-4);c.fillText(yLabel,pad.l+4,pad.t+10);
 for(const s of series){if(!s.pts.length)continue;c.globalAlpha=1;c.strokeStyle=s.color;c.fillStyle=s.color;c.lineWidth=s.width||2;c.setLineDash(s.dash||[]);
  if(s.dots){for(const[x,y]of s.pts){c.beginPath();c.arc(X(x),Y(y),3,0,7);c.fill();}}else{c.beginPath();s.pts.forEach(([x,y],i)=>i?c.lineTo(X(x),Y(y)):c.moveTo(X(x),Y(y)));c.stroke();}}
 c.setLineDash([]);for(const m of marks){c.strokeStyle=m.color||'#f6c';c.globalAlpha=.8;c.beginPath();c.moveTo(X(m.x),pad.t);c.lineTo(X(m.x),h-pad.b);c.stroke();c.fillStyle=m.color||'#f6c';c.fillText(m.label,X(m.x)+3,pad.t+22);}
 c.globalAlpha=1;
}
const legend=items=>el('div',{class:'ql-legend'},items.map(([c,t])=>el('span',{},el('i',{style:'background:'+c}),t)));

/* ---------- GHS ---------- */
function ghsBlock(entries){const box=el('div',{class:'ql-ghs'});for(const g of entries){if(!g)continue;
 box.append(el('div',{class:'ql-ghs-item'},el('b',{},g.name+(g.wt!=null?' ('+fmt(g.wt,1)+' %)':'')),
  el('div',{class:'ql-picto'},g.pictograms.length?g.pictograms.map(p=>el('span',{class:'ql-diamond',title:D.pictograms[p]},el('em',{},p.replace('GHS','')),' '+D.pictograms[p])):el('span',{class:'ql-muted'},L('Không có hình đồ cảnh báo','No pictogram'))),
  g.H.length?el('small',{},g.H.map(c=>c+' '+(D.hazardText[c]||'')).join(' · ')):null,g.note?el('small',{class:'ql-muted'},g.note):null,
  el('small',{class:'ql-waste'},'♻ '+g.waste),
  (()=>{const sds=S.sdsSummary(g);return sds.length?el('details',{class:'ql-sds'},el('summary',{},L('Tóm tắt SDS (sơ cứu, chữa cháy)','SDS summary (first aid, fire)')),sds.map(t=>el('small',{},t))):null;})()));}
 return box;}
function ppeLine(required){return el('p',{class:'ql-ppe-need'},L('Cần: ','Required: '),required.map(k=>el('span',{class:lab.ppe[k]?'ok':'miss'},(lab.ppe[k]?'✓ ':'✗ ')+L(...PPE_LABEL[k]))));}

/* ====================================================================
 * 1. ACID–BASE TITRATION
 * ==================================================================== */
const titr={id:'titr',title:['Chuẩn độ axit – bazơ','Acid–base titration']};
titr.reset=function(){Object.assign(this,{acid:this.acid||'acetic',indicator:this.indicator||'phenolphthalein',CaNominal:.1,
 Ca:lab.mode==='guided'?+between(.075,.125).toFixed(4):.1,Va:25+S.gauss(r)*D.instruments.pipet25.tolerance/2,Cb:.1000,
 rinsedBuret:false,rinsedPipet:false,indicatorAdded:false,calibrated:true,meterOffset:between(.15,.35),stir:true,parallax:false,
 r0:+between(.2,1.4).toFixed(2),calBias:S.gauss(r)*D.instruments.buret50.tolerance/2,added:0,pool:0,flow:0,t:0,phShown:null,
 trace:[],records:[],endpoint:null,initialReading:null,analysis:null,microT:0,theory:null,theoryMax:0,popped:false});
 this.CbEff=this.Cb;this.CaEff=this.Ca;};
titr.chems=function(){return[S.ghs(this.acid==='acetic'?'CH3COOH':'HCl',this.Ca),S.ghs('NaOH',this.Cb)];};
titr.required=function(){return S.ppeFor(this.chems());};
titr.Vbulk=function(){return this.Va+this.added-this.pool+0.1;};
titr.indM=function(V){return this.indicatorAdded?0.1*D.indicators[this.indicator].stockMgPerMl/D.indicators[this.indicator].molarMass/V:0;}; // 2 drops = 0.1 mL stock
titr.bulkPH=function(){return S.titrationPH({acid:this.acid,Ca:this.CaEff,Va:this.Va+0.1,Cb:this.CbEff,Vb:this.added-this.pool});};
// Drop zone: the not-yet-mixed titrant plus ~3× its volume of bulk solution.
titr.localPH=function(){if(this.pool<1e-4)return null;const Vb=this.added-this.pool,f=3*this.pool/this.Vbulk(),na=this.CaEff*this.Va*f,nb=this.CbEff*(Vb*f+this.pool),V=4*this.pool;
 return S.solvePH({cations:nb/V,anions:this.acid==='HCl'?na/V:0,acetic:this.acid==='acetic'?na/V:0,strongI:.5*(nb+(this.acid==='HCl'?na:0))/V}).pH;};
titr.reading=function(){const v=this.r0+this.added;return Math.round((v+this.calBias*v/50+(this.parallax?.08:0)+S.gauss(r)*.01)*100)/100;}; // human reading noise σ≈0.01 mL
titr.meter=function(pH){return this.calibrated?pH:7+.95*(pH-7)+this.meterOffset;};
titr.step=function(dt){this.t+=dt;
 if(this.flow>0){const room=50-this.r0-this.added,dv=Math.min(this.flow*dt,Math.max(0,room));this.added+=dv;this.pool+=dv;if(room<=0){this.flow=0;toast(L('Buret đã hết dung dịch.','The buret is empty.'));}}
 this.pool*=Math.exp(-dt/(this.stir?1.5:15));
 const pH=this.bulkPH(),target=this.meter(pH);this.phShown=this.phShown==null?target:this.phShown+(target-this.phShown)*(1-Math.exp(-dt/2)); // electrode response τ≈2 s
 if(!this.trace.length||this.added-this.trace[this.trace.length-1][0]>=.02||this.t-(this.lastTraceT||0)>1){this.trace.push([+this.added.toFixed(3),+this.phShown.toFixed(3),this.flow]);this.lastTraceT=this.t;}
};
titr.addDrop=function(n=1){if(!safetyGate('titr',this.required()))return;const dv=.05*n;this.added+=dv;this.pool+=dv;};
titr.region=function(){const nb=this.CbEff*(this.added),na=this.CaEff*this.Va,x=nb/na;
 if(x<.02)return L(this.acid==='acetic'?'Đầu chuẩn độ: axit yếu chỉ phân li một phần (≈1 %), pH ≈ ½(pKa − lg C).':'Đầu chuẩn độ: HCl phân li hoàn toàn, pH ≈ −lg C.',this.acid==='acetic'?'Start: the weak acid is only ~1 % ionised, pH ≈ ½(pKa − log C).':'Start: HCl is fully ionised, pH ≈ −log C.');
 if(x<.97)return L(this.acid==='acetic'?'Vùng đệm: CH₃COOH/CH₃COO⁻ cùng có mặt, pH = pKa + lg([A⁻]/[HA]); tại ½ điểm tương đương pH ≈ pKa.':'H⁺ dư giảm dần; pH tăng chậm vì vẫn còn axit mạnh.',this.acid==='acetic'?'Buffer region: pH = pKa + log([A⁻]/[HA]); at half-equivalence pH ≈ pKa.':'Excess H⁺ falls; pH rises slowly while strong acid remains.');
 if(x<1.03)return L(this.acid==='acetic'?'Gần điểm tương đương: dung dịch CH₃COO⁻ thủy phân → pH > 7 (≈ 8,7). Chọn chỉ thị đổi màu ở vùng kiềm nhẹ.':'Bước nhảy pH quanh 7: chỉ một giọt làm pH thay đổi vài đơn vị.',this.acid==='acetic'?'Near equivalence: acetate hydrolyses → pH > 7 (≈ 8.7). Choose an indicator that changes in mildly basic solution.':'The pH jumps around 7: a single drop changes pH by several units.');
 return L('Sau điểm tương đương: OH⁻ dư quyết định pH.','After equivalence: excess OH⁻ controls pH.');};
titr.analyse=function(){const fromTrace=this.records.length<6,pts=(fromTrace?this.trace:this.records.map(x=>[x.V,x.pH])).slice().sort((a,b)=>a[0]-b[0]);
 const eq=S.equivalenceFromCurve(pts.filter((p,i,a)=>!i||p[0]>a[i-1][0]));if(!eq)return null;
 const V0=this.initialReading??this.r0;const Veq=eq.volume; // volumes in the trace are delivered volumes; records already use readings minus V0
 const CaExp=this.CbNominal()*Veq/25;const uV=Math.hypot(.01*Math.SQRT2,D.instruments.buret50.tolerance/Math.sqrt(3)),uVa=D.instruments.pipet25.tolerance/Math.sqrt(3),uCb=.0002;
 const U=2*CaExp*Math.hypot(uV/Veq,uVa/25,uCb/this.Cb);
 const half=pts.reduce((b,p)=>Math.abs(p[0]-Veq/2)<Math.abs(b[0]-Veq/2)?p:b,pts[0]);
 // Continuous flow near the jump: electrode lag (τ≈2 s) + mixing (τ≈1.5 s) shift the curve to larger volumes.
 const fast=fromTrace?Math.max(0,...this.trace.filter(p=>Math.abs(p[0]-Veq)<1).map(p=>p[2]||0)):0;
 return{Veq,eqPH:eq.pH,CaExp,U,trueCa:this.Ca,err:(CaExp-this.Ca)/this.Ca*100,pKa:this.acid==='acetic'?half[1]:null,V0,lag:fast>.05?fast*(2+(this.stir?1.5:15)):0};};
titr.CbNominal=function(){return this.Cb;};
titr.ui=function(root){
 const t=this;const required=t.required();
 const acidSel=el('select',{onchange:e=>{t.acid=e.target.value;t.reset();rebuild();}},[['acetic','CH₃COOH (axit yếu)'],['HCl','HCl (axit mạnh)']].map(([v,l])=>el('option',{value:v,selected:t.acid===v},l)));
 const indSel=el('select',{onchange:e=>{t.indicator=e.target.value;rebuild();}},Object.entries(D.indicators).map(([k,d])=>el('option',{value:k,selected:t.indicator===k},d.name+' ('+d.range.join('–')+')')));
 const flowSel=el('select',{onchange:e=>{if(+e.target.value>0&&!safetyGate('titr',required)){e.target.value=0;return;}t.flow=+e.target.value;}},[[0,L('Khóa đóng','Closed')],[.05,L('Nhỏ giọt (1 giọt/s)','Dropwise (1 drop/s)')],[.2,L('Chảy chậm 0,2 mL/s','Slow 0.2 mL/s')],[1,L('Chảy nhanh 1 mL/s','Fast 1 mL/s')]].map(([v,l])=>el('option',{value:v,selected:t.flow===v},l)));
 const steps=[[L('Đủ đồ bảo hộ','Protective equipment on'),()=>ppeOk(required)],[L('Tráng buret bằng NaOH','Rinse buret with NaOH'),()=>t.rinsedBuret],[L('Tráng pipet bằng dung dịch axit','Rinse pipet with the acid'),()=>t.rinsedPipet],[L('Đọc vạch buret ban đầu','Read the initial buret level'),()=>t.initialReading!=null],[L('Thêm 2 giọt chỉ thị','Add 2 drops of indicator'),()=>t.indicatorAdded],[L('Nhỏ tới khi màu bền 30 s → Điểm cuối','Titrate until the colour persists 30 s → End point'),()=>!!t.endpoint],[L('Phân tích đồ thị','Analyse the curve'),()=>!!t.analysis]];
 put(root,
  el('div',{class:'ql-row'},el('label',{},L('Axit ','Acid '),acidSel),el('label',{},L('Chỉ thị ','Indicator '),indSel),
   el('label',{},el('input',{type:'checkbox',checked:t.stir,onchange:e=>t.stir=e.target.checked}),L(' Khuấy từ',' Magnetic stirrer')),
   el('label',{},el('input',{type:'checkbox',checked:t.calibrated,onchange:e=>t.calibrated=e.target.checked}),L(' Máy pH đã hiệu chuẩn',' pH meter calibrated')),
   el('label',{},el('input',{type:'checkbox',checked:t.parallax,onchange:e=>t.parallax=e.target.checked}),L(' Đọc lệch mặt khum (mắt cao hơn vạch)',' Parallax: eye above the meniscus'))),
  el('p',{class:'ql-muted'},L('Pipet bầu 25,00 mL axit (nồng độ ','25.00 mL acid by bulb pipet (concentration '),lab.mode==='guided'?L('chưa biết — hãy xác định','unknown — determine it'):fmt(t.Ca,4)+' M',L(') · Buret NaOH 0,1000 M · Nhiệt độ 25 °C',') · Buret NaOH 0.1000 M · 25 °C')),
  el('div',{class:'ql-row'},
   el('button',{onclick:()=>{if(!safetyGate('titr',required))return;if(!t.rinsedBuret){t.rinsedBuret=true;t.CbEff=t.Cb;note('titr',L('Đã tráng buret 3 lần bằng NaOH.','Buret rinsed 3× with NaOH.'));}}},L('Tráng buret','Rinse buret')),
   el('button',{onclick:()=>{if(!t.rinsedPipet){t.rinsedPipet=true;t.CaEff=t.Ca;note('titr',L('Đã tráng pipet bằng dung dịch axit.','Pipet rinsed with the acid.'));}}},L('Tráng pipet','Rinse pipet')),
   el('button',{onclick:()=>{t.initialReading=t.reading();note('titr',L('Vạch buret ban đầu: ','Initial buret reading: ')+t.initialReading.toFixed(2)+' mL');}},L('Đọc buret','Read buret')),
   el('button',{onclick:()=>{t.indicatorAdded=true;note('titr',L('Thêm 2 giọt ','Added 2 drops of ')+D.indicators[t.indicator].name);}},L('Thêm chỉ thị','Add indicator')),
   el('label',{},L('Khóa buret ','Stopcock '),flowSel),
   el('button',{onclick:()=>t.addDrop(1)},L('+1 giọt (0,05 mL)','+1 drop (0.05 mL)')),
   el('button',{onclick:()=>{const V=t.reading(),V0=t.initialReading??t.r0;t.records.push({V:+(V-V0).toFixed(2),reading:V,pH:+t.phShown.toFixed(2)});note('titr','V = '+(V-V0).toFixed(2)+' mL · pH = '+t.phShown.toFixed(2));}},L('Ghi điểm (V, pH)','Record (V, pH)')),
   el('button',{class:'primary',onclick:()=>{const V=t.reading(),V0=t.initialReading??t.r0;t.endpoint={V:+(V-V0).toFixed(2),pH:t.phShown};note('titr',L('Điểm cuối (đổi màu): ','End point (colour change): ')+(V-V0).toFixed(2)+' mL');}},L('Điểm cuối','End point')),
   el('button',{onclick:()=>{t.analysis=t.analyse();if(t.analysis)note('titr',L('Phân tích: V tương đương = ','Analysis: equivalence V = ')+fmt(t.analysis.Veq,2)+' mL → C = '+fmt(t.analysis.CaExp,4)+' ± '+fmt(t.analysis.U,4)+' M');rebuild();}},L('Phân tích','Analyse'))),
  el('div',{class:'ql-grid'},
   el('div',{},el('div',{class:'ql-readouts'},
     el('div',{},el('small',{},L('Buret (vạch đọc)','Buret reading')),el('strong',{id:'qlBuret'},'')),
     el('div',{},el('small',{},L('Máy pH','pH meter')),el('strong',{id:'qlPH'},'')),
     el('div',{},el('small',{},L('Màu dung dịch','Solution colour')),el('span',{class:'ql-swatch',id:'qlSwatch'},el('span',{class:'ql-flash',id:'qlFlash'})))),
    el('canvas',{class:'ql-chart',id:'qlChart'}),legend([['#7ad7ff',L('Máy pH (liên tục)','pH meter trace')],['#ffcf5a',L('Điểm đã ghi','Recorded points')],['#ff7ab8',L('Lý thuyết (sau phân tích)','Theory (after analysis)')]])),
   el('div',{},el('h4',{},L('Vi mô (đếm hạt ∝ nồng độ)','Particle view (count ∝ concentration)')),el('canvas',{class:'ql-micro',id:'qlMicro'}),el('p',{class:'ql-why',id:'qlWhy'}))),
  t.analysis?el('div',{class:'ql-result'},el('h4',{},L('Kết quả','Result')),
   el('p',{},'V',el('sub',{},'tđ'),' = '+fmt(t.analysis.Veq,2)+' mL (pH '+fmt(t.analysis.eqPH,2)+') · C',el('sub',{},'axit'),' = '+fmt(t.analysis.CaExp,4)+' ± '+fmt(t.analysis.U,4)+' M (k = 2)'),
   el('p',{},L('Giá trị thật: ','True value: ')+fmt(t.analysis.trueCa,4)+' M · '+L('sai lệch ','error ')+fmt(t.analysis.err,2)+' %'+(t.endpoint?' · '+L('sai số chỉ thị ','indicator error ')+fmt(t.endpoint.V-t.analysis.Veq,2)+' mL':'')),
   t.analysis.pKa?el('p',{},L('pH tại ½ V tương đương ≈ pKa biểu kiến = ','pH at ½ equivalence ≈ apparent pKa = ')+fmt(t.analysis.pKa,2)+L(' (pKa nhiệt động 4,76; chênh lệch do hoạt độ ion)',' (thermodynamic pKa 4.76; difference from ionic activity)')):null,
   t.analysis.lag?el('p',{class:'ql-warn'},L('Chuẩn độ quá nhanh gần điểm tương đương: máy pH và sự trộn bị trễ nên đường cong dời khoảng +','Titrated too fast near equivalence: electrode and mixing lag shift the curve by about +')+fmt(t.analysis.lag,2)+L(' mL. Hãy khóa buret, nhỏ từng giọt và ghi điểm khi số đọc ổn định.',' mL. Close the stopcock, add dropwise and record when the reading is stable.')):null,
   !t.rinsedBuret||!t.rinsedPipet?el('p',{class:'ql-warn'},L('Bỏ qua bước tráng dụng cụ làm loãng dung dịch → sai số hệ thống.','Skipping the rinse dilutes the solution → systematic error.')):null):null,
  stepsBox(steps),
  el('details',{class:'ql-model'},el('summary',{},L('Mô hình gần đúng','Model approximations')),el('p',{},L('pH giải chính xác từ cân bằng điện tích với Ka, Kw(T) và hệ số hoạt độ Davies. Bỏ qua CO₂ hấp thụ từ không khí (thực tế làm điểm cuối phenolphthalein phai sau vài phút) và sự mất màu chậm của phenolphthalein ở pH > 12. Thể tích giọt 0,05 mL. Trộn mô tả bằng thời gian hằng số (khuấy 1,5 s, không khuấy 15 s); đầu đo pH đáp ứng với τ ≈ 2 s. Phổ hấp thụ chỉ thị là dải Gauss ước lượng; khoảng đổi màu theo Harris.','pH is solved exactly from charge balance with Ka, Kw(T) and Davies activities. CO₂ uptake from air is ignored (in reality it fades the phenolphthalein end point). Drop volume 0.05 mL. Mixing uses a time constant (1.5 s stirred, 15 s unstirred); electrode response τ ≈ 2 s. Indicator spectra are estimated Gaussian bands; transition ranges from Harris.'))),
  el('h4',{},L('Nhãn GHS & chất thải','GHS labels & waste')),ghsBlock(t.chems()),ppeLine(required));
 // Unknown concentration needs a correction when the operator skipped rinsing.
 if(!t.rinsedBuret)t.CbEff=t.Cb*.97;if(!t.rinsedPipet)t.CaEff=t.Ca*.97;
};
titr.render=function(){const t=this,V0=t.initialReading??t.r0;
 const b=document.getElementById('qlBuret');if(!b)return;b.textContent=(t.r0+t.added).toFixed(2)+' mL';
 document.getElementById('qlPH').textContent=t.phShown==null?'—':t.phShown.toFixed(2);
 const V=t.Vbulk(),c=t.indM(V),pH=t.bulkPH(),sw=document.getElementById('qlSwatch');
 sw.style.background=c?S.transmittedColor(S.indicatorAbsorbers(t.indicator,pH,c),4):'#f4f7fb';
 const lp=t.localPH(),fl=document.getElementById('qlFlash');if(lp!=null&&c){fl.style.background=S.transmittedColor(S.indicatorAbsorbers(t.indicator,lp,c*1.5),4);fl.style.opacity=Math.min(1,t.pool/.05);}else fl.style.opacity=0;
 const mx=Math.max(30,t.added+2);
 if(t.analysis&&(!t.theory||t.theoryMax<mx)){t.theoryMax=mx+10;t.theory=S.titrationCurve({acid:t.acid,Ca:t.Ca,Va:25,Cb:t.Cb},t.theoryMax,.1);}
 const theory=t.analysis?t.theory:[];
 chart(document.getElementById('qlChart'),{x0:0,x1:mx,y0:0,y1:14,xLabel:L('V NaOH (mL)','V NaOH (mL)'),yLabel:'pH',series:[{pts:theory,color:'#ff7ab8',dash:[5,4],width:1.5},{pts:t.trace,color:'#7ad7ff'},{pts:t.records.map(x=>[x.V+(V0-t.r0),x.pH]),color:'#ffcf5a',dots:true}],marks:t.analysis?[{x:t.analysis.Veq,label:'Vtđ'}]:[]});
 micro(document.getElementById('qlMicro'),t);
 document.getElementById('qlWhy').textContent=t.region();
};
// Particle view: counts ∝ concentration (log-compressed so trace H₃O⁺ is still visible).
function micro(cv,t){if(!cv)return;const dpr=window.devicePixelRatio||1,w=cv.clientWidth||300,h=cv.clientHeight||200;if(cv.width!==Math.round(w*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);}const c=cv.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);
 const V=t.Vbulk(),pH=t.bulkPH(),hc=10**-pH,Na=t.CbEff*(t.added-t.pool)/V,Ca=t.CaEff*t.Va/V;
 const list=[['Na⁺',Na,'#9ab4ff'],['H₃O⁺',hc,'#ff6b6b'],['OH⁻',1e-14/hc,'#6bffb0']];
 if(t.acid==='HCl')list.push(['Cl⁻',Ca,'#d6d6d6']);else{const ka=S.Ka('acetic'),a=ka/(ka+hc);list.push(['CH₃COOH',Ca*(1-a),'#ffd66b'],['CH₃COO⁻',Ca*a,'#ffa04d']);}
 const count=x=>x<=1e-9?0:Math.max(0,Math.round(4*(Math.log10(x)+8)));t.microT+=.016;let y=12;
 list.forEach(([name,x,col],k)=>{const n=count(x);c.fillStyle=col;for(let i=0;i<n;i++){const s=(i*97+k*31)%997,px=(s*37%(w-10))+5+4*Math.sin(t.microT*2+s),py=(s*61%(h-40))+30+4*Math.cos(t.microT*1.7+s);c.beginPath();c.arc(px,py,k===3&&t.acid==='acetic'?4:2.6,0,7);c.fill();}
  c.font='10px system-ui,sans-serif';c.fillText(name+' '+x.toExponential(1)+' M',4+k%3*(w/3),y+Math.floor(k/3)*12);});
}
function stepsBox(steps){if(lab.mode!=='guided')return null;return el('ol',{class:'ql-steps'},steps.map(([text,done])=>el('li',{class:done()?'done':''},(done()?'✓ ':'')+text)));}

/* ====================================================================
 * 2. METAL + ACID → H2 (gas collection)
 * ==================================================================== */
const gas={id:'gas',title:['Kim loại + axit → H₂','Metal + acid → H₂']};
gas.reset=function(){Object.assign(this,{metal:this.metal||'Mg',form:this.form||'ribbon',massNominal:this.massNominal||.050,acid:this.acid||'HCl',Ca:this.Ca||1,Va:50,bath:this.bath??25,collect:this.collect||'syringe',P:this.P||101.3,
 started:false,t:0,massTrue:0,left:0,nAcid:0,nH2:0,nIon:0,T:this.bath??25,hCache:null,hT:-1,lost:0,series:[],Tseries:[],records:[],weighed:null,rate:0});
 if(!D.metals[this.metal].forms[this.form])this.form=Object.keys(D.metals[this.metal].forms)[0];};
gas.chems=function(){return[S.ghs(this.acid==='HCl'?'HCl':'CH3COOH',this.Ca),S.ghs(this.metal),S.ghs('H2')];};
gas.required=function(){return S.ppeFor(this.chems());};
gas.h=function(){if(this.acid==='HCl')return Math.max(0,this.nAcid)/this.Va;if(this.t-this.hT<.25&&this.hCache!=null)return this.hCache;
 const tot=this.Ca*this.Va/this.Va,ion=this.nIon/this.Va;this.hCache=S.solvePH({acetic:tot,cations:2*ion,strongI:2*ion},this.T).h;this.hT=this.t;return this.hCache;};
gas.volume=function(n){const T=25,P=this.collect==='water'?this.P-S.waterVaporPressure(T):this.P;return S.gasVolume(n/1000,T,P);};
gas.step=function(dt){this.t+=dt;if(!this.started){this.T+=(this.bath-this.T)*(1-Math.exp(-dt*.01));return;}
 const m=D.metals[this.metal];let rate=S.metalAcidRate(this.metal,{massG:this.left,mass0G:this.massTrue,form:this.form,h:this.h(),tC:this.T});
 const dn=Math.min(rate*dt,this.left/m.M*1000,Math.max(0,(this.acid==='HCl'?this.nAcid:this.Ca*this.Va-2*this.nIon)/2));this.rate=dn/dt;
 this.left-=dn*m.M/1000;if(this.left<1e-7)this.left=0;if(this.acid==='HCl')this.nAcid-=2*dn;this.nIon+=dn;this.nH2+=dn;
 // Reaction heat into ~50 g solution + flask (C ≈ 60 J/K); cooling toward the water bath.
 const heat=-S.thermo.metalAcid(this.metal).dH*dn;const st={T:this.T,Tamb:this.bath,massG:this.Va*1.0,cp:4.18,Ccal:60,h:.004};S.calorimeterStep(st,dt,heat);this.T=st.T;
 let V=this.volume(this.nH2-this.lost);if(this.collect==='syringe'&&V>100){this.lost+=(V-100)/V*(this.nH2-this.lost);V=100;if(!this.popped){this.popped=true;toast(L('Xi lanh đầy 100 mL: pit-tông bị đẩy hết, khí thoát ra ngoài!','Syringe full at 100 mL: the plunger is pushed out and gas escapes!'));note('gas',L('⚠ Xi lanh vượt 100 mL — mất khí.','⚠ Syringe exceeded 100 mL — gas lost.'));}}
 if(!this.series.length||this.t-this.series[this.series.length-1][0]>=.5){this.series.push([+this.t.toFixed(1),+V.toFixed(2)]);this.Tseries.push([+this.t.toFixed(1),+this.T.toFixed(2)]);}
};
gas.ui=function(root){const g=this,required=g.required(),m=D.metals[g.metal];
 const opt=(list,cur,fn)=>el('select',{onchange:e=>{fn(e.target.value);g.reset();rebuild();}},list.map(([v,l])=>el('option',{value:v,selected:String(cur)===String(v)},l)));
 const nMetal=g.massNominal/m.M*1000,nAcid=g.Ca*g.Va,theo=Math.min(nMetal,nAcid/2),Vtheo=g.volume(theo),th=S.withEntropy(S.thermo.metalAcid(g.metal));
 const steps=[[L('Đủ đồ bảo hộ, không có lửa','Protection on, no flames'),()=>ppeOk(required)],[L('Cân kim loại trên cân phân tích','Weigh the metal on the analytical balance'),()=>!!g.weighed],[L('Thả kim loại, đậy nút, nối xi lanh','Add metal, stopper, connect the syringe'),()=>g.started],[L('Ghi thể tích mỗi 30 s','Record volume every 30 s'),()=>g.records.length>=4],[L('Tính thể tích mol V = V(H₂)/n(H₂)','Compute molar volume V = V(H₂)/n(H₂)'),()=>g.left===0&&g.records.length>=4]];
 put(root,
  el('div',{class:'ql-row'},el('label',{},L('Kim loại ','Metal '),opt(Object.entries(D.metals).map(([k,d])=>[k,d.name]),g.metal,v=>{g.metal=v;g.form=Object.keys(D.metals[v].forms)[0];})),
   el('label',{},L('Dạng ','Form '),opt(Object.entries(m.forms).map(([k,f])=>[k,f.label]),g.form,v=>g.form=v)),
   el('label',{},L('Khối lượng ','Mass '),opt([[.025,'0,025 g'],[.050,'0,050 g'],[.080,'0,080 g'],[.2,'0,20 g'],[1,'1,0 g']],g.massNominal,v=>g.massNominal=+v)),
   el('label',{},L('Axit ','Acid '),opt([['HCl','HCl'],['acetic','CH₃COOH']],g.acid,v=>g.acid=v)),
   el('label',{},'C ',opt([[.5,'0,5 M'],[1,'1,0 M'],[2,'2,0 M']],g.Ca,v=>g.Ca=+v)),
   el('label',{},L('Bể ổn nhiệt ','Water bath '),opt([[15,'15 °C'],[25,'25 °C'],[35,'35 °C'],[45,'45 °C']],g.bath,v=>g.bath=+v)),
   el('label',{},L('Thu khí ','Collect '),opt([['syringe',L('xi lanh 100 mL','100 mL syringe')],['water',L('đẩy nước (ống đong úp)','over water')]],g.collect,v=>g.collect=v)),
   el('label',{},'P ',opt([[99,'99,0 kPa'],[101.3,'101,3 kPa'],[103,'103,0 kPa']],g.P,v=>g.P=+v))),
  el('div',{class:'ql-row'},
   el('button',{onclick:()=>{g.weighed=S.measure('balance',g.massNominal+S.gauss(r)*.002,r);g.massTrue=g.weighed.value;note('gas',L('Cân ','Weighed ')+m.formula+': '+g.weighed.text);rebuild();}},L('Cân kim loại','Weigh metal')),
   el('button',{class:'primary',disabled:g.started,onclick:()=>{if(!safetyGate('gas',required))return;if(!g.weighed){g.massTrue=g.massNominal;note('gas',L('⚠ Chưa cân: dùng khối lượng danh nghĩa, sai số chưa biết.','⚠ Not weighed: nominal mass used, error unknown.'));}g.left=g.massTrue;g.nAcid=g.Ca*g.Va;g.started=true;g.t=0;note('gas',L('Bắt đầu: ','Start: ')+m.formula+' + '+g.Va+' mL '+(g.acid==='HCl'?'HCl ':'CH₃COOH ')+g.Ca+' M, '+g.bath+' °C');rebuild();}},L('Thả kim loại vào','Drop metal in')),
   el('button',{onclick:()=>{const v=S.measure('gasSyringe',g.volume(g.nH2-g.lost),r);const T=S.measure('thermometer',g.T,r);g.records.push({t:+g.t.toFixed(0),V:v.value,T:T.value});note('gas','t = '+g.t.toFixed(0)+' s · V = '+v.text+' · T = '+T.text);rebuild();}},L('Ghi số liệu','Record'))),
  el('div',{class:'ql-grid'},
   el('div',{},el('div',{class:'ql-readouts'},
     el('div',{},el('small',{},L('Thể tích khí','Gas volume')),el('strong',{id:'qlGasV'})),
     el('div',{},el('small',{},L('Nhiệt độ dung dịch','Solution T')),el('strong',{id:'qlGasT'})),
     el('div',{},el('small',{},L('Kim loại còn lại','Metal left')),el('strong',{id:'qlGasM'})),
     el('div',{},el('small',{},L('Tốc độ','Rate')),el('strong',{id:'qlGasR'}))),
    el('canvas',{class:'ql-chart',id:'qlChart'}),legend([['#7ad7ff','V(H₂) mL'],['#ffcf5a',L('Điểm đã ghi','Recorded')],['#ff8a65','T (°C) ×2']])),
   el('div',{class:'ql-why'},
    el('p',{},el('b',{},m.formula+' + 2H⁺ → '+m.formula+'²⁺ + H₂↑')),
    el('p',{},'ΔH° = '+fmt(th.dH,1)+' kJ/mol · ΔG° = '+fmt(th.dG,1)+' kJ/mol (= −2FE°, E°('+m.formula+'²⁺/'+m.formula+') = '+D.E0[g.metal]+' V)'),
    g.metal==='Cu'?el('p',{class:'ql-warn'},L('ΔG° > 0: Cu không khử được H⁺ — không có khí. Cần axit có tính oxi hóa (HNO₃) để hòa tan Cu.','ΔG° > 0: Cu cannot reduce H⁺ — no gas. An oxidising acid (HNO₃) is needed.')):null,
    el('p',{},L('Lý thuyết: n(H₂) = min(n kim loại, n H⁺/2) = ','Theory: n(H₂) = min(n metal, n H⁺/2) = ')+fmt(theo,3)+' mmol → V = nRT/P'+(g.collect==='water'?L(' (trừ áp suất hơi nước ',' (minus water vapour ')+fmt(S.waterVaporPressure(25),2)+' kPa)':'')+' = '+fmt(Vtheo,1)+' mL'),
    el('p',{},L('Tốc độ = k(T)·A·[H⁺]: diện tích bề mặt (dạng bột ≫ dải), nồng độ H⁺ (axit axetic chỉ phân li ~1 % nên chậm hơn nhiều) và nhiệt độ (Arrhenius, Ea ≈ ','Rate = k(T)·A·[H⁺]: surface area (powder ≫ ribbon), [H⁺] (acetic acid is ~1 % ionised, so much slower) and temperature (Arrhenius, Ea ≈ ')+m.Ea+' kJ/mol).'),
    el('p',{id:'qlGasWhy'}))),
  g.records.length>=2&&g.left===0?el('div',{class:'ql-result'},el('h4',{},L('Kết quả','Result')),(()=>{const last=g.records[g.records.length-1],n=Math.min(g.massTrue/m.M,g.Ca*g.Va/2000),Vm=last.V/n/1000;const ideal=S.gasVolume(1,25,g.collect==='water'?g.P-S.waterVaporPressure(25):g.P)/1000;return el('p',{},L('Thể tích mol đo được: ','Measured molar volume: ')+fmt(Vm,2)+' L/mol · '+L('khí lý tưởng ở 25 °C, ','ideal gas at 25 °C, ')+fmt(g.P,1)+' kPa: '+fmt(ideal,2)+' L/mol · '+L('sai lệch ','deviation ')+fmt((Vm-ideal)/ideal*100,1)+' %');})()):null,
  stepsBox(steps),
  el('details',{class:'ql-model'},el('summary',{},L('Mô hình gần đúng','Model approximations')),el('p',{},L('Hằng số tốc độ, Ea và diện tích riêng là ƯỚC LƯỢNG cho mục đích dạy học (kết quả thật phụ thuộc lớp oxit, độ tinh khiết, bọt khí che bề mặt). Khí lý tưởng, khí được làm nguội về 25 °C trong xi lanh, độ tan H₂ trong nước bỏ qua. Nhiệt phản ứng tính từ ΔfH° (CRC); bình mất nhiệt theo định luật Newton.','Rate constants, Ea and specific areas are TEACHING ESTIMATES (real results depend on oxide layers, purity, bubbles covering the surface). Ideal gas, gas cooled to 25 °C in the syringe, H₂ solubility ignored. Reaction heat from ΔfH° (CRC); the flask loses heat by Newton cooling.'))),
  el('h4',{},L('Nhãn GHS & chất thải','GHS labels & waste')),ghsBlock(g.chems()),ppeLine(required));
};
gas.render=function(){const g=this,m=D.metals[g.metal],e=id=>document.getElementById(id);if(!e('qlGasV'))return;
 const V=Math.min(g.collect==='syringe'?100:1e9,g.volume(g.nH2-g.lost));e('qlGasV').textContent=V.toFixed(0)+' mL';e('qlGasT').textContent=g.T.toFixed(1)+' °C';
 e('qlGasM').textContent=(g.started?g.left:g.massNominal).toFixed(4)+' g';e('qlGasR').textContent=g.started?(g.rate*1000).toFixed(2)+' µmol/s':'—';
 e('qlGasWhy').textContent=!g.started?'':g.left===0?L('Kim loại đã tan hết (hoặc axit hết). Thể tích dừng tăng; nhiệt độ trở về nhiệt độ bể.','Metal consumed (or acid used up). Volume stops rising; temperature returns to the bath value.'):g.rate>0?L('Bọt khí tạo trên bề mặt kim loại; tốc độ giảm dần khi kim loại và H⁺ bị tiêu thụ.','Bubbles form on the metal; the rate falls as metal and H⁺ are consumed.'):L('Không có phản ứng đáng kể.','No significant reaction.');
 chart(e('qlChart'),{x0:0,x1:Math.max(60,g.t),y0:0,xLabel:'t (s)',yLabel:'V (mL)',series:[{pts:g.series,color:'#7ad7ff'},{pts:g.Tseries.map(([t,T])=>[t,2*T]),color:'#ff8a65',width:1},{pts:g.records.map(x=>[x.t,x.V]),color:'#ffcf5a',dots:true}]});
};

/* ====================================================================
 * 3. PRECIPITATION (gravimetric)
 * ==================================================================== */
// spectator: the soluble by-product salt (ion stoichiometry) left in any mother liquor that is not washed out.
const PAIRS={agcl:{a:'silverNitrate',b:'salt',ppt:'agCl',eq:'Ag⁺ + Cl⁻ → AgCl↓',ghs:['AgNO3','NaCl'],spectator:{Na:1,NO3:1},salt:['NaNO₃',84.99]},
 baso4:{a:'bariumChloride',b:'sodiumSulfate',ppt:'baSO4',eq:'Ba²⁺ + SO₄²⁻ → BaSO₄↓',ghs:['BaCl2','Na2SO4'],spectator:{Na:1,Cl:1},salt:['NaCl',58.44]},
 cuoh2:{a:'copper',b:'base',ppt:'cuOH2',eq:'Cu²⁺ + 2OH⁻ → Cu(OH)₂↓',ghs:['CuSO4','NaOH'],spectator:{Na:2,SO4:1},salt:['Na₂SO₄',142.04]}};
const ppt={id:'ppt',title:['Kết tủa & cân khối lượng','Precipitation & gravimetry']};
ppt.reset=function(){Object.assign(this,{pair:this.pair||'agcl',ca:this.ca||.1,va:this.va||25,cb:this.cb||.1,vb:this.vb||30,T:this.T||25,fine:this.fine??false,wash:this.wash??20,
 mixed:false,v:null,t:0,filtered:false,cake:null,dryMin:0,weighings:[],settle:[],oven:110});};
ppt.chems=function(){const p=PAIRS[this.pair];return[S.ghs(p.ghs[0]),S.ghs(p.ghs[1],p.ghs[1]==='NaOH'?this.cb:undefined)];};
ppt.required=function(){return S.ppeFor(this.chems());};
ppt.mix=function(){const p=PAIRS[this.pair],a=E.create(p.a,this.va,this.ca),b=E.create(p.b,this.vb,this.cb);a.cap=1e4;a.temperature=this.T;b.temperature=this.T;E.transfer(b,a,this.vb,{temperature:this.T});this.v=a;this.mixed=true;this.t=0;};
ppt.step=function(dt){if(!this.mixed||this.filtered)return;this.t+=dt;if(!this.settle.length||this.t-this.settle[this.settle.length-1][0]>=2){const H=this.height(),front=Math.max(0,H-S.stokesVelocity(PAIRS[this.pair].ppt,this.T)*100*this.t);this.settle.push([+this.t.toFixed(0),+front.toFixed(3)]);}};
ppt.height=function(){return(this.va+this.vb)/(Math.PI*3*3);}; // cm in a 6 cm-wide beaker
ppt.filter=function(){const p=PAIRS[this.pair],d=D.precipitates[p.ppt],n=this.v.solid[p.ppt]||0;
 const passFrac=d.radiusUm<2&&!this.fine?.03:.002; // est: fine particles through ordinary paper
 const pr=E.precipitates.find(x=>x.id===p.ppt),s=S.solubilityMolL(pr.ions,S.kspAt(pr.ksp,d.dSolH,25)); // wash at 25 °C
 const washLoss=Math.min(n,s*this.wash),Vtot=this.v.vol,retained=this.wash>0?.5*Math.exp(-this.wash/8):.5; // mL of mother liquor left in the cake
 const saltG=retained/Vtot*Math.min(...Object.entries(p.spectator).map(([k,n])=>(this.v.ions[k]||0)/n))*p.salt[1]/1000;
 this.cake={n:n*(1-passFrac)-washLoss,passFrac,washLoss,saltG,waterG:.35+.15*r()};this.filtered=true;};
ppt.mass=function(){const p=PAIRS[this.pair],d=D.precipitates[p.ppt],c=this.cake;if(!c)return 0;let solid=c.n*d.M/1000;
 // Cu(OH)₂ dehydrates toward CuO in the oven (real chemistry; rate est.).
 if(this.pair==='cuoh2'&&this.oven>=100){const f=1-Math.exp(-this.dryMin/25);solid=c.n*(d.M*(1-f)+79.55*f)/1000;}
 return solid+c.saltG+c.waterG*Math.exp(-this.dryMin/(this.oven>=110?8:20));};
ppt.ui=function(root){const P=this,p=PAIRS[P.pair],d=D.precipitates[p.ppt],required=P.required(),pr=E.precipitates.find(x=>x.id===p.ppt);
 const opt=(list,cur,fn,keep)=>el('select',{disabled:P.mixed&&!keep,onchange:e=>{fn(e.target.value);if(!keep)P.reset();rebuild();}},list.map(([v,l])=>el('option',{value:v,selected:String(cur)===String(v)},l)));
 const na=P.ca*P.va,nb=P.cb*P.vb,st=pr.ions,keys=Object.keys(st),aIon=Object.keys(E.catalogue.find(c=>c.id===p.a).ions).find(k=>k in st),bIon=keys.find(k=>k!==aIon);
 const extA=na*E.catalogue.find(c=>c.id===p.a).ions[aIon]/st[aIon],extB=nb*E.catalogue.find(c=>c.id===p.b).ions[bIon]/st[bIon],theo=Math.min(extA,extB);
 const th=S.withEntropy(S.thermo.precipitate(p.ppt,pr.ksp)),kspT=S.kspAt(pr.ksp,d.dSolH,P.T);
 const steps=[[L('Đủ đồ bảo hộ','Protection on'),()=>ppeOk(required)],[L('Trộn hai dung dịch','Mix the solutions'),()=>P.mixed],[L('Chờ kết tủa lắng','Let the precipitate settle'),()=>P.settle.length&&P.settle[P.settle.length-1][1]<.05],[L('Lọc và rửa kết tủa','Filter and wash'),()=>P.filtered],[L('Sấy đến khối lượng không đổi (2 lần cân lệch < 0,3 mg)','Dry to constant mass (two weighings within 0.3 mg)'),()=>P.weighings.length>=2&&Math.abs(P.weighings.at(-1).m-P.weighings.at(-2).m)<.0003]];
 put(root,
  el('div',{class:'ql-row'},el('label',{},L('Cặp ','Pair '),opt([['agcl','AgNO₃ + NaCl'],['baso4','BaCl₂ + Na₂SO₄'],['cuoh2','CuSO₄ + NaOH']],P.pair,v=>P.pair=v)),
   el('label',{},'C₁ ',opt([[.05,'0,05 M'],[.1,'0,10 M'],[.2,'0,20 M']],P.ca,v=>P.ca=+v)),el('label',{},'V₁ ',opt([[10,'10 mL'],[25,'25 mL'],[50,'50 mL']],P.va,v=>P.va=+v)),
   el('label',{},'C₂ ',opt([[.05,'0,05 M'],[.1,'0,10 M'],[.2,'0,20 M']],P.cb,v=>P.cb=+v)),el('label',{},'V₂ ',opt([[10,'10 mL'],[20,'20 mL'],[30,'30 mL'],[50,'50 mL']],P.vb,v=>P.vb=+v)),
   el('label',{},'T ',opt([[10,'10 °C'],[25,'25 °C'],[60,'60 °C']],P.T,v=>P.T=+v)),
   el('label',{},L('Giấy lọc ','Filter paper '),opt([['false',L('thường','standard')],['true',L('mịn (định lượng)','fine (quantitative)')]],String(P.fine),v=>P.fine=v==='true',true)),
   el('label',{},L('Nước rửa ','Wash water '),opt([[0,L('không rửa','no wash')],[10,'10 mL'],[20,'20 mL'],[50,'50 mL']],P.wash,v=>P.wash=+v,true)),
   el('label',{},L('Tủ sấy ','Oven '),opt([[80,'80 °C'],[110,'110 °C']],P.oven,v=>P.oven=+v,true))),
  el('div',{class:'ql-row'},
   el('button',{class:'primary',disabled:P.mixed,onclick:()=>{if(!safetyGate('ppt',required))return;P.mix();note('ppt',L('Trộn ','Mixed ')+P.va+' mL + '+P.vb+' mL ở '+P.T+' °C → '+fmt(P.v.solid[p.ppt]||0,4)+' mmol '+d.name);rebuild();}},L('Trộn','Mix')),
   el('button',{disabled:!P.mixed||P.filtered,onclick:()=>{P.filter();note('ppt',L('Lọc, rửa ','Filtered, washed with ')+P.wash+' mL');rebuild();}},L('Lọc & rửa','Filter & wash')),
   el('button',{disabled:!P.filtered,onclick:()=>{P.dryMin+=10;rebuild();}},L('Sấy thêm 10 phút','Dry 10 more min')),
   el('button',{disabled:!P.filtered,onclick:()=>{const m=S.measure('balance',P.mass(),r);P.weighings.push({min:P.dryMin,m:m.value});note('ppt',L('Cân sau ','Weighed after ')+P.dryMin+L(' phút sấy: ',' min drying: ')+m.text);rebuild();}},L('Cân (cân phân tích)','Weigh (analytical)'))),
  el('div',{class:'ql-grid'},
   el('div',{},el('canvas',{class:'ql-chart',id:'qlChart'}),legend([['#7ad7ff',P.filtered?L('Khối lượng cân (g) theo thời gian sấy','Weighed mass (g) vs drying time'):L('Ranh giới lắng (cm) – định luật Stokes','Settling front (cm) – Stokes law')],['#ff7ab8',L('Khối lượng lý thuyết','Theoretical mass')]])),
   el('div',{class:'ql-why'},el('p',{},el('b',{},p.eq)),
    el('p',{},'Ksp(25 °C) = '+pr.ksp.toExponential(1)+(d.dSolH!=null&&P.T!==25?' · Ksp('+P.T+' °C) = '+kspT.toExponential(2)+' (van \'t Hoff, ΔH hòa tan = '+d.dSolH+' kJ/mol)':d.dSolH!=null?'':' · '+L('chưa có ΔH hòa tan để hiệu chỉnh nhiệt độ','no dissolution ΔH for temperature correction'))),
    el('p',{},'ΔH°(kết tủa) = '+fmt(th.dH,1)+' kJ/mol'+(d.dSolH==null?' ('+L('ước lượng','estimate')+')':'')+' · ΔG° = RT ln Ksp = '+fmt(th.dG,1)+' kJ/mol'),
    el('p',{},L('Chất hết trước: ','Limiting reagent: ')+(extA<extB?E.catalogue.find(c=>c.id===p.a).formula:extB<extA?E.catalogue.find(c=>c.id===p.b).formula:L('vừa đủ','exact'))+' · n '+L('lý thuyết','theory')+' = '+fmt(theo,4)+' mmol → m = '+fmt(theo*d.M/1000,4)+' g'),
    P.mixed?el('p',{},L('Engine (Ksp): ','Engine (Ksp): ')+fmt(P.v.solid[p.ppt]||0,4)+' mmol '+L('kết tủa; ion còn tan: ','precipitated; still dissolved: ')+keys.map(k=>E.species[k].formula+' '+((P.v.ions[k]||0)/P.v.vol).toExponential(2)+' M').join(', ')):null,
    el('p',{},L('Tốc độ lắng Stokes v = 2(ρₚ−ρ)gr²/9η = ','Stokes settling v = 2(ρₚ−ρ)gr²/9η = ')+(S.stokesVelocity(p.ppt,P.T)*1000).toFixed(4)+' mm/s (r ≈ '+d.radiusUm+' µm, '+L('ước lượng','estimate')+')'),
    d.photo?el('p',{class:'ql-muted'},d.photo):null)),
  P.weighings.length?el('div',{class:'ql-result'},el('h4',{},L('Kết quả','Result')),(()=>{const m=P.weighings.at(-1).m,th=theo*d.M/1000;return el('p',{},L('Khối lượng cuối: ','Final mass: ')+m.toFixed(4)+' g · '+L('lý thuyết ','theory ')+th.toFixed(4)+' g · '+L('hiệu suất ','yield ')+fmt(m/th*100,1)+' %');})(),
   P.cake?el('p',{class:'ql-muted'},L('Nguồn sai số: lọt qua giấy ','Error sources: through paper ')+fmt(P.cake.passFrac*100,1)+' %, '+L('tan khi rửa ','dissolved in wash ')+(P.cake.washLoss*d.M).toFixed(3)+' mg, '+L('muối bám (không rửa đủ) ','retained salt (insufficient wash) ')+(P.cake.saltG*1000).toFixed(2)+' mg'+(P.pair==='cuoh2'&&P.oven>=100?L(', Cu(OH)₂ mất nước thành CuO khi sấy ≥ 100 °C',', Cu(OH)₂ dehydrates to CuO when dried ≥ 100 °C'):'')):null):null,
  stepsBox(steps),
  el('details',{class:'ql-model'},el('summary',{},L('Mô hình gần đúng','Model approximations')),el('p',{},L('Lượng kết tủa do engine tính theo Ksp (nồng độ, không hoạt độ). Ksp(T) theo van \'t Hoff với ΔH hòa tan từ ΔfH° (CRC). Kích thước hạt, tỉ lệ lọt giấy lọc, nước giữ lại và tốc độ sấy là ƯỚC LƯỢNG. Bỏ qua kết tủa kèm (cộng kết), quá bão hòa, già hóa kết tủa.','Precipitate amount from the engine via Ksp (concentrations, no activities). Ksp(T) by van \'t Hoff with dissolution ΔH from ΔfH° (CRC). Particle size, paper loss, retained water and drying rate are ESTIMATES. Co-precipitation, supersaturation and digestion are omitted.'))),
  el('h4',{},L('Nhãn GHS & chất thải','GHS labels & waste')),ghsBlock(P.chems()),ppeLine(required));
 P.theoMass=theo*d.M/1000;
};
ppt.render=function(){const P=this,cv=document.getElementById('qlChart');if(!cv)return;
 if(P.filtered)chart(cv,{x0:0,x1:Math.max(30,P.dryMin+10),xLabel:L('sấy (phút)','drying (min)'),yLabel:'m (g)',series:[{pts:[[0,P.theoMass],[Math.max(30,P.dryMin+10),P.theoMass]],color:'#ff7ab8',dash:[5,4],width:1.5},{pts:P.weighings.map(w=>[w.min,w.m]),color:'#7ad7ff',dots:true}]});
 else chart(cv,{x0:0,x1:Math.max(60,P.t),y0:0,y1:Math.ceil(P.height()+.2),xLabel:'t (s)',yLabel:'h (cm)',series:[{pts:P.settle,color:'#7ad7ff'}]});};

/* ====================================================================
 * 4. CALORIMETRY (+ concentrated H2SO4 dilution safety demo)
 * ==================================================================== */
const PROC={
 hclNaoh:{label:'HCl 1,0 M + NaOH 1,0 M (50 + 50 mL)',kind:'mix',n:.05,dH:()=>S.thermo.neutralStrong().dH,mass:100,ghs:[['HCl',1],['NaOH',1]],eq:'H⁺ + OH⁻ → H₂O'},
 acNaoh:{label:'CH₃COOH 1,0 M + NaOH 1,0 M (50 + 50 mL)',kind:'mix',n:.05,dH:()=>S.thermo.neutralAcetic().dH,mass:100,ghs:[['CH3COOH',1],['NaOH',1]],eq:'CH₃COOH + OH⁻ → CH₃COO⁻ + H₂O'},
 nh4no3:{label:'NH₄NO₃ 5,00 g + 50 mL nước',kind:'solid',salt:'NH4NO3',g:5,mass:55,ghs:[['NH4NO3']],eq:'NH₄NO₃(s) → NH₄⁺ + NO₃⁻'},
 naoh:{label:'NaOH rắn 2,00 g + 50 mL nước',kind:'solid',salt:'NaOH',g:2,mass:52,ghs:[['NaOH']],eq:'NaOH(s) → Na⁺ + OH⁻'},
 cacl2:{label:'CaCl₂ khan 2,00 g + 50 mL nước',kind:'solid',salt:'CaCl2',g:2,mass:52,ghs:[['CaCl2']],eq:'CaCl₂(s) → Ca²⁺ + 2Cl⁻'},
 nh4cl:{label:'NH₄Cl 3,00 g + 50 mL nước',kind:'solid',salt:'NH4Cl',g:3,mass:53,ghs:[['NH4Cl']],eq:'NH₄Cl(s) → NH₄⁺ + Cl⁻'},
 kno3:{label:'KNO₃ 3,00 g + 50 mL nước',kind:'solid',salt:'KNO3',g:3,mass:53,ghs:[['KNO3']],eq:'KNO₃(s) → K⁺ + NO₃⁻'},
 mg:{label:'Mg bột 0,20 g + HCl 1,0 M 50 mL',kind:'metal',mass:50,ghs:[['HCl',1],['Mg'],['H2']],eq:'Mg + 2H⁺ → Mg²⁺ + H₂↑'}};
const CUPS={foam:{label:['Cốc xốp 2 lớp có nắp','Double foam cup with lid'],Ccal:10,h:.0006},glass:{label:['Cốc thủy tinh hở','Open glass beaker'],Ccal:60,h:.004}};
const cal={id:'cal',title:['Nhiệt lượng kế','Calorimetry']};
cal.reset=function(){Object.assign(this,{proc:this.proc||'hclNaoh',cup:this.cup||'foam',stir:this.stir??true,Tamb:22,useCcal:this.useCcal??true,t:0,T:22,added:false,tAdd:null,followed:false,progress:0,mgLeft:0,series:[],thermoBias:S.gauss(r)*.1,analysis:null,dil:null,running:false});};
cal.chems=function(){return PROC[this.proc].ghs.map(([k,c])=>S.ghs(k,c));};
cal.required=function(){return S.ppeFor(this.chems());};
cal.nMol=function(){const p=PROC[this.proc];return p.kind==='mix'?p.n:p.kind==='solid'?p.g/D.solids[p.salt].M:.2/D.metals.Mg.M;};
cal.dH=function(){const p=PROC[this.proc];return p.kind==='mix'?p.dH():p.kind==='solid'?D.dSolH[p.salt]:S.thermo.metalAcid('Mg').dH;};
cal.step=function(dt){if(!this.running)return;this.t+=dt;const p=PROC[this.proc],cup=CUPS[this.cup];let heat=0;
 if(this.added){if(p.kind==='metal'){const mm=D.metals.Mg.M,h=Math.max(0,.05-2*(this.nMol()-this.mgLeft/mm))/.05/* 0.05 mol HCl in 0.05 L */;const rate=S.metalAcidRate('Mg',{massG:this.mgLeft,mass0G:.2,form:'powder',h,tC:this.T})/1000;const dn=Math.min(rate*dt,this.mgLeft/mm);this.mgLeft-=dn*mm;heat=-this.dH()*1000*dn;}
  else{const tau=p.kind==='mix'?(this.stir?2:12):(this.stir?10:60),dp=(1-this.progress)*(1-Math.exp(-dt/tau));this.progress+=dp;heat=-this.dH()*1000*this.nMol()*dp;}}
 const st={T:this.T,Tamb:this.Tamb,massG:p.mass,cp:4.18,Ccal:cup.Ccal,h:cup.h};S.calorimeterStep(st,dt,heat);this.T=st.T;
 if(!this.series.length||this.t-this.series[this.series.length-1][0]>=2){const m=S.measure('thermometer',this.T,r,{bias:this.thermoBias});this.series.push([+this.t.toFixed(0),m.value]);}
 if(!this.added&&this.t>=60)this.add();
 // Controls depend on these milestones, so the panel is rebuilt when they are crossed.
 if(this.tAdd!=null&&!this.followed&&this.t>this.tAdd+300){this.followed=true;rebuild();}
 if(this.t>=600){this.running=false;rebuild();}};
cal.add=function(){this.added=true;this.tAdd=this.t;if(PROC[this.proc].kind==='metal')this.mgLeft=.2;note('cal',L('Thêm chất ở t = ','Added at t = ')+this.t.toFixed(0)+' s');rebuild();};
cal.analyse=function(){const s=this.series,tA=this.tAdd;if(!s.length||tA==null)return null;const base=s.filter(([t])=>t<tA),T0=base.reduce((a,p)=>a+p[1],0)/Math.max(1,base.length);
 const after=s.filter(([t])=>t>tA),peak=after.reduce((b,p)=>Math.abs(p[1]-T0)>Math.abs(b[1]-T0)?p:b,after[0]);if(!peak)return null;
 const fit=S.extrapolateDeltaT(s,tA,peak[0]+60);if(!fit)return null;const dT=fit.Tmix-T0,p=PROC[this.proc],C=p.mass*4.18+(this.useCcal?CUPS[this.cup].Ccal:0),q=-C*dT,dHexp=q/this.nMol()/1000;
 return{T0,Tmix:fit.Tmix,dT,q,dHexp,lit:this.dH(),err:(dHexp-this.dH())/Math.abs(this.dH())*100,peak,slope:fit.slope};};
cal.ui=function(root){const c=this,p=PROC[c.proc],required=c.required();
 const opt=(list,cur,fn)=>el('select',{disabled:c.running,onchange:e=>{fn(e.target.value);c.reset();rebuild();}},list.map(([v,l])=>el('option',{value:v,selected:String(cur)===String(v)},l)));
 const steps=[[L('Đủ đồ bảo hộ','Protection on'),()=>ppeOk(required)],[L('Ghi nhiệt độ nền 60 s','Record a 60 s baseline'),()=>c.t>=60],[L('Theo dõi tới khi nguội đều (≥ 4 phút sau đỉnh)','Follow cooling for ≥ 4 min after the peak'),()=>c.tAdd!=null&&c.t>c.tAdd+300],[L('Ngoại suy đường nguội về thời điểm trộn → ΔT','Extrapolate the cooling line back to mixing → ΔT'),()=>!!c.analysis]];
 put(root,
  el('div',{class:'ql-row'},el('label',{},L('Quá trình ','Process '),opt(Object.entries(PROC).map(([k,v])=>[k,v.label]),c.proc,v=>c.proc=v)),
   el('label',{},L('Bình ','Vessel '),opt(Object.entries(CUPS).map(([k,v])=>[k,L(...v.label)]),c.cup,v=>c.cup=v)),
   el('label',{},el('input',{type:'checkbox',checked:c.stir,disabled:c.running,onchange:e=>c.stir=e.target.checked}),L(' Khuấy',' Stir')),
   el('label',{},el('input',{type:'checkbox',checked:c.useCcal,onchange:e=>{c.useCcal=e.target.checked;if(c.analysis){c.analysis=c.analyse();rebuild();}}}),L(' Tính nhiệt dung bình (C = ',' Include vessel heat capacity (C = ')+CUPS[c.cup].Ccal+' J/K)')),
  el('div',{class:'ql-row'},el('button',{class:'primary',disabled:c.running,onclick:()=>{if(!safetyGate('cal',required))return;c.reset();c.running=true;note('cal',L('Bắt đầu đo: ','Started: ')+p.label);rebuild();}},L('Bắt đầu (nền 60 s → tự thêm chất)','Start (60 s baseline → auto add)')),
   el('button',{disabled:!c.tAdd,onclick:()=>{c.analysis=c.analyse();if(c.analysis)note('cal','ΔT = '+fmt(c.analysis.dT,2)+' °C → ΔH = '+fmt(c.analysis.dHexp,1)+' kJ/mol');rebuild();}},L('Phân tích ΔT','Analyse ΔT'))),
  el('div',{class:'ql-grid'},
   el('div',{},el('div',{class:'ql-readouts'},el('div',{},el('small',{},L('Nhiệt kế (±0,1 °C)','Thermometer (±0.1 °C)')),el('strong',{id:'qlCalT'})),el('div',{},el('small',{},'t'),el('strong',{id:'qlCalt'}))),
    el('canvas',{class:'ql-chart',id:'qlChart'}),legend([['#ff8a65',L('Nhiệt độ đọc','Temperature reading')],['#7ad7ff',L('Đường ngoại suy','Extrapolation')]])),
   el('div',{class:'ql-why'},el('p',{},el('b',{},p.eq)),
    el('p',{},'ΔH° (lit.) = '+fmt(c.dH(),2)+' kJ/mol · n = '+fmt(c.nMol()*1000,2)+' mmol'),
    el('p',{},L('q = −(m·c + C_bình)·ΔT ;  ΔH = q / n. ','q = −(m·c + C_vessel)·ΔT ;  ΔH = q / n. ')+L('ΔT lý tưởng (không mất nhiệt): ','Ideal ΔT (no heat loss): ')+fmt(-c.dH()*1000*c.nMol()/(p.mass*4.18+CUPS[c.cup].Ccal),2)+' °C'),
    el('p',{},L('Bình mất nhiệt theo định luật Newton (dT/dt = −h(T − T môi trường)); vì vậy nhiệt độ đỉnh luôn thấp hơn lý tưởng và phải ngoại suy.','The vessel loses heat by Newton cooling (dT/dt = −h(T − T_room)), so the peak is always below the ideal value and must be extrapolated.')))),
  c.analysis?el('div',{class:'ql-result'},el('h4',{},L('Kết quả','Result')),el('p',{},'T₀ = '+fmt(c.analysis.T0,2)+' °C · T(ngoại suy) = '+fmt(c.analysis.Tmix,2)+' °C · ΔT = '+fmt(c.analysis.dT,2)+' °C'),
   el('p',{},'ΔH(đo) = '+fmt(c.analysis.dHexp,1)+' kJ/mol · '+L('tài liệu ','literature ')+fmt(c.analysis.lit,1)+' kJ/mol · '+L('sai lệch ','error ')+fmt(c.analysis.err,1)+' %'),
   el('p',{class:'ql-muted'},L('Sai số hệ thống của nhiệt kế (±0,1 °C) tự triệt tiêu khi lấy hiệu ΔT.','The thermometer’s offset (±0.1 °C) cancels in the difference ΔT.'))):null,
  stepsBox(steps),
  el('div',{class:'ql-danger'},el('h4',{},L('⚠ An toàn: pha loãng H₂SO₄ đặc','⚠ Safety: diluting concentrated H₂SO₄')),
   el('div',{class:'ql-row'},el('button',{onclick:()=>{c.dil=cal.dilution('waterIntoAcid');note('cal',c.dil.text);rebuild();}},L('Rót 1 mL nước vào 10 mL axit 98 %','Pour 1 mL water into 10 mL 98 % acid')),
    el('button',{onclick:()=>{c.dil=cal.dilution('acidIntoWater');note('cal',c.dil.text);rebuild();}},L('Rót 1 mL axit 98 % vào 100 mL nước','Pour 1 mL 98 % acid into 100 mL water'))),
   c.dil?el('p',{class:c.dil.bad?'ql-warn':''},c.dil.text):null,ghsBlock([S.ghs('H2SO4',18)])),
  el('details',{class:'ql-model'},el('summary',{},L('Mô hình gần đúng','Model approximations')),el('p',{},L('ΔH hòa tan ở độ pha loãng vô hạn (CRC); ở nồng độ thực tế lệch vài %. Nhiệt dung dung dịch lấy bằng nước 4,18 J/(g·K), khối lượng riêng 1 g/mL. Hệ số mất nhiệt h và nhiệt dung bình là ƯỚC LƯỢNG. Nhiệt pha loãng H₂SO₄ theo bảng NBS Circular 500; nhiệt dung axit đặc 1,42 J/(g·K) ước lượng; nhiệt độ vùng cục bộ chỉ minh họa xu hướng.','Dissolution ΔH at infinite dilution (CRC); real concentrations differ by a few %. Solution heat capacity = water 4.18 J/(g·K), density 1 g/mL. Heat-loss coefficient h and vessel heat capacity are ESTIMATES. H₂SO₄ dilution heat from NBS Circular 500; acid heat capacity 1.42 J/(g·K) estimated; local-zone temperature shows the trend only.'))),
  el('h4',{},L('Nhãn GHS & chất thải','GHS labels & waste')),ghsBlock(c.chems()),ppeLine(required));
};
cal.dilution=function(order){const sd=D.sulfuricDilution.conc,mol=V=>V*sd.density*sd.wtPct/100/sd.M,water=V=>V/18.015;
 if(order==='waterIntoAcid'){const whole=S.sulfuricMixTemp(mol(10),water(1),22),local=S.sulfuricMixTemp(mol(.05),water(.05),22);
  return{bad:true,text:L('Nước vào axit: cả bình nóng lên ≈ ','Water into acid: the whole flask warms to ≈ ')+whole.toFixed(0)+L(' °C; vùng giọt nước rơi đạt ≈ ',' °C; the drop zone reaches ≈ ')+Math.min(local,300).toFixed(0)+L(' °C → nước sôi tức thì trên mặt axit, hơi nước bắn axit đặc ra ngoài. KHÔNG BAO GIỜ làm vậy.',' °C → the water boils instantly on the acid surface and spatters concentrated acid. NEVER do this.')};}
 const whole=S.sulfuricMixTemp(mol(1),water(100),22);return{bad:false,text:L('Axit vào nước: nhiệt được 100 g nước hấp thụ, nhiệt độ chỉ tăng tới ≈ ','Acid into water: 100 g of water absorbs the heat; temperature rises only to ≈ ')+whole.toFixed(1)+L(' °C. Rót từ từ, khuấy đều — đây là cách đúng.',' °C. Pour slowly while stirring — this is the correct way.')};};
cal.render=function(){const c=this,e=id=>document.getElementById(id);if(!e('qlCalT'))return;e('qlCalT').textContent=c.series.length?c.series.at(-1)[1].toFixed(1)+' °C':'—';e('qlCalt').textContent=c.t.toFixed(0)+' s';
 const ser=[{pts:c.series,color:'#ff8a65',dots:false}];if(c.analysis)ser.push({pts:[[c.tAdd,c.analysis.Tmix],[c.series.at(-1)[0],c.analysis.Tmix+c.analysis.slope*(c.series.at(-1)[0]-c.tAdd)]],color:'#7ad7ff',dash:[5,4]});
 const ys=c.series.map(p=>p[1]);chart(e('qlChart'),{x0:0,x1:Math.max(600,c.t),y0:Math.floor(Math.min(c.Tamb-1,...ys)),y1:Math.ceil(Math.max(c.Tamb+1,...ys,c.analysis?.Tmix??0)),xLabel:'t (s)',yLabel:'T (°C)',series:ser,marks:c.tAdd!=null?[{x:c.tAdd,label:L('trộn','mix'),color:'#ffcf5a'}]:[]});};

/* ====================================================================
 * 5. FLAME TEST
 * ==================================================================== */
const flame={id:'flame',title:['Thử màu ngọn lửa','Flame test']};
flame.reset=function(){Object.assign(this,{el:this.el||'Na',cobalt:false,cleaned:this.cleaned??false,t:0,lit:false});};
flame.saltKey=function(){return{Li:'LiCl',Na:'NaCl',K:'KCl',Ca:'CaCl2',Sr:'SrCl2',Ba:'BaCl2',Cu:'CuCl2'}[this.el];};
flame.chems=function(){return[S.ghs(this.saltKey()),S.ghs('HCl',6)];};
flame.required=function(){return[...new Set([...S.ppeFor(this.chems()),'hood'])];};
flame.step=function(dt){this.t+=dt;};
flame.ui=function(root){const f=this,d=D.flames[f.el],required=f.required(),main=d.lines.reduce((a,b)=>b[1]>a[1]?b:a);
 const steps=[[L('Đủ đồ bảo hộ, làm trong tủ hút','Protection on, work in the fume hood'),()=>ppeOk(required)],[L('Làm sạch dây Ni-Cr: nhúng HCl 6 M, hơ lửa đến khi lửa không màu','Clean the Ni-Cr wire: dip in 6 M HCl, flame until colourless'),()=>f.cleaned],[L('Nhúng dây vào muối, đưa vào vùng lửa nóng','Dip the wire in the salt, place it in the hot zone'),()=>f.lit],[L('Quan sát qua kính coban (với K)','View through cobalt glass (for K)'),()=>f.cobalt||f.el!=='K']];
 put(root,
  el('div',{class:'ql-row'},el('label',{},L('Muối ','Salt '),el('select',{onchange:e=>{f.el=e.target.value;f.lit=false;f.cleaned=false;rebuild();}},Object.entries(D.flames).map(([k,v])=>el('option',{value:k,selected:f.el===k},v.salt)))),
   el('button',{onclick:()=>{if(!safetyGate('flame',required))return;f.cleaned=true;note('flame',L('Làm sạch dây bằng HCl 6 M.','Wire cleaned with 6 M HCl.'));rebuild();}},L('Làm sạch dây','Clean wire')),
   el('button',{class:'primary',onclick:()=>{if(!safetyGate('flame',required))return;f.lit=true;note('flame',d.salt+': '+d.colour+(f.cleaned||f.el==='Na'?'':L(' (dây bẩn — lẫn vàng Na)',' (dirty wire — Na yellow present)')));rebuild();}},L('Đưa vào lửa','Into the flame')),
   el('label',{},el('input',{type:'checkbox',checked:f.cobalt,onchange:e=>{f.cobalt=e.target.checked;rebuild();}}),L(' Kính coban xanh',' Cobalt-blue glass'))),
  el('div',{class:'ql-grid'},
   el('div',{},el('canvas',{class:'ql-flame',id:'qlFlame'}),el('p',{class:'ql-muted'},L('Màu tính từ phổ phát xạ qua hàm màu CIE 1931 → sRGB.','Colour computed from the emission spectrum via CIE 1931 → sRGB.'))),
   el('div',{},el('h4',{},L('Kính quang phổ','Spectroscope')),el('canvas',{class:'ql-spectrum',id:'qlSpec'}),
    el('div',{class:'ql-why'},el('p',{},el('b',{},d.salt+' → '+d.colour)),
     el('p',{},L('Vạch mạnh nhất λ = ','Strongest line λ = ')+main[0]+' nm → ΔE = hc/λ = '+fmt(1239.84/main[0],3)+' eV = '+fmt(119627/main[0],0)+' kJ/mol'),
     el('p',{},L('Nhiệt lửa kích thích electron lên mức năng lượng cao; khi trở về mức thấp, nguyên tử/phân tử phát ánh sáng có bước sóng đặc trưng. Ca, Sr, Ba, Cu chủ yếu phát dải phân tử (MOH, MCl) nên màu khác vạch nguyên tử.','Flame heat excites electrons; on returning to lower levels the atom/molecule emits characteristic wavelengths. Ca, Sr, Ba, Cu mostly emit molecular bands (MOH, MCl), so their colours differ from the atomic lines.')),
     f.el==='K'?el('p',{},L('Vết Na (rất phổ biến) lấn át màu tím của K; kính coban hấp thụ vàng 589 nm nên chỉ còn thấy tím hoa cà.','Trace Na (very common) masks K’s lilac; cobalt glass absorbs the 589 nm yellow so only the lilac remains.')):null))),
  stepsBox(steps),
  el('details',{class:'ql-model'},el('summary',{},L('Mô hình gần đúng','Model approximations')),el('p',{},L('Bước sóng vạch nguyên tử theo NIST ASD. Cường độ tương đối, độ rộng dải phân tử và phổ hấp thụ kính coban là ƯỚC LƯỢNG. Màu nền xanh của lửa Bunsen và phát xạ nhiệt của dây không tính. sRGB không hiển thị được màu đơn sắc bão hòa (vạch Na hiện cam hơn mắt thấy).','Atomic line wavelengths from NIST ASD. Relative intensities, molecular band widths and cobalt-glass absorption are ESTIMATES. The Bunsen flame’s own blue and wire glow are omitted. sRGB cannot show saturated spectral colours (Na looks more orange than to the eye).'))),
  el('h4',{},L('Nhãn GHS & chất thải','GHS labels & waste')),ghsBlock(f.chems()),ppeLine(required));
};
flame.render=function(){const f=this,cv=document.getElementById('qlFlame');if(!cv)return;const dpr=window.devicePixelRatio||1,w=cv.clientWidth||200,h=cv.clientHeight||220;if(cv.width!==Math.round(w*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);}
 const c=cv.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);const na=f.cleaned||f.el==='Na'?0:.3,col=f.lit?S.flameColor(f.el,{cobalt:f.cobalt,naTrace:na}):(f.cobalt?'#0b0f3a':'#2a5bff');
 const cx=w/2,base=h-20;for(let i=0;i<3;i++){const k=1-i*.28,flick=Math.sin(f.t*9+i)*4;const g=c.createRadialGradient(cx,base-60*k,4,cx,base-50*k,70*k);g.addColorStop(0,i===2&&!f.lit?'#9fc1ff':col);g.addColorStop(1,'transparent');c.fillStyle=g;c.beginPath();c.moveTo(cx-34*k,base);c.quadraticCurveTo(cx-30*k,base-90*k,cx+flick,base-150*k);c.quadraticCurveTo(cx+30*k,base-90*k,cx+34*k,base);c.fill();}
 c.fillStyle='#555';c.fillRect(cx-14,base,28,20);
 const sp=document.getElementById('qlSpec');const sw=sp.clientWidth||400,sh=sp.clientHeight||90;if(sp.width!==Math.round(sw*dpr)){sp.width=Math.round(sw*dpr);sp.height=Math.round(sh*dpr);}
 const s=sp.getContext('2d');s.setTransform(dpr,0,0,dpr,0,0);s.fillStyle='#000';s.fillRect(0,0,sw,sh);if(!f.lit)return;
 const spec=S.emissionSpectrum(f.el,{cobalt:f.cobalt,naTrace:na});let mx=0;for(let l=380;l<=780;l+=1)mx=Math.max(mx,spec(l));
 for(let l=380;l<=780;l+=1){const x=(l-380)/400*sw,i=spec(l)/mx;if(i<.01)continue;s.globalAlpha=Math.min(1,i*1.4);s.fillStyle=spectral(l);s.fillRect(x,0,Math.max(1,sw/400+.5),sh-16);}
 s.globalAlpha=1;s.fillStyle='#bbb';s.font='10px system-ui,sans-serif';for(const l of[400,500,600,700])s.fillText(l+' nm',(l-380)/400*sw-12,sh-3);};
const spectralCache={};function spectral(l){if(spectralCache[l])return spectralCache[l];const[x,y,z]=S.cmf(l),rgb=[3.2406*x-1.5372*y-.4986*z,-.9689*x+1.8758*y+.0415*z,.0557*x-.2040*y+1.0570*z].map(u=>Math.max(0,u)),m=Math.max(...rgb,1e-9);return spectralCache[l]='rgb('+rgb.map(u=>Math.round(255*(u/m)**(1/2.2))).join(',')+')';}

const sel=(list,cur,fn,disabled=false)=>el('select',{disabled,onchange:e=>fn(e.target.value)},list.map(([v,l])=>el('option',{value:v,selected:String(cur)===String(v)},l)));
const modelBox=(vi,en)=>el('details',{class:'ql-model'},el('summary',{},L('Mô hình gần đúng','Model approximations')),el('p',{},L(vi,en)));
const ghsSection=(list,required)=>[el('h4',{},L('Nhãn GHS, SDS & chất thải','GHS, SDS & waste')),ghsBlock(list),ppeLine(required)];

/* ====================================================================
 * 6. ELECTROCHEMISTRY: galvanic cell (Nernst) and electrolysis (Faraday)
 * ==================================================================== */
const SALT={Zn:'ZnSO4',Cu:'CuSO4',Ag:'AgNO3',Mg:'Mg',Fe:'Fe'};
const elec={id:'elec',title:['Điện hóa','Electrochemistry']};
elec.reset=function(){Object.assign(this,{mode:this.mode||'galvanic',anode:this.anode||'Zn',cathode:this.cathode||'Cu',cAn:this.cAn??1,cCat:this.cCat??1,V:50,bridge:this.bridge??true,load:this.load??1e7,
 electrolyte:this.electrolyte||'CuSO4',electrodes:this.electrodes||'Cu',volt:this.volt??3,t:0,q:0,nAn:0,nCat:0,series:[],records:[],H:0,O2:0,H2:0});};
elec.chems=function(){return this.mode==='galvanic'?[S.ghs(SALT[this.anode]),S.ghs(SALT[this.cathode])]:[S.ghs(this.electrolyte==='CuSO4'?'CuSO4':'Na2SO4'),this.electrolyte==='Na2SO4'?S.ghs('H2'):null];}; // H₂ only forms from water reduction
elec.required=function(){return S.ppeFor(this.chems());};
elec.state=function(){const D_=D.electro;
 if(this.mode==='galvanic'){const cA=this.cAn+this.nAn/this.V,cC=Math.max(1e-9,this.cCat-this.nCat/this.V),E_=S.cellEMF(this.cathode,cC,this.anode,cA),I=this.bridge&&E_>0?E_/(this.load+D_.rInternal):0;return{E:this.bridge?E_*this.load/(this.load+D_.rInternal):0,emf:E_,I,cA,cC};}
 const cu=Math.max(0,(this.electrolyte==='CuSO4'?.5:0)-this.nCat/this.V),pH=this.electrolyte==='CuSO4'?S.solvePH({metals:{Cu:cu},bisulfate:.5,cations:this.electrodes==='Cu'?0:0,strongI:0}).pH:7;
 const inertCu=this.electrolyte==='CuSO4'&&this.electrodes==='C';
 // Decomposition voltage = E(anode) − E(cathode) + overpotentials (est). Cu electrodes in CuSO4 only move copper.
 let Edec=this.electrolyte==='CuSO4'?(this.electrodes==='Cu'?.05:(D_.waterDecomp-.0592*pH+D_.overpotentialO2)-S.electrodePotential('Cu',Math.max(cu,1e-6),2)):D_.waterDecomp+D_.overpotentialO2+D_.overpotentialH2;
 if(inertCu&&cu<1e-4)Edec=D_.waterDecomp+D_.overpotentialO2+D_.overpotentialH2; // Cu²⁺ exhausted → water reduction at the cathode
 const I=Math.max(0,(this.volt-Edec)/D_.cellR);return{E:this.volt,Edec,I,cu,pH};};
elec.step=function(dt){this.t+=dt;const s=this.state(),ne=s.I*dt/D.constants.F*1000;this.q+=s.I*dt; // mmol electrons
 if(this.mode==='galvanic'){this.nAn+=ne/D.electro.n[this.anode];this.nCat+=Math.min(ne/D.electro.n[this.cathode],this.cCat*this.V-this.nCat);}
 else if(this.electrolyte==='CuSO4'&&(this.electrodes==='Cu'||s.cu>1e-4)){this.nCat+=ne/2;if(this.electrodes==='C')this.O2+=ne/4;}else{this.H2+=ne/2;this.O2+=ne/4;}
 if(!this.series.length||this.t-this.series[this.series.length-1][0]>=1)this.series.push([+this.t.toFixed(0),+s.E.toFixed(4),+s.I.toFixed(5)]);};
elec.ui=function(root){const x=this,required=x.required(),s=x.state(),reb=f=>v=>{f(v);x.reset();rebuild();};
 const metals=[['Mg','Mg'],['Zn','Zn'],['Fe','Fe'],['Cu','Cu'],['Ag','Ag']],concs=[[.001,'0,001 M'],[.01,'0,01 M'],[.1,'0,1 M'],[1,'1,0 M']];
 put(root,el('div',{class:'ql-row'},el('label',{},L('Thí nghiệm ','Experiment '),sel([['galvanic',L('Pin Galvani','Galvanic cell')],['electrolysis',L('Điện phân','Electrolysis')]],x.mode,reb(v=>x.mode=v)))));
 if(x.mode==='galvanic'){
  put(root,el('div',{class:'ql-row'},el('label',{},L('Cực âm (anot) ','Anode (−) '),sel(metals,x.anode,reb(v=>x.anode=v))),el('label',{},'C ',sel(concs,x.cAn,reb(v=>x.cAn=+v))),
    el('label',{},L('Cực dương (catot) ','Cathode (+) '),sel(metals,x.cathode,reb(v=>x.cathode=v))),el('label',{},'C ',sel(concs,x.cCat,reb(v=>x.cCat=+v))),
    el('label',{},el('input',{type:'checkbox',checked:x.bridge,onchange:e=>{x.bridge=e.target.checked;rebuild();}}),L(' Cầu muối KNO₃',' KNO₃ salt bridge')),
    el('label',{},L('Mạch ngoài ','External circuit '),sel([[1e7,L('vôn kế (hở mạch)','voltmeter (open circuit)')],[1000,'1000 Ω'],[100,'100 Ω'],[10,'10 Ω']],x.load,v=>{x.load=+v;rebuild();}))),
   el('div',{class:'ql-row'},el('button',{class:'primary',onclick:()=>{if(!safetyGate('elec',required))return;const s=x.state(),v=S.measure('voltmeter',s.E,r),a=S.measure('ammeter',s.I,r);x.records.push({t:x.t,E:v.value,I:a.value});const ion=m=>m+(D.electro.n[m]===1?'⁺':'²⁺');note('elec',x.anode+'|'+ion(x.anode)+'('+fmt(s.cA,3)+' M)||'+ion(x.cathode)+'('+fmt(s.cC,3)+' M)|'+x.cathode+' : E = '+v.text+', I = '+a.text);rebuild();}},L('Đo E và I','Measure E and I')),
    el('button',{onclick:()=>{x.cCat/=10;x.nCat/=10;note('elec',L('Pha loãng dung dịch catot 10 lần.','Diluted the cathode solution 10×.'));rebuild();}},L('Pha loãng catot 10×','Dilute cathode 10×'))),
   el('div',{class:'ql-grid'},el('div',{},el('div',{class:'ql-readouts'},el('div',{},el('small',{},L('Vôn kế','Voltmeter')),el('strong',{id:'qlEV'})),el('div',{},el('small',{},L('Dòng','Current')),el('strong',{id:'qlEI'}))),el('canvas',{class:'ql-chart',id:'qlChart'}),legend([['#7ad7ff','E (V)'],['#ffcf5a','I×100 (A)']])),
    el('div',{class:'ql-why'},el('p',{},el('b',{},x.anode+' | '+x.anode+(D.electro.n[x.anode]===1?'⁺':'²⁺')+' ‖ '+x.cathode+(D.electro.n[x.cathode]===1?'⁺':'²⁺')+' | '+x.cathode)),
     el('p',{},'E° = '+fmt(D.E0[x.cathode]-D.E0[x.anode],4)+' V · E (Nernst) = E°(catot) − E°(anot) + (RT/nF)·ln(…) = '+fmt(s.emf,4)+' V'),
     s.emf<=0?el('p',{class:'ql-warn'},L('E < 0: phản ứng không tự xảy ra theo chiều này — đổi cực hoặc chọn kim loại hoạt động hơn làm anot.','E < 0: not spontaneous in this direction — swap the electrodes.')):el('p',{},'ΔG = −nFE = '+fmt(-Math.min(D.electro.n[x.anode],D.electro.n[x.cathode])*D.constants.F*s.emf/1000,1)+' kJ/mol'),
     el('p',{},L('Pha loãng ion ở catot làm E giảm 0,0296 V mỗi 10 lần (n = 2) — Le Chatelier trong điện hóa. Không có cầu muối: mạch hở, I = 0.','Diluting the cathode ion lowers E by 0.0296 V per decade (n = 2) — Le Chatelier in electrochemistry. Without a salt bridge the circuit is open, I = 0.')))),
   modelBox('Hoạt độ = nồng độ trong phương trình Nernst. Điện trở trong 40 Ω (cầu muối) là ƯỚC LƯỢNG; bỏ qua phân cực điện cực và thế tiếp xúc lỏng. Fe dùng cặp Fe²⁺/Fe.','Activities = concentrations in Nernst. 40 Ω internal resistance (salt bridge) is an ESTIMATE; electrode polarisation and liquid-junction potential are ignored. Fe uses Fe²⁺/Fe.'),...ghsSection(x.chems(),required));
 }else{const M=63.546,expect=S.faradayMass(x.q,1,M,2);
  put(root,el('div',{class:'ql-row'},el('label',{},L('Dung dịch ','Electrolyte '),sel([['CuSO4','CuSO₄ 0,5 M'],['Na2SO4','Na₂SO₄ 0,5 M']],x.electrolyte,reb(v=>{x.electrolyte=v;if(v==='Na2SO4')x.electrodes='C';}))),
    el('label',{},L('Điện cực ','Electrodes '),sel([['Cu',L('đồng','copper')],['C',L('than chì (trơ)','graphite (inert)')]],x.electrodes,reb(v=>x.electrodes=v),x.electrolyte==='Na2SO4')),
    el('label',{},L('Hiệu điện thế ','Applied voltage '),sel([[1,'1,0 V'],[1.5,'1,5 V'],[2,'2,0 V'],[3,'3,0 V'],[6,'6,0 V']],x.volt,v=>{x.volt=+v;rebuild();}))),
   el('div',{class:'ql-row'},el('button',{class:'primary',onclick:()=>{if(!safetyGate('elec',required))return;const m=S.measure('balance',x.nCat*M/1000,r);x.records.push({t:x.t,m:m.value,q:x.q});note('elec','t = '+x.t.toFixed(0)+' s, Q = '+x.q.toFixed(1)+' C, Δm(catot) = '+m.text+' · V(H₂) = '+S.gasVolume(x.H2/1000).toFixed(1)+' mL, V(O₂) = '+S.gasVolume(x.O2/1000).toFixed(1)+' mL');rebuild();}},L('Cân catot & đọc thể tích khí','Weigh cathode & read gas volumes'))),
   el('div',{class:'ql-grid'},el('div',{},el('div',{class:'ql-readouts'},el('div',{},el('small',{},L('Ampe kế','Ammeter')),el('strong',{id:'qlEI'})),el('div',{},el('small',{},'Q'),el('strong',{id:'qlEQ'})),el('div',{},el('small',{},L('Δm catot','Cathode Δm')),el('strong',{id:'qlEM'})),el('div',{},el('small',{},'H₂ / O₂'),el('strong',{id:'qlEG'}))),el('canvas',{class:'ql-chart',id:'qlChart'}),legend([['#ffcf5a','I×100 (A)'],['#7ad7ff',L('E áp vào (V)','Applied V')]])),
    el('div',{class:'ql-why'},el('p',{},el('b',{},x.electrolyte==='CuSO4'?(x.electrodes==='Cu'?L('Catot: Cu²⁺ + 2e⁻ → Cu · Anot: Cu → Cu²⁺ + 2e⁻ (tinh chế đồng)','Cathode: Cu²⁺ + 2e⁻ → Cu · Anode: Cu → Cu²⁺ + 2e⁻ (copper refining)'):L('Catot: Cu²⁺ + 2e⁻ → Cu · Anot: 2H₂O → O₂ + 4H⁺ + 4e⁻','Cathode: Cu²⁺ + 2e⁻ → Cu · Anode: 2H₂O → O₂ + 4H⁺ + 4e⁻')):L('Catot: 2H₂O + 2e⁻ → H₂ + 2OH⁻ · Anot: 2H₂O → O₂ + 4H⁺ + 4e⁻','Cathode: 2H₂O + 2e⁻ → H₂ + 2OH⁻ · Anode: 2H₂O → O₂ + 4H⁺ + 4e⁻'))),
     el('p',{},L('Thế phân hủy ≈ ','Decomposition voltage ≈ ')+fmt(s.Edec,2)+' V'+L(' (gồm quá thế ước lượng). Dưới mức này gần như không có dòng.',' (incl. estimated overpotentials). Below it almost no current flows.')),
     el('p',{},L('Định luật Faraday: m = Q·M/(nF) = ','Faraday: m = Q·M/(nF) = ')+fmt(expect,4)+' g'+(x.electrolyte==='CuSO4'&&x.electrodes==='C'?' · pH '+fmt(s.pH,2)+L(' (H⁺ sinh ra ở anot)',' (H⁺ formed at the anode)'):'')),
     x.electrolyte==='Na2SO4'?el('p',{},L('Tỉ lệ thể tích H₂ : O₂ = 2 : 1 vì 4 mol e⁻ tạo 2 mol H₂ và 1 mol O₂.','H₂ : O₂ volume ratio 2 : 1 — 4 mol e⁻ give 2 mol H₂ and 1 mol O₂.')):null)),
   modelBox('Quá thế O₂/H₂ và điện trở bình điện phân (8 Ω) là ƯỚC LƯỢNG, không phụ thuộc mật độ dòng. Hiệu suất dòng 100 %. Thể tích khí quy về 25 °C, 101,3 kPa.','O₂/H₂ overpotentials and the 8 Ω cell resistance are ESTIMATES, independent of current density. 100 % current efficiency. Gas volumes at 25 °C, 101.3 kPa.'),...ghsSection(x.chems(),required));}
};
elec.render=function(){const x=this,s=x.state(),e=id=>document.getElementById(id);if(!e('qlEI'))return;e('qlEI').textContent=(s.I*1000).toFixed(2)+' mA';
 if(e('qlEV'))e('qlEV').textContent=s.E.toFixed(3)+' V';if(e('qlEQ'))e('qlEQ').textContent=x.q.toFixed(1)+' C';if(e('qlEM'))e('qlEM').textContent=(x.nCat*63.546).toFixed(1)+' mg';
 if(e('qlEG'))e('qlEG').textContent=S.gasVolume(x.H2/1000).toFixed(1)+' / '+S.gasVolume(x.O2/1000).toFixed(1)+' mL';
 chart(e('qlChart'),{x0:0,x1:Math.max(60,x.t),y0:0,xLabel:'t (s)',yLabel:'E (V)',series:[{pts:x.series.map(p=>[p[0],p[1]]),color:'#7ad7ff'},{pts:x.series.map(p=>[p[0],p[2]*100]),color:'#ffcf5a'}]});};

/* ====================================================================
 * 7. EQUILIBRIUM: 2NO2 ⇌ N2O4 in a sealed syringe (Le Chatelier, closed-vessel pressure)
 * ==================================================================== */
const equil={id:'equil',title:['Cân bằng & Le Chatelier','Equilibrium & Le Chatelier']};
equil.reset=function(){Object.assign(this,{fill:this.fill??1.2,V:40,bath:25,T:25,t:0,nNO2:null,series:[],records:[]});const q=S.no2Equilibrium(this.fill/1000,this.V,25);this.nNO2=q.nNO2;};
equil.chems=function(){return[S.ghs('NO2')];};
equil.required=function(){return[...new Set([...S.ppeFor(this.chems()),'hood'])];};
equil.now=function(){const n=this.fill/1000,a=this.nNO2,b=(n-a)/2,V=this.V*1e-6,p=k=>k*D.constants.R*S.K(this.T)/V/1000,eq=S.no2Equilibrium(n,this.V,this.T);return{pNO2:p(a),pN2O4:p(b),P:p(a+b),Q:(p(b)/100)/((p(a)/100)**2),eq,c:a/(this.V/1000)};};
equil.step=function(dt){this.t+=dt;this.T+=(this.bath-this.T)*(1-Math.exp(-dt/15)); // syringe wall heat transfer τ≈15 s (est)
 const eq=S.no2Equilibrium(this.fill/1000,this.V,this.T);this.nNO2+=(eq.nNO2-this.nNO2)*(1-Math.exp(-dt/D.no2.relaxS));
 if(!this.series.length||this.t-this.series[this.series.length-1][0]>=.5){const s=this.now();this.series.push([+this.t.toFixed(1),+s.P.toFixed(2),+s.pNO2.toFixed(2),+this.T.toFixed(2)]);}};
equil.ui=function(root){const x=this,required=x.required(),th=S.no2Thermo();
 put(root,el('div',{class:'ql-row'},el('label',{},L('Lượng nạp ','Fill '),sel([[.6,'0,6 mmol NO₂'],[1.2,'1,2 mmol NO₂'],[2,'2,0 mmol NO₂']],x.fill,v=>{x.fill=+v;x.reset();rebuild();})),
   el('label',{},L('Thể tích xi lanh ','Syringe volume '),sel([[20,'20 mL'],[40,'40 mL'],[80,'80 mL']],x.V,v=>{if(!safetyGate('equil',required))return rebuild();x.V=+v;note('equil',L('Đổi thể tích → ','Volume → ')+v+' mL');rebuild();})),
   el('label',{},L('Bể nhiệt ','Bath '),sel([[0,L('nước đá 0 °C','ice 0 °C')],[25,'25 °C'],[50,'50 °C'],[80,'80 °C']],x.bath,v=>{if(!safetyGate('equil',required))return rebuild();x.bath=+v;note('equil',L('Nhúng vào bể ','Into bath ')+v+' °C');rebuild();})),
   el('button',{class:'primary',onclick:()=>{const s=x.now(),p=S.measure('manometer',s.P,r);x.records.push({t:x.t,P:p.value,T:x.T});note('equil','T = '+x.T.toFixed(1)+' °C, V = '+x.V+' mL, P = '+p.text+', α(NO₂) = '+fmt(s.eq.alpha,3));rebuild();}},L('Ghi áp suất','Record pressure'))),
  el('div',{class:'ql-grid'},el('div',{},el('div',{class:'ql-readouts'},el('div',{},el('small',{},L('Áp kế (bình kín)','Manometer (sealed)')),el('strong',{id:'qlQP'})),el('div',{},el('small',{},'T'),el('strong',{id:'qlQT'})),el('div',{},el('small',{},L('Màu (nhìn ngang 2 cm)','Colour (2 cm path)')),el('span',{class:'ql-swatch',id:'qlQC'}))),
    el('canvas',{class:'ql-chart',id:'qlChart'}),legend([['#7ad7ff',L('P tổng (kPa)','Total P (kPa)')],['#ff8a65','p(NO₂) (kPa)']])),
   el('div',{class:'ql-why'},el('p',{},el('b',{},'2NO₂(g, nâu) ⇌ N₂O₄(g, không màu)')),
    el('p',{},'ΔH° = '+fmt(th.dH,1)+' kJ/mol · ΔS° = '+fmt(th.dS,1)+' J/(mol·K) (ΔfH°, S° — NIST-JANAF)'),
    el('p',{},'Kp(T) = exp(−(ΔH − TΔS)/RT): 0 °C '+fmt(S.no2Kp(0),1)+' · 25 °C '+fmt(S.no2Kp(25),2)+' · 80 °C '+fmt(S.no2Kp(80),3)+' bar⁻¹'),
    el('p',{id:'qlQWhy'}))),
  modelBox('Khí lý tưởng; ΔH, ΔS không đổi theo nhiệt độ. Cân bằng thực đạt gần như tức thì; ở đây làm chậm (τ = 0,5 s) để quan sát. Truyền nhiệt qua thành xi lanh τ = 15 s và dải hấp thụ NO₂ (410 nm, ε ≈ 157) là ƯỚC LƯỢNG. Bỏ qua nóng lên khi nén đoạn nhiệt.','Ideal gas; ΔH, ΔS constant with T. Real equilibration is almost instantaneous; slowed here (τ = 0.5 s) to observe it. Wall heat transfer τ = 15 s and the NO₂ band (410 nm, ε ≈ 157) are ESTIMATES. Adiabatic compression heating is ignored.'),...ghsSection(x.chems(),required));};
equil.render=function(){const x=this,s=x.now(),e=id=>document.getElementById(id);if(!e('qlQP'))return;e('qlQP').textContent=s.P.toFixed(1)+' kPa';e('qlQT').textContent=x.T.toFixed(1)+' °C';
 e('qlQC').style.background=S.transmittedColor([{bands:[D.no2.band],c:s.c}],2);
 const qk=s.Q/s.eq.Kp;e('qlQWhy').textContent=Math.abs(qk-1)<.02?L('Qp ≈ Kp: hệ đang cân bằng. Áp suất bình kín = (n NO₂ + n N₂O₄)·RT/V.','Qp ≈ Kp: at equilibrium. Sealed-vessel pressure = (n NO₂ + n N₂O₄)·RT/V.'):qk<1?L('Qp < Kp: cân bằng dịch sang phải (tạo N₂O₄) → màu nhạt dần, áp suất giảm (ít phân tử khí hơn).','Qp < Kp: shifts right (more N₂O₄) → colour fades, pressure drops (fewer gas molecules).'):L('Qp > Kp: cân bằng dịch sang trái (phân li N₂O₄) → màu nâu đậm lên. Đun nóng làm vậy vì chiều thuận tỏa nhiệt.','Qp > Kp: shifts left (N₂O₄ dissociates) → browner. Heating does this because the forward reaction is exothermic.');
 chart(e('qlChart'),{x0:0,x1:Math.max(60,x.t),y0:0,xLabel:'t (s)',yLabel:'P (kPa)',series:[{pts:x.series.map(p=>[p[0],p[1]]),color:'#7ad7ff'},{pts:x.series.map(p=>[p[0],p[2]]),color:'#ff8a65'}]});};

/* ====================================================================
 * 8. PHASE CHANGE: heating curve with plateaus, boiling point vs pressure and solute
 * ==================================================================== */
const SITES={0:['Mực nước biển (101,3 kPa)','Sea level (101.3 kPa)'],1500:['Đà Lạt ~1500 m','Da Lat ~1500 m'],8849:['Đỉnh Everest 8849 m','Everest summit 8849 m'],pc:['Nồi áp suất (200 kPa)','Pressure cooker (200 kPa)']};
const phase={id:'phase',title:['Chuyển pha & điểm sôi','Phase change & boiling']};
phase.reset=function(){Object.assign(this,{start:this.start||'ice',site:this.site??'0',molal:this.molal??0,power:this.power??300,on:false,t:0,series:[],mseries:[]});
 Object.assign(this,this.start==='ice'?{ice:100,water:0,vapor:0,T:-10}:{ice:0,water:100,vapor:0,T:25});this.nSalt=this.molal*.1;};
phase.P=function(){return this.site==='pc'?200:S.barometric(+this.site);};
phase.bp=function(){return S.boilingPointSolution(this.P(),this.water>1?this.nSalt/(this.water/1000):0);};
phase.chems=function(){return[S.ghs('NaCl')];};phase.required=function(){return['goggles','coat'];};
phase.step=function(dt){this.t+=dt;const UA=1.2,Tamb=25,eff=.7; // W/K and hotplate efficiency (est)
 const Q=(this.on&&this.water+this.ice>2?this.power*eff:0)*dt-UA*(this.T-Tamb)*dt;S.phaseHeat(this,Q,this.bp());
 if(this.on&&this.water+this.ice<=2){this.on=false;toast(L('Cạn nước! Bếp tự tắt — đun cốc khô có thể làm nứt thủy tinh.','Boiled dry! Heater switched off — heating a dry beaker can crack the glass.'));note('phase',L('⚠ Cạn nước, tắt bếp.','⚠ Boiled dry, heater off.'));}
 if(!this.series.length||this.t-this.series[this.series.length-1][0]>=2){this.series.push([+this.t.toFixed(0),+this.T.toFixed(2)]);this.mseries.push([+this.t.toFixed(0),+(this.water).toFixed(1)]);}};
phase.ui=function(root){const x=this,required=x.required();const reb=f=>v=>{f(v);x.reset();rebuild();};
 put(root,el('div',{class:'ql-row'},el('label',{},L('Ban đầu ','Start '),sel([['ice',L('100 g nước đá −10 °C','100 g ice at −10 °C')],['water',L('100 g nước 25 °C','100 g water at 25 °C')]],x.start,reb(v=>x.start=v))),
   el('label',{},L('Địa điểm ','Location '),sel(Object.entries(SITES).map(([k,v])=>[k,L(...v)]),x.site,reb(v=>x.site=v))),
   el('label',{},L('Muối NaCl ','NaCl '),sel([[0,L('không','none')],[1,'1 mol/kg'],[3,'3 mol/kg']],x.molal,reb(v=>x.molal=+v))),
   el('label',{},L('Bếp ','Heater '),sel([[300,'300 W'],[600,'600 W']],x.power,v=>x.power=+v)),
   el('button',{class:'primary',onclick:()=>{if(!x.on&&!safetyGate('phase',required))return;x.on=!x.on;note('phase',(x.on?L('Bật bếp ','Heater on '):L('Tắt bếp ','Heater off '))+'(T = '+x.T.toFixed(1)+' °C)');rebuild();}},x.on?L('Tắt bếp','Heater off'):L('Bật bếp','Heater on')),
   el('button',{onclick:()=>{const m=S.measure('thermometer',x.T,r);note('phase','t = '+x.t.toFixed(0)+' s, T = '+m.text+L(', nước lỏng ',', liquid ')+x.water.toFixed(1)+' g, '+L('đá ','ice ')+x.ice.toFixed(1)+' g');}},L('Ghi số liệu','Record'))),
  el('div',{class:'ql-grid'},el('div',{},el('div',{class:'ql-readouts'},el('div',{},el('small',{},L('Nhiệt kế','Thermometer')),el('strong',{id:'qlPT'})),el('div',{},el('small',{},L('Đá / lỏng / đã bay hơi','Ice / liquid / boiled off')),el('strong',{id:'qlPM'})),el('div',{},el('small',{},L('Điểm sôi hiện tại','Current boiling point')),el('strong',{id:'qlPB'}))),
    el('canvas',{class:'ql-chart',id:'qlChart'}),legend([['#ff8a65','T (°C)'],['#7ad7ff',L('nước lỏng (g)','liquid water (g)')]])),
   el('div',{class:'ql-why'},el('p',{},'P = '+fmt(x.P(),1)+' kPa → t°sôi(nước) = '+fmt(S.boilingPoint(x.P()),1)+' °C (Antoine)'),
    el('p',{},L('Muối làm tăng điểm sôi: ΔT = i·Kb·m (Kb = 0,512 K·kg/mol). Khi nước bay hơi, nồng độ muối tăng nên điểm sôi tiếp tục tăng.','Salt raises the boiling point: ΔT = i·Kb·m (Kb = 0.512 K·kg/mol). As water boils off the salt concentrates, so the boiling point keeps rising.')),
    el('p',{id:'qlPWhy'}))),
  modelBox('Ẩn nhiệt nóng chảy 333,6 J/g, hóa hơi theo Watson từ 2257 J/g ở 100 °C (CRC). Hiệu suất bếp 70 % và hệ số mất nhiệt 1,2 W/K là ƯỚC LƯỢNG. Bỏ qua bay hơi dưới điểm sôi, nhiệt dung cốc, quá nhiệt và kết tinh muối khi bão hòa (~6 mol/kg). i(NaCl) = 1,8 ước lượng.','Fusion 333.6 J/g, vaporisation by Watson from 2257 J/g at 100 °C (CRC). 70 % heater efficiency and 1.2 W/K loss are ESTIMATES. Evaporation below boiling, beaker heat capacity, superheating and salt crystallisation at saturation (~6 mol/kg) are ignored. i(NaCl) = 1.8 estimated.'),...ghsSection(x.chems(),required));};
phase.render=function(){const x=this,e=id=>document.getElementById(id);if(!e('qlPT'))return;e('qlPT').textContent=x.T.toFixed(1)+' °C';e('qlPM').textContent=x.ice.toFixed(0)+' / '+x.water.toFixed(0)+' / '+x.vapor.toFixed(0)+' g';e('qlPB').textContent=x.bp().toFixed(2)+' °C';
 e('qlPWhy').textContent=x.ice>0&&x.water>0&&Math.abs(x.T)<.01?L('Đang nóng chảy: nhiệt dùng để phá mạng tinh thể nước đá, nhiệt độ đứng yên ở 0 °C.','Melting: heat breaks the ice lattice, temperature stays at 0 °C.'):x.on&&Math.abs(x.T-x.bp())<.02?L('Đang sôi: nhiệt dùng để hóa hơi (≈ 2,26 kJ/g), nhiệt độ đứng yên ở điểm sôi.','Boiling: heat vaporises water (≈ 2.26 kJ/g), temperature holds at the boiling point.'):x.on?L('Đang đun nóng một pha: ΔT = Q/(m·c).','Heating a single phase: ΔT = Q/(m·c).'):L('Bếp tắt: nguội theo định luật Newton.','Heater off: Newton cooling.');
 chart(e('qlChart'),{x0:0,x1:Math.max(300,x.t),xLabel:'t (s)',yLabel:'T (°C) / m (g)',y0:-15,y1:Math.max(130,x.bp()+10),series:[{pts:x.series,color:'#ff8a65'},{pts:x.mseries,color:'#7ad7ff',width:1}],marks:[{x:0,label:L('t°sôi ','bp ')+x.bp().toFixed(1)+' °C',color:'#7ad7ff'}]});};

/* ====================================================================
 * 9. CATALYSIS & ENZYME: H2O2 decomposition, O2 collected in a gas syringe
 * ==================================================================== */
const cat={id:'cat',title:['Xúc tác & enzyme','Catalysis & enzymes']};
cat.reset=function(){Object.assign(this,{cat:this.cat||'catalase',c0:this.c0??.88,VmL:10,bath:this.bath??25,pH:this.pH??7,boiled:this.boiled??false,started:false,t:0,c:0,T:this.bath??25,active:1,O2:0,series:[],runs:this.runs||[],mm:this.mm||[]});};
cat.chems=function(){return[S.ghs('H2O2',this.c0),this.cat==='KI'?S.ghs('KI'):this.cat==='MnO2'?S.ghs('MnO2'):null];};
cat.required=function(){return S.ppeFor(this.chems());};
cat.step=function(dt){if(!this.started)return;this.t+=dt;
 if(this.cat==='catalase')this.active*=Math.exp(-S.denatureRate(this.T)*dt);
 const rate=S.h2o2Rate(this.cat,{c:this.c,VmL:this.VmL,tC:this.T,pH:this.pH,active:this.active}),dn=Math.min(rate*dt,this.c*this.VmL);this.c-=dn/this.VmL;this.O2+=dn/2;
 const st={T:this.T,Tamb:this.bath,massG:this.VmL,cp:4.18,Ccal:15,h:.02};S.calorimeterStep(st,dt,-D.h2o2.dH*dn);this.T=st.T; // reaction heat warms the tube
 if(!this.series.length||this.t-this.series[this.series.length-1][0]>=.5)this.series.push([+this.t.toFixed(1),+Math.min(100,S.gasVolume(this.O2/1000)).toFixed(2)]);
 if(Math.abs(this.t-5)<dt/2){this.v0=S.gasVolume(this.O2/1000)/5;}};
cat.ui=function(root){const x=this,required=x.required(),d=D.h2o2.catalysts[x.cat],reb=f=>v=>{f(v);x.reset();rebuild();};
 put(root,el('div',{class:'ql-row'},el('label',{},L('Xúc tác ','Catalyst '),sel(Object.entries(D.h2o2.catalysts).map(([k,v])=>[k,v.label]),x.cat,reb(v=>x.cat=v))),
   el('label',{},'H₂O₂ ',sel([[.22,'0,22 M (0,75 %)'],[.44,'0,44 M (1,5 %)'],[.88,'0,88 M (3 %)'],[1.76,'1,76 M (6 %)']],x.c0,reb(v=>x.c0=+v))),
   el('label',{},L('Bể nhiệt ','Bath '),sel([[5,'5 °C'],[25,'25 °C'],[37,'37 °C'],[50,'50 °C'],[70,'70 °C']],x.bath,reb(v=>x.bath=+v))),
   x.cat==='catalase'?el('label',{},L('Đệm pH ','Buffer pH '),sel([[3,'3'],[5,'5'],[7,'7'],[9,'9'],[11,'11']],x.pH,reb(v=>x.pH=+v))):null,
   x.cat==='catalase'?el('label',{},el('input',{type:'checkbox',checked:x.boiled,onchange:e=>{x.boiled=e.target.checked;x.reset();rebuild();}}),L(' Đun sôi dịch gan trước (đối chứng)',' Boil the liver extract first (control)')):null),
  el('div',{class:'ql-row'},el('button',{class:'primary',disabled:x.started,onclick:()=>{if(!safetyGate('cat',required))return;x.started=true;x.c=x.c0;x.T=x.bath;if(x.boiled)x.active=0;note('cat',d.label+' + '+x.VmL+' mL H₂O₂ '+x.c0+' M, '+x.bath+' °C'+(x.cat==='catalase'?', pH '+x.pH+(x.boiled?L(', enzyme đã đun sôi',', boiled enzyme'):''):''));rebuild();}},L('Trộn & thu O₂','Mix & collect O₂')),
   el('button',{disabled:!x.started,onclick:()=>{x.runs=[...x.runs.slice(-3),{label:d.label.split(' ')[0]+' '+x.bath+'°C'+(x.cat==='catalase'?' pH'+x.pH:''),pts:x.series.slice()}];if(x.cat==='catalase'&&x.v0!=null&&!x.boiled)x.mm=[...x.mm,[x.c0,x.v0]];note('cat',L('Lưu đường cong; v₀ (5 s đầu) = ','Saved curve; v₀ (first 5 s) = ')+fmt(x.v0,2)+' mL/s');x.reset();rebuild();}},L('Lưu lần chạy để so sánh','Save run for comparison'))),
  el('div',{class:'ql-grid'},el('div',{},el('div',{class:'ql-readouts'},el('div',{},el('small',{},'V(O₂)'),el('strong',{id:'qlKV'})),el('div',{},el('small',{},'T'),el('strong',{id:'qlKT'})),x.cat==='catalase'?el('div',{},el('small',{},L('Enzyme còn hoạt tính','Active enzyme')),el('strong',{id:'qlKA'})):null),
    el('canvas',{class:'ql-chart',id:'qlChart'}),legend([['#7ad7ff',L('Lần hiện tại','Current run')],...x.runs.map((u,i)=>[['#ffcf5a','#ff8a65','#b39dff','#7be3a3'][i],u.label])])),
   el('div',{class:'ql-why'},el('p',{},el('b',{},'2H₂O₂ → 2H₂O + O₂↑ · ΔH = '+fmt(2*D.h2o2.dH,1)+' kJ')),
    el('p',{},L('Năng lượng hoạt hóa (giáo khoa, ước lượng): không xúc tác ','Activation energies (textbook, estimates): uncatalysed ')+D.h2o2.catalysts.none.Ea+' · KI '+D.h2o2.catalysts.KI.Ea+' · MnO₂ '+D.h2o2.catalysts.MnO2.Ea+' · catalase '+D.h2o2.catalysts.catalase.Ea+' kJ/mol. '+L('Xúc tác giảm Ea, không đổi ΔH và lượng O₂ cuối.','A catalyst lowers Ea; ΔH and the final O₂ amount are unchanged.')),
    x.cat==='catalase'?el('p',{},L('Enzyme: v = Vmax·[S]/(Km + [S]) × f(pH) × f(T). Nhiệt độ cao tăng tốc theo Arrhenius nhưng làm biến tính protein (bán hủy 60 s ở 55 °C) → có nhiệt độ tối ưu. Nhiệt tỏa ra cũng làm ống nóng lên.','Enzyme: v = Vmax·[S]/(Km + [S]) × f(pH) × f(T). Heat speeds it up (Arrhenius) but denatures the protein (half-life 60 s at 55 °C) → an optimum temperature. The reaction heat also warms the tube.')):null,
    x.cat==='catalase'?el('canvas',{class:'ql-chart ql-small',id:'qlMM'}):null,x.cat==='catalase'?legend([['#ff7ab8',L('Michaelis–Menten lý thuyết','Michaelis–Menten theory')],['#ffcf5a',L('v₀ đo được','Measured v₀')]]):null)),
  modelBox('Mọi hằng số tốc độ, Km, Vmax, Ea và tham số biến tính là ƯỚC LƯỢNG cỡ giáo khoa (giá trị thực phụ thuộc chế phẩm gan, độ tinh khiết MnO₂). Bọt khí, O₂ tan trong nước và sự ức chế bởi sản phẩm bị bỏ qua. Thể tích O₂ quy về 25 °C, 101,3 kPa; xi lanh tối đa 100 mL.','All rate constants, Km, Vmax, Ea and denaturation parameters are textbook-order ESTIMATES (real values depend on the liver preparation and MnO₂ purity). Foam, dissolved O₂ and product inhibition are ignored. O₂ volume at 25 °C, 101.3 kPa; syringe max 100 mL.'),...ghsSection(x.chems(),required));};
cat.render=function(){const x=this,e=id=>document.getElementById(id);if(!e('qlKV'))return;e('qlKV').textContent=Math.min(100,S.gasVolume(x.O2/1000)).toFixed(1)+' mL';e('qlKT').textContent=x.T.toFixed(1)+' °C';if(e('qlKA'))e('qlKA').textContent=(x.active*100).toFixed(1)+' %';
 const cols=['#ffcf5a','#ff8a65','#b39dff','#7be3a3'];chart(e('qlChart'),{x0:0,x1:Math.max(60,x.t,...x.runs.map(u=>u.pts.at(-1)?.[0]||0)),y0:0,xLabel:'t (s)',yLabel:'V O₂ (mL)',series:[...x.runs.map((u,i)=>({pts:u.pts,color:cols[i],width:1.5})),{pts:x.series,color:'#7ad7ff'}]});
 if(e('qlMM')){const d=D.h2o2.catalysts.catalase,theory=[];for(let c=0;c<=1.8;c+=.05)theory.push([c,S.gasVolume(S.h2o2Rate('catalase',{c,VmL:x.VmL,tC:25,pH:7})/2/1000)]);
  chart(e('qlMM'),{x0:0,x1:1.8,y0:0,xLabel:'[H₂O₂] (M)',yLabel:'v₀ (mL O₂/s)',series:[{pts:theory,color:'#ff7ab8',dash:[5,4],width:1.5},{pts:x.mm,color:'#ffcf5a',dots:true}]});}};

/* ====================================================================
 * 10. EVAPORATION & CRYSTALLISATION on the general solver (geochem.js + crystallizer.js, data: llnl.dat)
 * ==================================================================== */
const X=window.Crystallizer,GC=window.Geochem;
const GHS_OF={Halite:'NaCl',Sylvite:'KCl',Niter:'KNO3',Chalcanthite:'CuSO4',Antarcticite:'CaCl2',Nitrobarite:'BaCl2',Molysite:'HCl'};
const cryst={id:'cryst',title:['Cô cạn & kết tinh','Evaporation & crystals']};
cryst.reset=function(){const cfg=this.cfg||(this.cfg={solutes:[['Chalcanthite',15],['',0],['',0]],water:50,vessel:'dish'});
 const sol=cfg.solutes.filter(([p,g])=>p&&g>0).map(([p,g])=>{const s=X.SALTS.find(x=>x[1]===p);return{phase:p,grams:g,extraWater:s?.[2]||0};});
 Object.assign(this,{st:X.create({solutes:sol,waterG:cfg.water,area:cfg.vessel==='dish'?80e-4:30e-4,vesselJK:cfg.vessel==='dish'?120:60}),series:[],weighed:null,seen:0});this.st.mode='off';};
cryst.chems=function(){return this.cfg.solutes.filter(([p,g])=>p&&g>0).map(([p])=>GHS_OF[p]?S.ghs(GHS_OF[p],GHS_OF[p]==='HCl'?1:undefined):null);};
cryst.required=function(){const r=new Set(['goggles','coat',...S.ppeFor(this.chems())]);if(this.cfg.solutes.some(([p])=>['Molysite','Bischofite'].includes(p)))r.add('hood');return[...r];};
cryst.step=function(dt){const st=this.st;st.chemInterval=Math.max(1,lab.speed/20);X.step(st,dt);
 const every=Math.max(2,lab.speed/10);if(!this.series.length||st.t-this.series.at(-1).t>=every)this.series.push({t:st.t,W:st.W*1000,T:st.T,c:Object.fromEntries(X.crystals(st).map(c=>[c.formula,c.grams]))});
 for(const e of st.events.slice(this.seen||0))note('cryst',(e.warn?'⚠ ':'')+e.text);this.seen=st.events.length;};
cryst.ui=function(root){const x=this,st=x.st,cfg=x.cfg,required=x.required();
 const saltSel=i=>el('select',{onchange:e=>{cfg.solutes[i][0]=e.target.value;}},[el('option',{value:''},'—'),...X.SALTS.map(([l,p])=>el('option',{value:p,selected:cfg.solutes[i][0]===p},l))]);
 const grams=i=>el('input',{type:'number',min:0,max:200,step:.1,value:cfg.solutes[i][1],style:'width:70px',onchange:e=>cfg.solutes[i][1]=Math.max(0,+e.target.value||0)});
 const modes=[['off',L('Tắt (nguội dần)','Off (cools)')],['boil',L('Đun trên bếp','Hotplate')],['natural',L('Để bay hơi tự nhiên','Natural evaporation')],['cool',L('Bể nước đá','Ice bath')],['oven',L('Tủ sấy','Drying oven')]];
 put(root,el('div',{class:'ql-row'},[0,1,2].map(i=>el('label',{},L('Chất ','Solute ')+(i+1)+' ',saltSel(i),' ',grams(i),' g')),
   el('label',{},L('Nước ','Water '),el('input',{type:'number',min:5,max:200,value:cfg.water,style:'width:60px',onchange:e=>cfg.water=Math.max(5,+e.target.value||50)}),' mL'),
   el('label',{},L('Bình ','Vessel '),sel([['dish',L('bát sứ (80 cm² mặt thoáng)','evaporating dish (80 cm²)')],['beaker',L('cốc 100 mL (30 cm²)','100 mL beaker (30 cm²)')]],cfg.vessel,v=>cfg.vessel=v)),
   el('button',{class:'primary',onclick:()=>{if(!safetyGate('cryst',required))return;x.reset();note('cryst',L('Pha: ','Prepared: ')+cfg.solutes.filter(([p,g])=>p&&g>0).map(([p,g])=>g+' g '+(X.SALTS.find(s=>s[1]===p)?.[0]||p)).join(' + ')+' / '+cfg.water+' mL');rebuild();}},L('Pha dung dịch','Prepare'))),
  el('div',{class:'ql-row'},el('label',{},L('Chế độ ','Mode '),sel(modes,st.mode,v=>{if(v!=='off'&&!safetyGate('cryst',required))return rebuild();st.mode=v;note('cryst',L('Chế độ: ','Mode: ')+modes.find(m=>m[0]===v)[1]);rebuild();})),
   st.mode==='boil'?el('label',{},L('Công suất ','Power '),sel([[150,'150 W'],[300,'300 W'],[600,'600 W']],st.power,v=>st.power=+v)):null,
   st.mode==='oven'?el('label',{},L('Nhiệt độ tủ ','Oven '),sel([[60,'60 °C'],[110,'110 °C'],[200,'200 °C'],[250,'250 °C']],st.oven??110,v=>st.oven=+v)):null,
   st.mode==='cool'?el('label',{},L('Bể ','Bath '),sel([[2,'2 °C'],[10,'10 °C'],[20,'20 °C']],st.bath,v=>st.bath=+v)):null,
   el('label',{},L('Độ ẩm phòng ','Room RH '),sel([[.4,'40 %'],[.6,'60 %'],[.8,'80 %']],st.RH,v=>st.RH=+v)),
   el('label',{},el('input',{type:'checkbox',checked:st.fan,onchange:e=>st.fan=e.target.checked}),L(' Quạt',' Fan')),
   el('button',{onclick:()=>{const p=X.seed(st);note('cryst',p?L('Thả mầm ','Seeded ')+GC.PHASE[p].formula:L('Chưa có pha nào quá bão hòa để thả mầm.','Nothing is supersaturated to seed.'));rebuild();}},L('Thả mầm','Seed')),
   el('button',{onclick:()=>{const cs=X.crystals(st);if(!cs.length)return toast(L('Chưa có tinh thể.','No crystals yet.'));
    // Filtering keeps ~2 % of the crystal mass as adhering mother liquor unless dry (estimate).
    const wet=st.W>.005*st.W0?.02:0;x.weighed=cs.map(c=>({...c,read:S.measure('balance',c.grams*(1+wet),r)}));note('cryst',L('Cân tinh thể: ','Weighed crystals: ')+x.weighed.map(c=>c.formula+' '+c.read.text).join(', ')+(wet?L(' (còn ướt nước cái)',' (wet with mother liquor)'):''));rebuild();}},L('Lọc & cân','Filter & weigh'))),
  el('div',{class:'ql-grid'},el('div',{},el('div',{class:'ql-readouts'},
    el('div',{},el('small',{},'T'),el('strong',{id:'qcT'})),el('div',{},el('small',{},L('Nước còn','Water left')),el('strong',{id:'qcW'})),
    el('div',{},el('small',{},'pH'),el('strong',{id:'qcPH'})),el('div',{},el('small',{},L('Điểm sôi dung dịch','Solution bp')),el('strong',{id:'qcBP'})),
    el('div',{},el('small',{},L('Lực ion / mô hình','Ionic strength / model')),el('strong',{id:'qcI'})),el('div',{},el('small',{},L('Thời gian','Time')),el('strong',{id:'qcTime'}))),
    el('canvas',{class:'ql-chart',id:'qlChart'}),el('div',{class:'ql-legend',id:'qcLegend'})),
   el('div',{class:'ql-why'},el('h4',{},L('Tinh thể','Crystals')),el('div',{id:'qcCrystals'}),el('h4',{},L('Vì sao','Why')),el('div',{id:'qcWhy'}))),
  x.weighed?el('div',{class:'ql-result'},el('h4',{},L('Kết quả cân','Weighing')),x.weighed.map(c=>el('p',{},c.formula+': '+c.read.text+' · '+L('cỡ hạt ≈ ','size ≈ ')+fmt(c.sizeMm,2)+' mm · '+L('số tinh thể ≈ ','crystals ≈ ')+c.count.toExponential(1)))):null,
  modelBox('Cân bằng: bộ giải tổng quát (tác dụng khối lượng + cân bằng điện tích) với số liệu llnl.dat (LLNL/USGS), hoạt độ B-dot. Muối rất dễ tan (NaCl, KCl, KNO₃, K₂SO₄, Ba(NO₃)₂, Na₂SO₄, MgSO₄·7H₂O, CaCl₂·6H₂O, CuSO₄·5H₂O*) dùng tích số tan theo nồng độ hiệu chỉnh từ bảng độ tan đo (đúng cho muối đơn; hỗn hợp bỏ qua salting-in/out; *đơn vị nguồn chưa rõ). Tạo mầm theo lý thuyết cổ điển, thông số tạo mầm/lớn tinh thể, hệ số truyền khối bay hơi, mất nhiệt là ƯỚC LƯỢNG. Chỉ các pha thực sự kịp kết tinh trong buổi thí nghiệm được phép tạo mầm (hematit, tenorit, anhydrit… bị ức chế động học). Oxi hóa–khử tách rời. Thiếu dạng ngậm nước trung gian (CuSO₄·3H₂O, ·H₂O) nên CuSO₄·5H₂O chuyển thẳng sang khan. Điểm sôi dùng a(H₂O) ≈ 1 − 0,017Σm (NaCl bão hòa: 106,7 °C so với thực 108,7 °C).','Equilibrium: general solver (mass action + charge balance) with llnl.dat data (LLNL/USGS), B-dot activities. Very soluble salts use molality solubility products calibrated on measured solubility (exact for single salts; mixtures ignore salting-in/out; *source units unclear). Classical nucleation; nucleation/growth parameters, evaporation mass-transfer and heat-loss coefficients are ESTIMATES. Only phases that form within a lab session may nucleate (hematite, tenorite, anhydrite… are kinetically inhibited). Redox decoupled. Intermediate hydrates (CuSO₄·3H₂O, ·H₂O) are missing, so CuSO₄·5H₂O goes straight to anhydrous. Boiling point uses a(H₂O) ≈ 1 − 0.017Σm (saturated NaCl: 106.7 °C vs 108.7 °C measured).'),
  ...ghsSection(x.chems(),required));};
cryst.render=function(){const x=this,st=x.st,e=id=>document.getElementById(id);if(!e('qcT'))return;const c=st.chem;
 e('qcT').textContent=st.T.toFixed(1)+' °C';e('qcW').textContent=(st.W*1000).toFixed(2)+' g';e('qcPH').textContent=c?.converged?c.pH.toFixed(2):'—';
 e('qcBP').textContent=st.W>.005*st.W0?X.bp(st).toFixed(1)+' °C':L('đã cạn','dry');e('qcI').textContent=c?c.I.toFixed(2)+' · '+(c.validity==='ok'?L('tin cậy','reliable'):c.validity==='approx'?L('gần đúng','approximate'):L('ngoài vùng','outside')):'—';
 const t=st.t;e('qcTime').textContent=t<3600?(t/60).toFixed(1)+' min':(t/3600).toFixed(2)+' h';
 const cs=X.crystals(st);e('qcCrystals').replaceChildren(...(cs.length?cs.map(k=>el('p',{},el('i',{class:'ql-dot',style:'background:'+k.color}),' ',el('b',{},k.formula),' '+k.grams.toFixed(3)+' g · '+(k.sizeMm<1?(k.sizeMm*1000).toFixed(0)+' µm':k.sizeMm.toFixed(1)+' mm')+(k.calibrated?' · '+L('độ tan hiệu chỉnh','calibrated solubility')+(k.calibrated.est?' (ước lượng)':''):''))):[el('p',{class:'ql-muted'},L('Chưa có tinh thể.','No crystals.'))]));
 const why=[];if(c?.converged){const top=GC.DB.phases.filter(p=>X.LAB.includes(p.name)).map(p=>[p.name,c.SI(p.name)]).filter(q=>q[1]>-1&&Number.isFinite(q[1])).sort((a,b)=>b[1]-a[1]).slice(0,3);
  if(top.length)why.push(L('Gần bão hòa nhất: ','Closest to saturation: ')+top.map(([p,si])=>GC.PHASE[p].formula+' SI '+si.toFixed(2)).join(' · ')+L(' (SI > 0: quá bão hòa, chờ tạo mầm hoặc thả mầm).',' (SI > 0: supersaturated, waiting for nucleation or a seed).'));
  const inh=X.inhibited(st);if(inh.length)why.push(L('Bền nhiệt động nhưng không kịp hình thành (động học): ','Stable but kinetically inhibited: ')+inh.map(([p,si])=>GC.PHASE[p].formula+' SI '+si.toFixed(1)).join(', '));}
 const lost=Object.entries(st.lost).filter(([,v])=>Math.abs(v)>1e-6);if(lost.length)why.push(L('Khí đã thoát theo hơi: ','Gases carried off: ')+lost.map(([g,v])=>g.replace('(g)','')+' '+(v*1000).toFixed(2)+' mmol'+(v<0?L(' (hấp thụ từ không khí)',' (absorbed from air)'):'')).join(', '));
 why.push(...st.events.slice(-4).map(ev=>(ev.warn?'⚠ ':'')+ev.text));e('qcWhy').replaceChildren(...why.map(w=>el('p',{},w)));
 const names=[...new Set(x.series.flatMap(p=>Object.keys(p.c)))],cols=['#ffcf5a','#ff8a65','#b39dff','#7be3a3','#ff7ab8'],tx=p=>st.t<3600?p.t/60:p.t/3600;
 chart(e('qlChart'),{x0:0,xLabel:st.t<3600?'t (min)':'t (h)',yLabel:'g',y0:0,series:[{pts:x.series.map(p=>[tx(p),p.W]),color:'#7ad7ff'},...names.map((n,i)=>({pts:x.series.map(p=>[tx(p),p.c[n]||0]),color:cols[i%cols.length]}))]});
 e('qcLegend').replaceChildren(...[['#7ad7ff',L('nước (g)','water (g)')],...names.map((n,i)=>[cols[i%cols.length],n+' (g)'])].map(([c,t])=>el('span',{},el('i',{style:'background:'+c}),t)));};

/* ---------- shell: dialog, tabs, loop, notebook ---------- */
const EXPS={titr,gas,ppt,cal,flame,elec,equil,phase,cat,...(X&&GC?{cryst}:{})};for(const x of Object.values(EXPS))x.reset();
const dialog=el('dialog',{id:'quantLab','aria-labelledby':'qlTitle'});document.body.append(dialog);
function rebuild(){const x=EXPS[lab.tab];dialog.replaceChildren(
 el('div',{class:'ql-head'},el('div',{},el('small',{class:'eyebrow'},'BWAN / QUANT LAB'),el('h2',{id:'qlTitle'},L('Phòng định lượng','Quantitative lab'))),
  el('div',{class:'ql-row'},el('label',{},L('Chế độ ','Mode '),el('select',{onchange:e=>{lab.mode=e.target.value;for(const y of Object.values(EXPS))y.reset();rebuild();}},[['guided',L('Hướng dẫn từng bước','Step by step')],['free',L('Tự do','Free')]].map(([v,l])=>el('option',{value:v,selected:lab.mode===v},l)))),
   el('label',{},L('Tốc độ ','Speed '),el('select',{onchange:e=>lab.speed=+e.target.value},[[0,'⏸'],[.25,'×0,25'],[1,'×1'],[5,'×5'],[20,'×20'],[100,'×100'],[600,'×600']].map(([v,l])=>el('option',{value:v,selected:lab.speed===v},l)))),
   el('button',{onclick:()=>{x.reset();rebuild();}},L('↺ Làm lại','↺ Reset')),el('button',{class:'dialog-close','aria-label':L('Đóng','Close'),onclick:()=>dialog.close()},'×'))),
 el('nav',{class:'ql-tabs',role:'tablist'},Object.values(EXPS).map(y=>el('button',{role:'tab','aria-selected':String(y===x),class:y===x?'active':'',onclick:()=>{lab.tab=y.id;rebuild();}},L(...y.title)))),
 el('div',{class:'ql-ppe'},el('b',{},L('Bảo hộ: ','Protection: ')),Object.keys(PPE_LABEL).map(k=>el('label',{},el('input',{type:'checkbox',checked:lab.ppe[k],onchange:e=>{lab.ppe[k]=e.target.checked;rebuild();}}),' '+L(...PPE_LABEL[k])))),
 el('p',{id:'qlToast',class:'ql-toast',hidden:true,role:'status'}),
 (()=>{const box=el('section',{class:'ql-body'});x.ui(box);return box;})(),
 el('section',{class:'ql-notebook'},el('div',{class:'ql-row'},el('h4',{},L('Sổ ghi chép thí nghiệm','Lab notebook')),el('button',{onclick:exportCSV},L('⇩ Xuất CSV','⇩ Export CSV')),el('button',{onclick:()=>{lab.notebook=[];renderNotebook();}},L('Xóa sổ','Clear'))),el('ol',{id:'qlNotes'})));
 renderNotebook();x.render();}
function renderNotebook(){const ol=document.getElementById('qlNotes');if(!ol)return;ol.replaceChildren(...lab.notebook.slice(-40).map(n=>el('li',{},el('small',{},n.time+' · '+L(...EXPS[n.exp].title)+' — '),n.text)));}
function exportCSV(){const x=EXPS[lab.tab],esc=v=>'"'+String(v).replace(/"/g,'""')+'"',rows=[['# BWAN quant lab',L(...x.title),new Date().toISOString()],['time','experiment','note'],...lab.notebook.map(n=>[n.time,n.exp,n.text])];
 const data=x.id==='titr'?[['V_added_mL','pH_meter'],...x.trace]:x.id==='gas'?[['t_s','V_mL'],...x.series]:x.id==='cal'?[['t_s','T_C'],...x.series]:x.id==='ppt'?[['dry_min','mass_g'],...x.weighings.map(w=>[w.min,w.m])]:x.id==='elec'?[['t_s','E_V','I_A'],...x.series]:x.id==='equil'?[['t_s','P_kPa','pNO2_kPa','T_C'],...x.series]:x.id==='phase'?[['t_s','T_C'],...x.series]:x.id==='cat'?[['t_s','V_O2_mL'],...x.series]:x.id==='cryst'?[['t_s','water_g','T_C','crystals'],...x.series.map(p=>[p.t.toFixed(0),p.W.toFixed(3),p.T.toFixed(2),Object.entries(p.c).map(([k,v])=>k+'='+v.toFixed(4)).join(' ')])]:[];
 if(data.length)rows.push([],['# series'],...data);const blob=new Blob(['﻿'+rows.map(r=>r.map(esc).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
 const a=el('a',{href:URL.createObjectURL(blob),download:'bwan-'+x.id+'-'+Date.now()+'.csv'});document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},500);}
// Fixed timestep loop: real time × speed is consumed in DT slices; rendering is decoupled from stepping.
let last=0,acc=0,raf=0;function loop(ts){if(!dialog.open){raf=0;last=0;return;}const x=EXPS[lab.tab];if(last){acc+=Math.min(.25,(ts-last)/1000)*lab.speed;let n=0;while(acc>=DT&&n<4000){x.step(DT);acc-=DT;n++;}}last=ts;x.render();raf=requestAnimationFrame(loop);}
function open(){rebuild();dialog.showModal();if(!raf)raf=requestAnimationFrame(loop);}
function mount(){const dock=document.getElementById('benchDock');if(!dock)return;let b=document.getElementById('quantPicker');if(!b){b=el('button',{id:'quantPicker','aria-haspopup':'dialog',onclick:open});dock.append(b);}b.textContent=L('⚗ Phòng định lượng','⚗ Quantitative lab');if(dialog.open)rebuild();}
window.QuantLab={open,experiments:EXPS,lab};mount();window.addEventListener('bwan-languagechange',mount);
})();
