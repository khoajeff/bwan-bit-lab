/* BWAN 3D bench (three@0.160.0, vendor/three.global.js). Draws the bench state kept by app.js / workbench.js and maps the
 * pointer back onto the bench. Bench x → X, bench y (depth, larger = nearer the viewer) → Z, height above the bench top → Y;
 * 1 unit ≈ 1 mm. Chemistry, gestures and saving stay where they were: this file only reads items and never changes matter. */
(function(){'use strict';
const T=window.THREE;
const webgl=(()=>{try{const c=document.createElement('canvas');return !!(c.getContext('webgl2')||c.getContext('webgl'))}catch{return false}})();
if(!T||!webgl||!document.getElementById('world')){window.Bench3D={ready:false};return}
const overlay=document.getElementById('world'),view=document.createElement('canvas');view.id='world3d';view.setAttribute('aria-hidden','true');overlay.before(view);document.body.classList.add('has3d');
// Film grain + a soft vignette over the 3D view (labels stay crisp above it).
{const g=document.createElement('canvas');g.width=g.height=96;const x=g.getContext('2d'),img=x.createImageData(96,96);for(let i=0;i<img.data.length;i+=4){const v=(i*2654435761>>>24)&255;img.data[i]=img.data[i+1]=img.data[i+2]=v;img.data[i+3]=22}x.putImageData(img,0,0);const grain=document.createElement('div');grain.id='grain';grain.setAttribute('aria-hidden','true');grain.style.backgroundImage='url('+g.toDataURL()+'),radial-gradient(ellipse at 50% 55%,transparent 58%,rgba(20,18,30,.32) 100%)';view.after(grain)}
const isSw=(()=>{try{const c=document.createElement('canvas'),gl=c.getContext('webgl2')||c.getContext('webgl'),d=gl&&gl.getExtension('WEBGL_debug_renderer_info');return !!(d&&/SwiftShader|llvmpipe|Subzero/i.test(gl.getParameter(d.UNMASKED_RENDERER_WEBGL)))}catch{return false}})();
const renderer=new T.WebGLRenderer({canvas:view,antialias:!isSw});
renderer.shadowMap.enabled=!isSw;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.localClippingEnabled=true;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
const scene=new T.Scene(),cam=new T.PerspectiveCamera(34,1,10,9000),ray=new T.Raycaster(),ndc=new T.Vector2(),ground=new T.Plane(new T.Vector3(0,1,0),0);
const CX=500,CZ=470,clock={t:0},calm=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;let hovered=null;
const tex=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t};
// Art style: low-poly geometry with chunky painted pixel textures (nearest filtering keeps each texel a crisp block).
const pixel=t=>{t.magFilter=T.NearestFilter;t.minFilter=T.NearestFilter;t.generateMipmaps=false;t.anisotropy=1;return t},ptex=(w,h,draw)=>pixel(tex(w,h,draw));
// A painted surface: 2×2 blocks of slightly different value (multiplied by the material colour).
const paint=ptex(16,16,(c,w)=>{for(let y=0;y<w;y+=2)for(let x=0;x<w;x+=2){const v=224+((x*7+y*13+x*y)%6)*6;c.fillStyle='rgb('+v+','+v+','+v+')';c.fillRect(x,y,2,2)}});
// --- footprints [width, height, depth] used for models, picking and labels (height matches workbench.js height()).
const DIM={bottle:[50,91,50],beaker:[68,65,68],flask:[70,85,70],tube:[20,80,20],pipette:[14,105,14],burette:[14,135,14],rod:[8,90,8],sample:[34,30,30],cylinder:[38,110,38],volumetric:[56,115,56],funnel:[62,82,62],filterpaper:[50,28,50],spatula:[24,80,14],weighboat:[56,22,46],balance:[100,60,80],mortar:[70,58,70],tongs:[40,90,14],hotplate:[100,39,80],bath:[100,58,80],icebath:[100,58,80],stirplate:[100,39,80],stirbar:[26,8,10],stand:[70,240,60],clamp:[66,40,20],stopper:[26,24,26],tubing:[70,55,14],gasjar:[48,111,48],sep:[60,130,60],centrifuge:[100,75,80],condenser:[40,125,40],waste:[60,105,60],thermometer:[14,80,14],phmeter:[32,70,20],washbottle:[50,90,50],brush:[24,55,14],bunsen:[56,100,56],lighter:[24,46,14],loop:[18,72,10],micropipette:[22,120,22],spill:[60,3,30],loosecap:[28,10,28]};
const dim=o=>DIM[o.type]||[60,height(o),50];
// --- materials
const std=(color,o={})=>new T.MeshStandardMaterial({color,roughness:.78,metalness:0,envMapIntensity:.55,...o});
const glassTex=ptex(28,8,(c,w,h)=>{c.fillStyle='#d9d9d9';c.fillRect(0,0,w,h);c.fillStyle='#ffffff';c.fillRect(3,0,2,h);c.fillRect(7,0,1,h);c.fillStyle='#bdbdbd';c.fillRect(16,0,3,h)});
const M={glass:std(0xdcefff,{map:glassTex,transparent:true,opacity:.14,roughness:.2,envMapIntensity:1.4,side:T.DoubleSide,depthWrite:false}),rim:std(0xeef7ff,{transparent:true,opacity:.7,roughness:.08,envMapIntensity:2}),
 metal:std(0xa8b0bc,{metalness:.35,roughness:.5,map:paint}),dark:std(0x2b2f3c,{map:paint}),body:std(0x5d6a78,{map:paint}),plate:std(0xc9ccd2,{metalness:.2,roughness:.55,map:paint}),
 purple:std(0x8f7cc4,{map:paint}),rubber:std(0x7f6aa8,{roughness:.9,map:paint}),white:std(0xeeeeea,{map:paint}),wood:std(0x8a6b4f,{map:paint}),
 red:std(0xd84a5a,{roughness:.5}),water:std(0x6fb3dd,{transparent:true,opacity:.7,roughness:.1}),ice:std(0xe8f6ff,{transparent:true,opacity:.85,roughness:.15}),paper:std(0xf1efe6,{roughness:.9,side:T.DoubleSide})};
const soft=tex(64,64,(c,w)=>{const g=c.createRadialGradient(w/2,w/2,0,w/2,w/2,w/2);g.addColorStop(0,'#ffffffff');g.addColorStop(.45,'#ffffff99');g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.fillRect(0,0,w,w)});
const shadowTex=tex(64,64,(c,w)=>{const g=c.createRadialGradient(w/2,w/2,0,w/2,w/2,w/2);g.addColorStop(0,'#000000aa');g.addColorStop(.6,'#00000044');g.addColorStop(1,'#00000000');c.fillStyle=g;c.fillRect(0,0,w,w)});
const knurl=ptex(32,8,(c,w,h)=>{c.fillStyle='#8f7cc4';c.fillRect(0,0,w,h);c.fillStyle='#5e4f8c';for(let x=0;x<w;x+=3)c.fillRect(x,0,1,h);c.fillStyle='#c8baf0';c.fillRect(0,0,w,1)});
const knurlMat=std(0xffffff,{map:knurl,roughness:.45});
// --- geometry helpers
const cyl=(r1,r2,h,s=24,open=false)=>new T.CylinderGeometry(r1,r2,h,Math.min(s,40),1,open),box=(w,h,d)=>rbox(w,h,d),ball=(r,s=14)=>new T.SphereGeometry(r,Math.min(s,20),Math.max(8,Math.min(s,20)*.7));
// Rounded box (soft edges): an odd-segment unit box whose middle segment becomes the flat face and the rest wrap round a fillet of
// radius r (as three's RoundedBoxGeometry); UVs are re-projected per face so pixel textures stay evenly sized.
const RB_UV=[['z',-1,'y',-1],['z',1,'y',-1],['x',1,'z',1],['x',1,'z',-1],['x',1,'y',-1],['x',-1,'y',-1]];
function rbox(w,h,d,r=Math.min(w,h,d)*.18,seg=3){const m=seg*2+1,g=new T.BoxGeometry(1,1,1,m,m,m),p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv,v=new T.Vector3(),half=.5/m,S={x:w,y:h,z:d},per=(m+1)*(m+1);
 for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);const sx=Math.sign(v.x),sy=Math.sign(v.y),sz=Math.sign(v.z);v.set(v.x-sx*half,v.y-sy*half,v.z-sz*half).normalize();n.setXYZ(i,v.x,v.y,v.z);
  const q={x:v.x*r+sx*(w/2-r),y:v.y*r+sy*(h/2-r),z:v.z*r+sz*(d/2-r)};p.setXYZ(i,q.x,q.y,q.z);const[a,ad,b,bd]=RB_UV[Math.floor(i/per)];uv.setXY(i,.5+ad*q[a]/S[a],.5-bd*q[b]/S[b])}return g}
const flameFade=tex(4,64,(c,w,h)=>{const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#000');g.addColorStop(.5,'#999');g.addColorStop(1,'#fff');c.fillStyle=g;c.fillRect(0,0,w,h)});
const SEG=28,lathe=pts=>new T.LatheGeometry(pts.map(([r,y])=>new T.Vector2(r,y)),SEG);
// A flat bottom as its own disc: a lathe would smooth the normals round the corner and shade the bottom as a starburst.
function shell(g,pts,m,o){const flat=pts[0][0]===0&&pts.length>2&&pts[1][1]===pts[0][1],me=put(g,lathe(flat?pts.slice(1):pts),m,o);if(flat)put(g,new T.CircleGeometry(pts[1][0],SEG),m,{...o,y:pts[1][1]+.6,rx:-Math.PI/2});return me} // lifted off the bench top: coplanar faces z-fight into a fan pattern
function put(g,geo,m,{x=0,y=0,z=0,rx=0,ry=0,rz=0,cast=true,order=0}={}){const me=new T.Mesh(geo,m);me.position.set(x,y,z);me.rotation.set(rx,ry,rz);me.castShadow=cast;me.receiveShadow=true;me.renderOrder=order;g.add(me);return me}
// Vessel profiles, volume tables and the tilted level line are shared with the pouring physics (vessel-geom.js).
const{VES,lerpTab,radiusAt}=window.VesselGeom;
// Labels drawn on bottles / displays: canvas textures redrawn only when their text changes.
function textPlate(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;const t=pixel(new T.CanvasTexture(c));t.colorSpace=T.SRGBColorSpace;let last='';return{tex:t,set(key){if(key===last)return;last=key;const g=c.getContext('2d');g.clearRect(0,0,w,h);draw(g,w,h,key);t.needsUpdate=true}}}
const FONT='"Segoe UI",Tahoma,sans-serif';
function ticksTex(n){return ptex(96,96,(c,w,h)=>{c.setTransform(.375,0,0,.375,0,0);w=256;h=256;c.fillStyle='#e6f2ff';c.font='bold 22px '+FONT;for(let i=0;i<=n;i++){const y=h-6-(h-12)*i/n;c.fillRect(104,y-1.5,i%5===0||n<=5?48:28,3);if(i%5===0||n<=5)c.fillText(String(i),158,y+8)}})}
// --- room: enclosed 3D lab room (back, left, right, front walls, ceiling with light panels, baseboards, window with deep sky, pH poster, shelves, bench & cabinet).
const room=new T.Group();scene.add(room);
const woodTex=ptex(64,32,(c,w,h)=>{for(let y=0;y<h;y+=8){const v=226+((y*7)%3)*9;c.fillStyle='rgb('+v+','+v+','+v+')';c.fillRect(0,y,w,8);for(let x=(y*13)%11;x<w;x+=9){c.fillStyle='rgba(0,0,0,.07)';c.fillRect(x,y+2+(x%4),4,1)}c.fillStyle='rgba(0,0,0,.16)';c.fillRect(0,y+7,w,1);c.fillRect((y*11)%w,y,1,7);c.fillRect((y*29+31)%w,y,1,7)}}),
 tileTex=ptex(16,16,(c,w)=>{c.fillStyle='#ffffff';c.fillRect(0,0,w,w);c.fillStyle='#f1f1f1';c.fillRect(2,2,6,6);c.fillStyle='#d9dde2';c.fillRect(0,0,w,1);c.fillRect(0,0,1,w)}),floorTex=ptex(16,16,(c,w)=>{c.fillStyle='#ffffff';c.fillRect(0,0,w,w);c.fillStyle='#e4e4e4';c.fillRect(0,0,8,8);c.fillRect(8,8,8,8);c.fillStyle='#cfcfcf';c.fillRect(0,0,w,1);c.fillRect(0,0,1,w)});
for(const[t,x,y]of [[woodTex,3,2],[tileTex,22,12],[floorTex,18,14]]){t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(x,y)}
const wallMat=std(0x1c1b48,{roughness:.9,map:tileTex}),sideWallMat=std(0x17183e,{roughness:.92,map:tileTex}),ceilMat=std(0x121536,{roughness:.95}),floorMat=std(0x0c1630,{roughness:.95,map:floorTex}),deskMat=std(0x2a3658,{roughness:.55,map:woodTex}),edgeMat=std(0xa497ec,{roughness:.4,emissive:0x2a2160}),cabMat=std(0x182039,{roughness:.8}),trimMat=std(0x232b4d,{roughness:.75});
// Enclosed walls, floor & ceiling (expanded room so camera panning & zooming feel spacious without ever escaping the room)
put(room,new T.PlaneGeometry(2760,1880),wallMat,{y:140,z:-560,cast:false});
put(room,new T.PlaneGeometry(2060,1880),sideWallMat,{x:-1360,y:140,z:450,ry:Math.PI/2,cast:false});
put(room,new T.PlaneGeometry(2060,1880),sideWallMat,{x:1360,y:140,z:450,ry:-Math.PI/2,cast:false});
put(room,new T.PlaneGeometry(2760,1880),sideWallMat,{y:140,z:1460,ry:Math.PI,cast:false});
put(room,new T.PlaneGeometry(2760,2060),floorMat,{y:-760,z:450,rx:-Math.PI/2,cast:false});
put(room,new T.PlaneGeometry(2760,2060),ceilMat,{y:1040,z:450,rx:Math.PI/2,cast:false});
// Structural corner columns, baseboards, chair-rail trim, ceiling beams & recessed LED light panels
for(const[cx,cz]of [[-1344,-544],[1344,-544],[-1344,1444],[1344,1444]])put(room,box(36,1840,36),trimMat,{x:cx,y:140,z:cz,cast:false});
put(room,box(2740,56,16),trimMat,{y:-732,z:-552,cast:false});put(room,box(2740,10,18),edgeMat,{y:-702,z:-551,cast:false});
put(room,box(2740,12,16),trimMat,{y:-10,z:-552,cast:false});put(room,box(2740,36,24),trimMat,{y:1022,z:-548,cast:false});
for(const sx of [-1,1]){
 put(room,box(16,56,2040),trimMat,{x:sx*1352,y:-732,z:450,cast:false});put(room,box(18,10,2040),edgeMat,{x:sx*1351,y:-702,z:450,cast:false});
 put(room,box(16,12,2040),trimMat,{x:sx*1352,y:-10,z:450,cast:false});put(room,box(24,36,2040),trimMat,{x:sx*1348,y:1022,z:450,cast:false});
}
for(const cz of [-240,220,680,1140])put(room,box(2720,22,28),trimMat,{y:1029,z:cz,cast:false});
for(const lx of [-480,0,480]){put(room,box(380,10,150),M.dark,{x:lx,y:1034,z:40,cast:false});put(room,box(356,6,126),std(0xf3f6ff,{emissive:0xdbe6ff,emissiveIntensity:.85,roughness:.2}),{x:lx,y:1031,z:40,cast:false})}
// Side-wall lab furnishings (left wall reagent shelves, right wall lab door & safety board)
put(room,box(36,12,380),M.dark,{x:-1340,y:210,z:-60,cast:false});put(room,box(36,12,380),M.dark,{x:-1340,y:310,z:-60,cast:false});
for(let i=0;i<5;i++){const col=['#5d8bb0','#8b72be','#6aa89e','#c48f6e','#7097c2'][i];put(room,cyl(13,13,42),std(col,{transparent:true,opacity:.85}),{x:-1338,y:234,z:-170+i*55,cast:false});put(room,cyl(6.5,6.5,10),M.purple,{x:-1338,y:259,z:-170+i*55,cast:false})}
put(room,box(18,520,240),trimMat,{x:1350,y:-490,z:80,cast:false});put(room,box(22,490,210),std(0x283356,{roughness:.65}),{x:1347,y:-500,z:80,cast:false});put(room,box(24,150,130),M.glass,{x:1345,y:-370,z:80,cast:false});
const top=put(room,box(1420,26,640),deskMat,{y:-13,z:-15,cast:false});put(room,box(1424,8,10),edgeMat,{y:-6,z:305,cast:false});put(room,box(1380,740,560),cabMat,{y:-400,z:-25,cast:false});
for(let i=0;i<5;i++){put(room,box(245,150,6),std(0x222c4c,{roughness:.7}),{x:-540+i*270,y:-130,z:258,cast:false});put(room,box(70,8,8),M.metal,{x:-540+i*270,y:-80,z:263,cast:false})}
// Deep multi-layered sky outside the window: atmospheric gradient, nebula/aurora glow, 3-tier starfield, cratered moon with corona, clouds & 4-layer parallax mountains + distant city lights
const skyTex=textPlate(512,320,(c,w,h,key)=>{const[a,b,id]=key.split('|'),mid=new T.Color(a).lerp(new T.Color(b),.52).getStyle(),hor=new T.Color(b).offsetHSL(.02,.08,.12).getStyle();
 const g=c.createLinearGradient(0,0,0,h*.85);g.addColorStop(0,a);g.addColorStop(.48,mid);g.addColorStop(.82,b);g.addColorStop(1,hor);c.fillStyle=g;c.fillRect(0,0,w,h);
 const rg=(x,y,r,c0,c1='#00000000')=>{const k=c.createRadialGradient(x,y,0,x,y,r);k.addColorStop(0,c0);k.addColorStop(1,c1);c.fillStyle=k;c.fillRect(x-r,y-r,r*2,r*2)};
 if(id==='bright'){
  rg(395,68,130,'#fffbe0cc');rg(395,68,55,'#ffffff');c.fillStyle='#fffef2';c.beginPath();c.arc(395,68,22,0,Math.PI*2);c.fill();
  // High altitude cirrus & sunlit volumetric clouds
  for(const[cx,cy,s]of [[80,52,1.05],[235,38,1.25],[435,88,.85],[155,96,.7]]){
   for(const[dx,dy,cw,ch,col]of [[-6,10,68,12,'#c7dff2cc'],[0,6,60,14,'#e4f2fc'],[6,0,46,16,'#ffffff'],[18,-5,28,14,'#ffffff'],[-4,3,26,12,'#f7fcff']])
    {c.fillStyle=col;c.fillRect(Math.round(cx+dx*s),Math.round(cy+dy*s),Math.round(cw*s),Math.round(ch*s))}
  }
  // 4 parallax mountain & hill layers with atmospheric perspective mist
  for(const[col,mist,base,amp,f,ph,sharp]of [
   ['#7ba7d0','#cfe9ff55',.58,.13,3.4,.5,true],
   ['#5e8cb8','#b8defa38',.67,.10,4.6,1.8,true],
   ['#6bb57e','#9ad9a825',.76,.07,3.8,2.7,false],
   ['#46895a',null,.85,.05,5.4,1.1,false]
  ]){
   c.fillStyle=col;c.beginPath();c.moveTo(0,h);
   for(let x=0;x<=w;x+=4){const s1=Math.sin(x/w*f+ph),s2=Math.sin(x/w*f*2.3-ph*1.4)*.35,v=sharp?Math.abs(s1)+Math.abs(s2)*.6:(s1+s2+1.35)*.5;c.lineTo(x,Math.round(h*(base-amp*v)))}
   c.lineTo(w,h);c.closePath();c.fill();
   if(mist){const mg=c.createLinearGradient(0,h*(base-.04),0,h*(base+.12));mg.addColorStop(0,'#ffffff00');mg.addColorStop(1,mist);c.fillStyle=mg;c.fillRect(0,h*(base-.04),w,h*.18)}
  }
  return;
 }
 // Night / Cosmic / Aurora / Sunset deep sky
 rg(165,118,175,id==='aurora'?'#3ee8b538':id==='sunset'?'#ff9e7d40':'#9c6bff3b');
 rg(355,142,195,id==='aurora'?'#56a8ff33':id==='sunset'?'#ff6b9d33':'#5e8bff33');
 // Diagonal Milky Way / Aurora ribbon
 c.save();c.translate(w*.5,h*.38);c.rotate(id==='aurora'?-.08:-.26);
 const nb=c.createLinearGradient(0,-52,0,52);nb.addColorStop(0,'#ffffff00');nb.addColorStop(.5,id==='aurora'?'#64f5c84d':id==='sunset'?'#ffb89942':'#c4abff42');nb.addColorStop(1,'#ffffff00');
 c.fillStyle=nb;c.fillRect(-w, -52, w*2, 104);c.restore();
 // 3-tier starfield: distant dust, medium stars, and bright cross-flare navigator stars
 for(let i=0;i<145;i++){
  const x=(i*137+19)%(w-8)+4,y=(i*73+23)%Math.floor(h*.68)+10,tier=i%14===0?2:i%4===0?1:0;
  const col=['#ffffffdd','#d6e6ffee','#e4d4ffee','#ffecc8ee'][i%4];
  if(tier===2){rg(x+1,y+1,11,'#ffffff55');c.fillStyle='#ffffffbb';c.fillRect(x-5,y,12,2);c.fillRect(x,y-5,2,12);c.fillStyle='#ffffff';c.fillRect(x-1,y-1,4,4)}
  else if(tier===1){c.fillStyle='#ffffff55';c.fillRect(x-1,y-1,4,4);c.fillStyle=col;c.fillRect(x,y,2.5,2.5)}
  else{c.fillStyle=col;c.fillRect(x,y,1.8,1.8)}
 }
 // Distant ringed planet in cosmic mode
 if(id==='cosmic'||!id){
  rg(112,96,28,'#9a7cff40');c.fillStyle='#6c63a8';c.beginPath();c.arc(112,96,12,0,Math.PI*2);c.fill();
  c.fillStyle='#b0a4f0';c.beginPath();c.arc(109,93,8.5,0,Math.PI*2);c.fill();
  c.strokeStyle='#e2d8ffaa';c.lineWidth=2.4;c.beginPath();c.ellipse(112,96,23,5.5,-.32,0,Math.PI*2);c.stroke();
 }
 // Luminous Moon with multi-ring atmospheric halo and lunar maria craters
 const mx=388,my=92,mr=25;
 rg(mx,my,96,id==='sunset'?'#ffbb884c':'#cfe2ff44');rg(mx,my,48,'#fff8de77');
 for(let y=-mr;y<=mr;y+=2)for(let x=-mr;x<=mr;x+=2){const d2=x*x+y*y;if(d2<=mr*mr){
  const lit=(x+7)**2+(y+7)**2<mr*mr*.78,crater=((x-5)**2+(y+3)**2<32)||((x+7)**2+(y-6)**2<20)||((x-2)**2+(y-9)**2<14);
  c.fillStyle=crater?'#d4cab4':lit?'#fff9e2':'#e8dec4';c.fillRect(mx+x,my+y,2,2);
 }}
 // Backlit night clouds drifting past the moon
 for(const[cx,cy,cw]of [[312,112,88],[410,118,72],[158,136,96]]){
  c.fillStyle='#c9d8ff24';c.fillRect(cx,cy,cw,6);c.fillStyle='#1b21495c';c.fillRect(cx+6,cy+4,cw-12,5);
 }
 // 4 parallax mountain ridges + horizon mist + twinkling valley lights
 const layers=[
  {col:'#353278',hi:'#8a84d666',mist:'#7c88d433',base:.64,amp:.14,f:3.1,ph:.4},
  {col:'#24255c',hi:'#6468b055',mist:'#4f5fa82b',base:.73,amp:.11,f:4.4,ph:1.6},
  {col:'#171b45',hi:null,mist:'#2d397026',base:.81,amp:.08,f:5.7,ph:2.8},
  {col:'#0c102b',hi:null,mist:null,base:.89,amp:.05,f:7.5,ph:.9}
 ];
 layers.forEach((L,idx)=>{
  c.fillStyle=L.col;c.beginPath();c.moveTo(0,h);
  for(let x=0;x<=w;x+=4){
   const s1=Math.abs(Math.sin(x/w*L.f+L.ph)),s2=Math.abs(Math.sin(x/w*L.f*2.2-L.ph))*.42,s3=Math.sin(x/w*11+idx)*.12;
   const y=Math.round(h*(L.base-L.amp*(s1+s2+s3)));c.lineTo(x,y);
  }
  c.lineTo(w,h);c.closePath();c.fill();
  if(L.hi){c.fillStyle=L.hi;for(let x=0;x<w;x+=4){const s1=Math.abs(Math.sin(x/w*L.f+L.ph)),s2=Math.abs(Math.sin(x/w*L.f*2.2-L.ph))*.42,s3=Math.sin(x/w*11+idx)*.12,y=Math.round(h*(L.base-L.amp*(s1+s2+s3)));c.fillRect(x,y,4,2)}}
  if(L.mist){const mg=c.createLinearGradient(0,h*(L.base-.05),0,h*(L.base+.1));mg.addColorStop(0,'#00000000');mg.addColorStop(1,L.mist);c.fillStyle=mg;c.fillRect(0,h*(L.base-.05),w,h*.15)}
  if(idx===2){for(let i=0;i<28;i++){const lx=24+(i*17)%464,ly=Math.round(h*.83+(i%5)*4);c.fillStyle=i%3===0?'#ffd27daa':'#9be2ff88';c.fillRect(lx,ly,i%4===0?3:2,2)}}
 });
});
put(room,new T.PlaneGeometry(520,276),new T.MeshBasicMaterial({map:skyTex.tex}),{x:340,y:215,z:-558,cast:false});
// Subtle window glass pane with reflection + deep architectural frame & sill
put(room,new T.PlaneGeometry(516,272),std(0xdcefff,{transparent:true,opacity:.08,roughness:.08,envMapIntensity:1.8,depthWrite:false}),{x:340,y:215,z:-554,cast:false});
for(const[x,y,w,h,z]of [[340,355,540,16,-550],[340,75,552,18,-545],[78,215,16,296,-550],[602,215,16,296,-550],[340,215,8,274,-552],[340,215,516,6,-552]])put(room,box(w,h,22),M.dark,{x,y,z,cast:false});
const phPoster=textPlate(280,120,(c,w,h,key)=>{c.setTransform(.5,0,0,.5,0,0);w=560;h=240;const cols=['#e8312a','#f0592a','#f5862e','#f9b233','#fde03a','#cfe23c','#8dc63f','#4fb848','#2ea56b','#1f9a9e','#2a7ab8','#3c58a8','#4f3f99','#5b2d86'];c.fillStyle='#f4f1e8';c.fillRect(0,0,w,h);c.fillStyle='#2b2f55';c.font='bold 26px '+FONT;c.fillText('Thang pH / pH scale',18,36);
 cols.forEach((col,i)=>{c.fillStyle=col;c.fillRect(18+i*37,96,35,62);c.fillStyle='#ffffff';c.font='bold 18px '+FONT;c.fillText(i+1,26+i*37-(i>8?5:0),134)});c.fillStyle='#2b2f55';c.font='16px '+FONT;c.fillText('axit / acid',18,186);c.fillText('trung tính',230,186);c.fillText('bazơ / base',440,186);
 const[v,label]=key.split('|');if(v!=='-'){const x=18+Math.max(0,Math.min(14,Number(v)-.5))*37;c.fillStyle='#1d2140';c.beginPath();c.moveTo(x,92);c.lineTo(x-11,66);c.lineTo(x+11,66);c.fill();c.font='bold 18px '+FONT;c.fillText('pH '+Number(v).toFixed(1)+' · '+label,Math.min(w-260,Math.max(10,x-60)),60)}else{c.font='16px '+FONT;c.fillText('Chọn một bình để thấy pH của nó / select a vessel',18,220)}});
put(room,new T.PlaneGeometry(220,94),new T.MeshStandardMaterial({roughness:.8,map:phPoster.tex}),{x:-160,y:265,z:-556,cast:false});
put(room,box(260,8,60),M.dark,{x:-160,y:155,z:-528,cast:false});for(let i=0;i<4;i++){const col=['#648fae','#9e81b6','#7cb3ae','#c99a7a'][i];put(room,cyl(14,14,44),std(col,{transparent:true,opacity:.85}),{x:-240+i*54,y:181,z:-528});put(room,cyl(7,7,12),M.purple,{x:-240+i*54,y:209,z:-528})}
// lights
const hemi=new T.HemisphereLight(0xd6dcff,0x3a3428,1.45),sun=new T.DirectionalLight(0xffeedd,1.7),lamp=new T.PointLight(0xffc89a,1,1800,1.2),rimLight=new T.DirectionalLight(0xcfe0ff,.9);scene.add(hemi,sun,sun.target,lamp,rimLight);rimLight.position.set(320,420,-820);
sun.position.set(-380,900,520);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-700,right:700,top:500,bottom:-500,near:100,far:2200});sun.shadow.bias=-.0006;lamp.position.set(250,520,120);
let themeKey='',shadowK=1;const pmrem=new T.PMREMGenerator(renderer);let envRT=null;
// Reflections for glass and metal: a soft procedural room with a few light panels, prefiltered once per theme.
function environment(t){const env=new T.Scene();env.add(new T.Mesh(new T.SphereGeometry(50,24,16),new T.MeshBasicMaterial({color:new T.Color(t.wall[0]).lerp(new T.Color('#3a4a80'),.35),side:T.BackSide})));
 for(const[x,y,z,w,h,c]of [[0,40,0,60,4,'#ffffff'],[-40,15,-10,4,26,'#ffe9cf'],[40,18,10,4,22,'#d8e4ff'],[0,8,-45,40,14,t.glow||'#7255df']]){const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:c,side:T.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);env.add(m)}
 envRT?.dispose();envRT=pmrem.fromScene(env,.03);scene.environment=envRT.texture;env.traverse(m=>{m.geometry?.dispose?.();m.material?.dispose?.()})}
function theme(){const t=window.CuteScene?.themes?.find(x=>x.id===CuteScene.theme)||{wall:['#070b28','#1c1b48','#17274c'],floor:'#0c1630',desk:'#1d2947',edge:'#a497ec',glow:'#7255df',sky:['#111a47','#43317e']};if(t.id+'|'===themeKey)return;themeKey=t.id+'|';
 wallMat.color.set(t.wall[1]);sideWallMat.color.set(t.wall[2]||t.wall[1]).offsetHSL(0,0,-.03);ceilMat.color.set(t.wall[0]).offsetHSL(0,0,.04);trimMat.color.set(t.wall[0]).offsetHSL(0,0,.08);floorMat.color.set(t.floor);deskMat.color.set(t.desk).offsetHSL(0,0,t.id==='bright'?0:.06);renderer.toneMappingExposure=t.id==='bright'?.95:1.15;const light=t.id==='bright';M.glass.color.set(light?'#8db8e6':'#dcefff');M.glass.opacity=light?.27:.14;M.rim.color.set(light?'#6d93c8':'#eef7ff');M.rim.opacity=light?.95:.7;shadowK=light?.55:1;edgeMat.color.set(t.edge);edgeMat.emissive.set(t.glow).multiplyScalar(.35);cabMat.color.set(t.wall[0]).offsetHSL(0,0,.04);hemi.color.set(t.edge).lerp(new T.Color('#ffffff'),.5);scene.background=new T.Color(t.wall[0]);skyTex.set(t.sky[0]+'|'+t.sky[1]+'|'+t.id);environment(t)}
// --- items
const recs=new Map(),fxLayer=new T.Group();scene.add(fxLayer);
// Liquid: darker towards the bottom, a one-texel lighter rim where the surface meets the glass.
const liqSide=ptex(4,16,(c,w,h)=>{for(let y=0;y<h;y++){const v=200+y*3;c.fillStyle='rgb('+v+','+v+','+v+')';c.fillRect(0,h-1-y,w,1)}}),liqTopTex=ptex(16,16,(c,w)=>{for(let y=0;y<w;y++)for(let x=0;x<w;x++){const d=Math.hypot(x-7.5,y-7.5);c.fillStyle=d>6.2?'#ffffff':d>4.5?'#ececec':'#dedede';c.fillRect(x,y,1,1)}});
const liquidMat=()=>{const plane=new T.Plane(new T.Vector3(0,-1,0),0);return{plane,body:std(0x9fd4e6,{map:liqSide,transparent:true,opacity:.86,roughness:.45,side:T.DoubleSide,clippingPlanes:[plane],depthWrite:false}),top:std(0xcdeaf5,{map:liqTopTex,transparent:true,opacity:.62,roughness:.35,side:T.DoubleSide})}};
function glassVessel(g,r,spec,o,thumb=false){const outer=shell(g,spec.p,spec.opaque?std(0xc9dcef,{transparent:true,opacity:.42,roughness:.25,side:T.DoubleSide,depthWrite:false}):M.glass,{cast:false,order:3});
 const topR=spec.p.at(-1)[0],topY=spec.p.at(-1)[1];put(g,new T.TorusGeometry(topR,1.4,8,SEG),M.rim,{y:topY,rx:Math.PI/2,cast:false,order:4});
 if(spec.ticks){const[tr,y0,y1,n]=spec.ticks;put(g,new T.CylinderGeometry(tr+.4,tr+.4,y1-y0,24,1,true,-.5,1),new T.MeshBasicMaterial({map:ticksTex(n),transparent:true,depthWrite:false,side:T.DoubleSide}),{y:(y0+y1)/2,cast:false,order:5})}
 const lm=liquidMat();r.liq=shell(g,spec.in,lm.body,{cast:false,order:1});r.liqBottom=g.children.at(-1)!==r.liq?g.children.at(-1):null;r.liqTop=new T.Mesh(new T.CircleGeometry(1,SEG),lm.top);r.liqTop.renderOrder=2;if(!thumb)fxLayer.add(r.liqTop);r.lm=lm;r.spec=spec;r.outer=outer;}
function capFor(g,r,type){const top=VES[type]?.p.at(-1)[1]||height({type});
 if(type==='bottle'){r.cap=put(g,cyl(13,13,9,32),[knurlMat,M.purple,M.purple],{y:top+4.5})}
 else if(type==='waste'||type==='washbottle'){r.cap=put(g,cyl(14,14,9,28),M.purple,{y:top+4.5})}
 else if(type==='beaker'){r.cap=put(g,cyl(36,36,3,32),std(0xc7d6f0,{transparent:true,opacity:.7}),{y:top+1.5})}
 else if(type==='gasjar'){r.cap=put(g,box(56,3,56),std(0xc7d6f0,{transparent:true,opacity:.6}),{y:top+1.5})}
 else{const rr=(VES[type]?.p.at(-1)[0]||10);r.cap=put(g,cyl(rr+2,rr-1.5,12,20),M.rubber,{y:top+2})}}
function build(o,thumb=false){const g=new T.Group(),r={g,type:o.type,o},[w,h,d]=dim(o);
 const sh=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false}));sh.rotation.x=-Math.PI/2;sh.scale.set(w*1.25,d*1.1+8,1);sh.position.y=.3;sh.renderOrder=-1;r.shadow=sh;if(!thumb)fxLayer.add(sh);
 const spec=VES[o.type];
 switch(o.type){
 case 'bottle':glassVessel(g,r,spec,o,thumb);put(g,cyl(10.3,10.3,8,24,true),std(0xd5e6ff,{transparent:true,opacity:.35,depthWrite:false}),{y:78,cast:false,order:3});
  r.label=textPlate(128,48,(c,w,h,key)=>{c.setTransform(.25,0,0,.25,0,0);w=512;h=192;const[f,m]=key.split('|');c.fillStyle='#252c51';c.fillRect(0,0,w,h);c.fillStyle='#a891ef';c.fillRect(0,0,w,10);c.fillRect(0,h-10,w,10);c.fillStyle='#eef2ff';c.font='bold 92px '+FONT;c.textAlign='center';c.fillText(f,w/2,108);c.font='46px '+FONT;c.fillStyle='#b3c0ea';c.fillText(m,w/2,166)});
  put(g,new T.CylinderGeometry(24.6,24.6,26,6,1,true,-1.15,2.3),std(0xffffff,{map:r.label.tex,roughness:.7}),{y:30,cast:false,order:4});capFor(g,r,'bottle');break;
 case 'beaker':case 'flask':case 'tube':case 'cylinder':case 'volumetric':case 'gasjar':case 'sep':case 'waste':case 'washbottle':
  glassVessel(g,r,spec,o,thumb);
  if(o.type==='cylinder')put(g,cyl(19,19,8,6),std(0xb9cde8,{transparent:true,opacity:.55}),{y:4});
  if(o.type==='volumetric')put(g,new T.TorusGeometry(7.4,.8,6,30),std(0xffffff),{y:79,rx:Math.PI/2,cast:false});
  if(o.type==='sep'){put(g,cyl(2.5,2.5,24),M.glass,{y:12,cast:false});put(g,box(26,5,5),M.purple,{y:12})}
  if(o.type==='waste'){put(g,new T.CylinderGeometry(29.4,29.4,30,4,1,true,-.8,1.6),std(0xffffff,{map:ptex(64,32,(c,w,h)=>{c.setTransform(.25,0,0,.25,0,0);w=256;h=128;c.fillStyle='#293351';c.fillRect(0,0,w,h);c.fillStyle='#ddc17f';c.beginPath();c.moveTo(w/2,14);c.lineTo(w/2+46,112);c.lineTo(w/2-46,112);c.fill();c.fillStyle='#433b46';c.font='bold 64px '+FONT;c.textAlign='center';c.fillText('!',w/2,104)})}),{y:36,cast:false,order:4})}
  if(o.type==='washbottle'){put(g,new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(0,76,0),new T.Vector3(0,92,0),new T.Vector3(10,98,0),new T.Vector3(28,98,0),new T.Vector3(32,92,0)]),20,1.6,8),M.white,{});put(g,new T.CylinderGeometry(23.4,23.4,18,4,1,true,-.8,1.6),std(0xffffff,{map:ptex(64,24,(c,w,h)=>{c.setTransform(.25,0,0,.25,0,0);w=256;h=96;c.fillStyle='#344266';c.fillRect(0,0,w,h);c.fillStyle='#d3e7ff';c.font='bold 54px '+FONT;c.textAlign='center';c.fillText('H₂O',w/2,68)})}),{y:30,cast:false,order:4})}
  capFor(g,r,o.type);break;
 case 'burette':glassVessel(g,r,spec,o,thumb);put(g,cyl(1.4,1.4,20),M.glass,{y:10,cast:false});put(g,box(16,4,4),M.purple,{y:19});r.knob=put(g,box(4,8,8),M.dark,{x:9,y:19});break;
 case 'pipette':glassVessel(g,r,spec,o,thumb);put(g,cyl(1.2,.6,20),M.glass,{y:10,cast:false});put(g,ball(7),M.purple,{y:106});break;
 case 'micropipette':glassVessel(g,r,spec,o,thumb);put(g,cyl(6,5,62),std(0xc7d5ee),{y:62});put(g,cyl(4,4,18),M.body,{y:40});put(g,cyl(7,7,8),M.purple,{y:96});put(g,cyl(2.5,2.5,14),M.white,{y:106});put(g,box(5,30,5),M.purple,{x:-8,y:72});break;
 case 'rod':put(g,cyl(2.6,2.6,90,12),std(0xcfe7f0,{transparent:true,opacity:.55,roughness:.05}),{y:45});break;
 case 'sample':r.rock=put(g,new T.DodecahedronGeometry(15,0),std(0xd9cce6,{roughness:.75,metalness:.1,flatShading:true}),{y:13,rx:.4,ry:.6});r.rock.scale.set(1.15,.8,1);break;
 case 'stopper':put(g,cyl(13,9,22,24),M.rubber,{y:11});break;
 case 'loosecap':put(g,cyl(13,13,9,32),[knurlMat,M.purple,M.purple],{y:4.5});break;
 case 'hotplate':case 'stirplate':put(g,box(100,26,80),M.body,{y:13});put(g,box(100,3,80),std(0x8b91bd),{y:26});r.plate=put(g,cyl(38,38,10,36),M.plate,{y:33});
  for(const x of [-30,30])put(g,cyl(6,6,6,16),M.dark,{x,y:12,z:41,rx:Math.PI/2});r.disp=display(g,o,{x:0,y:13,z:40.6,w:30,h:12});break;
 case 'bath':case 'icebath':put(g,box(100,40,80),M.body,{y:20});put(g,box(92,18,72),std(0xb2b8d0),{y:47});put(g,box(86,3,66),M.water,{y:52,cast:false});
  if(o.type==='icebath')for(let i=0;i<6;i++)put(g,box(14,10,14),M.ice,{x:-30+i*12,y:54,z:(i%2?-12:14),ry:i});r.disp=display(g,o,{x:-18,y:20,z:40.6,w:36,h:14});break;
 case 'balance':put(g,box(100,24,80),M.body,{y:12});put(g,box(70,10,56),std(0x818bab),{y:28});put(g,cyl(32,32,4,36),M.plate,{y:44});put(g,cyl(4,4,10),M.metal,{y:38});r.disp=display(g,o,{x:-14,y:12,z:40.6,w:52,h:14});break;
 case 'centrifuge':put(g,box(100,52,80),M.body,{y:26});r.lid=put(g,cyl(36,36,8,36),M.purple,{y:56});r.disp=display(g,o,{x:-18,y:26,z:40.6,w:40,h:14});break;
 case 'stand':put(g,box(70,6,60),M.dark,{y:3});put(g,cyl(3,3,234,12),M.metal,{x:20,y:120,z:-15});break;
 case 'clamp':put(g,box(46,5,6),M.metal,{x:-2,y:20});put(g,box(10,16,10),M.purple,{x:20,y:20});for(const z of [-5,5])put(g,box(14,4,3),M.metal,{x:-26,y:20,z});break;
 case 'tubing':put(g,new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(-32,2,0),new T.Vector3(-32,36,0),new T.Vector3(-20,50,0),new T.Vector3(16,50,0),new T.Vector3(28,36,0),new T.Vector3(28,2,0)]),40,3.4,10),std(0x8f86c8,{roughness:.5}),{});break;
 case 'condenser':put(g,cyl(12,12,90,24),M.glass,{y:62,cast:false,order:3});put(g,cyl(3,3,125,12),std(0xcfe7f0,{transparent:true,opacity:.6}),{y:62,cast:false});for(const[y,s]of [[30,-1],[96,1]])put(g,cyl(2.5,2.5,14,10),M.glass,{x:s*16,y,rz:Math.PI/2,cast:false});put(g,cyl(11,11,86,24),std(0x75c5ed,{transparent:true,opacity:.22,depthWrite:false}),{y:62,cast:false});break;
 case 'thermometer':put(g,cyl(3,3,70,12),std(0xdcefff,{transparent:true,opacity:.45,roughness:.05}),{y:45,cast:false});put(g,ball(5),std(0xf197a7),{y:7});r.col=put(g,cyl(1.3,1.3,1,8),std(0xe0566e),{y:10});break;
 case 'phmeter':put(g,box(28,43,12),std(0xbccce3),{y:47});put(g,box(28,5,12.4),M.purple,{y:66});r.disp=display(g,o,{x:0,y:52,z:6.3,w:20,h:14});put(g,cyl(4,4,26,12),std(0xa5c5d7),{y:13});break;
 case 'spatula':put(g,box(5,62,3),M.metal,{y:44});put(g,box(16,3,22),std(0xc0d2e6,{metalness:.6,roughness:.3}),{y:2,z:4});break;
 case 'weighboat':put(g,box(56,3,46),std(0xc6d6ef),{y:2});for(const[x,z,w,d]of [[0,22,56,2],[0,-22,56,2],[27,0,2,46],[-27,0,2,46]])put(g,box(w,10,d),std(0xc6d6ef),{x,y:6,z});r.pile=put(g,ball(10,12),std(0xe8e6d6,{roughness:.9}),{y:4});r.pile.scale.set(1.4,.4,1.2);break;
 case 'mortar':put(g,lathe([[0,0],[24,0],[33,24],[35,30],[30,30],[26,8],[0,8]]),std(0xe2e5f2,{roughness:.9}),{});put(g,cyl(4,6,52,14),std(0xc0cce4),{x:10,y:34,rz:-.5});break;
 case 'tongs':for(const s of [-1,1])put(g,box(4,88,4),M.metal,{x:s*8,y:44,rz:s*.12});put(g,box(10,6,6),M.metal,{y:88});break;
 case 'brush':put(g,cyl(3,3,38,10),std(0xb09ade),{y:36});put(g,cyl(7,6,16,14),std(0xdfe9f3,{roughness:1}),{y:9});break;
 case 'stirbar':put(g,new T.CapsuleGeometry(3.2,18,6,12),M.white,{y:3.5,rz:Math.PI/2});break;
 case 'filterpaper':put(g,new T.ConeGeometry(24,28,28,1,true),M.paper,{y:14,rx:Math.PI});break;
 case 'funnel':put(g,lathe(VES.funnel?VES.funnel.p:[[4,0],[4,38],[8,43],[30,77]]),M.glass,{cast:false,order:3});put(g,new T.TorusGeometry(30,1.2,8,40),M.rim,{y:77,rx:Math.PI/2,cast:false});r.paper=put(g,new T.ConeGeometry(25,30,28,1,true),M.paper,{y:60,rx:Math.PI});break;
 case 'bunsen':put(g,cyl(26,28,6,32),M.dark,{y:3});put(g,cyl(6,8,8,16),M.metal,{y:10});put(g,cyl(2.2,2.2,26,10),M.metal,{x:-18,y:12,rz:Math.PI/2});put(g,cyl(3.6,3.6,10,10),std(0xd36a5a,{roughness:.7}),{x:-34,y:12,rz:Math.PI/2});
  // The collar turns over the air hole: its slot faces the viewer when open, the back when closed.
  put(g,cyl(6.5,6.5,72,20),M.metal,{y:64});put(g,box(5,8,2),M.dark,{y:22,z:6.6});r.collar=new T.Group();r.collar.position.y=22;g.add(r.collar);put(r.collar,cyl(8.6,8.6,14,24),std(0x8a93ad,{metalness:.7,roughness:.35}));put(r.collar,box(5,8,2),M.dark,{z:8.5});
  const fm=()=>new T.MeshBasicMaterial({color:0xffb32e,transparent:true,opacity:.9,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide});// Teardrop flame shapes (rounded base, tapering tip), 60 and 18 units tall, centred on their middle.
  const drop=(h,r)=>new T.LatheGeometry([[0,0],[.55,.06],[.95,.2],[1,.36],[.8,.6],[.45,.82],[0,1]].map(([x,y])=>new T.Vector2(x*r,y*h-h/2)),24);r.outer=put(g,drop(60,9),fm(),{y:130,cast:false});r.inner=put(g,drop(18,4.6),fm(),{y:109,cast:false});
  r.glow=new T.PointLight(0xffb347,0,300,2);r.glow.position.y=125;g.add(r.glow);break;
 case 'lighter':put(g,box(16,34,10),std(0x5b4fc9),{y:17});put(g,box(10,8,8),M.metal,{y:38});put(g,cyl(1.6,1.6,4,8),M.dark,{y:44});r.flameAt=46;break;
 case 'loop':put(g,cyl(3,3,26,10),M.wood,{y:13});put(g,cyl(.8,.8,40,6),M.metal,{y:46});put(g,new T.TorusGeometry(4,.8,6,16),M.metal,{y:70});r.bead=put(g,ball(2.6,10),std(0xffffff),{y:70});break;
 case 'spill':{const sh=new T.Shape(),N=48;for(let i=0;i<=N;i++){const a=i/N*Math.PI*2,rad=1+.1*Math.sin(a*5+(o.uid||1))+.06*Math.cos(a*3-(o.uid||1)*1.7),x=Math.cos(a)*rad,y=Math.sin(a)*rad;if(i===0)sh.moveTo(x,y);else sh.lineTo(x,y)}
  r.pool=put(g,new T.ShapeGeometry(sh),std(0x9fd4e6,{transparent:true,opacity:.62,roughness:.06,metalness:.05,envMapIntensity:1.5}),{y:.8,rx:-Math.PI/2,cast:false,order:.5});break}
 default:put(g,box(w,h,d),M.body,{y:h/2});}
 // Glassware casts no hard shadow (its cap would leave a floating blob); the soft contact shadow grounds it.
 if(VES[o.type]||['loosecap','stopper','rod','thermometer','condenser','filterpaper'].includes(o.type))g.traverse(m=>{m.castShadow=false});
 if(VES[o.type]&&o.type!=='funnel'){r.solids=new T.Group();r.solids.renderOrder=4.6;g.add(r.solids);if(!thumb){r.bub=[];for(let i=0;i<10;i++){const b=new T.Mesh(ball(1.15,8),std(0xffffff,{transparent:true,opacity:.78}));b.renderOrder=4.4;b.visible=false;g.add(b);r.bub.push(b)}
  r.naWake=[];for(let i=0;i<12;i++){const w=new T.Mesh(ball(2.2,8),std(0xffffff,{emissive:0xd8f0ff,emissiveIntensity:.45,transparent:true,opacity:.85,roughness:.2,depthWrite:false}));w.scale.set(1,.38,1);w.renderOrder=4.5;w.visible=false;g.add(w);r.naWake.push(w)}
  r.sparks=[];for(let i=0;i<28;i++){const sp=new T.Mesh(ball(1.6,6),new T.MeshBasicMaterial({color:0xffd45e,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false}));sp.renderOrder=8;sp.visible=false;fxLayer.add(sp);r.sparks.push(sp)}
  r.shock=new T.Mesh(new T.RingGeometry(.74,1,36),new T.MeshBasicMaterial({color:0xffdf7a,transparent:true,opacity:0,blending:T.AdditiveBlending,side:T.DoubleSide,depthWrite:false}));r.shock.rotation.x=-Math.PI/2;r.shock.renderOrder=8;r.shock.visible=false;fxLayer.add(r.shock);
  r.naLight=new T.PointLight(0xffb833,0,340,1.6);r.naLight.position.y=35;g.add(r.naLight)}}
 r.puffs=[];if(!thumb){for(let i=0;i<14;i++){const s=new T.Sprite(new T.SpriteMaterial({map:soft,transparent:true,depthWrite:false,opacity:0}));s.renderOrder=6;s.visible=false;fxLayer.add(s);r.puffs.push(s)}
 r.halo=new T.Sprite(new T.SpriteMaterial({map:soft,color:0xffb347,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:0}));r.halo.renderOrder=6;r.halo.visible=false;fxLayer.add(r.halo);
 r.flame=new T.Mesh(new T.LatheGeometry([[0,0],[.55,.06],[.95,.2],[1,.36],[.8,.6],[.45,.82],[0,1]].map(([x,y])=>new T.Vector2(x*6,y*22-11)),16),new T.MeshBasicMaterial({color:0xffb347,alphaMap:flameFade,transparent:true,opacity:.92,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}));r.flame.renderOrder=7;r.flame.visible=false;fxLayer.add(r.flame);}
 return r}
function display(g,o,{x,y,z,w,h}){const d=textPlate(64,24,(c,W,H,key)=>{c.setTransform(1/3,0,0,1/3,0,0);W=192;H=72;c.fillStyle='#0c2538';c.fillRect(0,0,W,H);c.fillStyle='#9de6cd';c.font='bold 44px monospace';c.textAlign='center';c.fillText(key,W/2,52)});put(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:d.tex}),{x,y,z,cast:false});return d}
function dispose(r){r.g.traverse(m=>{m.geometry?.dispose?.()});for(const m of [r.shadow,r.liqTop,r.flame,r.halo,r.shock,...(r.sparks||[]),...r.puffs])if(m){fxLayer.remove(m);m.geometry?.dispose?.()}r.g.parent?.remove(r.g)}
// --- per-frame state of one item (shared by the bench and the drawer thumbnails)
const tmp=new T.Vector3(),tmp2=new T.Vector3(),ZUP=new T.Vector3(0,0,1),TABLE_MAX_TILT=Math.PI/2,POUR_MAX_TILT=2.55;
const METAL_IDS=new Set(['zinc','iron','metalCopper','magnesium','silver','sodium','lithium','beryllium','aluminium','potassium','calcium']);
function solidList(o){return Object.entries(o.solid||{}).filter(([,n])=>n>1e-5).map(([id,amount])=>({id,amount,kind:window.EquipmentArt?.kindOf?.(id)||'powder',color:ChemEngine.species[id]?.color||'#d9d4e8'}))}
function update(r,o,now,thumb=false){const g=r.g,fx=!thumb&&window.Workbench?.fx,hop=fx?.hop?.(o),p=hop?Math.min(1,(Date.now()-hop.t)/600):1,lift=fx?.lift?.(o)||0,elev=thumb?0:(o.elev||0);
 const dt=Math.min(.05,Math.max(0,(now-(r.t??now))/1000));r.t=now;
 // Resting on the table: max tilt is ±π/2 (parallel to bench). Held / lifted / pouring in air: full pouring tilt up to POUR_MAX_TILT (2.55 rad).
 const held=!thumb&&window.FireFX?.hold?.(o),carried=!thumb&&typeof drag!=='undefined'&&drag?.o===o,pouring=!thumb&&fx?.isPouring?.(o),inAir=!!(held||carried||pouring||lift>0||Math.abs(o.angle||0)>TABLE_MAX_TILT+.01),maxTilt=inAir?POUR_MAX_TILT:TABLE_MAX_TILT;
 const tx=held?held.x:o.x,ty=held?held.y:o.y,tel=held?held.el:elev+lift+(carried?16:0),ta=Math.max(-maxTilt,Math.min(maxTilt,held?held.angle:(o.angle||0)));
 const s=r.s??={x:tx,y:ty,el:tel,a:ta,vx:0,vz:0,born:thumb||calm?-1e9:now,hover:0,sl:[0,0,0,0],f:null,col:null},k=thumb||calm?1:1-Math.exp(-dt*(carried?28:15)),ka=thumb||calm?1:1-Math.exp(-dt*18);
 const px=s.x,pz=s.y;s.x+=(tx-s.x)*k;s.y+=(ty-s.y)*k;s.el+=(tel-s.el)*k;s.a=Math.max(-maxTilt,Math.min(maxTilt,s.a+(ta-s.a)*ka));const vx=dt?(s.x-px)/dt:0,vz=dt?(s.y-pz)/dt:0;s.ax=dt?(vx-s.vx)/dt:0;s.az=dt?(vz-s.vz)/dt:0;s.vx=vx;s.vz=vz;
 // Morph: gentle pop-in, subtle damped settle when set down, never squashing into the table.
 if(r.wasCarried&&!carried)s.land=now;r.wasCarried=carried;const b=Math.min(1,(now-s.born)/340),pop=b<1?1+1.8*(b-1)**3+1.2*(b-1)**2:1,land=s.land&&!calm?Math.min(1,(now-s.land)/420):1,sq=land<1?Math.sin(Math.PI*2*land)*.04*(1-land):0;
 s.lean=(s.lean||0)+((carried&&!calm&&Math.abs(ta)<.05?Math.max(-.08,Math.min(.08,s.vx*.00035)):0)-(s.lean||0))*(1-Math.exp(-dt*14));
 s.hover+=((!thumb&&hovered===o?1:0)-s.hover)*(1-Math.exp(-dt*14));const sw=pop*(1+s.hover*.03);g.scale.set(sw*(1+sq*.4),sw*(1-sq),sw*(1+sq*.4));
 const[w,h,d]=dim(o),hopRot=p<1&&o.type==='stopper'?p*6:0,rotZ=Math.max(-maxTilt,Math.min(maxTilt,-s.a-hopRot+s.lean)),cA=Math.cos(rotZ),sA=Math.abs(Math.sin(rotZ)),minLocalY=Math.min(0,h*cA)-(w*.52)*sA;
 const rawY=s.el+(p<1?-hop.dy*(1-p)+40*Math.sin(Math.PI*p):0),safeY=thumb?0:Math.max(elev-minLocalY,rawY);
 g.position.set(thumb?0:s.x-CX+(p<1?hop.dx*(1-p):0),safeY,thumb?0:s.y-CZ);g.rotation.set(0,0,rotZ);g.updateMatrixWorld(true);
 const up=Math.max(0,safeY-elev);r.shadow.position.set(g.position.x,(thumb?0:elev)+.3,g.position.z);r.shadow.visible=!thumb;r.shadow.scale.set(w*1.25*(1+up/90)*pop,(d*1.1+8)*(1+up/90)*pop,1);r.shadow.material.opacity=Math.max(.35,1-up/70)*shadowK;
 const spec=r.spec;let level=null;
 if(spec&&r.liq){const fT=Math.max(0,Math.min(1,(o.vol||0)/(o.cap||1)));s.f=s.f==null||thumb||calm?fT:s.f+(fT-s.f)*(1-Math.exp(-dt*11));const f=s.f,cloud=solidList(o).filter(s=>s.kind==='powder'||s.kind==='floc'),settle=o.settling??1;let col;try{col=ChemEngine.appearance(o).color||'#9fd4e6'}catch{col='#9fd4e6'}
  const c=new T.Color(col);if(cloud.length&&settle<1){const k=Math.min(.7,1-Math.exp(-(1-settle)*cloud.reduce((a,s)=>a+s.amount,0)/Math.max(o.vol,.01)/3e-4));c.lerp(new T.Color(cloud[0].color),k*.4)}
  s.col??=c.clone();s.col.lerp(c,thumb||calm?1:1-Math.exp(-dt*(window.Workbench?.fx?.stream?.()?.into===o.uid?1.4:6)));r.lm.body.color.copy(s.col);r.lm.top.color.copy(s.col).lerp(new T.Color('#ffffff'),.25);
  // Slosh: critically damped spring so liquid responds naturally to motion without wild oscillation.
  const sl=s.sl,stir=o.stirring!=null&&(typeof tick==='number'?tick:0)-o.stirring<1;if(!thumb&&!calm&&dt){sl[2]+=(-95*sl[0]-11*sl[2]+Math.max(-400,Math.min(400,s.ax||0))*.0012+(stir?Math.sin(now/90)*7:0))*dt;sl[3]+=(-95*sl[1]-11*sl[3]+Math.max(-400,Math.min(400,s.az||0))*.0012)*dt;sl[0]=Math.max(-.22,Math.min(.22,sl[0]+sl[2]*dt));sl[1]=Math.max(-.22,Math.min(.22,sl[1]+sl[3]*dt))}
  if(f>1e-4){const h=lerpTab(spec.tab,f*spec.full,1,0),ang=-rotZ;let rad=Math.max(.5,radiusAt(spec.in,h)),sx=rad,lv=null,cx=0;tmp.set(0,h,0);g.localToWorld(tmp);
   // Tilted: exact 3D intersection of the level plane with the revolved inner vessel profile (never pokes outside tapered necks).
   if(Math.abs(ang)>.02){lv=VesselGeom.level(spec.poly,-h,ang);cx=(lv.s0+lv.s1)/2;sx=Math.max(.5,(lv.s1-lv.s0)/2);tmp.set(g.position.x+cx,g.position.y-lv.L,g.position.z)}
   const posAttr=r.liqTop.geometry.attributes.position,cs=Math.cos(ang),sn=Math.sin(ang),yMin=spec.in[0][1],yMax=spec.in.at(-1)[1];
   posAttr.setXYZ(0,0,0,0);
   for(let i=1;i<posAttr.count;i++){const th=(i-1)/SEG*Math.PI*2,ux=Math.cos(th),uz=Math.sin(th);
    if(lv){const sPt=cx+ux*sx,xv=sPt*cs+lv.L*sn,yv=Math.max(yMin,Math.min(yMax,-sPt*sn+lv.L*cs)),rv=radiusAt(spec.in,yv),zMax=Math.sqrt(Math.max(.15,rv*rv-xv*xv));posAttr.setXYZ(i,ux*sx,uz*zMax,0)}
    else posAttr.setXYZ(i,ux*rad,uz*rad,0)}
   posAttr.needsUpdate=true;
   const u=tmp2.set(Math.sin(s.sl[0]),1,Math.sin(s.sl[1])).normalize();r.lm.plane.normal.set(-u.x,-u.y,-u.z);r.lm.plane.constant=u.dot(tmp);
   r.liqTop.position.copy(tmp);r.liqTop.quaternion.setFromUnitVectors(ZUP,u);r.liqTop.scale.set(1,1,1);r.liq.visible=r.liqTop.visible=true;if(r.liqBottom)r.liqBottom.visible=true;level={h,rad,y:tmp.y}}
  else{r.liq.visible=r.liqTop.visible=false;if(r.liqBottom)r.liqBottom.visible=false;r.lm.plane.normal.set(0,-1,0);r.lm.plane.constant=-1e5}}
 else if(r.liqTop)r.liqTop.visible=false;
 if(r.cap){const stoppered=!thumb&&items.some(s=>s.type==='stopper'&&s.attachedTo===o.uid);r.cap.visible=(o.type==='bottle'||o.type==='washbottle'?o.closed!==false:!!o.closed)&&!stoppered||o.type==='washbottle'}
 if(r.label)r.label.set(String(o.formula||'').slice(0,8)+'|'+(o.stockM?o.stockM+' M':''));
 if(r.solids)solids(r,o,level,now);
 if(r.solids&&!thumb)flocs(r,o,level,dt,now);
 if(r.disp)r.disp.set(readout(o));
 if(r.col){const lv=Math.min(64,Math.max(2,((o.temperature??25)+10)*.5));r.col.scale.y=lv;r.col.position.y=10+lv/2}
 if(r.plate)r.plate.material=o.type==='hotplate'&&o.power&&(o.temperature??25)>40?hotMat:M.plate;
 if(r.paper)r.paper.visible=!!o.filterPaper;
 if(r.collar){const st=window.FireFX?.bunsen?.(o)||{kind:o.power?'yellow':'off',air:o.air??0},a=st.air;r.collar.rotation.y=(1-a)*Math.PI*.9;const on=st.kind!=='off';r.outer.visible=on;r.inner.visible=on&&a>.45;r.glow.intensity=0;
  if(on){const fl=1+.07*Math.sin(now/45)+.05*Math.sin(now/17),hgt=(82-a*36)*fl,w=1.35-a*.75,c=new T.Color('#ff9f1c').lerp(new T.Color('#5d7cff'),Math.max(0,Math.min(1,(a-.25)/.6)));if(st.tint)c.lerp(new T.Color(st.tint),st.masked?.2:.85);
   r.outer.scale.set(w,hgt/60,w);r.outer.position.y=100+hgt/2;r.outer.rotation.z=a<.4?Math.sin(now/130)*.09:0;// Soot makes the yellow flame luminous and opaque-looking; the blue flame is a faint glow.
   const lightRoom=shadowK<1;r.outer.material.blending=a<.45||lightRoom?T.NormalBlending:T.AdditiveBlending;r.inner.material.blending=lightRoom?T.NormalBlending:T.AdditiveBlending;if(lightRoom&&a>=.45)c.offsetHSL(0,.15,-.12);r.outer.material.color.copy(c);r.outer.material.opacity=Math.min(1,.92-a*.45+(st.tint&&!st.masked?.35:0));
   r.inner.material.color.set('#a6ecff');r.inner.material.opacity=Math.min(.9,(a-.45)*2);r.inner.scale.y=1+.05*Math.sin(now/30);r.glow.color.copy(c);r.glow.intensity=a<.4?1.6:st.tint?1.2:.6}}
 if(r.bead){const c=window.FireFX?.loopColor?.(o);r.bead.visible=!!c;if(c)r.bead.material.color.set(c)}
 if(r.rock){const a=ChemEngine.appearance(o),isMetal=o.category==='metal'||METAL_IDS.has(o.def)||Object.keys(o.solid||{}).some(k=>METAL_IDS.has(k)),col=a.precipitates[0]?.color||o.color||'#d9cce6';
  r.rock.material.color.set(col);r.rock.material.metalness=isMetal?.82:.08;r.rock.material.roughness=isMetal?.22:.78;r.rock.material.envMapIntensity=isMetal?1.65:.55}
 if(r.pool){const isRing=!!(o.ring||o.aroundUid),base=o.baseR||10,rx=Math.min(98,base+Math.sqrt(Math.max(0,o.vol))*(isRing?7.5:5)),ry=rx*(isRing?.88:.58);r.pool.scale.set(rx,ry,1);r.pool.material.color.set(liquidColor(o))}
 if(r.pile)r.pile.visible=Object.values(o.solid||{}).some(n=>n>0);
 if(!thumb)effects(r,o,level,now);
}
const hotMat=std(0xd06a6a,{emissive:0xb03a2a,emissiveIntensity:.8,roughness:.4});
function readout(o){if(o.type==='hotplate')return Math.round(o.temperature||25)+'°';if(o.type==='stirplate')return o.power?'600':'0';if(o.type==='bath'||o.type==='icebath')return Math.round(o.temperature??25)+'°C';if(o.type==='centrifuge')return o.power?'3000':'0';
 if(o.type==='phmeter')return o.reading!=null?Number(o.reading).toFixed(1):'pH';if(o.type==='balance'){const d=items.find(i=>i.attachedTo===o.uid);return((d?LabOps.mass(d)+5:0)-(o.tare||0)).toFixed(2)+'g'}return''}
// Suspended precipitate as particles: new solid appears where the stream enters (or throughout when stirred), drifts, sinks at a few
// mm/s and joins the settled layer — the settling the chemistry already tracks (o.settling), made visible. Hydroxides and silver halides
// form fluffy curds; sulfates/carbonates a fine powder that sinks more slowly. A coloured stream leaves a fading dye plume.
const FLOC_MAX=120,flocGeo=new T.IcosahedronGeometry(1,0),fm4=new T.Matrix4(),fq=new T.Quaternion(),fe=new T.Euler(),fv=new T.Vector3(),fs=new T.Vector3(),fcol=new T.Color();
function flocs(r,o,level,dt,now){const F=r.floc??={list:[],prev:0,dyes:[],nextDye:0},list=solidList(o).filter(s=>s.kind==='powder'||s.kind==='floc').sort((a,b)=>b.amount-a.amount),main=list[0],st=window.Workbench?.fx?.stream?.(),entering=!!st?.over&&st.into===o.uid&&!!level;
 const tilted=Math.abs(r.s?.a||0)>.3,base=r.spec.in[0][1],top=level?level.h-1.5:base;
 if(main&&level&&!tilted){const curd=main.kind==='floc'||/^Ag(Cl|Br|I)/.test(main.formula),N=Math.min(FLOC_MAX,Math.round(Math.sqrt(main.amount)*(curd?30:44))),settle=o.settling??1,S=Math.round(N*(1-settle)),bed=base+Math.max(.8,Math.min(14,main.amount*(curd?3:1.3)))*Math.max(.15,settle);
  if(!F.mesh){F.mesh=new T.InstancedMesh(flocGeo,std(0xffffff,{transparent:true,opacity:.95,roughness:.95}),FLOC_MAX);F.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);F.mesh.renderOrder=1.2;F.mesh.castShadow=false;F.mesh.frustumCulled=false;r.g.add(F.mesh)}
  let add=Math.max(0,S-F.prev);F.prev=S;
  while(add-->0&&F.list.length<FLOC_MAX){let x,y,z,a=Math.random()*6.283,jy=0,jr=0;if(entering){tmp.set(st.land-CX,level.y,st.z-CZ);r.g.worldToLocal(tmp);const R=radiusAt(r.spec.in,top)*.25*Math.random();x=tmp.x*.6+Math.cos(a)*R;z=tmp.z*.6+Math.sin(a)*R;y=top-Math.random()*6;jy=-(8+Math.random()*12);jr=4+Math.random()*9}else{y=bed+Math.random()*Math.max(1,top-bed);const R=radiusAt(r.spec.in,y)*.8*Math.sqrt(Math.random());x=Math.cos(a)*R;z=Math.sin(a)*R}
   // jy/jr: the stream's momentum carries new flocs down and outward (a billowing plume) before they slow to their sinking speed
   F.list.push({x,y,z,vy:-(curd?3.2:1.8)*(.7+.6*Math.random()),jy,jr,ja:a,s:(curd?2.3:1)*(.5+Math.random()**2*1.6),ph:Math.random()*6.283,sh:.72+.3*Math.random()})}
  while(F.list.length>S+4)F.list.shift();
  const stir=o.stirring!=null&&(typeof tick==='number'?tick:0)-o.stirring<1;
  for(let i=0;i<F.list.length;i++){const f=F.list[i];if(stir)f.rest=false;if(f.rest)continue;if(stir){const a=Math.atan2(f.z,f.x)+dt*2.4,R=Math.hypot(f.x,f.z);f.x=Math.cos(a)*R;f.z=Math.sin(a)*R;f.y+=Math.sin(now/300+f.ph)*dt*12}else f.y+=(f.vy+f.jy)*dt;
   f.x+=Math.cos(f.ja)*f.jr*dt;f.z+=Math.sin(f.ja)*f.jr*dt;const k=Math.exp(-dt*1.5);f.jy*=k;f.jr*=k;
   f.x+=Math.sin(now/900+f.ph)*dt*1.4;f.z+=Math.cos(now/1100+f.ph)*dt*1.4;if(f.y>top)f.y=top;const R=radiusAt(r.spec.in,Math.max(base,f.y))*.85,d=Math.hypot(f.x,f.z);if(d>R){f.x*=R/d;f.z*=R/d}
   if(f.y<=bed+f.s*.4){f.y=bed+f.s*.4;f.rest=true}}
  const c0=new T.Color(main.color).offsetHSL(0,.25,-.16);F.list.forEach((f,i)=>{fv.set(f.x,f.y,f.z);fq.setFromEuler(fe.set(f.ph,f.ph*1.7,0));fs.set(f.s*1.25,f.s*.85,f.s*1.1);fm4.compose(fv,fq,fs);F.mesh.setMatrixAt(i,fm4);F.mesh.setColorAt(i,fcol.copy(c0).multiplyScalar(f.sh))});
  F.mesh.count=F.list.length;F.mesh.visible=F.list.length>0;F.mesh.instanceMatrix.needsUpdate=true;if(F.mesh.instanceColor)F.mesh.instanceColor.needsUpdate=true}
 else{if(F.mesh)F.mesh.visible=false;F.list.length=0;F.prev=0}
 // Dye plume: a coloured stream billows into the liquid and fades as it mixes.
 if(entering&&now>F.nextDye&&!calm){F.nextDye=now+90;let d=F.dyes.find(x=>!x.on);if(!d&&F.dyes.length<12){d={m:new T.Sprite(new T.SpriteMaterial({map:soft,transparent:true,opacity:0,depthWrite:false}))};d.m.renderOrder=1.25;r.g.add(d.m);F.dyes.push(d)}
  if(d){tmp.set(st.land-CX,level.y,st.z-CZ);r.g.worldToLocal(tmp);d.on=true;d.t=now;d.x=tmp.x;d.z=tmp.z;d.y=top-2;d.m.material.color.set(st.color)}}
 for(const d of F.dyes){if(!d.on){d.m.visible=false;continue}const q=(now-d.t)/1400;if(q>=1||!level){d.on=false;d.m.visible=false;continue}d.m.visible=true;d.m.position.set(d.x+Math.sin(q*3+d.t)*3,Math.max(base+2,d.y-q*12),d.z);d.m.scale.setScalar(6+q*24);d.m.material.opacity=(1-q)*(1-q)*.5}}
// Settled powder/flocs as a layer, crystals and metal as small pieces, floating ice and molten skittering sodium at the surface.
const triWave=x=>2/Math.PI*Math.asin(Math.sin(x));
function naPath(now,rad,spd=1){const t=now*spd,sx=triWave(t/74)*Math.cos(t/280)+.36*Math.sin(t/39),sz=triWave(t/56)*Math.sin(t/310)+.36*Math.cos(t/43),d=Math.hypot(sx,sz)||1,lim=Math.min(1,d)*rad;return{x:sx/d*lim,z:sz/d*lim}}
function solids(r,o,level,now){const list=solidList(o),settle=o.settling??1,key=list.map(s=>s.id+':'+s.amount.toFixed(4)).join(',')+'|'+settle.toFixed(1)+'|'+(level?1:0);
 if(r.solidKey!==key){r.solidKey=key;for(const m of [...r.solids.children]){r.solids.remove(m);m.geometry.dispose()}r.floaters=[];const spec=r.spec,base=spec.in[0][1];let y=base;
  for(const s of list.filter(s=>s.kind==='powder'||s.kind==='floc')){const hgt=Math.max(.8,Math.min(14,s.amount*(s.kind==='floc'?3:1.3)))*Math.max(.15,settle),rad=radiusAt(spec.in,y+hgt/2)*.96;put(r.solids,cyl(rad,rad,hgt,28),std(s.color,{roughness:1,transparent:s.kind==='floc',opacity:s.kind==='floc'?.85:1}),{y:y+hgt/2});y+=hgt}
  let k=0;for(const s of list.filter(s=>s.kind==='crystal'||s.kind==='metal')){const n=Math.min(10,Math.max(1,Math.ceil(Math.sqrt(s.amount)*2))),sz=s.kind==='metal'?4.4:Math.max(2,Math.min(5,1.5+Math.cbrt(s.amount)));for(let i=0;i<n;i++,k++){const rad=radiusAt(spec.in,y)*.7,a=k*2.4,dd=rad*Math.sqrt((k%7+1)/8);put(r.solids,box(sz,sz*(s.kind==='metal'?.55:1),sz),std(s.color,{roughness:s.kind==='metal'?.22:.2,metalness:s.kind==='metal'?.82:0,envMapIntensity:s.kind==='metal'?1.65:.6,transparent:s.kind==='crystal',opacity:.92}),{x:Math.cos(a)*dd,y:y+sz/2,z:Math.sin(a)*dd,ry:a})}}
  for(const s of list.filter(s=>s.kind==='ice'||s.kind==='sodium')){const n=s.kind==='ice'?Math.min(4,Math.max(1,Math.ceil(s.amount/70))):1;for(let i=0;i<n;i++){const isNa=s.kind==='sodium',geo=isNa&&level?ball(4.8,16):box(s.kind==='ice'?9:5,s.kind==='ice'?8:3.5,s.kind==='ice'?9:5),mat=s.kind==='ice'?M.ice:std(isNa&&level?0xf7f9ff:s.color||0xdde3ee,{metalness:.85,roughness:.12,emissive:isNa&&level?(s.id==='potassium'?0xd68fff:s.id==='lithium'?0xff6b8b:0xffc84a):0x000000,emissiveIntensity:isNa&&level?(s.id==='lithium'?.35:.8):0});const m=put(r.solids,geo,mat,{order:isNa?4.7:1.2});m.userData={i,kind:s.kind,id:s.id};r.floaters.push(m)}}}
 r.naWorld=null;r.naFlameCol=null;r.naSpd=1;
 for(const m of r.floaters||[]){const{i,kind,id}=m.userData;if(level){if(kind==='sodium'){const spd=id==='potassium'?1.48:id==='lithium'?.68:1.08,rad=Math.max(2.5,level.rad*.68),p=naPath(now,rad,spd),amt=(o.solid?.[id]||.05),shrink=Math.max(.35,Math.min(1.15,Math.cbrt(amt)));
   m.position.set(p.x,level.h+1.2+Math.sin(now/24)*.4,p.z);
   m.scale.set(shrink*(1+.1*Math.sin(now/22)),shrink*(.86+.1*Math.cos(now/22)),shrink*(1+.1*Math.sin(now/22)));
   r.g.updateMatrixWorld(true);r.naWorld=m.getWorldPosition(new T.Vector3());r.naId=id;r.naSpd=spd;
   r.naFlameCol=id==='potassium'?'#d68fff':id==='lithium'?'#ff4d6d':'#ffb72b';
  }else{const rad=level.rad*.45;m.position.set(Math.sin(now/600+i*2)*rad,level.h+.5,Math.cos(now/700+i*2)*rad*.6)}}
  else m.position.set(i*9-8,r.spec.in[0][1]+4,0)}
 if(r.naWake){const on=!!r.naWorld&&!!level,rad=level?Math.max(2.5,level.rad*.68):6,spd=r.naSpd||1;r.naWake.forEach((w,idx)=>{w.visible=on;if(!on)return;const p=naPath(now-(idx+1)*24,rad,spd);w.position.set(p.x,level.h+.6,p.z);const k=1-idx/r.naWake.length;w.scale.set(k*1.55,.38,k*1.55);w.material.opacity=k*.82})}}
// Bubbles (reaction gas or boiling), steam above a hot open liquid, HCl acid mist at the mouth, flames, and graded K/Na/Li skittering sparks + explosion.
function effects(r,o,level,now){const T25=o.temperature??25,hv=ChemEngine.hclVapour?.(o),bp=hv?.bp??100,gas=o.bubbleAt?Math.max(0,Math.min(1,1-(Date.now()-o.bubbleAt)/1200)):0,boil=(o.vol||0)>0&&T25>=bp-2;
 const naAmt=(o.solid?.sodium||0)+(o.solid?.potassium||0)+(o.solid?.lithium||0),caAmt=(o.solid?.calcium||0),naActive=naAmt>1e-5&&(o.vol||0)>1e-5&&!!level,caActive=caAmt>1e-5&&(o.vol||0)>1e-5&&!!level,naPop=o.naExplodeAt?Math.max(0,Math.min(1,1-(Date.now()-o.naExplodeAt)/650)):0;
 const pwr=o.naExplodePower||(r.naId==='potassium'?1.65:r.naId==='lithium'?.48:1.15),isLi=r.naId==='lithium';
 if(r.bub){const on=!!level&&(gas>.15||boil||naActive||caActive),n=on?Math.max(3,Math.ceil(boil||naActive?10:caActive?8:8*gas)):0;r.bub.forEach((b,i)=>{b.visible=i<n;if(i>=n)return;const ph=(now/(naActive?240:boil||caActive?480:780)+i*.37)%1,a=i*2.3,rad=level.rad*.6;b.position.set(Math.cos(a)*rad*((i%3+1)/3),r.spec.in[0][1]+2+ph*Math.max(2,level.h-r.spec.in[0][1]-2),Math.sin(a)*rad*((i%3+1)/3));b.scale.setScalar(naActive||boil?1.45:.85+ph*.5)})}
 const mouth=VES[o.type]?.p.at(-1)[1]??height(o),mouthW=new T.Vector3(0,mouth,0);r.g.localToWorld(mouthW);
 const burst=o.popAt?Math.max(0,Math.min(1,1-(Date.now()-o.popAt)/1100)):0,steam=Math.max(burst,naPop*Math.min(1,pwr),naActive?(isLi?.45:.85):0,(o.vol||0)>0&&!o.closed?Math.max(0,Math.min(1,(T25-40)/55)):0),fresh=o.openAt?Math.max(0,Math.min(1,1-(Date.now()-o.openAt)/1500)):0,mist=hv&&!o.closed&&(o.vol||0)>0?Math.min(1,hv.mist*(1+fresh)):0;
 r.puffs.forEach((s,i)=>{const isMist=i>=7,k=isMist?mist:steam,n=Math.round(k*7),j=isMist?i-7:i;s.visible=j<n;if(!s.visible)return;const ph=(now/(isMist?2600:1700-k*700)+j/7)%1,side=j%2?1:-1;
  if(isMist)s.position.set(mouthW.x+side*(3+ph*22),mouthW.y+2+Math.sin(ph*Math.PI)*8-ph*10,mouthW.z+Math.sin(j)*6);else s.position.set(mouthW.x+Math.sin(ph*5+j*2)*(3+ph*(naPop>0?12*pwr:8)),mouthW.y+4+ph*(naPop>0?38*pwr:32),mouthW.z+Math.cos(j*1.7)*4);
  s.scale.setScalar((isMist?8:7)+ph*(isMist?14:naPop>0?20*pwr:14));s.material.opacity=(1-ph)*(isMist?.55:naPop>0?.65:.4)*k+.03;s.material.color.set(isMist?'#eef2f8':'#f6f8ff')});
 // Flying sparks & shockwave for Alkali metal in water (always computed in current vessel world space, never stale)
 const surfCenter=level?r.g.localToWorld(new T.Vector3(0,level.h+1.5,0)):mouthW,naOrig=r.naWorld||surfCenter;
 if(r.sparks){const on=naActive||naPop>0,maxSp=naPop>0?Math.min(r.sparks.length,Math.round(18*pwr)):isLi?8:Math.min(r.sparks.length,Math.round(16*pwr));
  r.sparks.forEach((sp,i)=>{sp.visible=on&&i<maxSp;if(!sp.visible)return;
   const ph=(now/(160+(i%5)*22)+i*.13)%1,ang=i*2.399+now*.0025,vxy=((naPop>0?22:11)*pwr)+(i%7)*2.6,vy=((naPop>0?32:18)*pwr)+(i%4)*3.8;
   const sx=naOrig.x+Math.cos(ang)*vxy*ph,sy=naOrig.y+2+vy*ph-30*ph*ph,sz=naOrig.z+Math.sin(ang)*vxy*ph;
   sp.position.set(sx,sy,sz);sp.scale.setScalar(Math.max(.45,(1-ph)*(naPop>0?1.65*pwr:1.2*pwr)));
   sp.material.color.set(ph<.38?0xfff8c4:ph<.75?(r.naFlameCol||0xffb72b):0xff551a);sp.material.opacity=(1-ph*.85)*.95});
 }
 if(r.shock){r.shock.visible=naPop>0||naActive;if(r.shock.visible){const q=naPop>0?(1-naPop):(now/340)%1;r.shock.position.set(naOrig.x,naOrig.y+.6,naOrig.z);r.shock.scale.setScalar(4+q*(naPop>0?28*pwr:14*pwr));r.shock.material.opacity=(1-q)*(naPop>0?.85*Math.min(1.2,pwr):.5)}}
 if(r.naLight){r.naLight.intensity=naPop>0?2.8*pwr*naPop:naActive?(1.3+.4*Math.sin(now/18))*pwr:0;if(level)r.naLight.position.y=level.h+8}
 const showNaFlame=(naActive&&!isLi)||(naPop>0);
 const flame=o.type==='lighter'?window.FireFX?.lit?.(o):o.burning?window.FireFX?.burnColor?.(o):showNaFlame?(r.naFlameCol||'#ffb72b'):null;
 r.flame.visible=!!flame;
 const flamePos=new T.Vector3();
 if(flame){const light=shadowK<1,fm=r.flame.material;fm.color.set(flame);fm.blending=light?T.NormalBlending:T.AdditiveBlending;fm.opacity=o.burning?(flame==='#7fb2ff'?(light?.45:.6):(light?.75:.8)):.92;if(light)fm.color.offsetHSL(0,.15,-.12);const f=1+.12*Math.sin(now/45)+.08*Math.sin(now/19);if(o.type==='lighter'){flamePos.set(0,r.flameAt+11,0);r.flame.scale.set(1/f,f,1/f);r.flameR=6;r.g.localToWorld(flamePos)}
  else if(showNaFlame){const sc=(naPop>0?(1.05*naPop+.45):.78)*Math.max(.65,Math.min(1.45,pwr));flamePos.copy(naOrig);flamePos.y+=5.2*sc*f;r.flame.scale.set(sc*.65/f,sc*f*.78,sc*.65/f);r.flameR=5.2*sc}
  else{// pool fire on the open surface (a narrow neck: at the mouth); height L = 0.235·Q^0.4 − 1.02·D (Heskestad; m, kW), Q from the burning rate
   const nar=window.VesselGeom?.narrow(o.type)||!level,R=nar?(VES[o.type]?.in.at(-1)[0]??6):level.rad*.92,Q=.033*Math.PI*R*R/100*1.367,L=Math.max(15,Math.min(160,235*Q**.4-2.04*R));
   flamePos.set(0,(nar?mouth:level.h)+L*f/2,0);r.flame.scale.set(R/6/f,L/22*f,R/6/f);r.flameR=R;r.g.localToWorld(flamePos)}
  r.flame.position.copy(flamePos);r.flame.rotation.y=now/400}
 // Soft glow around active Bunsen or pool/lighter flames only (never leaves a lingering glow dot after alkali metal reaction finishes).
 const bun=!!(r.collar&&r.outer.visible),showHalo=bun||!!(flame&&!showNaFlame);
 r.halo.visible=showHalo;
 if(showHalo){if(bun){flamePos.set(0,r.outer.position.y,0);r.g.localToWorld(flamePos);r.halo.material.color.copy(r.outer.material.color)}else r.halo.material.color.set(flame);r.halo.position.copy(flamePos);const haloBase=bun?68:Math.max(42,(r.flameR||6)*2.8);r.halo.scale.setScalar(haloBase*(1+.05*Math.sin(now/70)));r.halo.material.opacity=shadowK<1?.35:.68}else{r.halo.material.opacity=0}}
// --- selection ring, profiled receiver cage (hugs narrow neck + wide base of Bình tam giác), valve receiver and pour stream
const ringGeo=new T.RingGeometry(.86,1,48),selRing=new T.Mesh(ringGeo,new T.MeshBasicMaterial({color:0xb4a3ff,transparent:true,opacity:.8,depthWrite:false})),tgtRing=new T.Mesh(ringGeo,new T.MeshBasicMaterial({color:0x72f0c2,transparent:true,opacity:.9,depthWrite:false}));
for(const m of [selRing,tgtRing]){m.rotation.x=-Math.PI/2;m.renderOrder=6;scene.add(m)}
const cageCache=new Map();
function cageGeo(type){if(cageCache.has(type))return cageCache.get(type);const spec=VES[type];
 if(!spec){const[w,h,d]=DIM[type]||[60,60,50],g=new T.EdgesGeometry(box(w+14,h+16,d+14));g.translate(0,h/2+2,0);cageCache.set(type,g);return g}
 const pts=spec.p.filter(([r])=>r>0),pad=5,verts=[],N=24,RIBS=8,ys=[...new Set(pts.map(([,y])=>y))];
 if(ys.length>=2){const midY=[];for(let i=0;i<ys.length-1;i++)if(ys[i+1]-ys[i]>22)midY.push((ys[i]+ys[i+1])/2);ys.push(...midY);ys.sort((a,b)=>a-b)}
 for(const y of ys){const R=radiusAt(spec.p,y)+pad,yy=y===pts[0][1]?Math.max(0,y-2):y===pts.at(-1)[1]?y+4:y;
  for(let i=0;i<N;i++){const a0=i/N*Math.PI*2,a1=(i+1)/N*Math.PI*2;verts.push(Math.cos(a0)*R,yy,Math.sin(a0)*R,Math.cos(a1)*R,yy,Math.sin(a1)*R)}}
 for(let j=0;j<RIBS;j++){const a=j/RIBS*Math.PI*2,ca=Math.cos(a),sa=Math.sin(a);
  for(let i=0;i<ys.length-1;i++){const y0=ys[i],y1=ys[i+1],r0=radiusAt(spec.p,y0)+pad,r1=radiusAt(spec.p,y1)+pad,yy0=i===0?Math.max(0,y0-2):y0,yy1=i===ys.length-2?y1+4:y1;
   verts.push(ca*r0,yy0,sa*r0,ca*r1,yy1,sa*r1)}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));cageCache.set(type,g);return g}
const tgtBox=new T.LineSegments(cageGeo('beaker'),new T.LineBasicMaterial({color:0x72f0c2,transparent:true,opacity:.9}));scene.add(tgtBox);
const hotBox=new T.LineSegments(cageGeo('beaker'),new T.LineBasicMaterial({color:0xffd25a,transparent:true,opacity:.9}));scene.add(hotBox);
const arrow=new T.Group(),arrowMat=new T.MeshStandardMaterial({color:0xffc94a,emissive:0xff9d1a,emissiveIntensity:.6,roughness:.35});{const tip=new T.Mesh(new T.ConeGeometry(9,16,20),arrowMat);tip.rotation.x=Math.PI;tip.position.y=8;const shaft=new T.Mesh(cyl(3.2,3.2,14,12),arrowMat);shaft.position.y=23;arrow.add(tip,shaft)}arrow.visible=false;scene.add(arrow);
const stream=new T.Mesh(cyl(1,1,1,12),std(0x9fd4e6,{transparent:true,opacity:.85,roughness:.05}));stream.visible=false;scene.add(stream);
const YUP=new T.Vector3(0,1,0),segMat=std(0x9fd4e6,{transparent:true,opacity:.82,roughness:.35}),segs=[...Array(14)].map(()=>{const m=new T.Mesh(cyl(1,1,1,6,true),segMat.clone());m.visible=false;m.renderOrder=2;scene.add(m);return m}),
 ripples=[...Array(2)].map(()=>{const m=new T.Mesh(new T.RingGeometry(.8,1,14),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.5,depthWrite:false,side:T.DoubleSide}));m.rotation.x=-Math.PI/2;m.visible=false;m.renderOrder=3;scene.add(m);return m}),
 drops=[...Array(3)].map(()=>{const m=new T.Mesh(ball(1.3,6),std(0x9fd4e6,{transparent:true,opacity:.85}));m.visible=false;scene.add(m);return m});let drip=null;
const splash=[...Array(6)].map(()=>{const m=new T.Mesh(ball(1.4,8),std(0x9fd4e6,{transparent:true,opacity:.8}));m.visible=false;scene.add(m);return m});
function markers(now){const sel=selected,tg=window.Workbench?.fx?.receiver?.()||window.Workbench?.getTarget?.(),hot=window.FireFX?.dropTarget?.()||window.Workbench?.fx?.valveDest?.()||window.Workbench?.fx?.dropHint?.();
 const place=(m,o,scale)=>{m.visible=!!o&&items.includes(o);if(!m.visible)return;const[w,,d]=dim(o),q=pose(o);m.position.set(q.x-CX,(o.elev||0)+.6,q.y-CZ);m.scale.setScalar(Math.max(w,d)*scale)};
 place(selRing,sel&&sel!==tg?sel:null,.62);if(selRing.visible)selRing.scale.multiplyScalar(1+.03*Math.sin(now/260));place(tgtRing,tg,.66);tgtRing.material.opacity=.55+.4*Math.sin(now/160);
 for(const[bx,o]of [[tgtBox,tg],[hotBox,hot&&hot!==tg?hot:null]]){bx.visible=!!o&&items.includes(o);if(!bx.visible)continue;const rc=recs.get(o.uid),q=pose(o);bx.geometry=cageGeo(o.type);bx.position.set(q.x-CX,rc?.g?rc.g.position.y:q.el,q.y-CZ);bx.rotation.set(0,0,rc?.g?rc.g.rotation.z:0);bx.scale.set(1,1,1)}
 tgtBox.material.opacity=.5+.45*Math.sin(now/160);
 // Guide arrow: bounces above the object the next step needs (students).
 const nx=window.Workbench?.fx?.coachTarget?.();arrow.visible=!!nx&&items.includes(nx)&&!(typeof drag!=='undefined'&&drag);if(arrow.visible){const q=pose(nx),[,h]=dim(nx);arrow.position.set(q.x-CX,q.el+h+28+(calm?0:6*Math.abs(Math.sin(now/260))),q.y-CZ);arrow.rotation.y=calm?0:now/900}hotBox.material.opacity=.45+.45*Math.sin(now/110);
 // Pour stream: immediately cuts off when the source vessel is empty (vol <= 0.05 mL).
 const s=window.Workbench?.fx?.stream?.();stream.visible=false;splash.forEach(m=>m.visible=false);segs.forEach(m=>m.visible=false);ripples.forEach(m=>m.visible=false);
 const src=s&&items.find(i=>i.uid===s.src),rec=src&&recs.get(src.uid),hasVol=(src?.vol||0)>.05;
 if(!hasVol)drip=null;
 if(s&&rec&&s.head>0&&hasVol){const spec=VES[src.type],side=s.ang<0?-1:1;tmp.set(side*spec.in.at(-1)[0],spec.in.at(-1)[1],0);rec.g.localToWorld(tmp);const j=VesselGeom.jet(s.head,s.ang,tmp.x,tmp.y,s.landEl),pts=VesselGeom.path(j,tmp.x,tmp.y,segs.length),z=tmp.z;
  for(let i=0;i<segs.length;i++){const a=pts[i],b=pts[i+1],m=segs[i],len=Math.hypot(b.x-a.x,b.el-a.el);if(len<.05)continue;const rr=Math.max(.6,s.r0*Math.sqrt(j.v0/Math.max(j.v0,a.v))*(1+.08*Math.sin(now/40+i)));m.visible=true;m.material.color.set(s.color);m.position.set((a.x+b.x)/2,(a.el+b.el)/2,z);tmp2.set(b.x-a.x,b.el-a.el,0).normalize();m.quaternion.setFromUnitVectors(YUP,tmp2);m.scale.set(rr,len+rr*.6,rr)}
  const land=pts.at(-1);drip={x:tmp.x,y:tmp.y,z,t:now,color:s.color};
  if(s.over)ripples.forEach((m,i)=>{const ph=(now/520+i/ripples.length)%1;m.visible=true;m.position.set(land.x,s.landEl+.4,z);m.scale.setScalar(3+ph*16);m.material.opacity=(1-ph)*.6});
  splash.forEach((m,i)=>{const ph=(now/(s.over?220:300)+i/6)%1,h=s.over?4:8;m.visible=true;m.material.color.set(s.color);m.position.set(land.x+Math.cos(i*1.05)*(3+ph*(s.over?5:10)),s.landEl+Math.sin(ph*Math.PI)*h,z+Math.sin(i*1.05)*(3+ph*(s.over?4:8)))})}
 else if(drip&&now-drip.t<450&&!calm){drops.forEach((m,i)=>{const t=(now-drip.t)/1000-i*.12;m.visible=t>0;if(t>0){m.material.color.set(drip.color);m.position.set(drip.x,drip.y-.5*VesselGeom.G*t*t,drip.z)}})}
 else drops.forEach(m=>m.visible=false)}
// --- camera: orbit (yaw) / pan / zoom come from Workbench.camera {zoom, x, y, yaw}, clamped inside the spacious room
const camS={zoom:1,x:0,y:0,yaw:0,on:false};
function clampCamState(v){const z=Math.max(.65,Math.min(2.8,Number(v.zoom)||1)),lx=Math.round(380+Math.max(0,1-1/z)*260),ly=Math.round(240+Math.max(0,1-1/z)*170);return{zoom:z,x:Math.max(-lx,Math.min(lx,Number(v.x)||0)),y:Math.max(-ly,Math.min(ly,Number(v.y)||0)),yaw:Math.max(-.82,Math.min(.82,Number(v.yaw)||0))}}
function smoothCam(dt){const v=clampCamState(window.Workbench?.camera||{zoom:1,x:0,y:0,yaw:0}),k=calm||!camS.on?1:1-Math.exp(-dt*13);camS.on=true;for(const key of ['zoom','x','y','yaw'])camS[key]+=(v[key]-camS[key])*k}
function zoomAt(sx,sy,z){const v=clampCamState(window.Workbench.camera),a=toBench(sx,sy,{...v}),b=toBench(sx,sy,{...v,zoom:z});aim();return clampCamState({zoom:z,x:v.x+(b.x-a.x),y:v.y+(b.y-a.y),yaw:v.yaw})}
function aim(v=camS){// Narrow (portrait) screens step back so the bench width still fits; position is clamped inside room walls.
 const c=clampCamState(v),d=760/c.zoom*Math.max(1,Math.min(1.65,1.15/cam.aspect)),yaw=c.yaw,pitch=.42,tx=-c.x,tz=-c.y-10;
 const px=Math.max(-1240,Math.min(1240,tx+Math.sin(yaw)*Math.cos(pitch)*d)),py=Math.max(38,Math.min(960,70+Math.sin(pitch)*d)),pz=Math.max(-490,Math.min(1380,tz+Math.cos(yaw)*Math.cos(pitch)*d));
 cam.position.set(px,py,pz);cam.lookAt(tx,70,tz);cam.updateMatrixWorld(true)}
// When the item panel is open on the right, the view slides left so the panel never covers the bench (drawing and picking share this camera).
let shift=0;
function size(dt=0){const w=innerWidth,h=innerHeight,dpr=lowQ?1:Math.min(2,devicePixelRatio||1),panel=document.getElementById('selected'),want=panel&&!panel.hidden&&w>800?(panel.offsetWidth+56)/2:0;shift=dt?shift+(want-shift)*Math.min(1,dt*7):shift;if(Math.abs(shift-want)<.5)shift=want;
 if(view._w!==w||view._h!==h||view._d!==dpr){view._w=w;view._h=h;view._d=dpr;renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);cam.aspect=w/h}const vk=w+'|'+h+'|'+Math.round(shift);if(view._s!==vk){view._s=vk;if(shift)cam.setViewOffset(w,h,Math.round(shift),0,w,h);else cam.clearViewOffset()}cam.updateProjectionMatrix()}
function toBench(sx,sy,v){size();aim(v);ndc.set(sx/innerWidth*2-1,-(sy/innerHeight)*2+1);ray.setFromCamera(ndc,cam);const hit=ray.ray.intersectPlane(ground,tmp);const p=hit?hit:ray.ray.at(3000,tmp);return{x:p.x+CX,y:p.z+CZ,sx,sy}}
function project(x,el,y){tmp.set(x-CX,el,y-CZ).project(cam);return{x:(tmp.x+1)/2*innerWidth,y:(1-tmp.y)/2*innerHeight,on:tmp.z<1&&tmp.z>-1}}
const box3=new T.Box3(),hitPt=new T.Vector3(),rayPt=new T.Vector3(),pose=o=>{const s=recs.get(o.uid)?.s;return s?{x:s.x,y:s.y,el:s.el}:{x:o.x,y:o.y,el:o.elev||0}};
function pick(sx,sy,skip=null){aim();ndc.set(sx/innerWidth*2-1,-(sy/innerHeight)*2+1);ray.setFromCamera(ndc,cam);let best=null,bd=Infinity;
 // Profiled hit test for tapered glassware (e.g. Bình tam giác / flask) so clicking beside the narrow neck does not hit the wide base box.
 for(const o of items){if(o===skip||o.type==='loosecap')continue;const[w,h,d]=dim(o),q=pose(o),el=q.el,ox=q.x-CX,oz=q.y-CZ,pad=o.type==='spill'?0:4;
  if(o.type==='spill'){const isRing=!!(o.ring||o.aroundUid),base=o.baseR||10,rx=Math.min(98,base+Math.sqrt(Math.max(0,o.vol))*(isRing?7.5:5)),ry=rx*(isRing?.88:.58);box3.min.set(ox-rx,el,oz-ry);box3.max.set(ox+rx,el+3,oz+ry)}
  else{box3.min.set(ox-w/2-pad,el,oz-d/2-pad);box3.max.set(ox+w/2+pad,el+h+pad,oz+d/2+pad)}
  if(ray.ray.intersectBox(box3,hitPt)){
   const spec=VES[o.type];
   if(spec&&Math.abs(recs.get(o.uid)?.g?.rotation?.z||0)<.15){
    let ok=false;const t0=hitPt.distanceTo(ray.ray.origin);
    for(let s=0;s<=64;s+=8){ray.ray.at(t0+s,rayPt);const yLoc=rayPt.y-el;if(yLoc<-pad||yLoc>h+pad+8)continue;const rLim=radiusAt(spec.p,Math.max(0,Math.min(h,yLoc)))+pad+3;if(Math.hypot(rayPt.x-ox,rayPt.z-oz)<=rLim){ok=true;break}}
    if(!ok)continue;
   }
   const dist=hitPt.distanceTo(cam.position)+(o.type==='spill'?400:0);if(dist<bd){bd=dist;best=o}}}
 return best}
let phKey='';const dying=[];
// Adaptive quality: if frames stay slow, drop to 1× pixel ratio and a smaller shadow map so motion stays smooth.
let slow=0,lowQ=isSw;function quality(dt){if(lowQ||!(dt>0))return;slow=dt>1/36?slow+dt:Math.max(0,slow-dt*.5);if(slow>2.5){lowQ=true;view._d=0;sun.shadow.mapSize.set(1024,1024);sun.shadow.map?.dispose();sun.shadow.map=null}}
function render(dt){clock.t+=dt;quality(dt);size(dt);theme();smoothCam(dt);aim();const now=performance.now(),seen=new Set();
 for(const o of items){let r=recs.get(o.uid);if(r&&(r.type!==o.type||r.o!==o)){dispose(r);recs.delete(o.uid);r=null}if(!r){r=build(o,false);recs.set(o.uid,r);scene.add(r.g)}seen.add(o.uid);update(r,o,now,false)}
 for(const[uid,r]of recs)if(!seen.has(uid)){recs.delete(uid);for(const m of [r.shadow,r.liqTop,r.flame,r.halo,r.shock,...(r.sparks||[]),...r.puffs])if(m)m.visible=false;dying.push({r,t:now,s:r.g.scale.x})}
 for(let i=dying.length-1;i>=0;i--){const d=dying[i],q=calm?1:Math.min(1,(now-d.t)/220);d.r.g.scale.setScalar(Math.max(.001,d.s*(1-q*q)));if(q>=1){dispose(d.r);dying.splice(i,1)}}
 markers(now);const sel=selected,p=sel&&sel.vol>0?window.ph?.(sel):null;const key=p==null?'-|':p.toFixed(1)+'|'+String(sel.label||displayName(sel)).slice(0,18);if(key!==phKey){phKey=key;phPoster.set(key)}
 renderer.render(scene,cam)}
// --- drawer thumbnails: one small offscreen renderer; images are cached per item kind.
let thumbR=null;const thumbScene=new T.Scene(),thumbCam=new T.PerspectiveCamera(30,140/110,1,3000),thumbs=new Map();thumbScene.add(new T.HemisphereLight(0xdfe6ff,0x40385e,1.4));{const l=new T.DirectionalLight(0xffffff,1.2);l.position.set(-200,300,300);thumbScene.add(l)}
function thumbnail(o){const key=[o.type,o.def,o.stockM,o.vol,o.closed,window.I18n?.language].join('|');if(thumbs.has(key))return thumbs.get(key);if(thumbs.size>150)thumbs.clear(); // close view asks again as volumes change
 thumbR??=new T.WebGLRenderer({antialias:!isSw,alpha:true,preserveDrawingBuffer:true});thumbR.localClippingEnabled=true;thumbR.setPixelRatio(isSw?1:2);thumbR.setSize(140,110,false);
 const r=build(o,true);thumbScene.add(r.g);update(r,o,0,true);const[w,h]=dim(o),s=Math.max(h*1.05,w*.9);thumbCam.position.set(0,h*.62+s*.35,s*2.1);thumbCam.lookAt(0,h*.45,0);thumbScene.add(r.liqTop||new T.Group());
 thumbR.render(thumbScene,thumbCam);const c=document.createElement('canvas');c.width=280;c.height=220;c.getContext('2d').drawImage(thumbR.domElement,0,0,280,220);thumbScene.remove(r.g);if(r.liqTop)thumbScene.remove(r.liqTop);dispose(r);thumbs.set(key,c);return c}
// Grab-the-bench panning: the bench point under the pointer stays under it, clamped to the room.
function panTo(start,x0,y0,x1,y1){const a=toBench(x0,y0,start),b=toBench(x1,y1,start);return clampCamState({...start,x:start.x+(b.x-a.x),y:start.y+(b.y-a.y)})}
if(window.EquipmentArt?.dimensions)EquipmentArt.dimensions.stand=[70,240];
window.Bench3D={ready:true,isSw,render,toBench,project,pick,thumbnail,panTo,zoomAt,hover:o=>{hovered=o||null},displayed:o=>recs.get(o?.uid)?.s||null,dim,mouthOf:o=>VES[o.type]?.p.at(-1)[1]??height(o)};
})();
