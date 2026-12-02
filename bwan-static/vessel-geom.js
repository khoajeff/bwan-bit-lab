/* Vessel geometry shared by the 3D bench (drawing) and the workbench (pouring physics). Bench units ≈ mm.
 * Profiles: outer glass [radius, height] bottom → top; fill = height of the nominal full mark (cap mL). */
(function(root){'use strict';
const VES={beaker:{p:[[0,0],[31,0],[33,2],[33,64]],fill:58,ticks:[34,10,52,5]},tube:{p:[[0,0],[4,.6],[7,2.6],[8.6,6],[9,10],[9,80]],fill:73},
 flask:{p:[[0,0],[33,0],[35,3],[34,9],[13,55],[11,60],[11,85]],fill:62,ticks:[22,14,34,3]},bottle:{p:[[0,0],[22,0],[24,2],[24,60],[21,66],[12,71],[10,73],[10,83]],fill:59},
 cylinder:{p:[[0,8],[11,8],[11,105]],fill:100,ticks:[11.3,14,100,10]},volumetric:{p:[[0,4],[18,4],[25,10],[27,22],[25,36],[17,48],[8,56],[7,60],[7,105]],fill:79},
 gasjar:{p:[[0,4],[22,4],[22,104]],fill:100,ticks:[22.3,14,100,6]},sep:{p:[[2,24],[6,28],[18,40],[27,58],[29,72],[24,90],[12,100],[6,104],[6,113]],fill:98},
 waste:{p:[[0,4],[28,4],[29,8],[29,64],[16,76],[12,79],[12,89]],fill:64,opaque:true},washbottle:{p:[[0,3],[17,3],[22,10],[23,52],[17,62],[12,67]],fill:56,opaque:true},
 burette:{p:[[0,20],[4,20],[4,135]],fill:115,ticks:[4.3,25,130,10]},pipette:{p:[[0,20],[3,20],[3,42],[5,48],[5,62],[3,66],[3,100]],fill:20},micropipette:{p:[[0,0],[1,0],[3,28]],fill:24}};
const insideOf=p=>p.map(([r,y])=>[Math.max(0,r-1.6),y===p[0][1]?y+1.4:y]);
function volTable(p){const out=[[p[0][1],0]];let v=0;for(let i=1;i<p.length;i++){const[a,ya]=p[i-1],[b,yb]=p[i];for(let k=1;k<=8;k++){const y0=ya+(yb-ya)*(k-1)/8,y1=ya+(yb-ya)*k/8,r0=a+(b-a)*(k-1)/8,r1=a+(b-a)*k/8;v+=Math.PI*(r0*r0+r0*r1+r1*r1)/3*(y1-y0);out.push([y1,v])}}return out}
const lerpTab=(tab,x,i,j)=>{for(let k=1;k<tab.length;k++)if(tab[k][i]>=x){const a=tab[k-1],b=tab[k];return a[j]+(b[j]-a[j])*(x-a[i])/Math.max(1e-9,b[i]-a[i])}return tab.at(-1)[j]};
const radiusAt=(p,h)=>lerpTab(p.map(([r,y])=>[y,r]),h,0,1);
for(const s of Object.values(VES)){s.in=insideOf(s.p);s.tab=volTable(s.in);s.full=lerpTab(s.tab,s.fill,0,1);s.poly=[...s.in.map(([r,y])=>[r,-y]),...s.in.slice().reverse().map(([r,y])=>[-r,-y])]}
// Level line of a tilted cross-section that keeps the liquid area (canvas convention: x right, y down, so "up" is −y).
function clipBelow(q,L){const out=[];q.forEach((a,i)=>{const b=q[(i+1)%q.length],ia=a[1]>=L,ib=b[1]>=L;if(ia)out.push(a);if(ia!==ib){const k=(L-a[1])/(b[1]-a[1]);out.push([a[0]+k*(b[0]-a[0]),L]);}});return out;}
function area(q){let s=0;q.forEach((a,i)=>{const b=q[(i+1)%q.length];s+=a[0]*b[1]-b[0]*a[1];});return Math.abs(s)/2;}
function level(pts,top,ang){const A=area(clipBelow(pts,top)),cs=Math.cos(ang),sn=Math.sin(ang),q=pts.map(([a,b])=>[a*cs-b*sn,a*sn+b*cs]);let lo=Math.min(...q.map(p=>p[1])),hi=Math.max(...q.map(p=>p[1]));
 for(let i=0;i<28;i++){const m=(lo+hi)/2;if(area(clipBelow(q,m))>A)lo=m;else hi=m;}
 const L=(lo+hi)/2,wet=clipBelow(q,L),rim=wet.filter(p=>Math.abs(p[1]-L)<.01).map(p=>p[0]),xs=wet.map(p=>p[0]);
 return{L,s0:rim.length?Math.min(...rim):Math.min(...xs),s1:rim.length?Math.max(...rim):Math.max(...xs)};}
const G=9810; // gravity, mm/s²
function heightOf(type,vol,cap){const s=VES[type];return s?lerpTab(s.tab,Math.max(0,Math.min(1,(vol||0)/(cap||1)))*s.full,1,0):null}
// A tilted vessel: where the liquid surface stands relative to the pouring lip. head > 0 (mm) means liquid is above the lip and flows.
// lip = the lip on the downhill side, relative to the base centre (x across, up = height).
function tilt(type,vol,cap,ang){const s=VES[type];if(!s||!(vol>0))return null;const h=heightOf(type,vol,cap),side=ang<0?-1:1,c=Math.cos(ang),sn=Math.sin(ang),top=s.in.at(-1)[1],r=s.in.at(-1)[0];
 const L=Math.abs(ang)>.003?level(s.poly,-h,ang).L:-h,lx=side*r*c+top*sn,ly=side*r*sn-top*c;return{head:ly-L,lip:{x:lx,up:-ly},surface:-L,r}}
// Liquid spilling over the lip behaves like a weir: Q = Cd·(2/3)·√(2g)·b·h^1.5, with an effective lip width b for a round mouth.
// It can never exceed the mouth as an orifice (Cd·A·√(2gh)); a narrow neck passes less than half of that because air must enter
// through the same opening. mL/s.
function flow(type,head){const s=VES[type];if(!s||!(head>0))return 0;const r=s.in.at(-1)[0],b=Math.min(2*r,1.6*Math.sqrt(r*head)+1),weir=.62*(2/3)*Math.sqrt(2*G)*b*head**1.5/1000,orifice=.6*Math.PI*r*r*Math.sqrt(2*G*head)/1000;
 return Math.min(weir,orifice*(narrow(type)?.45:1),250)}
// The jet leaves the lip along the vessel axis at ≈0.9·√(2g·head) and falls under gravity down to elevation `to`.
function jet(head,ang,x0,y0,to){const v0=.9*Math.sqrt(2*G*Math.max(0,head)),vx=v0*Math.sin(ang),vy=v0*Math.cos(ang),dy=y0-to,t=Math.max(0,(vy+Math.sqrt(Math.max(0,vy*vy+2*G*Math.max(0,dy))))/G);return{v0,vx,vy,t,x:x0+vx*t}}
function path(j,x0,y0,n=14){const pts=[];for(let i=0;i<=n;i++){const t=j.t*i/n;pts.push({x:x0+j.vx*t,el:y0+j.vy*t-G*t*t/2,v:Math.max(1,Math.hypot(j.vx,j.vy-G*t))})}return pts}
// Narrow necks gurgle: air has to get in through the same opening the liquid leaves by.
const narrow=type=>(VES[type]?.in.at(-1)[0]??99)<14;
const api={VES,lerpTab,radiusAt,level,heightOf,tilt,flow,jet,path,narrow,G};
if(typeof module==='object')module.exports=api;else root.VesselGeom=api;
})(typeof globalThis!=='undefined'?globalThis:this);
