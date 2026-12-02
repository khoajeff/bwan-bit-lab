/* Pixel rooms share one bench geometry; decorations never touch chemistry state. */
(function(){'use strict';
const R=(c,x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),w,h)};
const P=(c,pts,col)=>{c.fillStyle=col;c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill()};
const themes=[
 {id:'cosmic',vi:'Vũ trụ tím',en:'Violet cosmos',note:'Một góc nhỏ giữa các vì sao',noteEn:'A quiet corner among the stars',wall:['#070b28','#1c1b48','#17274c'],floor:'#0c1630',desk:'#1d2947',edge:'#a497ec',glow:'#7255df',sky:['#111a47','#43317e'],accent:'#aba0ff'},
 {id:'bright',vi:'Phòng sáng',en:'Bright lab',note:'Phòng thí nghiệm sáng sủa, dễ nhìn',noteEn:'A bright, easy-to-see school lab',wall:['#8fbfb0','#b9e0cf','#a3d1c0'],floor:'#7a6378',desk:'#e0a86c',edge:'#4f8a76',glow:'#ffe2a0',sky:['#5db2e8','#cdeeff'],accent:'#4f8a76'},
 {id:'aurora',vi:'Cực quang',en:'Aurora nights',note:'Dải sáng trên núi tuyết',noteEn:'Dancing lights above snowy peaks',wall:['#091c30','#173c49','#20334f'],floor:'#102331',desk:'#263e50',edge:'#93d7cc',glow:'#3dbea1',sky:['#08273e','#27576a'],accent:'#9de3d2'},
 {id:'sunset',vi:'Hoàng hôn',en:'Sunset studio',note:'Nắng cuối ngày bên mặt biển',noteEn:'The last light over a quiet sea',wall:['#241b3b','#533550','#3c3357'],floor:'#241e38',desk:'#3c3854',edge:'#efb6b5',glow:'#c8789d',sky:['#775588','#edaa95'],accent:'#f0b8bf'},
 {id:'garden',vi:'Nhà kính',en:'Moonlit greenhouse',note:'Lá xanh, trăng nhỏ và đom đóm',noteEn:'Soft leaves, moonlight and fireflies',wall:['#102b32','#2c4b4d','#303955'],floor:'#182e35',desk:'#304750',edge:'#b1d2b9',glow:'#7eae9b',sky:['#273950','#5e7b7b'],accent:'#c4dfb5'}
];
const key='bwan-room-theme-v3',motionKey='bwan-room-motion';let active='cosmic',motion=true;
try{const saved=localStorage.getItem(key);if(themes.some(t=>t.id===saved))active=saved;motion=localStorage.getItem(motionKey)!=='off'}catch{}
const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)');
const stars=Array.from({length:65},(_,i)=>({x:(i*137+17)%1000,y:70+(i*83)%240,size:i%7===0?2:1,phase:i*.73}));
function glow(c,x,y,r,col){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,'#00000000');R(c,x-r,y-r,r*2,r*2,g)}
function disk(c,x,y,r,col){for(let yy=-r;yy<=r;yy+=3){const w=Math.sqrt(Math.max(0,r*r-yy*yy));R(c,x-w,y+yy,w*2,3,col)}}
function plant(c,x,y,scale=1,pink=false){c.save();c.translate(x,y);c.scale(scale,scale);R(c,-14,-23,28,23,'#777291');R(c,-17,-25,34,6,'#b4a5bd');R(c,-10,-18,4,14,'#9e8fa9');R(c,-1,-67,3,43,'#6f9f89');for(let i=0;i<6;i++){const side=i%2?1:-1,yy=-35-i*7;P(c,[[0,yy],[side*20,yy-12],[side*24,yy-7],[side*12,yy+2],[0,yy+3]],pink?(i%2?'#c79cc8':'#9f8fc0'):(i%2?'#87b6a0':'#5e998d'))}c.restore()}
function mark(c,x,y,scale){c.save();c.translate(x,y);c.scale(scale,scale);c.translate(-32,-35);const g=c.createLinearGradient(0,0,64,72);g.addColorStop(0,'#9481ff');g.addColorStop(1,'#39336b');P(c,[[32,3],[60,19],[60,51],[32,68],[4,51],[4,19]],g);c.save();c.beginPath();[[32,3],[60,19],[60,51],[32,68],[4,51],[4,19]].forEach(([a,b],i)=>i?c.lineTo(a,b):c.moveTo(a,b));c.closePath();c.clip();c.strokeStyle='#ced7ff';c.lineWidth=2;c.beginPath();c.moveTo(4,24);c.lineTo(39,64);c.moveTo(10,59);c.lineTo(30,13);c.lineTo(60,49);c.moveTo(29,63);c.lineTo(47,16);c.stroke();c.font='bold 10px monospace';c.fillStyle='#e5e6ff';c.fillText('6',49,31);c.restore();c.restore()}
// st (app.js stage): the window may show more or less than 1000×640 world units around the bench.
function bounds(v={zoom:1,x:0,y:0},st){const z=v.zoom||1,u0=st?-st.ox/st.s:0,u1=st?(st.w-st.ox)/st.s:1000,w0=st?-st.oy/st.s:0,w1=st?(st.h-st.oy)/st.s:640;return{x:(u0-500)/z+500-v.x-2,y:(w0-350)/z+350-v.y-2,w:(u1-u0)/z+4,h:(w1-w0)/z+4}}
// Reset in screen coordinates BEFORE camera movement, including when the canvas size is unchanged.
function beginFrame(c,w,h,v={zoom:1,x:0,y:0},st){c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.globalCompositeOperation='source-over';c.clearRect(0,0,w,h);R(c,0,0,w,h,themes.find(t=>t.id===active).wall[0]);if(st)c.setTransform(st.s*st.dpr,0,0,st.s*st.dpr,st.ox*st.dpr,st.oy*st.dpr);else c.setTransform(w/1000,0,0,h/640,0,0);c.imageSmoothingEnabled=false;c.translate(500,350);c.scale(v.zoom,v.zoom);c.translate(-500+v.x,-350+v.y)}
function view(c,t,time){
 const x=670,y=98,w=224,h=179;c.save();c.beginPath();c.rect(x,y,w,h);c.clip();const sky=c.createLinearGradient(0,y,0,y+h);sky.addColorStop(0,t.sky[0]);sky.addColorStop(1,t.sky[1]);R(c,x,y,w,h,sky);
 if(t.id==='cosmic'){
  glow(c,810,190,110,'#a777e65c');for(let i=0;i<36;i++)R(c,676+(i*67)%216,104+(i*31)%160,i%6===0?2:1,1,'#c4c5f2');disk(c,839,159,23,'#686da9');disk(c,835,154,18,'#9394d2');disk(c,830,150,10,'#b5bbe9');
  for(let i=0;i<26;i++){const a=i/26*Math.PI*2;R(c,838+Math.cos(a)*39,159+Math.sin(a)*6-Math.cos(a)*10,4,2,'#c2b4ecaa')}
  P(c,[[670,251],[713,239],[746,249],[787,226],[827,249],[871,232],[900,246],[900,280],[670,280]],'#151c3c');
 }else if(t.id==='aurora'){
  for(let i=0;i<55;i++){const xx=670+i*5,yy=124+Math.sin(i*.1+time*.09)*14;const light=c.createLinearGradient(0,yy,0,yy+85);light.addColorStop(0,'#75e9c700');light.addColorStop(.3,'#75e9c766');light.addColorStop(1,'#a8a4ff00');R(c,xx,yy,5,85,light)}
  for(let i=0;i<23;i++)R(c,678+(i*43)%212,105+(i*29)%75,1,1,'#c4e3ed');P(c,[[670,249],[711,184],[748,228],[795,173],[858,240],[884,200],[905,249],[905,280],[670,280]],'#486379');
  P(c,[[693,214],[711,184],[733,213],[719,207],[711,212],[703,203]],'#bdd6df');P(c,[[770,203],[795,173],[825,204],[805,196],[798,204],[787,191]],'#d1dfea');
  for(let i=0;i<8;i++){const xx=671+i*32,yy=238+(i%3)*7;P(c,[[xx,yy-24],[xx-12,yy+9],[xx+13,yy+9]],'#163a48');R(c,xx-1,yy,3,29,'#163a48')}
 }else if(t.id==='sunset'){
  disk(c,820,181,32,'#ffceb0');for(let i=0;i<5;i++){R(c,680+i*48,126+(i%3)*14,34,4,'#ecbec58c');R(c,690+i*48,130+(i%3)*14,46,3,'#c997b980')}
  P(c,[[670,219],[711,206],[761,222],[803,209],[851,221],[897,202],[897,242],[670,242]],'#7b688a');R(c,670,232,224,45,'#5b6386');for(let i=0;i<12;i++)R(c,796+(i*17)%42,235+i*3,8+(i%4)*3,1,'#d3a4ad88');for(let i=0;i<6;i++)R(c,680+(i*53)%208,239+i*6,27,1,'#a998bc66');
 }else{
  disk(c,842,132,17,'#dbe7bd');disk(c,849,125,17,t.sky[0]);for(let i=0;i<11;i++){const xx=673+i*23,hh=55+(i*17)%62;R(c,xx,277-hh,5,hh,'#344e56');P(c,[[xx+2,277-hh-20],[xx-16,277-hh+28],[xx+22,277-hh+28]],'#355e5e')}
  P(c,[[670,254],[710,241],[766,254],[808,235],[894,250],[894,277],[670,277]],'#244e50');for(let i=0;i<11;i++){const xx=680+(i*59)%204,yy=184+(i*17)%80;glow(c,xx,yy,6,'#d5ed9b25');R(c,xx,yy+Math.sin(time*.5+i)*2,2,2,'#d9e7ab')}
  for(let i=0;i<8;i++){const xx=675+i*31;R(c,xx,98,2,25+(i%3)*6,'#739c8d');R(c,xx-4,111+(i%3)*6,8,4,'#90b5a0')}
 }
 c.restore();R(c,663,91,238,5,'#101a31');R(c,663,96,5,184,t.edge);R(c,896,96,5,184,t.edge);R(c,668,96,228,3,'#b8c8e144');R(c,779,98,4,179,t.edge);R(c,668,187,228,3,t.edge);R(c,659,279,246,6,'#263749');R(c,661,278,242,2,t.edge);
}
function background(c,options={}){
 const t=themes.find(t=>t.id===(options.theme||active))||themes[0],b=options.bounds||bounds();const time=options.time??(motion&&!reduced?.matches?performance.now()/1000:0);c.save();
 const room=c.createLinearGradient(0,0,1000,500);room.addColorStop(0,t.wall[0]);room.addColorStop(.55,t.wall[1]);room.addColorStop(1,t.wall[2]);R(c,b.x,b.y,b.w,b.h,room);glow(c,260,175,320,t.glow+'3a');glow(c,780,160,290,t.glow+'22');
 // Finite furniture, continuous room: zooming out reveals floor, never old pixels.
 const floorY=Math.max(324,b.y);if(b.y+b.h>floorY)R(c,b.x,floorY,b.w,b.y+b.h-floorY,t.floor);R(c,b.x,323,b.w,2,t.edge+'66');
 for(let y=348;y<b.y+b.h;y+=48)if(y>b.y)R(c,b.x,y,b.w,1,t.edge+'0d');for(let x=Math.floor(b.x/110)*110;x<b.x+b.w;x+=110)R(c,x,Math.max(325,b.y),1,Math.max(0,b.y+b.h-Math.max(325,b.y)),t.edge+'0a');
 if(t.id==='cosmic'||t.id==='aurora')for(const s of stars){c.globalAlpha=.18+.16*(.5+.5*Math.sin(time*.25+s.phase));R(c,s.x,s.y,s.size,s.size,t.accent)}c.globalAlpha=1;
 for(const x of [120,570]){R(c,x,0,1,97,t.edge+'40');P(c,[[x-15,97],[x+15,97],[x+25,113],[x-25,113]],'#30304f');R(c,x-22,113,44,3,t.edge);glow(c,x,143,72,t.glow+'25')}
 R(c,53,185,94,111,'#131c32');R(c,56,188,88,105,t.edge+'66');R(c,60,192,80,97,t.wall[0]);c.strokeStyle=t.edge+'88';c.lineWidth=2;c.beginPath();c.moveTo(80,255);c.lineTo(104,225);c.lineTo(124,255);c.lineTo(80,255);c.stroke();for(const[x,y]of [[80,255],[104,225],[124,255]]){R(c,x-4,y-4,8,8,t.accent);R(c,x-2,y-2,3,3,'#f0e8ff')}R(c,76,277,49,2,t.edge+'66');
 glow(c,277,195,104,t.glow+'30');mark(c,277,195,1.15);R(c,222,266,110,2,t.edge+'44');view(c,t,time);
 R(c,432,258,185,7,'#253347');R(c,431,257,187,2,t.edge);R(c,444,265,4,13,'#314259');R(c,600,265,4,13,'#314259');for(let i=0;i<4;i++){const x=442+i*31;R(c,x+5,218,12,6,'#b3a7cf');R(c,x+8,224,6,8,'#8faab5');R(c,x+2,232,18,24,['#648fae','#9e81b6','#9494c6','#7cb3ae'][i]);R(c,x+4,234,2,11,'#e2e9ff77');R(c,x+1,243,20,8,'#21314a');R(c,x+8,246,6,1,'#c7d3e5')}
 plant(c,591,257,.55,t.id==='sunset');plant(c,947,323,.85,t.id==='cosmic');if(t.id==='garden'){plant(c,369,324,.8);for(let i=0;i<9;i++){const xx=318+i*31,yy=122+Math.sin(i*.4)*9;R(c,xx,yy,32,1,'#91ae9a77');R(c,xx+15,yy+1,1,7,'#91ae9a');R(c,xx+13,yy+8,5,5,'#d3d9ab');glow(c,xx+15,yy+10,12,'#cbd49719')}}
 P(c,[[96,331],[904,331],[1038,560],[-38,560]],t.desk);P(c,[[96,331],[904,331],[918,355],[82,355]],t.edge+'14');c.save();c.beginPath();[[96,331],[904,331],[1038,560],[-38,560]].forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.clip();for(let i=0;i<18;i++)P(c,[[99+i*50,333],[100+i*50,333],[-5+i*63,558],[-6+i*63,558]],t.edge+'13');for(let j=0;j<7;j++)R(c,-38,354+j*30,1076,1,t.edge+'15');c.restore();
 R(c,96,331,808,1,t.edge+'88');R(c,-38,560,1076,23,'#182139');R(c,-38,560,1076,2,t.edge);R(c,-38,565,1076,1,t.edge+'33');R(c,-38,583,1076,65,'#111b30');for(let i=0;i<5;i++){const xx=-22+i*210;R(c,xx,590,196,49,'#ffffff08');R(c,xx+4,594,188,41,t.wall[0]);R(c,xx+78,600,40,3,t.edge+'aa');for(let j=0;j<3;j++)R(c,xx+17+j*6,618,2,7,t.edge+'33')}R(c,-18,648,18,21,'#111b30');R(c,1000,648,18,21,'#111b30');
 c.font='8px monospace';c.fillStyle=t.edge+'aa';c.fillText('BWAN BIT LAB',80,545);c.restore();
}
function decorateVessel(c,o){if(!o||!o.cap||o.type==='sample'||o.type==='rod')return;c.save();if(['beaker','flask','tube'].includes(o.type)){const x=o.type==='tube'?13:o.type==='flask'?31:34;R(c,x,-27,1,8,'#9a96bf');R(c,x-1,-20,14,12,'#252e51');R(c,x+2,-17,7,1,'#a9b6e8');R(c,x+2,-14,5,1,'#7c8bc6')}else if(o.type==='pipette')R(c,-5,-99,10,3,'#a086d9');else if(o.type==='burette')R(c,21,-126,5,8,'#9b88c9');c.restore()}
function setTheme(id){if(!themes.some(t=>t.id===id))return false;active=id;try{localStorage.setItem(key,id)}catch{}return true}
function setMotion(on){motion=!!on;try{localStorage.setItem(motionKey,motion?'on':'off')}catch{}}
window.CuteScene={background,decorateVessel,beginFrame,bounds,themes,setTheme,setMotion,get theme(){return active},get motion(){return motion}};
})();
