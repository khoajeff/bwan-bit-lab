/* Flame tools: drag the lighter onto a vessel to ignite it (combustion needs fuel above its flash point), onto a gas
 * jar of H2 for the pop test, or onto a loaded test loop for a flame test. Dip the loop into a sample to load it and
 * into HCl to clean it. Combustion (ChemEngine.ignite) and flame-test emission (Science.flameColor) stay separate.
 */
(()=>{'use strict';
const E=ChemEngine,S=window.Science,L=(vi,en)=>I18n.language==='en'?en:vi;
TOOLS.push({id:'bunsen',name:'Đèn Bunsen',formula:'Lỗ khí: lửa vàng / lửa xanh',cap:0},{id:'lighter',name:'Bật lửa',formula:'Kéo đến mẫu để châm lửa',cap:0},{id:'loop',name:'Que thử màu lửa',formula:'Nhúng mẫu → hơ trên lửa',cap:0});
I18n.addTranslations?.({'Đèn Bunsen':'Bunsen burner','Lỗ khí: lửa vàng / lửa xanh':'Air hole: yellow / blue flame','Bật lửa':'Lighter','Kéo đến mẫu để châm lửa':'Drag onto a sample to ignite','Que thử màu lửa':'Flame-test loop','Nhúng mẫu → hơ trên lửa':'Dip in sample → hold in flame'});
Object.assign(EquipmentArt.dimensions,{bunsen:[56,100],lighter:[24,46],loop:[18,72]});
// Flame-test elements and the engine species that carry them.
const FLAME_EL=['Na','K','Ca','Sr','Ba','Cu','Li'].filter(el=>S?.D.flames[el]);
const elementsIn=v=>{const out=new Set();for(const map of [v.ions||{},v.solid||{}])for(const[k,n]of Object.entries(map))if(n>1e-6)for(const el of Object.keys(E.species[k]?.elements||{}))if(FLAME_EL.includes(el))out.add(el);return[...out];};
const noChloride=v=>!((v.ions?.Cl||0)>1e-6)&&!Object.entries(v.solid||{}).some(([k,n])=>n>1e-6&&E.species[k]?.elements?.Cl);
// Na masks other colours; the strongest non-Na emitter decides the hue, Na is added as contamination.
// noCl: no chloride with the copper (e.g. CuSO₄ in burning ethanol) → green Cu/CuOH emission instead of blue–green CuCl. A flame-test loop is
// cleaned in HCl, so its sample burns as the chloride.
function flameOf(els,noCl=false){if(!els.length)return null;const main=els.find(e=>e!=='Na')||'Na',na=els.includes('Na')&&main!=='Na'?.6:0,d=main==='Cu'&&noCl?S.D.copperGreen:S.D.flames[main];
 return{el:main,color:S.flameColor(main,{naTrace:na,noCl}),text:d.colour,line:d.lines.reduce((a,b)=>b[1]>a[1]?b:a)[0],masked:na>0};}
let lit=null; // {uid, until, color, loop?, masked?}
// Bunsen flame from the air-hole opening (0 closed … 1 open). Little premixed air: luminous yellow, sooty, cooler, wavy flame (glowing soot
// hides emission colours). Full air: non-luminous blue flame with an inner cone, hotter: the flame for flame tests. Qualitative only.
const flameKind=o=>!o?.power?'off':(o.air??0)<.35?'yellow':(o.air??0)<.75?'mixed':'blue';
function describe(o){const k=flameKind(o),pct=Math.round((o.air??0)*100);return({off:L('Chưa châm · lỗ khí ','Not lit · air hole ')+pct+'%',yellow:L('Lửa vàng · lỗ khí '+pct+'%: thiếu không khí nên cháy không hết, muội than nóng phát sáng vàng; lửa mềm, ít nóng hơn.','Yellow flame · air hole '+pct+'%: too little air, incomplete combustion; glowing soot makes it yellow, softer and cooler.'),
 mixed:L('Lửa nửa vàng nửa xanh · lỗ khí '+pct+'%.','Partly yellow, partly blue · air hole '+pct+'%.'),blue:L('Lửa xanh · lỗ khí '+pct+'%: đủ không khí, cháy hoàn toàn, có nón trong xanh nhạt; nóng nhất ngay trên đỉnh nón trong và gần như không tự phát sáng — dùng lửa này để thử màu.','Blue flame · air hole '+pct+'%: enough air, complete combustion, pale inner cone; hottest just above it and barely luminous — use it for flame tests.')})[k]}
const isVessel=i=>['beaker','flask','tube','bottle','gasjar','sample','weighboat','waste'].includes(i.type);
function nearest(o){return items.filter(i=>i!==o&&i.type!=='loosecap'&&(isVessel(i)||(o.type==='loop'&&['lighter','bunsen'].includes(i.type))||(o.type==='lighter'&&['loop','bunsen'].includes(i.type)))).map(i=>({i,d:Math.hypot(i.x-o.x,i.y-o.y)})).filter(x=>x.d<(x.i.type==='bunsen'?110:95)).sort((a,b)=>a.d-b.d)[0]?.i;}
function flameTest(loop,lighter){const f=flameOf(loop.sample||[]),bunsen=lighter.type==='bunsen',kind=bunsen?flameKind(lighter):'';lit={uid:lighter.uid,until:performance.now()+(bunsen?3200:2500),color:f?.color||'#8fb6ff',loop:bunsen?loop.uid:null,masked:kind==='yellow'};
 if(f&&kind==='yellow'){event(L('Thử màu lửa trên lửa vàng: ánh vàng của muội than che màu của ion '+f.el+'.','Flame test in a yellow flame: the glowing soot hides the colour of '+f.el+'.'));return say(L('Lửa vàng (lỗ khí đóng) tự phát sáng nên che màu của ion. Mở lỗ khí cho lửa xanh rồi thử lại.','The yellow flame (air hole closed) glows by itself and hides the ion colour. Open the air hole for a blue flame and try again.'))}
 if(!f)return say(L('Que sạch: ngọn lửa không đổi màu. Nhúng que vào mẫu trước.','Clean loop: the flame keeps its colour. Dip the loop into a sample first.'));
 event(L('Thử màu lửa: ','Flame test: ')+f.el+' → '+f.text+' (vạch mạnh '+f.line+' nm)'+(f.masked?L('; vết Na lẫn vào làm ngả vàng',' ; Na traces tint it yellow'):''));
 say(L('Màu lửa '+f.text+' — phát xạ của ion '+f.el+', không phải mẫu đang cháy.','Flame colour '+f.text+' — emission from '+f.el+', not combustion.')+(f.el==='K'&&f.masked?L(' Nhìn qua kính coban xanh để lọc ánh vàng của Na.',' View through blue cobalt glass to filter out the Na yellow.'):'')+(kind==='mixed'?L(' Lửa còn vàng một phần nên màu chưa rõ.',' The flame is still partly yellow, so the colour is muddied.'):''));}
function useLighter(lighter,t){
 if(t.type==='loop')return flameTest(t,lighter);
 if(t.type==='bunsen'){Workbench.checkpoint();t.power=true;t.air??=0;lit={uid:lighter.uid,until:performance.now()+900,color:'#ffb347'};save();info();return say(L('Đèn Bunsen đã cháy. Châm khi lỗ khí đóng nên lửa vàng; kéo điểm Lỗ khí (hoặc bấm Mở lỗ khí) để có lửa xanh.','The Bunsen burner is lit. It was lit with the air hole closed, so the flame is yellow; drag the Air hole point (or Open air hole) for a blue flame.'))}
 Workbench.checkpoint();const r=E.ignite(t);lit={uid:lighter.uid,until:performance.now()+1200,color:'#ffb347'};handleReactions(t,r.events);
 const msg={burning:L('Cồn '+r.pct?.toFixed(0)+' % bắt cháy. Đậy nắp để dập lửa.','Ethanol '+r.pct?.toFixed(0)+' % catches fire. Cover it to put it out.'),
  pop:L('Bốp! Khí H₂ trong bình cháy với oxi không khí.','Pop! The H₂ burns with air.'),
  'too-dilute':L('Không bắt cháy: cồn '+r.pct?.toFixed(0)+' % có điểm chớp cháy ≈ '+(Number.isFinite(r.flash)?r.flash.toFixed(0)+' °C':'quá cao')+', cao hơn nhiệt độ mẫu.','Does not ignite: '+r.pct?.toFixed(0)+' % ethanol has a flash point above the sample temperature.'),
  'no-fuel':L('Không cháy: mẫu không có nhiên liệu. Muối và nước không cháy — muốn xem màu lửa của ion kim loại, dùng que thử màu lửa.','No combustion: no fuel. Salts and water do not burn — use the flame-test loop to see metal-ion colours.'),
  closed:L('Bình đang đậy nắp: không có oxi để cháy.','The vessel is closed: no oxygen to burn.'),already:L('Mẫu đang cháy.','Already burning.')}[r.result];
 if(['metalCopper','zinc','iron','magnesium','silver','sodium'].some(k=>(t.solid?.[k]||0)>1e-9)&&r.result==='no-fuel')return say(L('Chưa được mô phỏng: đốt kim loại bằng ngọn lửa (ngoài đời Mg cháy sáng chói, Na cháy lửa vàng).','Not simulated: burning metals in a flame (in reality Mg burns brilliantly, Na with a yellow flame).'));
 say(msg);save();info();}
function useLoop(loop,t){
 if(t.type==='lighter')return flameTest(loop,t);
 if(t.type==='bunsen')return t.power?flameTest(loop,t):say(L('Đèn Bunsen chưa cháy: kéo bật lửa đến đèn hoặc bấm Châm đèn.','The burner is not lit: drag the lighter onto it or press Light.'));
 // HCl cleans the loop; any other sample adds its flame-test elements (contamination is kept on purpose).
 if((t.ions?.H||0)>1e-6&&(t.ions?.Cl||0)>1e-6&&!elementsIn(t).length){loop.sample=[];return say(L('Đã làm sạch que bằng HCl.','Loop cleaned in HCl.'));}
 const els=elementsIn(t);loop.sample=[...new Set([...(loop.sample||[]),...els])];
 say(els.length?L('Que đã dính mẫu ('+els.join(', ')+'). Kéo que vào ngọn lửa đèn Bunsen (hoặc bật lửa) để thử màu.','Loop loaded ('+els.join(', ')+'). Drag it into the Bunsen flame (or onto the lighter).')+((loop.sample.length>els.length)?L(' Que chưa làm sạch nên còn lẫn mẫu cũ.',' The loop still carries the previous sample.'):''):L('Mẫu này không có ion cho màu lửa đặc trưng.','This sample has no flame-test ion.'));save();}
const previousDrop=drop;drop=function(){const o=drag?.o;previousDrop();if(!o||!items.includes(o)||!['lighter','loop'].includes(o.type))return;const t=nearest(o);if(!t)return;
 if(o.type==='lighter')useLighter(o,t);else useLoop(o,t);info();};
// Drawing: tools, the lighter's flame, burning vessels (ethanol blue, tinted by metal-ion emission) and drop targets.
function flame(c,x,y,h,color,t){for(let i=0;i<3;i++){const k=1-i*.3,w=(9-i*2)*k,dy=Math.sin(t/90+i)*2;c.fillStyle=i===2?'#ffffffcc':color+(i?'cc':'88');
 c.beginPath();c.moveTo(x-w,y);c.quadraticCurveTo(x-w*.7,y-h*.55*k,x+dy,y-h*k);c.quadraticCurveTo(x+w*.7,y-h*.55*k,x+w,y);c.fill();}}
const oldSprite=sprite;sprite=function(c,o,onTable=true){const now=performance.now(),target=drag&&['lighter','loop'].includes(drag.o.type)?nearest(drag.o):null;
 if(o===target){c.save();c.fillStyle='#ffd25a33';c.fillRect(-42,-height(o)-10,84,height(o)+16);c.restore();}
 if(o.type==='lighter'){c.save();c.rotate(o.angle||0);rect(c,-8,-34,16,34,'#5b4fc9');rect(c,-8,-34,16,4,'#8f84ff');rect(c,-5,-42,10,8,'#b9c3d6');rect(c,-2,-46,4,4,'#6d7891');rect(c,-6,-26,3,18,'#ffffff22');
  if(lit?.uid===o.uid&&now<lit.until)flame(c,0,-46,22,lit.color,now);c.restore();return;}
 if(o.type==='bunsen'){const st=window.FireFX.bunsen(o);rect(c,-22,-5,44,5,'#2a3150');rect(c,-6,-100,12,95,'#9aa8bf');rect(c,-8,-34,16,12,'#7e8aa8');if(st.kind!=='off')flame(c,0,-102,st.kind==='blue'?26:42,st.color,now);return;}
 if(o.type==='loop'){c.save();c.rotate(o.angle||0);rect(c,-3,-26,6,26,'#8a6b4f');rect(c,-1,-64,2,38,'#c7ccd6');c.strokeStyle='#d7dbe4';c.lineWidth=2;c.beginPath();c.arc(0,-68,4,0,7);c.stroke();
  if(o.sample?.length){c.fillStyle=flameOf(o.sample).color;c.beginPath();c.arc(0,-68,2.5,0,7);c.fill();}c.restore();return;}
 oldSprite(c,o,onTable);
 if(o.burning){const els=elementsIn(o),col=els.length?flameOf(els,noChloride(o)).color:'#7fb2ff';flame(c,0,-height(o)+4,28,col,now);}};
// For the 3D bench: lighter flame, burning vessels, a loaded loop and the drop target while dragging a flame tool.
// Bunsen state for drawing: flame kind, colour (tinted while a loaded loop is in it) and where the loop is held during a test.
function bunsenState(o){const now=performance.now(),k=flameKind(o),tint=lit?.uid===o.uid&&now<lit.until&&lit.loop?lit.color:null,a=o.air??0;let color=k==='yellow'?'#ffb32e':k==='mixed'?'#c9a6ff':'#6f8dff';return{kind:k,air:a,tint,masked:!!lit?.masked&&!!tint,color:tint&&k!=='yellow'?tint:color}}
function hold(o){if(o.type!=='loop'||!lit?.loop||lit.loop!==o.uid||performance.now()>=lit.until)return null;const b=items.find(i=>i.uid===lit.uid);return b?{x:b.x-57,y:b.y,el:77,angle:.95}:null}
function actions(add,o){if(o.type!=='bunsen')return;
 add(o.power?'■ Tắt đèn':'🔥 Châm đèn',o.power?'■ Turn off':'🔥 Light',()=>{if(o.power){o.power=false;return say(L('Đã khóa gas, đèn tắt.','Gas off, burner out.'))}const l=items.find(i=>i.type==='lighter');if(!l)return say(L('Cần một bật lửa trên bàn để châm đèn.','Place a lighter on the bench to light the burner.'));useLighter(l,o)});
 add('◐ Mở lỗ khí','◐ Open air hole',()=>{o.air=1;say(describe(o))});add('◑ Đóng lỗ khí','◑ Close air hole',()=>{o.air=0;say(describe(o))});}
// Dock button: a ready flame-test bench (burner, lighter, loop, HCl for cleaning, 1 M LiCl / NaCl / KCl / CuCl₂ in test tubes).
function setupFlameTests(){if(items.length>30)return say(L('Bàn đang nhiều đồ. Cất bớt rồi bày bộ thử màu lửa.','The bench is crowded. Store some items first.'));Workbench.checkpoint();stop();
 const place=(id,x,y)=>{const o=make(TOOLS.find(d=>d.id===id),x,y);items.push(o);return o};const burner=place('bunsen',520,420);burner.air=0;place('lighter',630,470);place('loop',420,470);
 const hcl=place('beaker',320,440);Object.assign(hcl,E.create('acid',40,1));hcl.cap=250;hcl.label='HCl 1 M';
 [['lithiumChloride','LiCl'],['salt','NaCl'],['potassiumChloride','KCl'],['copperChloride','CuCl₂']].forEach(([id,f],i)=>{const t=place('tube',380+i*75,590);Object.assign(t,E.create(id,10,1));t.cap=30;t.label=f+' 1 M';t.closed=false});
 selected=burner;save();info();event(L('Bày bộ thử màu lửa: đèn Bunsen, bật lửa, que, HCl 1 M và 4 ống muối 1 M.','Flame-test bench: Bunsen burner, lighter, loop, 1 M HCl and four 1 M salt tubes.'));
 say(L('1) Kéo bật lửa đến đèn. 2) Mở lỗ khí cho lửa xanh. 3) Nhúng que vào HCl để làm sạch, rồi vào một ống muối. 4) Kéo que vào ngọn lửa. Làm sạch que trước mỗi mẫu.','1) Drag the lighter onto the burner. 2) Open the air hole for a blue flame. 3) Dip the loop in HCl to clean it, then in a salt tube. 4) Drag the loop into the flame. Clean it before each sample.'))}
function mount(){const dock=document.getElementById('benchDock');if(!dock)return;let b=document.getElementById('flamePicker');if(!b){b=document.createElement('button');b.id='flamePicker';b.onclick=setupFlameTests;dock.append(b)}b.textContent=L('🔥 Thử màu lửa','🔥 Flame tests')}
mount();window.addEventListener('bwan-languagechange',mount);
window.FireFX={describe,actions,hold,ions:elementsIn,bunsen:bunsenState,lit:o=>lit?.uid===o.uid&&performance.now()<lit.until?lit.color:null,burnColor:o=>{const els=elementsIn(o);return els.length?flameOf(els,noChloride(o)).color:'#7fb2ff'},loopColor:o=>o.sample?.length?flameOf(o.sample)?.color:null,dropTarget:()=>drag&&['lighter','loop'].includes(drag.o.type)?nearest(drag.o):null};
inventory();
})();
