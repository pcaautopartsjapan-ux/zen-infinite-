import {items,stats,need,evolveLevel,evolveCost,localAdapter,inArc,rollDrop,skills,traits,traitChoices,difficulties,rarities,withinLane} from './core.mjs';
import {createHuntClock} from './hunt-clock.mjs';
const $=id=>document.getElementById(id), canvas=$('arena'), ctx=canvas.getContext('2d');
let storage, locks;
try{storage=window.localStorage;}catch{}
try{locks=navigator.locks;}catch{}
const api=localAdapter(storage,locks);
await api.ready;
const s=api.state;
window.addEventListener('pagehide',()=>api.close());
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
const p={x:0,y:0,a:0,hp:stats(s).hp,move:0,flash:0};
const mobs=[], drops=[], shots=[], fx=[], zones=[];
const keys=new Set(), stick=$('stick'), knob=$('knob');
const W=600,H=490, clamp=(v,a,b)=>Math.min(b,Math.max(v,a));
const types=[
 {name:'สไลม์ป่า',color:'#62df91',hp:23,pace:36,dmg:7,hint:'วงรอบตัว · หอกหรือวงแหวน'},
 {name:'เขี้ยวจันทร์',color:'#e0aa72',hp:31,pace:48,dmg:11,hint:'พุ่งตามแนว · เกราะอุกกาบาต'},
 {name:'ภูตหมอก',color:'#c89cff',hp:38,pace:38,dmg:12,hint:'ยิงจากระยะไกล · ธนูหรือผลึกจักรวาล'},
 {name:'ผู้พิทักษ์รากดาว',color:'#e8bb78',hp:160,pace:33,dmg:20,hint:'สลับวงกว้างและแนวพุ่ง · 1 เหรียญทุกครั้งที่ชนะ'}
];
const routes={
 safe:{name:'ทางปลอดภัย',enemies:[[78,10,0],[-48,-190,1],[-25,-320,0]],boss:[0,-415]},
 risky:{name:'ทางเสี่ยง',enemies:[[78,10,0],[150,-128,1],[233,-246,2]],boss:[240,-395]}
};
let joy={id:null,x:0,y:0}, facing=false, hold=null, cd=0, clock=0, previous=0, panel=null;
let run, huntClock, skillCd=0, dodgeCd=0, immunity=0, boon=0;
let exportedRaw=null;
const dialog=$('panel'), num=n=>new Intl.NumberFormat('en',{notation:n>=10000?'compact':'standard'}).format(n);
const saveMessages={
 busy:'อีกแท็บกำลังใช้งานเซฟ',
 unavailable:'เบราว์เซอร์ไม่สามารถยืนยันสิทธิ์เขียนเซฟ',
 unreadable:'อ่านเซฟไม่ได้',
 corrupt:'เซฟเสียหรือข้อมูลไม่ถูกต้อง',
 unsupported:'เกมเวอร์ชันนี้เปิดเซฟนี้ไม่ได้',
 'write-failed':'เขียนเซฟไม่สำเร็จ',
 stale:'เซฟเปลี่ยนไปจากข้อมูลที่เปิดอยู่'
};
function syncSaveStatus(){
 const status=$('save-status');
 if(status.dataset.status===api.status)return;
 status.dataset.status=api.status;
 status.hidden=api.persistent;
 $('save-message').textContent=api.persistent?'':saveMessages[api.status]+' · เล่นชั่วคราวได้ ความคืบหน้าจะไม่ถูกบันทึก';
 if(panel==='save'||panel==='save-confirm'){panel='save';renderPanel();}
}
function say(msg,result){
 $('log').textContent=msg+(result==='temporary'?' · ความคืบหน้าชั่วคราว ยังไม่ได้บันทึก':'');
}
function hud(){
 const st=stats(s);
 $('level').textContent='Lv. '+num(s.level);$('form').textContent='ร่างวิวัฒน์ '+num(s.tier)+' · ชนะ '+num(s.kills);
 $('hptext').textContent=num(Math.ceil(p.hp))+'/'+num(Math.ceil(st.hp));$('weapon').textContent=st.weapon.name;
 const bossResult={saved:'ได้เหรียญผู้พิทักษ์',temporary:'ได้เหรียญชั่วคราว',rejected:'ไม่ได้รับเหรียญ'};
 $('quest').textContent=run.status==='active'?(run.fragments<3?'เศษดาว '+run.fragments+'/3':'ปราบผู้พิทักษ์รากดาว')+' · '+routes[run.route].name:run.status==='won'?'สำเร็จ · '+bossResult[run.bossReward]:'หมดเวลา · เริ่มรอบใหม่ได้';
 $('gold').textContent=num(s.gold);$('hp').value=100*p.hp/st.hp;$('xp').value=100*s.xp/need(s);
}
function spawnMob(x,y,kind,fragment=false){
 const t=types[kind], difficulty=difficulties[run.difficulty];
 const hp=Math.ceil(t.hp*difficulty.hp);
 mobs.push({x,y,kind,fragment,max:hp,hp,wind:0,cd:0,flash:0,phase:Math.random()*7,move:0,attacks:0,tell:null});
}
function startRun(route){
 mobs.length=drops.length=shots.length=fx.length=zones.length=0;
 run={route,difficulty:s.difficulty,fragments:0,status:'active',started:false,spawn:5};
 huntClock=createHuntClock();
 $('timer').textContent='5:00';
 Object.assign(p,{x:0,y:0,a:0,hp:stats(s).hp,move:0,flash:0});
 cd=skillCd=dodgeCd=immunity=boon=0;
 for(const [x,y,kind] of routes[route].enemies)spawnMob(x,y,kind,true);
 if(route==='risky')spawnMob(175,-79,1);
 hud();
}
startRun('safe');
function command(type,item){
 const before=stats(s).hp;
 const result=api.command({type,item,value:item});
 syncSaveStatus();
 if(result==='rejected'){say('ทำรายการไม่สำเร็จ · ข้อมูลเดิมยังอยู่');return;}
 if(type==='evolve'){
  fx.push({x:p.x,y:p.y,r:95,life:.65,max:.65,color:'#98f8dd'});
  say('วิวัฒน์สำเร็จ! ร่างขั้น '+num(s.tier)+(traitChoices(s)>0?' · เลือกพรสวรรค์ได้':''),result);
 }else{
  const message={buy:'ซื้อแล้ว: '+items[item]?.name,sell:'ขายแล้ว: '+items[item]?.name,
   equip:'สวมใส่: '+items[item]?.name,unequipCharm:'ถอดเครื่องประดับแล้ว',
   trait:'เลือก '+traits[item]?.name,difficulty:'ใช้ระดับใหม่เมื่อเริ่มรอบถัดไป',redeem:'แลกตราผู้พิทักษ์แล้ว'};
  say(message[type],result);
 }
 const maximum=stats(s).hp;
 const growthHeal=type==='evolve'||type==='trait'?Math.max(0,maximum-before):0;
 p.hp=Math.min(p.hp+growthHeal,maximum);
 hud(); renderPanel();
}
function row(title,sub,label,action,disabled=false){
 const line=document.createElement('div'), copy=document.createElement('div'), hint=document.createElement('small'), button=document.createElement('button');
 line.className='item';copy.append(title);hint.textContent=sub;copy.append(hint);button.textContent=label;button.disabled=disabled;button.addEventListener('click',action);line.append(copy,button);$('content').append(line);
}
function intro(t){const el=document.createElement('p');el.className='intro';el.textContent=t;$('content').append(el);}
function saveButton(id,label,action,disabled=false){
 const button=document.createElement('button');
 button.id=id;button.type='button';button.textContent=label;button.onclick=action;button.disabled=disabled;
 $('content').append(button);
}
function exportSave(){
 const raw=api.recoveryRaw;
 if(raw===null)return;
 const url=URL.createObjectURL(new Blob([raw],{type:'text/plain;charset=utf-8'}));
 const link=document.createElement('a');
 link.href=url;link.download='zen-system-v02-original-save.txt';
 link.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
 exportedRaw=raw;
 renderPanel();
}
function renderSavePanel(){
 $('panel-title').textContent='จัดการเซฟ';
 if(panel==='save-confirm'){
  intro('การยืนยันจะเขียนทับเซฟเดิมด้วยเซฟเริ่มต้น และความคืบหน้าชั่วคราวจะหายไป ตรวจว่าดาวน์โหลดสำเนาเซฟเดิมแล้วก่อนยืนยัน');
  saveButton('save-reset-cancel','ยกเลิก',()=>{panel='save';renderPanel();});
  saveButton('save-reset-confirm','ยืนยันเขียนทับด้วยเซฟเริ่มต้น',()=>{
   const result=api.resetRecovery(exportedRaw);
   exportedRaw=null;
   syncSaveStatus();
   if(result==='saved'){
    startRun('safe');say('สร้างเซฟเริ่มต้นและบันทึกแล้ว');dialog.close();
   }else{panel='save';renderPanel();intro('เริ่มเซฟใหม่ไม่สำเร็จ');}
  },!api.canResetRecovery||exportedRaw!==api.recoveryRaw);
  return;
 }
 intro(saveMessages[api.status]??'เซฟพร้อมใช้งาน');
 if(api.recoveryRaw!==null){
  intro('ดาวน์โหลดสำเนาข้อมูลเดิมก่อน หากต้องการแทนที่ด้วยเซฟเริ่มต้น');
  saveButton('save-export','ดาวน์โหลดเซฟเดิม',exportSave);
  saveButton('save-reset','เริ่มเซฟใหม่',()=>{panel='save-confirm';renderPanel();},
   !api.canResetRecovery||exportedRaw!==api.recoveryRaw);
 }
 if(!api.persistent){
  intro('การโหลดใหม่จะทิ้งความคืบหน้าชั่วคราวและอ่านเซฟล่าสุด');
  saveButton('save-reload','โหลดเซฟล่าสุด',()=>location.reload());
 }
}
function details(it){return rarities[it.rarity]+' · Lv. '+it.lv+(it.speed?' · ความเร็ว '+Math.round(it.speed*100)+'%':'')+(it.power?' · พลัง +'+it.power:'')+(it.def?' · เกราะ +'+it.def:'')+(it.hp?' · HP +'+it.hp:'');}
function renderPanel(){
 $('content').replaceChildren();
 if(panel==='save'||panel==='save-confirm')renderSavePanel();
 else if(panel==='gear'){
  $('panel-title').textContent='อุปกรณ์';
  const a=stats(s);intro('พลังโจมตี '+num(Math.round(a.damage))+' · ป้องกัน '+num(a.def)+' · HP สูงสุด '+num(Math.ceil(a.hp)));
  for(const [k,it] of Object.entries(items)){
   if(!s.bag[k]||it.slot==='material')continue;
   const equipped=s.gear[it.slot]===k;
   row(it.name,details(it)+' · มี '+s.bag[k],equipped?(it.slot==='charm'?'ถอด':'สวมอยู่'):(s.level<it.lv?'ยังใส่ไม่ได้':'สวมใส่'),
    ()=>command(equipped?'unequipCharm':'equip',equipped?undefined:k),s.level<it.lv||(equipped&&it.slot!=='charm'));
  }
 } else if(panel==='shop'){
  $('panel-title').textContent='ตลาด NPC';intro('ร้านค้าในเกม · ทอง '+num(s.gold)+' · ไม่ใช้เงินจริง');
  for(const [k,it] of Object.entries(items)) if(it.slot!=='material'&&!it.reward)
   row(it.name,details(it),s.bag[k]?'มีแล้ว':'ซื้อ '+it.price,()=>command('buy',k),!!s.bag[k]||s.gold<it.price);
  intro('ขายของจากกระเป๋า');
  for(const [k,it] of Object.entries(items)) if(!it.reward&&s.bag[k]&&(s.gear[it.slot]!==k||s.bag[k]>1))
   row(it.name,'มี '+s.bag[k],'ขาย '+Math.floor(it.price/2),()=>command('sell',k));
 } else if(panel==='hunt'){
  $('panel-title').textContent='ป่าสนธยา';
  intro('เก็บเศษดาว 3 ชิ้นและปราบบอสใน 5 นาที · เริ่มจับเวลาเมื่อเดินหรือโจมตี');
  for(const [id,difficulty] of Object.entries(difficulties)){
   row(difficulty.name,'ใช้ในรอบถัดไป',s.difficulty===id?'เลือกแล้ว':'เลือก',()=>command('difficulty',id),s.difficulty===id);
  }
  for(const [id,route] of Object.entries(routes)){
   row(route.name,id==='safe'?'ศัตรูน้อยกว่า':'ศัตรูเพิ่ม · เศษดาวให้พลังโจมตีชั่วคราว','เริ่มรอบ',()=>{
    startRun(id);say('ออกล่า · ตามสัญลักษณ์ดาวบนพื้น');dialog.close();
   });
  }
  row(items.guardian.name,'Rare · '+s.tokens+'/5 เหรียญ','แลกรางวัล',()=>command('redeem'),s.tokens<5||!!s.bag.guardian);
  intro('คู่มือมอนสเตอร์');
  for(const t of types)intro(t.name+' · '+t.hint);
 } else {
  $('panel-title').textContent='วิวัฒนาการ' ;intro('ร่างปัจจุบัน '+num(s.tier)+' · ทุกขั้นเพิ่มพลังและออร่า ไม่มีขั้นสุดท้ายที่กำหนดไว้');
  if(traitChoices(s)>0){
   intro('เลือกพรสวรรค์ได้อีก '+num(traitChoices(s))+' ครั้ง · ได้สิทธิ์ทุก 5 ขั้น');
   for(const [id,trait] of Object.entries(traits))row(trait.name,trait.hint,'เลือก',()=>command('trait',id));
  }
  row('ร่างขั้น '+num(s.tier+1),'ต้องการ Lv. '+num(evolveLevel(s))+' · '+num(evolveCost(s))+' ทอง','วิวัฒน์',()=>command('evolve'),s.level<evolveLevel(s)||s.gold<evolveCost(s));
 }
}
function clearInput(){keys.clear();hold=null;resetStick();}
function resetStick(){joy={id:null,x:0,y:0};knob.style.transform='';}
function openPanel(name){
 clearInput();panel=name;dialog.showModal();syncHuntClock();renderPanel();
}
for(const btn of document.querySelectorAll('[data-panel]'))btn.onclick=()=>openPanel(btn.dataset.panel);
$('save-tools').onclick=()=>openPanel('save');
$('close').onclick=()=>dialog.close();
dialog.addEventListener('close',()=>{panel=null;clearInput();syncHuntClock();});
window.addEventListener('blur',clearInput);
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)clearInput();
 syncHuntClock();
});
const controls=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','ShiftLeft','ShiftRight','KeyE'];
window.addEventListener('keydown',e=>{if(dialog.open||!controls.includes(e.code)||e.metaKey||e.ctrlKey||e.altKey)return;
 if(e.code==='Space'&&e.target instanceof HTMLButtonElement)return;e.preventDefault();keys.add(e.code);
 if(!e.repeat){if(e.code==='KeyE')useSkill();if(e.code.startsWith('Shift'))dodge();}});
window.addEventListener('keyup',e=>keys.delete(e.code));
function steer(e){const b=stick.getBoundingClientRect(),x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2,l=Math.max(29,Math.hypot(x,y));joy.x=x/l;joy.y=y/l;knob.style.transform='translate('+joy.x*27+'px,'+joy.y*27+'px)';}
stick.onpointerdown=e=>{if(joy.id!==null)return;stick.setPointerCapture(e.pointerId);joy.id=e.pointerId;steer(e);};
stick.onpointermove=e=>{if(e.pointerId===joy.id)steer(e);};
stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=e=>{if(e.pointerId===joy.id)resetStick();};
$('attack').onpointerdown=e=>{if(hold!==null)return;$('attack').setPointerCapture(e.pointerId);hold=e.pointerId;attempt();};
$('attack').onpointerup=$('attack').onpointercancel=$('attack').onlostpointercapture=e=>{if(e.pointerId===hold)hold=null;};
$('attack').onclick=e=>{if(e.detail===0)attempt();};
for(const [id,action] of [['dodge',dodge],['skill',useSkill]]){
 const button=$(id);
 button.onpointerdown=e=>{if(e.button===0)action();};
 button.onclick=e=>{if(e.detail===0)action();};
}
function syncHuntClock(){
 const now=performance.now();
 huntClock.setRunning(run.started&&run.status==='active'&&!dialog.open&&!document.hidden,now);
 if(run.status!=='active')return;
 const seconds=Math.ceil(huntClock.timeLeft(now)/1000);
 const label=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
 if($('timer').textContent!==label)$('timer').textContent=label;
 if(seconds===0){
  run.status='lost';hud();say('หมดเวลา · เปิดเมนูออกล่าเพื่อเริ่มรอบใหม่');
 }
}
function ready(){
 if(dialog.open||document.hidden||run.status!=='active')return false;
 run.started=true;
 syncHuntClock();
 return run.status==='active';
}
function dash(angle,distance){
 p.x=clamp(p.x+Math.cos(angle)*distance,-W,W);
 p.y=clamp(p.y+Math.sin(angle)*distance,-H,H);
}
function dodge(){
 if(dodgeCd>0||!ready())return;
 dash(p.a,64*stats(s).armor.speed);
 dodgeCd=1.35;
 immunity=.32;
 fx.push({x:p.x,y:p.y,r:22,life:.28,max:.28,color:'#a8e8ef'});
}
function hit(m,damage){
 if(m.hp<=0||run.status!=='active')return;
 m.hp-=damage;m.flash=.15;
 fx.push({x:m.x,y:m.y-26,life:.53,max:.53,color:'#ffe8a6',text:String(Math.round(damage))});
 if(m.hp>0)return;
 const before=s.level,boss=m.kind===3,firstKill=s.kills===0;
 const result=api.command({type:'victory',xp:[17,23,28,95][m.kind],gold:[8,11,14,40][m.kind],boss});
 syncSaveStatus();
 if(boss){
  run.status='won';run.bossReward=result;syncHuntClock();
  say('ปราบผู้พิทักษ์รากดาวแล้ว · '+(result==='rejected'?'ไม่ได้รับรางวัลชัยชนะ':'ได้ 1 เหรียญสำหรับแลกตรา Rare'),result);
 }else{
  const item=firstKill&&result!=='rejected'&&!s.bag.ring?'ring':rollDrop(Math.random(),m.kind,s.level);
  drops.push({x:m.x,y:m.y,item});
  if(m.fragment)drops.push({x:m.x+19,y:m.y,fragment:true});
  const reward=result==='rejected'?'ไม่ได้รับรางวัลชัยชนะ · ':'';
  say('ชนะ '+types[m.kind].name+' · '+reward+'เดินเก็บของที่ดรอป',result);
 }
 if(s.level>before){
  p.hp=stats(s).hp;
  if(!boss)say('เลเวลขึ้น! Lv. '+num(s.level)+' · เดินเก็บของที่ดรอป',result);
 }
 hud();
}
function aim(range,auto=false){
 if(facing&&!auto)return;
 let nearest=range+8;
 for(const m of mobs){
  const d=Math.hypot(m.x-p.x,m.y-p.y);
  if(m.hp>0&&d<nearest){nearest=d;p.a=Math.atan2(m.y-p.y,m.x-p.x);}
 }
}
function sweep(range,arc,damage,color){
 fx.push({x:p.x,y:p.y,a:p.a,arc,r:range,life:.25,max:.25,color});
 for(const m of mobs){
  const dx=m.x-p.x,dy=m.y-p.y;
  if(Math.hypot(dx,dy)<=range&&inArc(p.a,Math.atan2(dy,dx),arc))hit(m,damage);
 }
}
function fire(range,speed,damage,color){
 shots.push({x:p.x,y:p.y,a:p.a,speed,remaining:range,dmg:damage,color});
}
function attackPower(){return stats(s).damage+(boon>0?3:0);}
function attempt(){
 if(cd>0||!ready())return;
 const {weapon}=stats(s);
 aim(weapon.range);
 cd=weapon.cd;
 if(weapon.ranged)fire(weapon.range,weapon===items.bow?410:290,attackPower(),weapon.color);
 else sweep(weapon.range,weapon.arc,attackPower(),weapon.color);
}
function useSkill(){
 if(skillCd>0||!ready())return;
 const weapon=s.gear.weapon, skill=skills[weapon], color=items[weapon].color, damage=attackPower();
 aim(weapon==='sword'?92:220,true);
 skillCd=skill.cd;
 switch(weapon){
 case 'sword': sweep(92,Math.PI,damage*2.2,color);break;
 case 'spear':
  for(const m of mobs)if(withinLane(m.x-p.x,m.y-p.y,p.a,154,17))hit(m,damage*2.4);
  fx.push({x:p.x,y:p.y,lane:{angle:p.a,length:154,width:17},life:.28,max:.28,color});break;
 case 'bow': fire(235,500,damage*2.3,color);dash(p.a+Math.PI,72);immunity=.24;break;
 case 'staff':
  zones.push({x:clamp(p.x+Math.cos(p.a)*90,-W,W),y:clamp(p.y+Math.sin(p.a)*90,-H,H),life:3,tick:0,damage:damage*.65});break;
 }
}
function hurt(m){
 if(immunity>0)return;
 const damage=types[m.kind].dmg*difficulties[run.difficulty].damage;
 p.hp-=Math.max(1,damage-stats(s).def);
 p.flash=.22;immunity=.42;
 if(p.hp<=0){
  Object.assign(p,{x:0,y:0,hp:stats(s).hp,move:0});
  boon=0;immunity=1;shots.length=zones.length=0;
  for(const enemy of mobs){enemy.tell=null;enemy.wind=0;enemy.cd=1;}
  say('กลับจุดเริ่มต้น · เสียพลังชั่วคราว แต่เก็บของและความคืบหน้าไว้');
 }
 hud();
}
function updateEnemy(m,dt){
 if(m.hp<=0)return;
 m.flash=Math.max(0,m.flash-dt);m.cd=Math.max(0,m.cd-dt);
 const dx=p.x-m.x,dy=p.y-m.y,d=Math.hypot(dx,dy);
 const t=types[m.kind];
 if(m.tell){
  m.wind-=dt;
  if(m.wind>0)return;
  const tell=m.tell;
  m.tell=null;m.cd=m.kind===3?1.35:1.8;
  fx.push({x:m.x,y:m.y,...(tell.angle===undefined?{r:tell.radius}:{lane:tell}),life:.24,max:.24,color:'#ffad8a'});
  if(tell.angle===undefined?d<=tell.radius:withinLane(dx,dy,tell.angle,tell.length,tell.width))hurt(m);
  if(m.kind===1){
   m.x=clamp(m.x+Math.cos(tell.angle)*65,-W,W);
   m.y=clamp(m.y+Math.sin(tell.angle)*65,-H,H);
  }
  return;
 }
 const reach=[32,100,160,m.attacks%2===0?69:145][m.kind];
 if(d<=reach&&m.cd===0){
  const angle=Math.atan2(dy,dx);
  if(m.kind===0||(m.kind===3&&m.attacks%2===0))m.tell={radius:m.kind===0?43:91};
  else m.tell={angle,length:[0,110,185,172][m.kind],width:[0,18,11,25][m.kind]};
  m.wind=m.kind===3?.9:.68;m.attacks++;
 }else if(d>0&&d<245&&(d>reach*.72||(m.kind===2&&d<67))){
  const direction=m.kind===2&&d<67?-1:1;
  const slowed=zones.some(z=>Math.hypot(z.x-m.x,z.y-m.y)<=54);
  const distance=dt*t.pace*direction*(slowed?.35:1);
  m.x=clamp(m.x+dx/d*distance,-W,W);m.y=clamp(m.y+dy/d*distance,-H,H);m.move+=dt*10;
 }else m.move=0;
}
function update(dt){
 clock+=dt;
 if(run.status!=='active'){updateEffects(dt);return;}
 cd=Math.max(0,cd-dt);skillCd=Math.max(0,skillCd-dt);dodgeCd=Math.max(0,dodgeCd-dt);
 immunity=Math.max(0,immunity-dt);boon=Math.max(0,boon-dt);p.flash=Math.max(0,p.flash-dt);
 const skill=skills[s.gear.weapon];
 $('skill').textContent=skill.name+(skillCd>0?' '+Math.ceil(skillCd):'');
 $('dodge').textContent='หลบ'+(dodgeCd>0?' '+Math.ceil(dodgeCd):'');
 const pressed=(a,b)=>Number(keys.has(a)||keys.has(b));
 const x=joy.x+pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft'),y=joy.y+pressed('KeyS','ArrowDown')-pressed('KeyW','ArrowUp');
 facing=Math.hypot(x,y)>.12;
 if(facing){
  if(!run.started&&!ready())return;
  p.a=Math.atan2(y,x);const l=Math.max(1,Math.hypot(x,y)), speed=stats(s).speed;
  p.x=clamp(p.x+x/l*dt*speed,-W,W);p.y=clamp(p.y+y/l*dt*speed,-H,H);p.move+=dt*13;
 }else p.move=0;
 if(hold!==null||keys.has('Space'))attempt();
 if(!run.started||run.status!=='active')return;
 for(const m of mobs)updateEnemy(m,dt);
 for(let i=zones.length-1;i>=0;i--){
  const z=zones[i];z.life-=dt;z.tick-=dt;
  if(z.life<=0){zones.splice(i,1);continue;}
  if(z.tick<=0){
   z.tick=.65;
   for(const m of mobs)if(Math.hypot(z.x-m.x,z.y-m.y)<=54)hit(m,z.damage);
  }
 }
 for(let i=shots.length-1;i>=0;i--){
  const q=shots[i],d=Math.min(q.remaining,q.speed*dt);
  q.x+=Math.cos(q.a)*d;q.y+=Math.sin(q.a)*d;q.remaining-=d;
  const target=mobs.find(m=>m.hp>0&&Math.hypot(q.x-m.x,q.y-m.y)<20);
  if(target){hit(target,q.dmg);shots.splice(i,1);}else if(q.remaining<=0)shots.splice(i,1);
 }
 for(let i=mobs.length-1;i>=0;i--)if(mobs[i].hp<=0)mobs.splice(i,1);
 if(run.status!=='active')return;
 for(let i=drops.length-1;i>=0;i--){
  const d=drops[i];
  if(Math.hypot(p.x-d.x,p.y-d.y)>=24){d.pickupRejected=false;continue;}
  if(d.fragment){
   drops.splice(i,1);
   run.fragments++;
   if(run.route==='risky')boon=25;
   if(run.fragments===3){spawnMob(...routes[run.route].boss,3);say('ผู้พิทักษ์รากดาวปรากฏทางเหนือ');}
   else say('เก็บเศษดาว '+run.fragments+'/3'+(boon>0?' · พลังโจมตี +3 ชั่วคราว':''));
   hud();
  }else if(!d.pickupRejected){
   const result=api.command({type:'pickup',item:d.item});
   syncSaveStatus();
   if(result==='rejected'){
    d.pickupRejected=true;
    say('ยังเก็บ '+items[d.item].name+' ไม่ได้');
   }else{
    drops.splice(i,1);
    say('เก็บ '+items[d.item].name+' แล้ว',result);
   }
  }
 }
 updateEffects(dt);
 if(run.started&&mobs.length<3&&(run.spawn-=dt)<=0){
  const angle=Math.random()*Math.PI*2,r=145+Math.random()*75;
  spawnMob(clamp(p.x+Math.cos(angle)*r,-W,W),clamp(p.y+Math.sin(angle)*r,-H,H),run.route==='safe'?0:Math.floor(Math.random()*3));
  run.spawn=8;
 }
}
function updateEffects(dt){
 for(let i=fx.length-1;i>=0;i--)if((fx[i].life-=dt)<=0)fx.splice(i,1);
}
function ellipse(x,y,rx,ry,color){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,7);ctx.fill();}
function polygon(x,y,coords,color){ctx.beginPath();for(let i=0;i<coords.length;i+=2){const xx=x+coords[i],yy=y+coords[i+1];if(i===0)ctx.moveTo(xx,yy);else ctx.lineTo(xx,yy);}ctx.closePath();ctx.fillStyle=color;ctx.fill();}
function line(x,y,u,v,color,width=2){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
function lane(x,y,tell,color){
 ctx.save();ctx.translate(x,y);ctx.rotate(tell.angle);
 ctx.fillStyle='#ffbd7530';ctx.fillRect(0,-tell.width,tell.length,2*tell.width);
 ctx.strokeStyle=color;ctx.lineWidth=2;ctx.setLineDash([8,5]);
 ctx.strokeRect(0,-tell.width,tell.length,2*tell.width);ctx.setLineDash([]);
 for(let d=22;d<tell.length;d+=34)polygon(d,0,[-7,-5,3,0,-7,5,-2,0],color);
 ctx.restore();
}
function circleTell(x,y,radius,color){
 ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.fillStyle='#ffbd7530';ctx.fill();
 ctx.strokeStyle=color;ctx.lineWidth=2;ctx.setLineDash([5,4]);ctx.stroke();ctx.setLineDash([]);
}
function star(x,y,color){
 polygon(x,y,[0,-11,3,-3,11,0,3,3,0,11,-3,3,-11,0,-3,-3],color);
}
function ground(){
 ctx.fillStyle='#192e2d';ctx.fillRect(-W,-H,2*W,2*H);
 for(let j=-12;j<12;j++)for(let i=-14;i<14;i++){
  const x=i*45+(j%2)*19,y=j*45,n=((i*71+j*47)%19+19)%19;
  if(n%3===0)ellipse(x,y,13+n%9,7+n%4,'#26413a');
  if(n%4===0){line(x,y,x+4,y-7,'#3d6350');line(x+4,y,x+9,y-5,'#3d6350');}
  if(n===11&&Math.hypot(x,y)>75){
   ellipse(x,y+10,15,6,'#0d2324');polygon(x,y,[0,-20,14,7,-15,6],'#32594e');polygon(x,y,[0,-16,0,8,-13,5],'#26473c');
  }
 }
 const checkpoints=[[0,0],...routes[run.route].enemies,routes[run.route].boss];
 for(let i=1;i<checkpoints.length;i++){
  const [x,y]=checkpoints[i-1],[u,v]=checkpoints[i];
  ctx.setLineDash([3,11]);line(x,y,u,v,'#b9eac976',3);ctx.setLineDash([]);
 }
 for(const m of mobs)if(m.hp>0&&(m.fragment||m.kind===3))star(m.x,m.y+20,'#ffe29b');
 ctx.strokeStyle='#64a48867' ;ctx.lineWidth=3;ctx.strokeRect(-W,-H,2*W,2*H);
 ctx.strokeStyle='#77cabb38';ctx.beginPath();ctx.ellipse(0,0,40,23,0,0,7);ctx.stroke();ellipse(0,0,10,5,'#72c4bb38');
}
function monster(m){
 const t=types[m.kind],x=m.x,y=m.y, b=Math.sin(clock*5+m.phase)*2+Math.sin(m.move)*2;
 if(m.hp<=0)return;
 ellipse(x,y+1,17,7,'#081217a0');

 const color=m.flash>0?'#fff0bc':t.color;
 if(m.kind===0){ellipse(x,y-10+b,16,13,color);ellipse(x-6,y-14+b,5,4,'#e2ffe0');}
 if(m.kind===1){polygon(x,y+b,[-20,-7,-16,-27,-5,-17,8,-17,17,-25,19,-5,5,1,-6,0],color);ellipse(x,y-5+b,10,5,'#675142');}
 if(m.kind===2){polygon(x,y+b,[0,-34,17,-15,17,-1,6,-7,0,0,-7,-6,-17,0,-17,-16],color);ellipse(x,y-13+b,10,8,'#452d61');}
 if(m.kind===3){
  polygon(x,y+b,[-30,5,-23,-17,-16,-19,-19,-38,-10,-28,0,-38,10,-28,19,-38,16,-19,23,-17,30,5,12,-2,0,8,-12,-2],color);
  star(x,y-19+b,'#fff6cb');
 }
 ellipse(x-5,y-13+b,2.2,2.6,m.kind===2?'#fff':'#16232c');ellipse(x+5,y-13+b,2.2,2.6,m.kind===2?'#fff':'#16232c');
 ctx.fillStyle='#17252f';ctx.fillRect(x-16,y-40,32,4);ctx.fillStyle=t.color;ctx.fillRect(x-16,y-40,32*Math.max(0,m.hp/m.max),4);
}
function hero(){
 const {x,y,a}=p,st=stats(s),b=p.move?Math.sin(p.move)*2:Math.sin(clock*4)*.7;
 ellipse(x,y+3,15,6,'#081217c0');
 if(s.tier){ctx.beginPath();ctx.ellipse(x,y+1,19,9,0,0,7);ctx.strokeStyle='hsl('+((155+s.tier*37)%360)+' 75% 67%)';ctx.lineWidth=2;ctx.stroke();}
 ellipse(x-5,y+1+Math.sin(p.move)*3,4,5,'#151f37');ellipse(x+5,y+1-Math.sin(p.move)*3,4,5,'#151f37');
 polygon(x,y+b,[-9,-21,9,-21,15,-4,0,2,-15,-4],p.flash>0?'#ff9189':st.armor.color);
 if(s.gear.armor!=='coat'){polygon(x,y+b,[-16,-16,-8,-24,-6,-13,-16,-9],'#d9c8c6');polygon(x,y+b,[16,-16,8,-24,6,-13,16,-9],'#d9c8c6');}
 ellipse(x,y-23+b,9,9,s.tier?'#dff8fd':'#293a4b');ellipse(x+Math.cos(a)*2,y-22+Math.sin(a)*2+b,6,3,'#75eee0');
 if(st.charm){ellipse(x-12,y-16+b,3.6,3.6,st.charm.color);}
 line(x-5,y-23+b,x-1,y-25+b,'#d5fff7',1.5);
 line(x-1,y-25+b,x+1,y-20+b,'#d5fff7',1.5);
 line(x+1,y-20+b,x+5,y-23+b,'#d5fff7',1.5);
 const swing=cd>st.weapon.cd-.22?Math.sin((st.weapon.cd-cd)/.22*Math.PI):0;
 ctx.save();ctx.translate(x+Math.cos(a)*(12+swing*5),y-10+Math.sin(a)*7+b);ctx.rotate(a+(st.weapon.ranged?0:swing*.8));
 if(s.gear.weapon==='bow'){ctx.beginPath();ctx.arc(4,0,9,-1.4,1.4);ctx.strokeStyle=st.weapon.color;ctx.lineWidth=3;ctx.stroke();line(5,-9,5,9,'#fff');}
 else {const l=s.gear.weapon==='spear'?24:s.gear.weapon==='staff'?17:14;line(-3,0,l,0,st.weapon.color,3);
 if(s.gear.weapon==='staff')ellipse(l,0,4,4,st.weapon.color);else polygon(l,0,[5,0,-2,4,-2,-4],st.weapon.color);}
 ctx.restore();
}
let w=0,h=0,dpr=1;
function draw(){
 const rect=canvas.getBoundingClientRect();dpr=Math.min(2,window.devicePixelRatio||1);
 if(rect.width!==w||rect.height!==h||canvas.width!==Math.round(rect.width*dpr)){
  w=rect.width;h=rect.height;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
 }
 const zoom=clamp(w/630,.68,1.28);
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#0c2028';ctx.fillRect(0,0,w,h);
 ctx.save();ctx.translate(w/2-p.x*zoom,h*.47-p.y*zoom);ctx.scale(zoom,zoom);ground();
 for(const m of mobs){
  if(!m.tell||m.hp<=0||run.status!=='active')continue;
  if(m.tell.angle===undefined)circleTell(m.x,m.y,m.tell.radius,'#fff2bf');
  else lane(m.x,m.y,m.tell,'#fff2bf');
 }
 if(run.status==='active')for(const z of zones)circleTell(z.x,z.y,54,'#c8b6ff');
 for(const d of drops){const y=d.y-7+Math.sin(clock*6)*3;if(d.fragment){star(d.x,y,'#fff1a9');continue;}ellipse(d.x,d.y+2,8,4,'#10312a');polygon(d.x,y,[0,-7,6,0,0,7,-6,0],items[d.item].color);}
 for(const a of [p,...mobs].sort((u,v)=>u.y-v.y)){if(a===p)hero();else monster(a);}
 for(const q of shots){line(q.x-Math.cos(q.a)*10,q.y-Math.sin(q.a)*10,q.x,q.y,q.color,3);ellipse(q.x,q.y,3,3,q.color);}
 for(const f of fx){ctx.globalAlpha=f.life/f.max;
  if(f.text){ctx.font='bold 15px system-ui';ctx.fillStyle=f.color;ctx.textAlign='center';ctx.fillText(f.text,f.x,f.y-(1-f.life/f.max)*21);}
  else if(f.lane)lane(f.x,f.y,f.lane,f.color);
  else {ctx.beginPath();ctx.arc(f.x,f.y,f.r*(.84+.16*(1-f.life/f.max)),f.a===undefined?0:f.a-f.arc,f.a===undefined?Math.PI*2:f.a+f.arc);ctx.strokeStyle=f.color;ctx.lineWidth=f.a===undefined?3:6;ctx.stroke();}
 }ctx.globalAlpha=1;ctx.restore();
}
function frame(t){
 const dt=Math.min(.035,(t-(previous||t))/1000);
 previous=t;
 syncSaveStatus();syncHuntClock();
 if(!dialog.open&&!document.hidden)update(dt);
 draw();requestAnimationFrame(frame);
}
syncSaveStatus();requestAnimationFrame(frame);
