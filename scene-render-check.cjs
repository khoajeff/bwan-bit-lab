// Runs the production renderer on a real Canvas without controlling a browser.
// Usage: node scene-render-check.cjs <path to @napi-rs/canvas> [preview.png]
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {createCanvas}=require(process.argv[2]||'@napi-rs/canvas');
const source=fs.readFileSync('dist/room-scenes.js','utf8'),app=fs.readFileSync('dist/app.js','utf8');
function setup(saved=new Map()){
 const canvas=createCanvas(800,500),c=canvas.getContext('2d');
 const q=vm.createContext({console,performance:{now:()=>0},localStorage:{getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)},canvas,ctx:c,innerWidth:1120,innerHeight:700,requestAnimationFrame(){}});
 vm.runInContext('window=globalThis;window.matchMedia=()=>({matches:false});let last=0,tick=0,items=[],selected=null,act=null,particleView=false;window.Workbench={camera:{zoom:1,x:0,y:0},advance(){},draw(){}};',q);
 vm.runInContext(source,q);vm.runInContext(app.slice(app.indexOf('function background(){'),app.indexOf("$('modelHelp').onclick")),q);
 return {q,canvas,c,scene:q.CuteScene,run:s=>vm.runInContext(s,q)};
}
const cameras=[{zoom:1,x:0,y:0},{zoom:.7,x:0,y:0},{zoom:.7,x:190,y:-90},{zoom:3,x:-250,y:140},{zoom:.7,x:-1500,y:800},{zoom:1.2,x:1500,y:-800},{zoom:1,x:0,y:0}];
let count=0;const pixels=q=>Buffer.from(q.c.getImageData(0,0,q.canvas.width,q.canvas.height).data);
for(const id of ['cosmic','aurora','sunset','garden'])for(const [w,h]of [[1120,700],[450,900]]){
 const moving=setup();moving.scene.setTheme(id);moving.q.innerWidth=w;moving.q.innerHeight=h;
 for(const cam of cameras){moving.q.Workbench.camera=cam;moving.run('frame(1000)');const clean=setup();clean.scene.setTheme(id);clean.q.innerWidth=w;clean.q.innerHeight=h;clean.q.Workbench.camera=cam;clean.run('frame(1000)');
  assert.deepEqual(pixels(moving),pixels(clean),id+': panning/zooming must produce exactly the same pixels as a fresh frame');
  assert.ok(pixels(moving).every((n,i)=>i%4!==3||n===255),id+': viewport remains fully painted');count++;
 }
}
const saved=new Map([['bitlab-sandbox-v4','experiment-must-not-change']]),s=setup(saved);
s.scene.setTheme('garden');s.scene.setMotion(false);assert.equal(saved.get('bitlab-sandbox-v4'),'experiment-must-not-change');assert.equal(setup(saved).scene.theme,'garden');assert.equal(setup(saved).scene.motion,false);assert.equal(s.scene.setTheme('unknown'),false);assert.equal(s.scene.theme,'garden');
// Exercise the real picker callbacks with a small in-memory DOM and real preview canvases.
const nodes=new Map(),listeners={};
class Element{constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.dataset={};this.style={};this.open=false}append(...xs){this.children.push(...xs)}setAttribute(k,v){this.attrs[k]=v}addEventListener(k,f){this[k]=f}showModal(){this.open=true}close(){this.open=false}getContext(){return createCanvas(400,256).getContext('2d')}}
const get=id=>{if(!nodes.has(id))nodes.set(id,new Element('div'));return nodes.get(id)};
s.q.document={body:new Element('body'),createElement:t=>new Element(t),getElementById:id=>id==='roomPicker'?nodes.get(id)||null:get(id)};s.q.I18n={language:'vi'};s.q.addEventListener=(k,f)=>listeners[k]=f;
// These nodes would normally be parsed from dialog.innerHTML by the browser.
s.q.document.createElement=t=>{const e=new Element(t);Object.defineProperty(e,'id',{set(id){nodes.set(id,e)},get(){return [...nodes].find(([,v])=>v===e)?.[0]}});return e};
nodes.set('benchDock',new Element('nav'));vm.runInContext(fs.readFileSync('dist/room-ui.js','utf8'),s.q);
assert.equal(get('roomGrid').children.length,4);get('roomPicker').onclick();assert.ok(get('roomDialog').open);
get('roomGrid').children[2].onclick();assert.equal(s.scene.theme,'sunset');assert.equal(get('roomGrid').children[2].attrs['aria-pressed'],'true');assert.equal(get('roomGrid').children[3].attrs['aria-pressed'],'false');
get('roomMotion').checked=true;get('roomMotion').onchange();assert.equal(s.scene.motion,true);get('roomDone').onclick();assert.equal(get('roomDialog').open,false);
nodes.delete('roomPicker');s.q.I18n.language='en';listeners['bwan-languagechange']();assert.equal(get('roomPicker').textContent,'▧ Backgrounds');assert.equal(get('roomGrid').children[2].children[1].textContent,'Sunset studio');assert.equal(saved.get('bitlab-sandbox-v4'),'experiment-must-not-change');
console.log(`PASS: ${count} real-canvas frame comparisons (70–300% zoom, extreme pan, wide/portrait), 4 themes, persistence, picker callbacks, VN/EN and independent experiment storage.`);
if(process.argv[3]){const out=createCanvas(1200,920),c=out.getContext('2d');c.fillStyle='#0c1028';c.fillRect(0,0,1200,920);c.fillStyle='#e3dcff';c.font='bold 28px Arial';c.fillText('BWAN BIT LAB / PIXEL ROOMS',32,45);c.font='14px Arial';c.fillStyle='#abb6db';c.fillText('Four small worlds. One curious laboratory.',32,72);
 for(const [i,t]of s.scene.themes.entries()){const x=32+(i%2)*588,y=100+Math.floor(i/2)*403;c.save();c.translate(x,y);c.scale(.56,.52);c.beginPath();c.rect(0,0,1000,640);c.clip();s.scene.background(c,{theme:t.id,time:0});c.restore();c.fillStyle=t.accent;c.font='bold 18px Arial';c.fillText(t.en,x,y+354);c.fillStyle='#abb6db';c.font='13px Arial';c.fillText(t.noteEn,x,y+377)}fs.writeFileSync(process.argv[3],out.toBuffer('image/png'));
}
