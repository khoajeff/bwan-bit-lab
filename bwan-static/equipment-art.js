/* BWAN pixel equipment. Drawing only: all positions are local to the base (0,0). */
(function(){'use strict';
const C={glass:'#a9c9ee',edge:'#bddaf5',shade:'#697eaa',shine:'#eff7ff88',body:'#394268',dark:'#17213e',purple:'#a891ef',metal:'#7e91af',ink:'#d3e2ff',warm:'#ffad7c'};
const dimensions={bottle:[50,91],micropipette:[25,120],cylinder:[38,110],volumetric:[60,115],funnel:[64,82],filterpaper:[54,28],spatula:[50,80],weighboat:[60,22],balance:[100,60],mortar:[70,58],tongs:[50,90],hotplate:[100,39],bath:[100,58],icebath:[100,58],stirplate:[100,39],stirbar:[26,8],stand:[70,136],clamp:[66,40],stopper:[26,24],tubing:[70,55],gasjar:[58,111],sep:[64,130],centrifuge:[100,75],condenser:[40,125],waste:[66,105],thermometer:[20,80],phmeter:[32,70],washbottle:[62,90],brush:[24,55]};
function r(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))}
function p(c,pts,col){c.fillStyle=col;c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(Math.round(x),Math.round(y)):c.moveTo(Math.round(x),Math.round(y)));c.closePath();c.fill()}
function outline(c,pts,color=C.edge,width=2){c.strokeStyle=color;c.lineWidth=width;c.lineJoin='miter';c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke()}
function text(c,s,x,y,size=7,color=C.ink){c.font=size+'px monospace';c.fillStyle=color;c.textAlign='left';c.fillText(String(s),x,y)}
function color(o){try{return window.ChemEngine?.appearance(o).color||o.color||'#81c6d6'}catch{return o.color||'#81c6d6'}}
function fraction(o){return Math.max(0,Math.min(1,(o.vol||0)/(o.cap||1)))}
// --- Liquid, solids, bubbles and vapour (v16). Animation state lives in a WeakMap so it is never saved with the bench.
const fx=new WeakMap(),METALS=['zinc','iron','metalCopper','magnesium','silver','beryllium','aluminium','calcium'];
// What a solid looks like: soluble-salt crystals are faceted, hydroxides are fluffy flocs, other precipitates a fine powder.
function kindOf(id){const s=window.ChemEngine?.species[id]||{};if(id==='ice')return'ice';if(['sodium','potassium','lithium'].includes(id))return'sodium';if(METALS.includes(id))return'metal';
 const m=s.mineral||{naclCrystal:'Halite',kno3Crystal:'Niter',bicarb:'Nahcolite'}[id];
 if(['naclCrystal','kno3Crystal','bicarb','na2CO3','glucose','sucrose'].includes(id)||window.Geochem?.PHASE[m]?.molal||/·/.test(s.formula||''))return'crystal';
 return/\(OH\)/.test(s.formula||'')?'floc':'powder';}
function solidList(o){return Object.entries(o.solid||{}).filter(([,n])=>n>1e-5).map(([id,amount])=>{const s=window.ChemEngine?.species[id]||{};return{id,amount,kind:kindOf(id),color:s.color||'#d9d4e8',formula:s.formula||''}});}
// Tilted vessel: rotate its outline into the bench frame and find the level line that holds the same liquid area.
function clipBelow(q,L){const out=[];q.forEach((a,i)=>{const b=q[(i+1)%q.length],ia=a[1]>=L,ib=b[1]>=L;if(ia)out.push(a);if(ia!==ib){const k=(L-a[1])/(b[1]-a[1]);out.push([a[0]+k*(b[0]-a[0]),L]);}});return out;}
function area(q){let s=0;q.forEach((a,i)=>{const b=q[(i+1)%q.length];s+=a[0]*b[1]-b[0]*a[1];});return Math.abs(s)/2;}
function level(pts,top,ang){const A=area(clipBelow(pts,top)),cs=Math.cos(ang),sn=Math.sin(ang),q=pts.map(([a,b])=>[a*cs-b*sn,a*sn+b*cs]);let lo=Math.min(...q.map(p=>p[1])),hi=Math.max(...q.map(p=>p[1]));
 for(let i=0;i<24;i++){const m=(lo+hi)/2;if(area(clipBelow(q,m))>A)lo=m;else hi=m;}
 const L=(lo+hi)/2,wet=clipBelow(q,L),xs=wet.map(p=>p[0]),rim=wet.filter(p=>Math.abs(p[1]-L)<.01).map(p=>p[0]),x0=Math.min(...xs),x1=Math.max(...xs);
 return{L,x0,x1,bottom:Math.max(...wet.map(p=>p[1])),s0:rim.length?Math.min(...rim):x0,s1:rim.length?Math.max(...rim):x1};}
function liquid(c,o,pts,x,y,w,h){const f=fraction(o),st=fx.get(o)||{},now=performance.now();fx.set(o,st);
 if(Math.abs((o.vol||0)-(st.vol??o.vol??0))>.02)st.wave=now;st.vol=o.vol;if(o.stirring!==st.stir){if(st.stir!==undefined&&o.stirring!=null)st.wave=now;st.stir=o.stirring;}
 const top=y+h-h*f;st.geo={x,y,w,h,top,f};if(!f)return;
 const boiling=(o.temperature??25)>=(window.ChemEngine?.hclVapour?.(o)?.bp??100)-2,A=Math.max(st.wave?2.6*Math.exp(-(now-st.wave)/650):0,boiling?1.3:0);
 c.save();c.beginPath();pts.forEach(([a,b],i)=>i?c.lineTo(a,b):c.moveTo(a,b));c.closePath();c.clip();
 // The clip stays in the vessel frame; the liquid is drawn in the bench frame so gravity keeps its surface level.
 const ang=o.angle||0;let X=x,W=w,B=y+h,T=top;if(Math.abs(ang)>.01){const lv=level(pts,top,ang);c.rotate(-ang);X=lv.x0;W=lv.x1-lv.x0;B=lv.bottom;T=lv.L;Object.assign(st.geo,{ang,L:lv.L,s0:lv.s0,s1:lv.s1});}
 const wave=xx=>Math.round(T+A*Math.sin(xx*.35+now*.012)+A*.4*Math.sin(xx*.9-now*.02));
 const body=dy=>{c.beginPath();c.moveTo(X,B);for(let xx=X;xx<X+W;xx+=2)c.lineTo(xx,wave(xx)+dy);c.lineTo(X+W,wave(X+W)+dy);c.lineTo(X+W,B);c.closePath();c.fill();};
 c.globalAlpha=.78;c.fillStyle=color(o);body(0);
 // Suspended precipitate clouds the liquid after mixing or stirring, then clears as it settles.
 const cloud=solidList(o).filter(p=>p.kind==='powder'||p.kind==='floc'),settle=o.settling??1;
 if(cloud.length&&settle<1){c.globalAlpha=Math.min(.65,1-Math.exp(-(1-settle)*cloud.reduce((a,p)=>a+p.amount,0)/Math.max(o.vol,.01)/3e-4));/* suspended mol/L; ~0.3 mM (≈30 mg/L CaCO₃) already clouds a 5 cm beaker (visual estimate) */c.fillStyle=cloud[0].color;body(1);}
 c.globalAlpha=1;for(let xx=X;xx<X+W;xx+=2)r(c,xx,wave(xx),2,1,'#f0faff77');
 // Carbonate made from air CO₂ forms where the gas dissolves: a white film (váng) on the surface.
 const film=o.airCO2>1e-4&&cloud.find(p=>/CO₃/.test(p.formula));if(film){c.globalAlpha=Math.min(.85,1-Math.exp(-film.amount/.05));for(let xx=X;xx<X+W;xx+=2)r(c,xx,wave(xx)-1,2,2,film.color);c.globalAlpha=1;}
 bubbles(c,o,X,W,B,T,now,boiling);c.restore();}
// Reaction gas: small steady streams from the solids or the bottom. Boiling: bigger, faster bubbles that burst at the surface.
function bubbles(c,o,x,w,bottom,top,now,boiling){const gas=o.bubbleAt?Math.max(0,Math.min(1,1-(Date.now()-o.bubbleAt)/6000)):0; // clamped: a future timestamp (clock skew) must not draw millions of bubbles
 const draw=(n,speed,size,col)=>{for(let i=0;i<n;i++){const ph=(now/speed+i*.37)%1,bx=Math.round(x+4+((i*13)%Math.max(4,w-8))+Math.sin(ph*6+i)*1.5),by=Math.round(bottom-3-ph*(bottom-top-2)),s=Math.max(1,Math.round(size*(.6+ph*.6)));
  if(ph>.94){r(c,bx-1,top-1,s+2,1,'#ffffffaa');continue;}r(c,bx,by,s,s,col);r(c,bx,by,1,1,'#ffffffcc');}};
 if(gas>0)draw(Math.ceil(8*gas),900,2,'#e8f4ffaa');if(boiling&&(o.vol||0)>0)draw(7,520,3,'#ffffff88');}
// Settled solids drawn in the vessel's own frame: powder bed, fluffy flocs, faceted crystals, sunken metal, floating Na and ice.
function solids(c,o){const g=fx.get(o)?.geo;if(!g)return;const list=solidList(o),now=performance.now(),settle=o.settling??1,inLiquid=g.f>0;let bed=g.y+g.h;c.save();
 for(const p of list.filter(p=>p.kind==='powder'||p.kind==='floc')){const hgt=Math.max(1,Math.min(16,p.amount*(p.kind==='floc'?4:1.6)))*Math.max(.15,settle);
  if(p.kind==='floc'){for(let i=0;i<Math.ceil(g.w/4);i++){const bx=g.x+1+i*4,bh=Math.max(1,Math.round(hgt*(.6+.4*Math.abs(Math.sin(i*1.7)))));c.globalAlpha=.8;r(c,bx,bed-bh,4,bh,p.color);c.globalAlpha=.35;r(c,bx+1,bed-bh-2,2,2,p.color);}}
  else{c.globalAlpha=1;c.fillStyle=p.color;c.beginPath();c.moveTo(g.x,bed);for(let xx=g.x;xx<=g.x+g.w;xx+=2)c.lineTo(xx,Math.round(bed-Math.max(1,hgt+Math.sin(xx*1.3))));c.lineTo(g.x+g.w,bed);c.closePath();c.fill();for(let xx=g.x+1;xx<g.x+g.w;xx+=5)r(c,xx,Math.round(bed-hgt/2),1,1,'#00000022');}
  bed-=hgt;}
 c.globalAlpha=1;let k=0;
 const xtal=list.filter(p=>p.kind==='crystal').map(p=>({p,n:Math.min(10,Math.max(1,Math.ceil(Math.sqrt(p.amount)*1.2))),s:Math.round(Math.max(3,Math.min(7,2+Math.cbrt(p.amount)*1.2))),shape:/NaCl|KCl/.test(p.formula)?'cube':/KNO₃/.test(p.formula)?'needle':'block'}));
 const queue=[];for(let i=0;i<14;i++)for(const q of xtal)if(i<q.n)queue.push(q);
 let cx=g.x+2,row=bed;const step=Math.max(4,...xtal.map(q=>q.s))+1;
 for(const q of queue){const s=q.s,p=q.p;if(cx+s>g.x+g.w-1){cx=g.x+2+(row%3);row-=step-1;if(row<bed-30)break;/* the pile stays a bed, never fills the vessel */}const cy=Math.round(row-s);
  if(q.shape==='cube'){r(c,cx,cy,s,s,p.color);r(c,cx,cy,s,1,'#ffffffcc');r(c,cx,cy,1,s,'#ffffff88');r(c,cx+s-1,cy+1,1,s-1,'#00000033');}
  else if(q.shape==='needle'){for(let j=0;j<s*2;j++)r(c,cx+Math.floor(j/3),cy+s-j,2,1,j%3?p.color:'#ffffffbb');}
  else{for(let j=0;j<s;j++)r(c,cx+Math.floor(j/2),cy+j,s,1,j===0?'#ffffffaa':p.color);r(c,cx+s+Math.floor(s/2)-1,cy+1,1,s-1,'#00000033');}
  cx+=s+(q.shape==='block'?Math.ceil(s/2):1);}
 for(const p of list.filter(p=>p.kind==='metal')){const n=Math.min(6,Math.max(1,Math.ceil(p.amount*2)));for(let i=0;i<n;i++){const mx=Math.round(g.x+4+(i*9)%Math.max(4,g.w-8));r(c,mx,bed-3,5,3,p.color);r(c,mx,bed-3,2,1,'#ffffffcc');}}
 const tilt=inLiquid&&g.ang,fl=tilt?{x:g.s0,w:g.s1-g.s0,top:g.L}:g;if(tilt)c.rotate(-g.ang);
 for(const p of list.filter(p=>p.kind==='ice')){const n=Math.min(4,Math.max(1,Math.ceil(p.amount/70)));for(let i=0;i<n;i++){const ix=Math.round(fl.x+3+(i*12)%Math.max(4,fl.w-10)),iy=inLiquid?Math.round(fl.top-2+Math.sin(now/600+i)):Math.round(bed-7);c.globalAlpha=.85;r(c,ix,iy,8,7,'#e8f6ff');r(c,ix,iy,8,1,'#ffffff');r(c,ix+7,iy+1,1,6,'#a9c9ee');}}
 for(const p of list.filter(p=>p.kind==='sodium')){c.globalAlpha=1;const tri=2/Math.PI*Math.asin(Math.sin(now/75)),sx=Math.round(fl.x+fl.w/2+(inLiquid?tri*fl.w*.38:0)),sy=inLiquid?Math.round(fl.top-2):Math.round(bed-3);
  if(inLiquid){for(let i=1;i<=5;i++){const tx=Math.round(fl.x+fl.w/2+2/Math.PI*Math.asin(Math.sin((now-i*35)/75))*fl.w*.38);r(c,tx-1,sy+1,3,1,'#ffffff99');}
   r(c,sx-3,sy-6,6,5,'#ffb72b88');r(c,sx-2,sy-5,4,4,'#ffd166');r(c,sx-1,sy-7,2,3,'#fff7cc');
   for(let i=0;i<8;i++){const ph=(now/180+i*.13)%1,ang=-.3-i*.35,spX=Math.round(sx+Math.cos(ang)*ph*16),spY=Math.round(sy-2-Math.sin( Math.abs(ang))*ph*18+ph*ph*12);r(c,spX,spY,i%2?2:1,i%2?2:1,ph<.5?'#fff3a1':'#ff7b24');}}
  r(c,sx-2,sy-1,5,4,'#eef4ff');r(c,sx-1,sy-2,3,6,'#dde6f5');r(c,sx-1,sy-1,2,2,'#ffffff');}
 c.restore();}
// Water vapour above an open hot liquid: soft white puffs, denser as it approaches boiling.
function vapour(c,o){const T=o.temperature??25,burst=o.popAt?Math.max(0,Math.min(1,1-(Date.now()-o.popAt)/800)):0,k=Math.max(burst,(o.vol||0)>0&&!o.closed?Math.max(0,Math.min(1,(T-40)/55)):0);
 // Concentrated HCl fumes: HCl meets room humidity as a fine acid mist (stronger for a moment right after opening).
 const hv=(o.vol||0)>0&&!o.closed&&window.ChemEngine?.hclVapour?.(o),fresh=o.openAt?Math.max(0,Math.min(1,1-(Date.now()-o.openAt)/1500)):0,m=hv?Math.min(1,hv.mist*(1+fresh)):0;
 if(k<=0&&m<=0)return;const top=-(dimensions[o.type]?.[1]||80),now=performance.now(),n=k>0?2+Math.round(k*5):0;
 // Puffs rise straight up from the mouth even when the vessel is tilted (a popped stopper adds a short burst).
 const a=o.angle||0,mx=-top*Math.sin(a),my=top*Math.cos(a);c.save();c.rotate(-a);
 for(let i=0;i<n;i++){const ph=(now/(1900-k*800)+i/n)%1,s=Math.round(2+ph*5),vx=Math.round(mx+Math.sin(ph*5+i*2.1)*(3+ph*8)-s/2),vy=Math.round(my-4-ph*34);c.globalAlpha=(1-ph)*.4*k+.04;r(c,vx,vy,s,s,'#f2f6ff');r(c,vx+1,vy-1,Math.max(1,s-2),1,'#ffffff');}
 // The mist rolls over the lip to both sides and sinks a little: it is denser than air.
 for(let i=0,q=m>0?2+Math.round(m*7):0;i<q;i++){const ph=(now/2600+i/q)%1,side=i%2?1:-1,s=Math.round(2+ph*5),vx=Math.round(mx+side*(2+ph*16)+Math.sin(ph*4+i)*2-s/2),vy=Math.round(my-3-Math.sin(ph*Math.PI)*8+ph*6);c.globalAlpha=(1-ph)*.55*m+.04;r(c,vx,vy,s,Math.max(2,s-1),'#eef2f8');r(c,vx+1,vy+1,Math.max(1,s-2),Math.max(1,s-3),'#ffffff');}
 c.restore();}
function ticks(c,x,top,bottom,n=10,wide=8){for(let i=0;i<=n;i++){const y=top+(bottom-top)*i/n;r(c,x,y,i%5===0?wide:wide-3,1,C.edge);if(i%5===0)text(c,i,x+wide+3,y+2,5,'#a4b9df')}}
function glass(c,pts){p(c,pts,'#b8d5ff15');outline(c,[...pts,pts[0]],C.glass,2)}
function shine(c,x,y,h){r(c,x,y,2,h,C.shine);r(c,x+3,y,1,Math.max(3,h*.35),'#d5eaff33')}
function knob(c,x,y,on){r(c,x-6,y-6,12,12,C.dark);r(c,x-4,y-5,8,10,C.metal);r(c,x-1,y-4,2,5,on?C.warm:C.ink)}
function cap(c,x,y,w=24){r(c,x,y,w,7,C.purple);r(c,x,y,w,2,'#d5c1ff');for(let i=3;i<w-2;i+=4)r(c,x+i,y+3,1,3,'#65559d')}
function base(c,w,h=16){r(c,-w/2,-h,w,h,C.body);r(c,-w/2,-h,w,3,'#8b91bd');r(c,-w/2+5,-2,10,3,C.dark);r(c,w/2-15,-2,10,3,C.dark)}
function draw(c,o,tick=0){if(!dimensions[o.type])return false;c.save();c.imageSmoothingEnabled=false;const f=fraction(o),on=!!o.power;
switch(o.type){
case 'bottle':{
 // Reagent bottle: glass body + shoulder, threaded neck, opaque label in front of the liquid, 20 mL graduations, screw cap only while closed.
 const pts=[[-22,-59],[22,-59],[22,-2],[-22,-2]],body=[[-10,-71],[-24,-61],[-24,-1],[24,-1],[24,-61],[10,-71]];
 p(c,body,'#b8d5ff16');liquid(c,o,pts,-22,-59,44,57);outline(c,[...body,body[0]],C.glass,2);r(c,-23,-2,46,2,C.shade);
 r(c,-10,-83,20,12,'#b8d5ff1c');r(c,-11,-84,2,13,C.glass);r(c,9,-84,2,13,C.shade);for(let y=-80;y<-72;y+=3)r(c,-9,y,18,1,'#d5e6ff4d');
 shine(c,-19,-56,24);for(let i=1;i<5;i++)r(c,16,Math.round(-2-57*i/5),i%2?4:6,1,'#d3e2ffaa');
 r(c,-21,-43,42,26,'#252c51');r(c,-21,-43,42,2,C.purple);r(c,-21,-19,42,2,C.purple);text(c,String(o.formula||'').slice(0,7),-18,-30,10,'#eef2ff');if(o.stockM)text(c,o.stockM+' M',-18,-22,6,'#b3c0ea');
 if(o.closed!==false){r(c,-13,-92,26,9,C.purple);r(c,-13,-92,26,2,'#d5c1ff');for(let x=-11;x<12;x+=3)r(c,x,-89,1,5,'#65559d');r(c,-13,-84,26,1,'#4f437f');}
 else{r(c,-11,-85,22,2,C.edge);r(c,-8,-84,16,2,'#192343');}
 vapour(c,o);break}
case 'micropipette':
 r(c,-7,-110,14,65,'#c7d5ee');r(c,-7,-110,14,4,'#eef4ff');r(c,4,-106,3,52,'#8a91bb');r(c,-9,-116,18,6,C.purple);r(c,-3,-120,6,4,C.ink);r(c,-5,-88,10,22,C.dark);text(c,Math.round((o.volumeSetting||.1)*1000),-4,-77,6,'#a9e6e9');r(c,-4,-45,8,16,C.metal);p(c,[[-4,-29],[4,-29],[2,-7],[-2,-7]],'#bddcf599');if(o.tip!==false){p(c,[[-3,-29],[3,-29],[1,0],[-1,0]],'#deefffaa');if(f)r(c,-1,-7-f*15,2,f*15,color(o))}else r(c,-3,-28,6,3,C.shade);r(c,-11,-100,3,35,C.purple);break;
case 'cylinder':{
 const pts=[[-11,-105],[11,-105],[11,-13],[-11,-13]];glass(c,pts);liquid(c,o,pts,-10,-102,20,87);ticks(c,2,-94,-22,10,7);shine(c,-8,-97,48);r(c,-15,-108,30,3,C.edge);r(c,-15,-108,7,5,C.glass);r(c,-5,-13,10,7,C.glass);p(c,[[-20,-7],[17,-7],[21,-3],[21,0],[-20,0]],C.shade);r(c,-17,-7,34,2,C.edge);break}
case 'volumetric':{
 const pts=[[-7,-105],[7,-105],[7,-58],[13,-54],[22,-40],[27,-25],[27,-13],[20,-4],[-20,-4],[-27,-13],[-27,-25],[-22,-40],[-13,-54],[-7,-58]];glass(c,pts);liquid(c,o,pts,-26,-102,52,97);r(c,-9,-79,18,2,C.purple);shine(c,-4,-99,34);shine(c,-20,-33,16);r(c,-8,-108,16,3,C.edge);r(c,-18,-2,36,3,C.shade);text(c,'100',-10,-23);text(c,'mL',-7,-13,6);if(o.closed)cap(c,-8,-115,16);break}
case 'funnel':{
 const pts=[[-30,-77],[30,-77],[8,-43],[4,-38],[4,-4],[-4,-4],[-4,-38],[-8,-43]];glass(c,pts);r(c,-33,-80,66,3,C.edge);outline(c,[[-24,-73],[-3,-42],[-2,-10]],'#e5f0ff66',2);if(o.filterPaper)p(c,[[-26,-75],[26,-75],[0,-42]],'#e5e4f3');if(o.filterPaper){outline(c,[[-21,-72],[0,-45],[20,-72]],'#a9a5cb',1);r(c,-5,-54,10,4,'#928ca688')}if(f)liquid(c,o,pts,-29,-73,58,67);break}
case 'filterpaper':
 p(c,[[-27,-22],[-17,-28],[17,-28],[27,-22],[20,-10],[0,0],[-20,-10]],'#e7e5f3');outline(c,[[-22,-22],[0,-5],[22,-22]],'#b9b5d2',1);outline(c,[[0,-5],[0,-24]],'#c6c1dd',1);break;
case 'spatula':
 p(c,[[-4,-79],[2,-80],[7,-75],[5,-39],[1,-8],[-3,-7]],C.metal);r(c,-3,-75,2,34,'#dae8f5');p(c,[[-3,-10],[2,-10],[9,-4],[8,1],[-9,1],[-10,-4]],'#c0d2e6');r(c,-6,-5,12,3,'#7e91ad');break;
case 'weighboat':
 p(c,[[-30,-19],[-23,-23],[24,-23],[31,-18],[24,-1],[-23,-1]],'#c6d6ef');p(c,[[-23,-18],[24,-18],[18,-6],[-17,-6]],'#8e9dbd');outline(c,[[-29,-18],[-22,-3],[23,-3],[30,-18]],'#e4efff',2);if(Object.values(o.solid||{}).some(v=>v>0)){p(c,[[-12,-8],[-5,-15],[5,-14],[14,-8]],o.color||'#e8e6d6');r(c,-4,-13,5,2,'#ffffff99')}break;
case 'balance':
 base(c,100,28);p(c,[[-47,-28],[-36,-37],[36,-37],[48,-28]],'#818bab');r(c,-31,-42,62,5,'#ccd5e9');r(c,-26,-46,52,4,'#8898b9');r(c,-42,-22,47,14,'#0c2538');text(c,(o.reading||0).toFixed(3),-38,-12,9,'#9de6cd');text(c,'g',-1,-12,7,'#9de6cd');r(c,14,-21,15,7,C.purple);text(c,'T',18,-15,6,C.ink);r(c,34,-21,7,7,on?'#80dcc5':'#657795');r(c,-35,-3,69,1,'#202d4d');break;
case 'mortar':
 p(c,[[-32,-29],[-26,-12],[-16,-3],[17,-3],[28,-13],[35,-29]],'#9ca7c8');p(c,[[-32,-29],[-24,-35],[26,-35],[35,-29],[26,-24],[-25,-24]],'#e2e5f2');p(c,[[-22,-29],[-17,-31],[19,-31],[25,-29],[19,-26],[-17,-26]],'#565f85');r(c,-15,-3,33,3,'#667797');p(c,[[0,-29],[16,-58],[23,-55],[10,-27]],'#c0cce4');outline(c,[[16,-55],[4,-29]],'#f0f3ff',2);break;
case 'tongs':
 outline(c,[[-4,-87],[-10,-78],[-18,-25],[-22,-12],[-17,-2],[-11,-2]],C.metal,4);outline(c,[[4,-87],[10,-78],[18,-25],[22,-12],[17,-2],[11,-2]],C.metal,4);r(c,-5,-89,10,6,'#d1ddf0');r(c,-19,-20,5,10,C.purple);r(c,14,-20,5,10,C.purple);break;
case 'hotplate':case 'stirplate':
 base(c,100,25);r(c,-45,-33,90,8,'#9399ba');r(c,-40,-35,80,3,on&&o.type==='hotplate'?'#b97380':'#d4d9e8');for(let x=-25;x<=25;x+=10)r(c,x,-34,4,1,'#a7adc6');knob(c,-27,-12,on);knob(c,31,-12,on);r(c,-13,-21,32,13,'#111e3e');text(c,o.type==='stirplate'?(on?'600':'0'):(Math.round(o.temperature||25)+'°'),-9,-12,8,on?'#b7ede5':'#95a5c6');if(on){r(c,-44,-15,3,3,'#a8ecc6');if(o.type==='hotplate'&&o.temperature>40){for(let i=0;i<3;i++){const yy=-40-((tick*.03+i*8)%20);r(c,-21+i*21,yy,2,5,'#eeb6c04d')}}}break;
case 'bath':case 'icebath':{
 base(c,100,33);p(c,[[-50,-50],[-39,-58],[39,-58],[50,-50],[40,-41],[-40,-41]],'#b2b8d0');p(c,[[-40,-50],[-33,-54],[33,-54],[40,-50],[33,-44],[-33,-44]],'#5d9cc6');r(c,-47,-45,94,12,'#5c6f96');r(c,-40,-30,36,17,C.dark);text(c,Math.round(o.temperature??(o.type==='icebath'?0:25))+' °C',-36,-19,8,'#ace2ef');knob(c,29,-20,on);r(c,-47,-42,94,2,'#b8d7ee');if(o.type==='icebath'){for(let i=0;i<5;i++){const x=-32+i*14,y=-53+(i%2)*4;p(c,[[x,y],[x+4,y-5],[x+12,y-5],[x+14,y],[x+10,y+5],[x+2,y+5]],'#c8edff');p(c,[[x+2,y],[x+6,y-3],[x+11,y-3],[x+9,y+2]],'#effaff');r(c,x+4,y+3,6,1,'#8ebddc')}r(c,22,-24,2,9,'#d6f7ff');r(c,18,-20,10,2,'#d6f7ff');r(c,19,-23,8,1,'#b2dfee');r(c,19,-17,8,1,'#b2dfee')}break}
case 'stirbar':
 p(c,[[-13,-6],[-10,-8],[10,-8],[13,-5],[13,-2],[10,0],[-10,0],[-13,-2]],'#dce6f6');r(c,-8,-7,16,2,'#ffffff');r(c,-1,-7,2,7,'#b3c2dc');break;
case 'stand':
 base(c,70,7);r(c,20,-132,5,125,C.metal);r(c,20,-132,2,123,'#d4ddf2');r(c,16,-136,13,5,'#8e9fb9');r(c,-11,-88,40,5,C.metal);r(c,-15,-92,9,13,C.purple);r(c,28,-91,8,12,C.shade);r(c,-27,-87,16,3,'#b8c8dd');break;
case 'clamp':
 r(c,-27,-26,42,5,C.metal);r(c,-30,-32,9,17,C.purple);r(c,6,-31,8,15,'#b3c7e1');outline(c,[[13,-29],[26,-37],[32,-34],[27,-26],[15,-22]],C.metal,4);outline(c,[[13,-22],[26,-13],[31,-17],[27,-24]],C.metal,4);r(c,-31,-37,10,4,C.ink);r(c,-28,-15,4,13,C.shade);break;
case 'stopper':
 p(c,[[-13,-23],[13,-23],[9,-3],[-9,-3]],'#9b81bc');r(c,-13,-25,26,4,'#ccb5e8');r(c,-8,-20,3,13,'#b9a1d2');r(c,-10,-3,20,3,'#65577f');if(o.port)r(c,-2,-25,4,18,C.dark);break;
case 'tubing':
 outline(c,[[-32,-4],[-32,-35],[-24,-46],[14,-46],[28,-34],[28,-5]],'#817cba',7);outline(c,[[-33,-4],[-33,-35],[-25,-47],[14,-47],[27,-34],[27,-5]],'#c3b7ed',2);r(c,-35,-5,7,5,'#9eaccc');r(c,25,-5,7,5,'#9eaccc');break;
case 'gasjar':{
 const pts=[[-22,-104],[22,-104],[22,-4],[-22,-4]];glass(c,pts);liquid(c,o,pts,-20,-101,40,95);r(c,-25,-106,50,3,C.edge);r(c,-25,-4,50,4,C.glass);shine(c,-17,-97,59);if(o.closed){r(c,-29,-111,58,5,'#b9cbea');r(c,-27,-111,54,1,'#f2f5ff')}ticks(c,8,-91,-19,6,7);break}
case 'sep':{
 const pts=[[-6,-113],[6,-113],[6,-102],[20,-94],[29,-77],[29,-60],[23,-45],[6,-24],[-6,-24],[-23,-45],[-29,-60],[-29,-77],[-20,-94],[-6,-102]];glass(c,pts);liquid(c,o,pts,-27,-98,54,73);shine(c,-21,-83,22);r(c,-3,-24,6,18,C.glass);r(c,-14,-23,28,4,C.purple);r(c,-8,-28,5,15,C.purple);r(c,-2,-6,4,6,C.edge);if(o.closed)cap(c,-9,-122,18);else r(c,-9,-116,18,3,C.edge);break}
case 'centrifuge':
 base(c,100,46);p(c,[[-48,-46],[-37,-58],[36,-58],[49,-46]],'#8991b8');r(c,-33,-61,66,6,C.purple);r(c,-28,-63,56,2,'#d7c3fb');r(c,-40,-39,49,16,C.dark);text(c,on?'3000':'0',-34,-28,9,'#acd7df');text(c,'rpm',-5,-18,6,'#b1c0df');knob(c,28,-27,on);r(c,-40,-11,49,3,'#647396');if(!o.closed){p(c,[[-34,-60],[-30,-75],[34,-75],[38,-60]],'#6c679c');r(c,-27,-71,55,7,'#242a52');r(c,-22,-56,44,5,C.dark);for(let i=0;i<5;i++)r(c,-19+i*8,-55,4,5,'#b6c9e2')}break;
case 'condenser':{
 r(c,-3,-124,6,120,'#c7dcec88');const pts=[[-12,-108],[12,-108],[12,-18],[-12,-18]];glass(c,pts);r(c,-10,-102,20,77,'#75c5ed33');r(c,-3,-119,2,110,C.shine);for(let j=0;j<7;j++){r(c,-8,-99+j*10,16,2,'#adc9e58c');r(c,-8,-97+j*10,3,6,'#adc9e58c');r(c,5,-93+j*10,3,4,'#adc9e58c')}r(c,-20,-31,9,5,C.glass);r(c,11,-98,9,5,C.glass);r(c,-20,-31,3,11,C.glass);r(c,17,-105,3,11,C.glass);r(c,-7,-124,14,3,C.edge);r(c,-7,-5,14,3,C.edge);break}
case 'thermometer':{
 p(c,[[-4,-80],[4,-80],[4,-13],[8,-9],[8,-3],[4,0],[-4,0],[-8,-3],[-8,-9],[-4,-13]],'#bbd9f0b0');outline(c,[[-4,-78],[-4,-12],[-7,-8],[-7,-3],[-3,-1],[3,-1],[7,-3],[7,-8],[4,-12],[4,-78]],C.edge,1);r(c,-2,-77,4,63,'#29385b');const level=Math.min(60,Math.max(3,((o.temperature??25)+10)*.45));r(c,-1,-14-level,2,level+8,'#f197a7');r(c,-4,-9,8,6,'#f197a7');r(c,-3,-8,2,3,'#ffd9dc');ticks(c,3,-72,-20,10,5);shine(c,-3,-75,45);break}
case 'phmeter':
 r(c,-14,-69,28,43,'#bccce3');r(c,-14,-69,28,5,C.purple);r(c,-9,-58,18,15,C.dark);text(c,o.reading!=null?Number(o.reading).toFixed(1):'pH',-7,-48,8,'#a7e5ce');r(c,-9,-38,8,5,'#9b87ce');r(c,3,-38,6,5,'#8494b0');r(c,-7,-26,14,14,'#e0e8f4');r(c,-4,-12,8,11,'#a5c5d7');r(c,-3,-5,6,5,'#d7bb8e');r(c,-12,-65,2,24,'#f0f7ff77');break;
case 'washbottle':{
 const pts=[[-12,-67],[12,-67],[21,-56],[23,-12],[18,-3],[-18,-3],[-23,-12],[-21,-56]];p(c,pts,'#c5def070');liquid(c,o,pts,-21,-57,42,52);outline(c,[...pts,pts[0]],'#a8cadc',2);cap(c,-14,-74,28);outline(c,[[3,-74],[3,-86],[11,-90],[26,-90],[31,-84]],'#d7eaf3',4);outline(c,[[2,-74],[2,-85],[10,-89],[26,-89]],'#ffffff88',1);r(c,29,-85,3,7,'#94b1ce');r(c,1,-67,3,53,'#d3eaf077');shine(c,-15,-52,27);r(c,-17,-38,34,18,'#344266');text(c,'H₂O',-11,-26,8,'#d3e7ff');r(c,-15,-16,30,1,'#d1ecf066');break}
case 'brush':
 p(c,[[-3,-55],[3,-55],[3,-20],[-3,-20]],'#b09ade');r(c,-3,-55,6,3,'#d5c1fc');r(c,-4,-23,8,8,C.metal);r(c,-8,-16,16,15,'#b8d1e4');for(let i=0;i<7;i++){const x=-9+i*3;r(c,x,-15,2,14+(i%2),'#dfe9f3');r(c,x,-10,1,9,'#91adca')}r(c,-9,-15,18,2,'#d0dceb');break;
case 'waste':{
 const pts=[[-12,-89],[12,-89],[12,-77],[29,-65],[29,-5],[-29,-5],[-29,-65],[-12,-77]];p(c,pts,'#4a5b7ca0');outline(c,[...pts,pts[0]],'#8da0bd',2);liquid(c,o,pts,-27,-67,54,60);cap(c,-15,-99,30);r(c,-25,-50,50,31,'#293351');p(c,[[0,-46],[14,-23],[-14,-23]],'#ddc17f');text(c,'!',-2,-28,11,'#433b46');r(c,-22,-15,44,2,'#9aa7c3');if(o.closed===false){cap(c,35,-7,30);r(c,-12,-93,24,3,C.glass)}break}
}
c.restore();return true}
function overlay(c,o,tick=0){if(!o)return;c.save();c.imageSmoothingEnabled=false;
const f=fraction(o);const specs={beaker:{x:-30,w:60,top:-64,bottom:-4,h:56},tube:{x:-9,w:18,top:-80,bottom:-4,h:72},bottle:{x:-21,w:42,top:-70,bottom:-4,h:55},flask:{x:-29,w:58,top:-85,bottom:-5,h:65},burette:{x:-3,w:6,top:-120,bottom:-25,h:90},pipette:{x:-4,w:8,top:-100,bottom:-42,h:17}};
// Liquid body and solids of the classic vessels, in the same boxes the old flat fill used: [x, width, bottom, height].
const box={beaker:[-30,60,-3,56],tube:[-9,18,-3,72],flask:[-35,70,-4,65]}[o.type];
// The conical flask clips to its inner outline (as drawn in app.js), so liquid never pokes through the slanted walls.
if(box){const[x,w,b,h]=box,pts=o.type==='flask'?[[-10,-83],[10,-83],[10,-57],[32,-4],[-32,-4],[-10,-57]]:[[x,b-h],[x+w,b-h],[x+w,b],[x,b]];liquid(c,o,pts,x,b-h,w,h);solids(c,o);}
const s=specs[o.type];if(s){if(f&&o.type!=='flask'){const y=s.bottom-s.h*f;r(c,s.x+2,y+1,Math.max(2,s.w-4),1,'#e3f3ff77');r(c,s.x,y,2,2,'#d2e6ff99');r(c,s.x+s.w-2,y,2,2,'#d2e6ff99')}if(o.type==='beaker'){r(c,-33,-63,55,1,'#eaf3ff77');r(c,29,-64,8,2,C.edge);r(c,34,-64,4,5,C.edge);shine(c,-26,-54,28);ticks(c,18,-50,-12,4,9)}if(o.type==='tube'){shine(c,-7,-71,34);r(c,-13,-82,26,1,'#edf5ffbb')}if(o.type==='flask'){shine(c,-7,-78,20);outline(c,[[-14,-45],[-24,-21],[-24,-13]],'#e7f3ff77',2);r(c,-10,-87,20,1,'#f1f5ff99');ticks(c,17,-32,-12,2,8)}if(o.type==='burette'){r(c,-5,-117,1,81,'#edf6ff99');knob(c,-7,-21,(o.valve||0)>0);r(c,-12,-20,26,2,C.purple);text(c,Math.max(0,(o.cap||50)-(o.vol||0)).toFixed(1),10,-112,6,C.ink)}if(o.type==='pipette'){r(c,-5,-98,10,2,'#d4b7f4');r(c,-2,-83,1,19,C.shine)}
if(o.closed&&['beaker','flask','tube'].includes(o.type)){const w=o.type==='beaker'?68:o.type==='tube'?28:28;cap(c,-w/2,s.top-7,w)}
}
vapour(c,o);
c.restore()}
window.EquipmentArt={draw,overlay,dimensions,solids,kindOf,level};
})();
