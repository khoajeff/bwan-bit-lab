// Turns the vendored ES module (dist/vendor/three.module.js, three@0.160.0, MIT) into a classic script that sets window.THREE,
// so the bench also works when index.html is opened from file:// (browsers block ES modules there).
const fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'dist','vendor','three.module.js'),'utf8');
const at=src.lastIndexOf('export {');if(at<0||/^import /m.test(src))throw Error('unexpected three.module.js layout');
const names=src.slice(at+8,src.indexOf('}',at)).split(',').map(s=>s.trim()).filter(Boolean).map(s=>{const[a,b]=s.split(/\s+as\s+/);return (b||a)+':'+a});
fs.writeFileSync(path.join(__dirname,'dist','vendor','three.global.js'),'/* three@0.160.0 (MIT, Three.js Authors) wrapped by build-three.cjs: window.THREE */\n(function(){\n'+src.slice(0,at)+'\nwindow.THREE={'+names.join(',')+'};\n})();\n');
console.log('wrote dist/vendor/three.global.js with',names.length,'exports');
