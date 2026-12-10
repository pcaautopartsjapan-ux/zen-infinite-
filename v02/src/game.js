import {SAVE_KEY,initialState,stats,needXP,evolution,findEquipped,reward,command,encode,decode,format,fraction,rescaleHP,marketStock,buyPrice,sellPrice,NAMES,RARITIES,COLORS} from './core.js';

const $=id=>document.getElementById(id), canvas=$('arena'), ctx=canvas.getContext('2d');
const panel=$('panel');
let s=initialState(), expectedRevision=null, blocked=false, saveUnavailable=false, originalCorruptRaw=null;
let started=false, paused=true, hidden=document.hidden, panelKind='', commandSeq=0;
const sessionId=globalThis.crypto?.randomUUID?.() || Date.now()+'-'+Math.random();
try {
  const raw=localStorage.getItem(SAVE_KEY);
  if(raw!==null){try{s=decode(raw);expectedRevision=s.revision;}catch{blocked=true;originalCorruptRaw=raw;}}
} catch {saveUnavailable=true;}
let W=960,H=560,t=0,last=0,uiClock=0,saveClock=0,spawnClock=0;
const p={x:480,y:300,angle:0,hp:stats(s).maxHP,attack:0,cooldown:0,dash:0,dashCooldown:0,invulnerable:1.5,moving:false};
let enemies=[],effects=[],shots=[],texts=[],drops=[];
const keys=new Set();let joy={x:0,y:0}, joyPointer=null, attackHeld=false;
const icons={sword:'⚔',bow:'➹',spear:'↟',staff:'✧',armor:'♜',charm:'◈'};
let toastTimer;
function toast(text){$('toast').textContent=text;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2800);}
function resetInput(){keys.clear();joy={x:0,y:0};attackHeld=false;joyPointer=null;$('joyKnob').style.transform='';}
function isPaused(){return paused||hidden||panel.open||blocked;}
function resize(){
  const r=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);
  const oldW=W,oldH=H;W=Math.max(520,r.width);H=W*r.height/r.width;
  canvas.width=Math.round(r.width*dpr);canvas.height=Math.round(r.height*dpr);
  p.x=p.x/oldW*W;p.y=p.y/oldH*H;
  enemies.forEach(e=>{e.x=e.x/oldW*W;e.y=e.y/oldH*H;});
}
new ResizeObserver(resize).observe(canvas);
function save(quiet=false){
  if(blocked){if(!quiet)toast('เซฟถูกพัก กรุณาตรวจเมนูบันทึก');return false;}
  try{
    const raw=localStorage.getItem(SAVE_KEY);
    const current=raw===null?null:decode(raw).revision;
    if(current!==expectedRevision){blocked=true;paused=true;resetInput();syncPause();$('saveStatus').textContent='เซฟขัดแย้ง — โหลดหน้าใหม่ก่อนเล่น';toast('มีเซฟจากอีกหน้าต่าง หยุดเพื่อไม่เขียนทับ');return false;}
    const next={...s,revision:(expectedRevision??0)+1};
    localStorage.setItem(SAVE_KEY,encode(next));s.revision=next.revision;expectedRevision=s.revision;saveUnavailable=false;
    $('saveStatus').textContent='บันทึกในเครื่องแล้ว · V0.2';if(!quiet)toast('บันทึกความคืบหน้าแล้ว');return true;
  }catch{saveUnavailable=true;$('saveStatus').textContent='บันทึกไม่ได้ — ส่งออกเซฟเก็บไว้';if(!quiet)toast('พื้นที่จัดเก็บใช้ไม่ได้ ส่งออกไฟล์เซฟแทน');return false;}
}
addEventListener('storage',e=>{if(e.key===SAVE_KEY){blocked=true;paused=true;resetInput();syncPause();$('saveStatus').textContent='อีกหน้าต่างเปลี่ยนเซฟ — โหลดหน้าใหม่';toast('พักเกมเพื่อป้องกันเซฟทับกัน');}});
function syncPause(){
  $('pauseOverlay').hidden=!paused&&!blocked;
  $('pauseTitle').textContent=blocked?'เซฟถูกพักเพื่อความปลอดภัย':!started?'พร้อมออกเดินทาง?':'พักการผจญภัย';
  $('resumeButton').textContent=blocked?'เปิดเมนูเซฟ':!started?'เริ่มผจญภัย':'เล่นต่อ';
  $('pauseButton').textContent=paused?'▶':'Ⅱ';
}
function togglePause(){if(blocked)return;paused=!paused;started=true;resetInput();syncPause();}
$('pauseButton').onclick=togglePause;
$('resumeButton').onclick=()=>{if(blocked)openPanel('save');else{started=true;paused=false;syncPause();canvas.focus({preventScroll:true});}};
document.addEventListener('visibilitychange',()=>{hidden=document.hidden;resetInput();last=0;if(hidden){save(true);paused=true;syncPause();}});
addEventListener('blur',()=>{resetInput();if(started){paused=true;syncPause();}});
addEventListener('pagehide',()=>save(true));
addEventListener('keydown',e=>{
  if(panel.open)return;
  if(['INPUT','BUTTON'].includes(document.activeElement?.tagName)&&e.code==='Space')return;
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','ShiftLeft','ShiftRight','KeyW','KeyA','KeyS','KeyD'].includes(e.code)){e.preventDefault();keys.add(e.code);}
  if(e.code==='Escape')togglePause();
});
addEventListener('keyup',e=>keys.delete(e.code));
const joystick=$('joystick');
function joyMove(e){const r=joystick.getBoundingClientRect();let x=(e.clientX-r.left-r.width/2)/28,y=(e.clientY-r.top-r.height/2)/28;const d=Math.hypot(x,y);if(d>1){x/=d;y/=d;}joy={x,y};$('joyKnob').style.transform=`translate(${x*23}px,${y*23}px)`;}
joystick.addEventListener('pointerdown',e=>{if(joyPointer!==null)return;joyPointer=e.pointerId;joystick.setPointerCapture(e.pointerId);joyMove(e);});
joystick.addEventListener('pointermove',e=>{if(e.pointerId===joyPointer)joyMove(e);});
for(const event of ['pointerup','pointercancel','lostpointercapture'])joystick.addEventListener(event,e=>{if(e.pointerId===joyPointer){joyPointer=null;joy={x:0,y:0};$('joyKnob').style.transform='';}});
$('attackButton').addEventListener('pointerdown',e=>{if(isPaused())return;attackHeld=true;attack();$('attackButton').setPointerCapture(e.pointerId);e.preventDefault();});
for(const event of ['pointerup','pointercancel','lostpointercapture'])$('attackButton').addEventListener(event,()=>attackHeld=false);
// Keyboard/screen-reader click; pointer presses use hold above.
$('attackButton').onclick=e=>{if(e.detail===0)attack();};
$('dashButton').onclick=()=>dash();
canvas.addEventListener('pointerdown',()=>canvas.focus({preventScroll:true}));
function dash(){if(isPaused()||p.dashCooldown>0)return;p.dash=.18;p.dashCooldown=1.8;p.invulnerable=.3;effects.push({kind:'ring',x:p.x,y:p.y,life:.4,max:.4,color:'#c9e5b7'});}
function spawn(){
  const a=Math.random()*Math.PI*2, r=Math.min(W,H)*.39;
  const boss=s.kills>0n&&s.kills%5n===4n&&!enemies.some(e=>e.boss);
  const level=s.wave, max=level*(boss?100n:32n)+20n;
  enemies.push({x:W/2+Math.cos(a)*r,y:H/2+Math.sin(a)*r,level,hp:max,max,boss,kind:boss?'guardian':Math.random()<.5?'slime':'wolf',phase:Math.random()*6,windup:0,cooldown:1,hit:0});
}
function floating(x,y,text,color='#f4dfab'){texts.push({x,y,text,color,life:1});}
function hit(e, damage){
  if(e.hp<=0n)return;e.hp-=damage;e.hit=.15;floating(e.x,e.y-30,format(damage));
  effects.push({kind:'spark',x:e.x,y:e.y,life:.24,max:.24,color:'#ffdd9a'});
  if(e.hp<=0n){
    const oldMax=stats(s).maxHP, result=reward(s,e.level,e.boss);
    p.hp+=stats(s).maxHP-oldMax;
    drops.push({x:e.x,y:e.y,life:1.5,color:result.drop?COLORS[result.drop.rarity]:'#edc982'});
    if(result.levels>0n){toast(`เลเวล ${format(s.lv)}! พลังเพิ่มขึ้น`);p.hp=stats(s).maxHP;effects.push({kind:'ring',x:p.x,y:p.y,life:1,max:1,color:'#ceffd1'});}
    else if(result.drop)toast(`ได้รับ ${RARITIES[result.drop.rarity]} · ${NAMES[result.drop.type]} Lv.${format(result.drop.level)}`);
    if(s.inventory.length===80) $('arenaHint').textContent='กระเป๋าเต็ม — ขายไอเทมที่ตลาด NPC';
    save(true);updateUI();
  }
}
const weaponConfig={sword:{range:84,delay:.43},spear:{range:132,delay:.58},bow:{range:330,delay:.65},staff:{range:270,delay:.8}};
function attack(){
  if(isPaused()||p.cooldown>0)return;
  const st=stats(s),cfg=weaponConfig[st.weapon],live=enemies.filter(e=>e.hp>0n);
  const target=live.reduce((a,b)=>!a||Math.hypot(b.x-p.x,b.y-p.y)<Math.hypot(a.x-p.x,a.y-p.y)?b:a,null);
  if(target)p.angle=Math.atan2(target.y-p.y,target.x-p.x);
  p.attack=.25;p.cooldown=cfg.delay;
  if(st.weapon==='bow'||st.weapon==='staff')shots.push({x:p.x,y:p.y,vx:Math.cos(p.angle)*440,vy:Math.sin(p.angle)*440,life:cfg.range/440,damage:st.attack,kind:st.weapon});
  else{
    effects.push({kind:st.weapon==='spear'?'thrust':'slash',x:p.x,y:p.y,angle:p.angle,life:.23,max:.23,color:'#eaf0bf',range:cfg.range});
    live.filter(e=>Math.hypot(e.x-p.x,e.y-p.y)<cfg.range&&(Math.cos(Math.atan2(e.y-p.y,e.x-p.x)-p.angle)>.25)).forEach(e=>hit(e,st.attack));
  }
}
function update(dt){
  t+=dt;p.cooldown=Math.max(0,p.cooldown-dt);p.attack=Math.max(0,p.attack-dt);p.dashCooldown=Math.max(0,p.dashCooldown-dt);p.dash=Math.max(0,p.dash-dt);p.invulnerable=Math.max(0,p.invulnerable-dt);
  let dx=joy.x+(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);
  let dy=joy.y+(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-(keys.has('KeyW')||keys.has('ArrowUp')?1:0);
  const magnitude=Math.hypot(dx,dy);p.moving=magnitude>.08;
  if(magnitude>1){dx/=magnitude;dy/=magnitude;}
  if(p.moving)p.angle=Math.atan2(dy,dx);
  if(keys.has('ShiftLeft')||keys.has('ShiftRight'))dash();
  const speed=155*(p.dash>0?3.4:1);
  if(p.dash>0&&!p.moving){dx=Math.cos(p.angle);dy=Math.sin(p.angle);}
  p.x=Math.max(35,Math.min(W-35,p.x+dx*speed*dt));p.y=Math.max(55,Math.min(H-35,p.y+dy*speed*dt));
  if(attackHeld||keys.has('Space'))attack();
  spawnClock+=dt;if(enemies.length<3&&spawnClock>.8){spawn();spawnClock=0;}
  for(const e of enemies){
    if(e.hp<=0n)continue;
    e.phase+=dt;e.hit=Math.max(0,e.hit-dt);e.cooldown-=dt;
    const x=p.x-e.x,y=p.y-e.y,d=Math.hypot(x,y),reach=e.boss?52:36;
    if(e.windup>0){e.windup-=dt;if(e.windup<=0){
      if(d<reach+25&&p.invulnerable<=0){const raw=e.level*(e.boss?14n:6n)-stats(s).defense/2n;const dmg=raw>1n?raw:1n;p.hp-=dmg;p.invulnerable=.55;floating(p.x,p.y-38,'−'+format(dmg),'#ffb3a5');}
      e.cooldown=e.boss?1.8:1.2;
    }} else if(d<reach&&e.cooldown<=0)e.windup=e.boss?.8:.5;
    else if(d>reach){const speed=e.kind==='wolf'?65:e.boss?37:44;e.x+=x/d*speed*dt;e.y+=y/d*speed*dt;}
  }
  for(const shot of shots){shot.x+=shot.vx*dt;shot.y+=shot.vy*dt;shot.life-=dt;const e=enemies.find(e=>e.hp>0n&&Math.hypot(e.x-shot.x,e.y-shot.y)<(e.boss?29:22));if(e){hit(e,shot.damage);if(shot.kind==='staff')enemies.filter(other=>other!==e&&other.hp>0n&&Math.hypot(other.x-e.x,other.y-e.y)<75).forEach(other=>hit(other,shot.damage/2n));shot.life=0;}}
  enemies=enemies.filter(e=>e.hp>0n);shots=shots.filter(e=>e.life>0);
  for(const a of [effects,texts,drops])a.forEach(e=>{e.life-=dt;});effects=effects.filter(e=>e.life>0);texts=texts.filter(e=>e.life>0);drops=drops.filter(e=>e.life>0);
  if(p.hp<=0n){p.hp=stats(s).maxHP;p.x=W/2;p.y=H/2;enemies=[];shots=[];paused=true;syncPause();$('pauseTitle').textContent='กลับมาพักที่แคมป์';toast('พ่ายแพ้ · เก็บทองและอุปกรณ์ไว้ครบ เล่นต่อได้');save(true);}
  uiClock+=dt;saveClock+=dt;if(uiClock>.15){updateUI();uiClock=0;}if(saveClock>10){save(true);saveClock=0;}
}
function updateUI(){
  const st=stats(s),ev=evolution(s);
  $('wave').textContent=String(s.wave).padStart(2,'0');$('kills').textContent='กำจัด '+format(s.kills);
  $('level').textContent='LV. '+format(s.lv);$('level').title=s.lv.toString();$('xpText').textContent=format(s.xp)+' / '+format(needXP(s));
  $('xpBar').style.width=fraction(s.xp,needXP(s))*100+'%';$('hpText').textContent=format(p.hp)+' / '+format(st.maxHP);$('hpBar').style.width=Math.max(0,fraction(p.hp,st.maxHP))*100+'%';
  $('gold').textContent=format(s.gold);$('gold').title=s.gold.toString();$('bagCount').textContent=s.inventory.length+'/80';
  $('evolution').textContent=['ผู้เริ่มต้น','ผู้พิทักษ์','ผู้ปลุกพลัง','นักเดินทางดวงดาว'][Number(ev%4n)]+' · วิวัฒนาการ '+format(ev);
  $('dashButton').disabled=p.dashCooldown>0;$('dashButton').style.opacity=p.dashCooldown>0?'.5':'1';
}
function circle(x,y,r,c){ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();}
function ellipse(x,y,rx,ry,c){ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill();}
function line(x,y,x2,y2,c,w=2){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke();}
function poly(points,c){ctx.fillStyle=c;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();}
function tree(x,y,scale=1){ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);ellipse(4,12,31,10,'#071d1a77');ctx.fillStyle='#2c4130';ctx.fillRect(-4,-25,9,40);poly([[-32,-13],[0,-75],[33,-13]],'#1b4031');poly([[-26,-32],[0,-90],[27,-32]],'#24503a');poly([[-17,-54],[0,-101],[18,-54]],'#315c3e');line(0,-90,8,-69,'#56744c',2);ctx.restore();}
function background(){
  const g=ctx.createLinearGradient(0,0,W,H);g.addColorStop(0,'#244e3f');g.addColorStop(.5,'#1b3a30');g.addColorStop(1,'#142e2b');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  // Deterministic original scenery, no image or external asset dependency.
  for(let i=0;i<85;i++){const x=(i*137.53)%W,y=(i*79.37)%H;ellipse(x,y,16+i%15,5+i%4,'#2d4c3640');line(x,y,x-2,y-4,'#67835930',1);}
  ctx.strokeStyle='#6e70512b';ctx.lineWidth=75;ctx.beginPath();ctx.moveTo(-20,H*.76);ctx.bezierCurveTo(W*.28,H*.44,W*.54,H*.72,W+20,H*.24);ctx.stroke();
  ctx.strokeStyle='#8a95723b';ctx.lineWidth=1;for(const r of [75,89,110]){ctx.beginPath();ctx.ellipse(W/2,H/2,r,r*.58,-.2,0,Math.PI*2);ctx.stroke();}
  for(let i=0;i<12;i++){const a=i/12*Math.PI*2,x=W/2+Math.cos(a)*94,y=H/2+Math.sin(a)*54;line(x-2,y-3,x+2,y+3,'#c8bc7f55',2);}
  // Ruined stone arches at arena edges.
  for(const [x,y] of [[W*.12,H*.27],[W*.87,H*.79]]){ellipse(x,y+20,35,9,'#061c1b66');ctx.fillStyle='#566154';ctx.fillRect(x-24,y-29,14,46);ctx.fillRect(x+11,y-32,14,49);poly([[x-27,y-31],[x-20,y-43],[x+25,y-41],[x+28,y-29]],'#697362');line(x-18,y-26,x-18,y+10,'#87917a',2);circle(x+17,y-10,4,'#6c9a65');}
  for(let i=0;i<18;i++){const top=i<9,j=i%9,x=j*W/8,y=top?26+(j%3)*14:H+20-(j%3)*9;tree(x,y,.65+(j%3)*.2);}
  for(let i=0;i<16;i++){const x=(i*213+56)%W,y=(i*119+67)%H;circle(x+Math.sin(t+i)*8,y+Math.cos(t*.7+i)*5,1.5,'#dfdfa64d');}
  const vignette=ctx.createRadialGradient(W/2,H/2,Math.min(W,H)*.2,W/2,H/2,Math.max(W,H)*.7);vignette.addColorStop(0,'#00120f00');vignette.addColorStop(1,'#00120f99');ctx.fillStyle=vignette;ctx.fillRect(0,0,W,H);
}
function drawWeapon(type,rarity,angle,attack){
  ctx.save();ctx.rotate(angle);ctx.translate(14,0);const shine=COLORS[rarity];
  if(type==='sword'){line(0,0,10,0,'#815b34',5);line(9,-7,9,7,'#d5b76a',3);poly([[10,-4],[37+attack*18,-2],[44+attack*18,0],[37+attack*18,3],[10,4]],shine);line(13,-2,35+attack*18,-1,'#f3ffeb',1);}
  if(type==='spear'){line(-20,0,43+attack*25,0,'#b79b68',4);poly([[40+attack*25,-6],[55+attack*25,0],[40+attack*25,6]],shine);}
  if(type==='bow'){ctx.strokeStyle='#d3b17c';ctx.lineWidth=4;ctx.beginPath();ctx.arc(0,0,23,-1.25,1.25);ctx.stroke();line(7,-22,7,22,shine,1);line(-6,0,28,0,'#edebd2',2);}
  if(type==='staff'){line(-17,0,30,0,'#bd9667',5);circle(33,0,8,shine);circle(33,0,4,'#fff3da');}
  ctx.restore();
}
function drawPlayer(){
  const st=stats(s),a=findEquipped(s,'armor'),c=findEquipped(s,'charm'),weapon=findEquipped(s,'weapon');
  const ev=evolution(s),hue=Number((ev*47n)%360n),armor=['#608e81','#62b8a1','#a288ca'][a.rarity];
  const bob=p.moving?Math.sin(t*15)*2:Math.sin(t*2)*1;
  ctx.save();ctx.translate(p.x,p.y);ellipse(0,18,20,7,'#06181288');
  if(ev>0n){ctx.strokeStyle=`hsla(${hue},70%,75%,.45)`;ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(0,16,28,13,0,0,Math.PI*2);ctx.stroke();}
  if(p.dash>0)ellipse(-Math.cos(p.angle)*13,0,25,15,'#b7e5b444');
  if(p.invulnerable>0&&Math.floor(t*15)%2===0)ctx.globalAlpha=.6;
  const step=p.moving?Math.sin(t*15)*5:0;
  line(-6,8,-7+step,20,'#162d29',7);line(6,8,7-step,20,'#162d29',7);
  poly([[-11,-9],[-17,17],[4,13],[15,18],[9,-9]],`hsl(${hue+145},25%,${ev>0n?43:29}%)`);
  ctx.translate(0,bob);poly([[-11,-9],[10,-9],[13,9],[0,15],[-12,9]],armor);
  line(-8,-6,8,-6,'#bdd9b8',3);line(-8,6,9,6,'#d9bd7c',3);
  circle(0,-18,10,'#deb78c');poly([[-10,-18],[-7,-29],[5,-30],[11,-20],[6,-21],[2,-25],[-4,-20]],'#283a33');
  if(a.rarity>0){poly([[-12,-21],[-7,-31],[7,-31],[12,-21]],armor);line(-12,-21,12,-21,'#d2cda4',2);}
  if(a.rarity===2)poly([[-4,-31],[-3,-42],[4,-35],[4,-31]],'#e0c77f');
  const eye=p.angle<0?-1:1;line(-4,-18,4,-18,'#243d34',2);
  circle(-13,-1,4,'#deb78c');circle(13,-1,4,'#deb78c');
  drawWeapon(st.weapon,weapon.rarity,p.angle+(p.attack>0?Math.sin(p.attack*15)*.5:0),p.attack>0?1:0);
  const ca=t*1.7;circle(Math.cos(ca)*25,Math.sin(ca)*12-3,4+c.rarity,COLORS[c.rarity]);
  ctx.restore();
  ctx.fillStyle='#e4efd5';ctx.font='10px system-ui';ctx.textAlign='center';ctx.fillText('คุณ · Lv.'+format(s.lv),p.x,p.y-45);
}
function drawEnemy(e){
  ctx.save();ctx.translate(e.x,e.y);ellipse(0,16,e.boss?31:20,7,'#06181288');
  if(e.windup>0){ctx.strokeStyle='#f4a87b';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,e.boss?72:55,0,Math.PI*2);ctx.stroke();ellipse(0,0,e.boss?69:52,e.boss?45:35,'#d4875c23');}
  const bob=Math.sin(e.phase*5)*2;
  ctx.translate(0,bob);
  if(e.kind==='slime'){ellipse(0,2,21,17,e.hit?'#f9e3af':'#83ac7a');ellipse(-6,-4,9,5,'#b8d89488');circle(-7,0,2.5,'#203e32');circle(7,0,2.5,'#203e32');line(-3,7,3,7,'#34573d',2);}
  else if(e.kind==='wolf'){poly([[-24,4],[-20,-8],[-7,-10],[1,-21],[10,-10],[24,-6],[19,7],[7,13],[-13,11]],e.hit?'#f9e3af':'#8b9a98');poly([[-5,-10],[-9,-27],[3,-16],[11,-25],[14,-8]],'#aeb8a6');circle(3,-6,2,'#eccc86');line(-15,9,-17,19,'#657773',5);line(13,9,15,19,'#657773',5);}
  else{poly([[-29,-5],[-20,-32],[18,-33],[30,-5],[22,22],[-20,22]],e.hit?'#ffe1a5':'#667d6c');poly([[-18,-30],[-10,-45],[12,-43],[19,-28]],'#9aab85');ctx.fillStyle='#253b32';ctx.fillRect(-12,-21,24,9);circle(-6,-16,3,'#edce85');circle(6,-16,3,'#edce85');line(-32,-1,-36,17,'#798e72',10);line(31,-1,35,17,'#798e72',10);circle(0,2,6,'#e6c88a');}
  ctx.restore();
  const width=e.boss?60:38;ctx.fillStyle='#12251f';ctx.fillRect(e.x-width/2,e.y-(e.boss?56:35),width,4);ctx.fillStyle=e.boss?'#dfbd77':'#b1bf85';ctx.fillRect(e.x-width/2,e.y-(e.boss?56:35),width*Math.max(0,fraction(e.hp,e.max)),4);
}
function render(){
  ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);background();
  for(const d of drops){ctx.globalAlpha=Math.min(1,d.life);circle(d.x,d.y,7,d.color);ctx.globalAlpha=1;}
  const actors=[...enemies.map(e=>({y:e.y,draw:()=>drawEnemy(e)})),{y:p.y,draw:drawPlayer}];actors.sort((a,b)=>a.y-b.y).forEach(a=>a.draw());
  for(const e of effects){ctx.save();ctx.globalAlpha=Math.min(1,e.life/e.max);ctx.translate(e.x,e.y);ctx.strokeStyle=e.color;ctx.lineWidth=3;
    if(e.kind==='slash'){ctx.rotate(e.angle);ctx.beginPath();ctx.arc(0,0,e.range*.8,-.7,1.0);ctx.stroke();}
    else if(e.kind==='thrust'){ctx.rotate(e.angle);line(10,0,e.range,0,e.color,4);}
    else if(e.kind==='ring'){ctx.beginPath();ctx.ellipse(0,0,(1-e.life/e.max)*70+10,(1-e.life/e.max)*40+5,0,0,Math.PI*2);ctx.stroke();}
    else for(let i=0;i<5;i++){const a=i/5*Math.PI*2;line(Math.cos(a)*7,Math.sin(a)*7,Math.cos(a)*18,Math.sin(a)*18,e.color,2);}
    ctx.restore();}
  for(const shot of shots){if(shot.kind==='staff'){circle(shot.x,shot.y,9,'#bdb0ed55');circle(shot.x,shot.y,5,'#e2d8ff');}else{line(shot.x,shot.y,shot.x-shot.vx*.035,shot.y-shot.vy*.035,'#f2d89e',3);}}
  for(const text of texts){ctx.save();ctx.globalAlpha=Math.min(1,text.life*2);ctx.font='bold 15px system-ui';ctx.textAlign='center';ctx.fillStyle=text.color;ctx.fillText(text.text,text.x,text.y-(1-text.life)*25);ctx.restore();}
}
function frame(now){const dt=last?Math.min((now-last)/1000,.04):0;last=now;if(!isPaused())update(dt);render();requestAnimationFrame(frame);}
function runCommand(type,itemId){if(blocked)return toast('เซฟถูกพัก — โหลดหน้าใหม่');const before=stats(s).maxHP;const result=command(s,{id:sessionId+'-'+(++commandSeq),type,itemId});if(result.ok){p.hp=rescaleHP(p.hp,before,stats(s).maxHP);save(true);updateUI();fillPanel(panelKind);}toast(result.message);}
function node(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;}
function itemCard(i,mode){
  const equipped=Object.values(s.equipped).includes(i.id),card=node('div','item-card'+(equipped?' equipped':''));
  const icon=node('div','item-icon',icons[i.type]);icon.style.color=COLORS[i.rarity];card.append(icon);
  const info=node('div','item-info'),name=node('b','',NAMES[i.type]);name.style.color=COLORS[i.rarity];info.append(name,node('small','',`${RARITIES[i.rarity]} · ต้องการ Lv.${format(i.level)}${equipped?' · สวมอยู่':''}`));
  info.append(node('small','',i.type==='armor'?'เพิ่ม HP และป้องกัน':i.type==='charm'?'เพิ่มพลังโจมตี · ลูกแก้วโคจร':'เปลี่ยนรูปอาวุธและรูปแบบโจมตี'));card.append(info);
  const b=node('button','',mode==='buy'?format(buyPrice(i))+' ◆':mode==='sell'?format(sellPrice(i))+' ◆':equipped?'สวมอยู่':'สวมใส่');
  b.disabled=blocked||(mode==='equip'&&(equipped||i.level>s.lv))||(mode==='sell'&&equipped)||(mode==='buy'&&(buyPrice(i)>s.gold||s.inventory.length>=80));
  b.setAttribute('aria-label',(mode==='buy'?'ซื้อ ':mode==='sell'?'ขาย ':'สวมใส่ ')+NAMES[i.type]+' '+i.id);b.onclick=()=>runCommand(mode,i.id);card.append(b);return card;
}
function download(text,name){const url=URL.createObjectURL(new Blob([text],{type:'application/json'})),a=node('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function fillPanel(kind){
  const content=$('panelContent');content.replaceChildren();const st=stats(s);
  if(kind==='inventory'||kind==='market'){
    const summary=node('div','panel-stats');for(const text of ['LV. '+format(s.lv),'ATK '+format(st.attack),'DEF '+format(st.defense),'HP '+format(st.maxHP),'◆ '+format(s.gold)])summary.append(node('span','',text));content.append(summary);
    content.append(node('p','panel-note',kind==='inventory'?'สวมอุปกรณ์เพื่อเปลี่ยนรูปลักษณ์และพลัง • เริ่มต้นมีอาวุธครบ 4 แบบให้ลอง':'ตลาด NPC จำลองในเครื่อง • ไม่มีผู้เล่นอื่น ไม่มีเงินจริง • ราคาซื้อสูงกว่าราคาขาย'));
    const list=node('div','item-list');(kind==='market'?marketStock(s):s.inventory).forEach(i=>list.append(itemCard(i,kind==='market'?'buy':'equip')));content.append(list);
    if(kind==='market'){content.append(node('h3','','ขายของในกระเป๋า'));const sales=node('div','item-list');s.inventory.forEach(i=>sales.append(itemCard(i,'sell')));content.append(sales);}
  }else if(kind==='help'){
    const help=node('div','help-grid');for(const text of ['เคลื่อนที่: จอยซ้ายบนมือถือ หรือ WASD / ลูกศรบน PC','โจมตี: กดปุ่มขวาค้าง หรือ Space · อาวุธเล็งศัตรูใกล้ที่สุดให้อัตโนมัติ','หลบ: ปุ่ม ↝ หรือ Shift · วงสีส้มคือสัญญาณก่อนศัตรูโจมตี','ดาบ: ฟันระยะใกล้ • หอก: แทงไกล • ธนู: ลูกศร • คทา: เวทกระจาย','กำจัดศัตรูรับ EXP ทอง และไอเทม · วิวัฒนาการทุก 10 เลเวล เปลี่ยนออร่าและสีผ้าคลุม','พ่ายแพ้กลับแคมป์โดยไม่เสียของ · เปิดเมนู/สลับแอปจะพักการต่อสู้','เซฟอัตโนมัติทุก 10 วินาทีและเมื่อได้รางวัล · กลับเข้าเกม HP ฟื้นและสนามเริ่มใหม่','ไม่มีเพดานเลเวลที่ออกแบบไว้ ใช้จำนวนเต็ม BigInt · ยังมีข้อจำกัดหน่วยความจำ/ขนาดไฟล์เซฟ','V0.2 เป็นเกมเล่นคนเดียว ออฟไลน์หลังโหลดหน้าได้ ไม่มี multiplayer / AI backend'])help.append(node('p','panel-note',text));content.append(help);
  }else{
    content.append(node('p','panel-note','เซฟ V0.2 แยกจาก V0.1 · เก็บความคืบหน้าและอุปกรณ์ในเบราว์เซอร์นี้ การล้างข้อมูลเบราว์เซอร์อาจทำให้เซฟหาย ส่งออกเก็บไว้ก่อน'));
    if(blocked)content.append(node('p','notice','เซฟอ่านไม่ได้หรือมีอีกหน้าต่างเปลี่ยนข้อมูล ระบบหยุดเขียนทับ กรุณาส่งออกเซฟปัจจุบัน แล้วโหลดหน้าใหม่ตรวจอีกครั้ง'));
    const actions=node('div','panel-actions');
    const b=node('button','primary','บันทึกตอนนี้');b.disabled=blocked;b.onclick=()=>save();actions.append(b);
    const exp=node('button','','ส่งออกเซฟ');exp.onclick=()=>download(encode(s),'ZEN-V02-save.json');actions.append(exp);
    const raw=node('button','','สำเนาเซฟที่จัดเก็บ');raw.onclick=()=>{try{download(localStorage.getItem(SAVE_KEY)||'null','ZEN-V02-stored-copy.json');}catch{toast('อ่านพื้นที่จัดเก็บไม่ได้');}};actions.append(raw);
    const reload=node('button','','โหลดหน้าใหม่');reload.onclick=()=>location.reload();actions.append(reload);content.append(actions);
    if(originalCorruptRaw!==null){
      const reset=node('button','','เก็บสำเนาและเริ่มเซฟใหม่');
      reset.onclick=()=>{
        download(originalCorruptRaw,'ZEN-V02-unreadable-original.json');
        if(!confirm('ตรวจว่าเก็บสำเนาเซฟเดิมแล้ว ก่อนยืนยันแทนเซฟที่อ่านไม่ได้ด้วยเกมใหม่ การแทนนี้ย้อนกลับอัตโนมัติไม่ได้'))return;
        try{
          if(localStorage.getItem(SAVE_KEY)!==originalCorruptRaw){toast('เซฟเปลี่ยนแล้ว กรุณาโหลดหน้าใหม่');return;}
          const next=initialState();next.revision=1;localStorage.setItem(SAVE_KEY,encode(next));
          s=next;expectedRevision=1;originalCorruptRaw=null;blocked=false;saveUnavailable=false;p.hp=stats(s).maxHP;
          enemies=[];shots=[];effects=[];texts=[];drops=[];paused=true;syncPause();updateUI();fillPanel('save');$('saveStatus').textContent='เริ่มเซฟใหม่แล้ว';toast('เริ่มเซฟใหม่แล้ว นำเข้าเซฟสำรองที่ถูกต้องได้');
        }catch{toast('แทนเซฟไม่ได้ เซฟเดิมยังไม่ได้รับการยืนยันว่าเปลี่ยนแล้ว');}
      };content.append(reset);
    }
    const label=node('label','panel-note','นำเข้าไฟล์เซฟ V0.2 (แทนความคืบหน้าปัจจุบัน): '),input=node('input');input.type='file';input.accept='.json,application/json';input.disabled=blocked;
    input.onchange=async()=>{const file=input.files[0];if(!file)return;if(file.size>200000){toast('ไฟล์ใหญ่เกิน 200 KB');return;}try{const next=decode(await file.text());if(!confirm('แทนความคืบหน้าปัจจุบันด้วยไฟล์นี้? ส่งออกเซฟเดิมก่อนหากต้องการเก็บ'))return;next.revision=s.revision;s=next;p.hp=stats(s).maxHP;enemies=[];shots=[];effects=[];texts=[];drops=[];save();updateUI();fillPanel('save');}catch{toast('ไฟล์เซฟไม่ถูกต้อง ไม่ได้นำเข้า');}};label.append(input);content.append(label);
  }
}
function openPanel(kind){resetInput();panelKind=kind;$('panelTitle').textContent=({inventory:'อุปกรณ์นักเดินทาง',market:'ร้านค้าริมทาง',help:'เริ่มผจญภัย',save:'บันทึกการเดินทาง'})[kind];$('panelSubtitle').textContent=({inventory:"TRAVELER'S KIT",market:'LOCAL NPC MARKET',help:'FIELD GUIDE',save:'LOCAL SAVE • V0.2'})[kind];fillPanel(kind);panel.showModal();}
for(const [id,kind] of [['inventoryButton','inventory'],['marketButton','market'],['helpButton','help'],['saveButton','save']])$(id).onclick=()=>openPanel(kind);
$('closePanel').onclick=()=>panel.close();panel.addEventListener('close',()=>{resetInput();canvas.focus({preventScroll:true});});
resize();spawn();spawn();updateUI();syncPause();
if(blocked)$('saveStatus').textContent='เซฟเดิมอ่านไม่ได้ — ไม่เขียนทับ';else if(saveUnavailable)$('saveStatus').textContent='บันทึกไม่ได้ — ส่งออกเซฟเก็บไว้';
requestAnimationFrame(frame);
