/* Local visual preferences are separate from the saved experiment. */
(()=>{'use strict';
const scene=window.CuteScene;if(!scene)return;
const tr=(vi,en)=>I18n.language==='en'?en:vi;
const dialog=document.createElement('dialog');dialog.id='roomDialog';dialog.setAttribute('aria-labelledby','roomTitle');
dialog.innerHTML='<button class="dialog-close" id="closeRoom">×</button><small class="eyebrow">BWAN / LITTLE WORLDS</small><h2 id="roomTitle"></h2><p id="roomIntro"></p><div id="roomGrid"></div><div class="room-footer"><label><input type="checkbox" id="roomMotion"><span id="roomMotionLabel"></span></label><button id="roomDone" class="primary"></button></div><p id="roomStatus" role="status"></p>';
document.body.append(dialog);const $=id=>document.getElementById(id);
$('closeRoom').onclick=$('roomDone').onclick=()=>dialog.close();
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}});
$('roomMotion').checked=scene.motion;$('roomMotion').onchange=()=>scene.setMotion($('roomMotion').checked);
const cards=[];
for(const theme of scene.themes){
 const button=document.createElement('button');button.className='room-card';button.dataset.theme=theme.id;
 const preview=document.createElement('canvas');preview.width=400;preview.height=256;preview.setAttribute('aria-hidden','true');
 const c=preview.getContext('2d');c.scale(.4,.4);scene.background(c,{theme:theme.id,time:0});
 const title=document.createElement('strong'),note=document.createElement('span'),badge=document.createElement('i');badge.className='room-check';badge.textContent='✓';badge.setAttribute('aria-hidden','true');button.append(preview,title,note,badge);
 button.onclick=()=>{scene.setTheme(theme.id);sync();$('roomStatus').textContent=tr('Đang dùng: ','Now using: ')+tr(theme.vi,theme.en)};
 $('roomGrid').append(button);cards.push({button,title,note,theme});
}
function sync(){for(const {button,title,note,theme}of cards){const selected=theme.id===scene.theme;button.setAttribute('aria-pressed',String(selected));title.textContent=tr(theme.vi,theme.en);note.textContent=tr(theme.note,theme.noteEn)}}
function mount(){
 let button=$('roomPicker');if(!button){button=document.createElement('button');button.id='roomPicker';button.onclick=()=>{sync();$('roomStatus').textContent='';dialog.showModal()};$('benchDock')?.append(button)}
 button.textContent=tr('▧ Phông nền','▧ Backgrounds');button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-controls','roomDialog');
 $('roomTitle').textContent=tr('Chọn một góc lab của bạn','Find your little lab');$('roomIntro').textContent=tr('Bấm để đổi ngay. Lựa chọn được nhớ trên trình duyệt này.','Choose a scene. Your preference stays in this browser.');$('closeRoom').setAttribute('aria-label',tr('Đóng phông nền','Close backgrounds'));$('roomMotionLabel').textContent=tr('Hiệu ứng nền nhẹ','Gentle background animation');$('roomDone').textContent=tr('Xong, về bàn →','Done, back to the bench →');sync();
}
mount();window.addEventListener('bwan-languagechange',mount);
})();
