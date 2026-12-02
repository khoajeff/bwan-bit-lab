// Native Canvas rendering of the production sprites; this is not a browser screenshot.
// Usage: node phase-render-check.cjs <path-to-@napi-rs/canvas> <preview.png>
const fs=require('node:fs'),assert=require('node:assert/strict'),E=require('./dist/engine.js'),O=require('./dist/lab-ops.js');
const {createCanvas,GlobalFonts}=require(process.argv[2]||'@napi-rs/canvas'),{setup}=require('./workbench-tests.cjs');
if(fs.existsSync('C:/Windows/Fonts/consola.ttf'))GlobalFonts.registerFromPath('C:/Windows/Fonts/consola.ttf','monospace');
const q=setup(),app=fs.readFileSync('dist/app.js','utf8'),wb=fs.readFileSync('dist/workbench.js','utf8');
q.run(app.slice(app.indexOf('function rect('),app.indexOf('function background(')));
q.run('liquidColor=o=>ChemEngine.appearance(o).color;');
q.run(fs.readFileSync('dist/equipment-art.js','utf8'));
q.run(wb.slice(wb.indexOf('const normalSprite=sprite;'),wb.indexOf('let env=O.blank();')));
q.run(fs.readFileSync('dist/phase-ui.js','utf8'));
function cup(id,g,vol,temp){const m=E.crystalModels.find(m=>m.id===id),o={...O.blank(50),type:'beaker',temperature:temp,vol,solid:{[id]:g*1000/m.molarMass},settling:1};E.react(o,{temperature:temp});return o}
const cold=cup('kno3Crystal',8,10,5),hot=cup('kno3Crystal',8,10,60),salt=cup('naclCrystal',3,2,90),dry=cup('naclCrystal',3,0,25);
const raw={...O.blank(250),type:'beaker',solid:{bicarb:2},temperature:25},heated={...O.copy(raw),temperature:200};for(let i=0;i<500;i++)E.react(heated,{temperature:200,heated:true,dt:.25});
const cards=[['KNO3 / WARM',hot,'60 C · dissolved'],['KNO3 / COOLED',cold,'5 C · needle crystals'],['NaCl / EVAPORATING',salt,'Water loss · salt crystals'],['NaCl / RECOVERED',dry,'3 g solid · ready to reuse'],['NaHCO3 / BEFORE',raw,'0.168 g dry sample'],['Na2CO3 / AFTER',heated,'0.106 g · gases released']];
const canvas=createCanvas(1200,790),c=canvas.getContext('2d');c.imageSmoothingEnabled=false;c.fillStyle='#0c1028';c.fillRect(0,0,1200,790);c.font='bold 27px monospace';c.fillStyle='#d9e5ff';c.fillText('BWAN BIT LAB / PHASE STUDIES',30,49);c.font='14px monospace';c.fillStyle='#9caed2';c.fillText('Production pixel sprites · illustrative shapes, finite material amounts',30,78);
for(const[i,[title,v,note]]of cards.entries()){const x=24+i%3*394,y=106+Math.floor(i/3)*334;c.fillStyle='#1b2440';c.fillRect(x,y,370,310);c.fillStyle='#8398c6';c.fillRect(x,y,370,2);c.font='bold 17px monospace';c.fillStyle='#d9d6ff';c.fillText(title,x+18,y+32);c.save();c.translate(x+185,y+252);c.scale(2.8,2.8);q.context.sprite(c,v);c.restore();c.font='13px monospace';c.fillStyle='#b2c9df';c.fillText(note,x+18,y+287);}
assert.ok(E.crystalState(cold).solid>0&&!hot.solid.kno3Crystal);assert.ok(heated.solid.na2CO3>.999&&(heated.solid.bicarb||0)<1e-7);
if(process.argv[3])fs.writeFileSync(process.argv[3],canvas.toBuffer('image/png'));
console.log('PASS: six production phase sprites rendered on native Canvas; cooled/hot and before/after states differ.');
