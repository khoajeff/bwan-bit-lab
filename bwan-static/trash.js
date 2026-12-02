/* Trash bin: drag any bench object onto it (or press × / Delete) to remove it, together with everything mounted on it.
 * Chemicals inside go to the room's waste ledger (env), so matter is still conserved, and Ctrl+Z restores everything.
 */
(function(root){'use strict';
// Pure part, testable in Node: remove o, its mounted assembly and its loose caps; move their contents into env.
function discard(o,items,env){
 const gone=new Set([o.uid]);let grew=true;
 while(grew){grew=false;for(const i of items)if(i.attachedTo!=null&&gone.has(i.attachedTo)&&!gone.has(i.uid)){gone.add(i.uid);grew=true;}}
 for(const i of items)if(i.type==='loosecap'&&gone.has(i.ownerUid))gone.add(i.uid);
 const removed=items.filter(i=>gone.has(i.uid));if(!items.includes(o))removed.unshift(o);
 const moved={vol:0,matter:false};
 for(const i of removed){
  for(const key of ['ions','solid','gas'])for(const[k,n]of Object.entries(i[key]||{})){if(!(n>0))continue;env[key][k]=(env[key][k]||0)+n;moved.matter=true;}
  env.vol=(env.vol||0)+(i.vol||0);env.water=(env.water||0)+(i.water||0);moved.vol+=i.vol||0;
  i.ions={};i.solid={};i.gas={};i.vol=0;i.water=0;}
 return{items:items.filter(i=>!gone.has(i.uid)),removed,moved};}
if(typeof document==='undefined'){if(typeof module!=='undefined')module.exports={discard};return;}

const L=(vi,en)=>window.I18n?.language==='en'?en:vi;
const bin=document.createElement('button');bin.id='trashBin';bin.type='button';
bin.innerHTML='<span class="trash-icon" aria-hidden="true">🗑</span><span class="trash-label"></span><b class="trash-count" hidden></b>';
document.body.append(bin);
let px=-1,py=-1,count=0;
const over=()=>{if(px<0)return false;const r=bin.getBoundingClientRect(),pad=16;return px>=r.left-pad&&px<=r.right+pad&&py>=r.top-pad&&py<=r.bottom+pad;};
function label(){const hot=!!drag&&over();bin.classList.toggle('hot',hot);bin.classList.toggle('armed',!!drag);
 bin.querySelector('.trash-label').textContent=hot?L('Thả để xóa','Drop to delete'):drag?L('Kéo vào đây để xóa','Drag here to delete'):L('Thùng rác','Trash');
 const c=bin.querySelector('.trash-count');c.hidden=!count;c.textContent=count;
 bin.title=L('Kéo một vật vào đây để xóa. Ctrl+Z để lấy lại.','Drag an object here to delete it. Ctrl+Z to undo.');}
window.addEventListener('pointermove',e=>{px=e.clientX;py=e.clientY;if(drag||bin.classList.contains('armed'))label();},true);

function trash(o,d={}){
 if(!o)return;stop();
 // A fresh item dragged out of a drawer never existed on the bench: just let it go.
 if(d.fresh&&!d.fromSample){items=items.filter(i=>i!==o);finish(L('Đã bỏ món vừa lấy ra.','Discarded the new item.'));return;}
 // Put the assembly back where it was before the drag, so the undo snapshot restores it in place.
 if(d.from){const dx=o.x-d.from.x,dy=o.y-d.from.y;for(const i of items)if(i!==o&&isMountedOn(i,o)){i.x-=dx;i.y-=dy;}o.x=d.from.x;o.y=d.from.y;}
 Workbench.checkpoint();
 const r=discard(o,items,Workbench.persist().env);items=r.items;LabState.links(items);
 if(d.fromSample){samples=samples.filter(s=>s.sampleId!==d.fromSample);renderSamples();}
 count+=r.removed.length;
 const names=r.removed.filter(i=>i.type!=='loosecap').map(i=>i.label||i.name||i.formula||i.type).join(', ');
 event(L('Đã bỏ vào thùng rác: ','Put in the trash: ')+names+(r.moved.matter?L(' — chất bên trong được ghi vào sổ chất thải.',' — its contents were logged as waste.'):''));
 const undo=Workbench.persist().mode==='real'?L(' (Chế độ thực tế: không hoàn tác được.)',' (Real mode: cannot be undone.)'):L(' Ctrl+Z để lấy lại.',' Ctrl+Z to undo.');
 finish(r.moved.matter?L('Đã xóa. Lưu ý thực tế: hóa chất phải đổ vào bình chất thải đúng loại (xem nhãn GHS), không vứt vào thùng rác.','Deleted. In a real lab, chemicals go into the matching waste container (see GHS label), never the trash.')+undo
  :L('Đã xóa '+names+'.','Deleted '+names+'.')+undo);}
function isMountedOn(i,o){let p=i;const seen=new Set();while(p?.attachedTo!=null&&!seen.has(p.uid)){seen.add(p.uid);if(p.attachedTo===o.uid)return true;p=items.find(x=>x.uid===p.attachedTo);}return false;}
function finish(message){drag=null;selected=null;document.body.classList.remove('dragging');save();info();say(message);label();}

// Dropping on the bin deletes; anywhere else keeps the normal drop behaviour.
const previousDrop=drop;drop=function(){if(drag&&over()){const d=drag;trash(d.o,d);return;}previousDrop();label();};
// × button and Delete key use the same simple path (no more "store or detach first").
const removeButton=document.getElementById('remove');if(removeButton){removeButton.onclick=()=>trash(selected);removeButton.title=L('Bỏ vào thùng rác (Delete)','Move to trash (Delete)');}
window.addEventListener('keydown',e=>{if((e.key==='Delete'||e.key==='Backspace')&&selected&&!drag&&!e.target.matches?.('input,select,textarea,[contenteditable]')&&!document.querySelector('dialog[open]')){e.preventDefault();trash(selected);}});
bin.onclick=()=>say(L('Kéo một vật trên bàn thả vào thùng rác để xóa (kèm dụng cụ đang lắp trên nó). Ctrl+Z để lấy lại.','Drag a bench object onto the trash to delete it (with anything mounted on it). Ctrl+Z to undo.'));
window.addEventListener('bwan-languagechange',label);label();
root.Trash={discard,trash};
})(typeof globalThis!=='undefined'?globalThis:this);
