/* BWAN midnight laboratory. Only the decorative scene is animated. */
(function(){'use strict';
const R=(c,x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),w,h)};
const P=(c,pts,col)=>{c.fillStyle=col;c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill()};
const stars=Array.from({length:85},(_,i)=>({x:(i*137+17)%1000,y:77+(i*83)%240,size:i%7===0?2:1,phase:i*.73}));
const still=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
function glow(c,x,y,r,col){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,'#00000000');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)}
function mark(c,x,y,scale){c.save();c.translate(x,y);c.scale(scale,scale);c.translate(-32,-35);const g=c.createLinearGradient(0,0,64,72);g.addColorStop(0,'#8270ff');g.addColorStop(.5,'#6048de');g.addColorStop(1,'#272049');c.shadowColor='#8d7aff';c.shadowBlur=18;P(c,[[32,3],[60,19],[60,51],[32,68],[4,51],[4,19]],g);c.shadowBlur=0;P(c,[[47,17],[60,19],[60,51],[39,33]],'#2a204f77');c.save();c.beginPath();[[32,3],[60,19],[60,51],[32,68],[4,51],[4,19]].forEach(([a,b],i)=>i?c.lineTo(a,b):c.moveTo(a,b));c.closePath();c.clip();c.strokeStyle='#b9c6ff';c.lineWidth=1.8;c.lineCap='round';c.beginPath();c.moveTo(4,24);c.lineTo(39,64);c.moveTo(10,59);c.lineTo(30,13);c.lineTo(60,49);c.moveTo(29,63);c.lineTo(47,16);c.stroke();c.font='bold 10px monospace';c.fillStyle='#d6ddff';c.fillText('6',49,31);c.restore();c.restore()}
function background(c){c.save();const time=still?0:performance.now()/1000;
const room=c.createLinearGradient(0,0,1000,500);room.addColorStop(0,'#040822');room.addColorStop(.5,'#111341');room.addColorStop(1,'#161d4b');R(c,0,0,1000,640,room);
glow(c,250,176,310,'#513ade55');glow(c,730,150,310,'#3a54c84b');glow(c,500,275,230,'#8044bc18');
for(const s of stars){c.globalAlpha=.2+.3*(.5+.5*Math.sin(time*.25+s.phase));R(c,s.x,s.y,s.size,s.size,'#d7dcff');if(s.size===2){R(c,s.x-1,s.y+1,4,1,'#c8c4ff')}}c.globalAlpha=1;
// A quiet BWAN hologram fills the wall without adding a title block.
c.globalAlpha=.55;glow(c,255,185,150,'#6f65ff44');mark(c,255,189,1.55);c.globalAlpha=1;
R(c,169,280,170,1,'#6e6cab35');for(let i=0;i<12;i++)R(c,172+i*14,282,4,1,i<7?'#7970b4':'#33395e');
// Observation window: a violet nebula, a distant planet and tiny stars.
R(c,662,89,242,199,'#090e26');R(c,667,94,232,187,'#5557a0');R(c,670,97,226,181,'#101635');
c.save();c.beginPath();c.rect(674,101,218,173);c.clip();const space=c.createLinearGradient(674,101,892,274);space.addColorStop(0,'#0a1137');space.addColorStop(.55,'#2d226c');space.addColorStop(1,'#171c50');R(c,674,101,218,173,space);glow(c,815,205,110,'#8c5cdd44');glow(c,723,150,80,'#4969df30');for(let i=0;i<26;i++)R(c,680+(i*67)%205,108+(i*31)%155,i%6===0?2:1,1,'#b1b8eb');const planet=c.createRadialGradient(830,155,2,840,163,23);planet.addColorStop(0,'#b4b3ef');planet.addColorStop(.5,'#7775bd');planet.addColorStop(1,'#2c2c61');c.fillStyle=planet;c.beginPath();c.arc(838,162,22,0,Math.PI*2);c.fill();c.strokeStyle='#b1a8ee66';c.lineWidth=3;c.beginPath();c.ellipse(838,162,37,7,-.35,0,7);c.stroke();P(c,[[674,251],[716,237],[741,245],[781,228],[821,247],[861,232],[892,245],[892,274],[674,274]],'#0b1332');c.restore();
R(c,779,98,4,177,'#6a65a0');R(c,672,185,223,3,'#5d6094');R(c,661,282,244,5,'#313b67');R(c,663,280,240,2,'#8a7dca');for(let i=0;i<8;i++)R(c,700+i*22,289,12,1,'#444d85');
// Back shelf, a few labelled background vials and an illuminated crystal.
R(c,454,250,165,7,'#293455');R(c,455,249,165,2,'#8375c4');R(c,468,257,4,12,'#293651');R(c,602,257,4,12,'#293651');
for(let i=0;i<4;i++){const x=468+i*36;R(c,x+5,207,12,7,'#8b80b7');R(c,x+8,214,6,9,'#7d9bab');R(c,x+2,223,18,24,['#4e7f9b','#785f9c','#6b72b2','#6d94a3'][i]);R(c,x+4,227,2,12,'#bbd5ff55');R(c,x+1,234,20,8,'#1b2644');R(c,x+8,237,6,1,'#a9b9d3')}
glow(c,945,295,44,'#7059ce44');P(c,[[945,251],[960,278],[953,312],[937,312],[930,278]],'#6653ae');P(c,[[945,251],[945,303],[930,278]],'#b6a1e6');P(c,[[945,303],[960,278],[953,312],[937,312]],'#3e447a');R(c,927,313,36,10,'#252e50');R(c,930,314,30,2,'#a18cdc');
R(c,0,322,1000,10,'#121c3b');R(c,0,323,1000,1,'#4d528c');
// Work surface keeps the original perspective and drag bounds.
P(c,[[96,331],[904,331],[1038,560],[-38,560]],'#182344');P(c,[[96,331],[904,331],[918,355],[82,355]],'#26325b');
for(let i=0;i<17;i++)P(c,[[99+i*50,333],[100+i*50,333],[-5+i*63,558],[-6+i*63,558]],'#6d78b21e');for(let j=0;j<7;j++)R(c,70-j*17,354+j*30,860+j*34,1,'#7279bb1f');
c.strokeStyle='#7773cf';c.lineWidth=1;c.beginPath();c.moveTo(96,331);c.lineTo(904,331);c.stroke();
// Fine violet strips on the front and sides of the midnight desk.
P(c,[[-38,560],[1038,560],[1038,584],[-38,584]],'#111b37');R(c,0,560,1000,2,'#8273d5');R(c,0,564,1000,1,'#423965');R(c,0,584,1000,56,'#0c142d');
for(let i=0;i<5;i++){R(c,18+i*207,593,187,47,'#171f3b');R(c,23+i*207,598,177,40,'#111a34');R(c,90+i*207,602,38,3,'#6b639c');for(let j=0;j<3;j++)R(c,42+i*207+j*6,617,2,8,'#2e3c64');}
c.font='8px monospace';c.fillStyle='#8e9cc9';c.fillText('BWAN BIT LAB',80,545);c.restore();}
function decorateVessel(c,o){if(!o||!o.cap||o.type==='sample'||o.type==='rod')return;c.save();if(o.type==='bottle'){R(c,-12,-90,24,2,'#b2a2ed');R(c,-6,-18,12,1,'#8d9dd4');R(c,-2,-21,3,6,'#8f7fda')}else if(['beaker','flask','tube'].includes(o.type)){const x=o.type==='tube'?13:o.type==='flask'?31:34;R(c,x,-27,1,8,'#9a96bf');R(c,x-1,-20,14,12,'#252e51');R(c,x+2,-17,7,1,'#a9b6e8');R(c,x+2,-14,5,1,'#7c8bc6')}else if(o.type==='pipette')R(c,-5,-99,10,3,'#a086d9');else if(o.type==='burette')R(c,21,-126,5,8,'#9b88c9');c.restore()}
window.CuteScene={background,decorateVessel};
})();
