// Pouring physics (dist/vessel-geom.js): onset angle, weir flow growing with head, orifice limit for narrow necks, jet reach, level.
const assert=require('node:assert/strict'),V=require('./dist/vessel-geom.js');
let n=0;const ok=(c,m)=>{assert.ok(c,m);n++};
{const h=[.5,.9,1.2,1.5].map(a=>V.tilt('bottle',100,100,a).head);ok(h[0]<0&&h[1]<0&&h[2]>0,'a bottle filled to the shoulder starts pouring between 0.9 and 1.2 rad');ok(h[3]>h[2],'head grows with tilt');
 ok(V.tilt('bottle',20,100,1.2).head<0,'a nearly empty bottle must be tipped further');}
{const q=[3,6,12].map(h=>V.flow('beaker',h));ok(q[0]<q[1]&&q[1]<q[2]&&q[1]>5&&q[1]<60,'weir flow grows with head; tens of mL/s from a beaker');ok(V.flow('beaker',-1)===0,'no head, no flow');}
{const orifice=.6*Math.PI*8.4**2*Math.sqrt(2*V.G*30)/1000;ok(V.flow('bottle',30)<=orifice*.45+1e-9,'a narrow neck passes under half its orifice flow (air must get in)');}
{const j1=V.jet(4,1.2,0,70,0),j2=V.jet(12,1.2,0,70,0);ok(j2.x>j1.x&&j1.x>0,'a faster jet lands farther');ok(Math.abs(j1.v0-.9*Math.sqrt(2*V.G*4))<1e-9,'exit speed 0.9·√(2gh)');
 const p=V.path(j1,0,70);ok(Math.abs(p.at(-1).el)<1e-6&&p.at(-1).v>p[0].v,'the jet reaches the target height, faster than it left the lip (it slows only up to its apex)');}
{const s=[50,125,250].map(v=>V.tilt('beaker',v,250,0).surface);ok(s[0]<s[1]&&s[1]<s[2]&&Math.abs(s[2]-58)<2,'upright level follows the volume table up to the full mark');}
console.log(`PASS: ${n} pouring-physics checks (onset angle, weir/orifice flow, jet reach and speed-up, level).`);
