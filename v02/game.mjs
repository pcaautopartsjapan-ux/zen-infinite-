import {items,stats,need,evolveLevel,evolveCost,localAdapter,inArc,rollDrop} from './core.mjs';
const $=id=>document.getElementById(id), canvas=$('arena'), ctx=canvas.getContext('2d');
let storage;try{storage=window.localStorage;}catch{}
const api=localAdapter(storage), s=api.state;
const p={x:0,y:0,a:0,hp:stats(s).hp,move:0,flash:0};
const mobs=[], drops=[], shots=[], fx=[];
const keys=new Set(), stick=$('stick'), knob=$('knob');
const W=600,H=490, clamp=(v,a,b)=>Math.min(b,Math.max(v,a));
const types=[{name:'สไลม์ป่า',color:'#62df91',hp:23,pace:36,dmg:7},{name:'เขี้ยวจันทร์',color:'#e0aa72',hp:31,pace:48,dmg:9},{name:'ภูตหมอก',color:'#c89cff',hp:38,pace:31,dmg:12}];
let joy={id:null,x:0,y:0}, facing=false, hold=null, cd=0, clock=0, spawn=0, previous=0, panel=null;
const dialog=$('panel'), num=n=>new Intl.NumberFormat('en',{notation:n>=10000?'compact':'standard'}).format(n);
function say(msg){$('log').textContent=msg+(api.persistent?'':' · บันทึกไม่ได้ในเบราว์เซอร์นี้');}
function hud(){
 const st=stats(s);
 $('level').textContent='Lv. '+num(s.level);$('form').textContent='ร่างวิวัฒน์ '+num(s.tier)+' · ชนะ '+num(s.kills);
 $('hptext').textContent=num(Math.ceil(p.hp))+'/'+num(st.hp);$('weapon').textContent=st.weapon.name;
 $('gold').textContent=num(s.gold);$('hp').value=100*p.hp/st.hp;$('xp').value=100*s.xp/need(s);
}
function spawnMob(x,y,kind){
 const t=types[kind], lev=Math.max(1,s.level+Math.floor(Math.random()*3)-1);
 const hp=t.hp+5*(lev-1);
 mobs.push({x,y,kind,lev,max:hp,hp,wind:0,cd:0,flash:0,phase:Math.random()*7,move:0});
}
spawnMob(78,10,0);spawnMob(-148,-80,1);spawnMob(165,-127,2);
function command(type,item){
 const before=stats(s).hp;
 if(!api.command({type,item})) return;
 if(type==='evolve'){fx.push({x:p.x,y:p.y,r:95,life:.65,max:.65,color:'#98f8dd'});say('วิวัฒน์สำเร็จ! ร่างขั้น '+num(s.tier));}
 else say(({buy:'ซื้อแล้ว: ',sell:'ขายแล้ว: ',equip:'สวมใส่: ',unequipCharm:'ถอดเครื่องประดับแล้ว'})[type]+(item?items[item].name:''));
 p.hp=clamp(p.hp+Math.max(0,stats(s).hp-before),1,stats(s).hp);
 hud(); renderPanel();
}
function row(title,sub,label,action,disabled=false){
 const line=document.createElement('div'), copy=document.createElement('div'), hint=document.createElement('small'), button=document.createElement('button');
 line.className='item';copy.append(title);hint.textContent=sub;copy.append(hint);button.textContent=label;button.disabled=disabled;button.addEventListener('click',action);line.append(copy,button);$('content').append(line);
}
function intro(t){const el=document.createElement('p');el.className='intro';el.textContent=t;$('content').append(el);}
function details(it){return 'Lv. '+it.lv+(it.power?' · พลัง +'+it.power:'')+(it.def?' · เกราะ +'+it.def:'')+(it.hp?' · HP +'+it.hp:'');}
function renderPanel(){
 $('content').replaceChildren();
 if(panel==='gear'){
  $('panel-title').textContent='อุปกรณ์';
  const a=stats(s);intro('พลังโจมตี '+num(a.damage)+' · ป้องกัน '+num(a.def)+' · HP สูงสุด '+num(a.hp));
  for(const [k,it] of Object.entries(items)){
   if(!s.bag[k]||it.slot==='material')continue;
   const equipped=s.gear[it.slot]===k;
   row(it.name,details(it)+' · มี '+s.bag[k],equipped?(it.slot==='charm'?'ถอด':'สวมอยู่'):(s.level<it.lv?'ยังใส่ไม่ได้':'สวมใส่'),
    ()=>command(equipped?'unequipCharm':'equip',equipped?undefined:k),s.level<it.lv||(equipped&&it.slot!=='charm'));
  }
 } else if(panel==='shop'){
  $('panel-title').textContent='ตลาด NPC';intro('ร้านค้าในเกม · ทอง '+num(s.gold)+' · ไม่ใช้เงินจริง');
  for(const [k,it] of Object.entries(items)) if(it.slot!=='material')
   row(it.name,details(it),s.bag[k]?'มีแล้ว':'ซื้อ '+it.price,()=>command('buy',k),!!s.bag[k]||s.gold<it.price);
  intro('ขายของจากกระเป๋า');
  for(const [k,it] of Object.entries(items)) if(s.bag[k]&&(s.gear[it.slot]!==k||s.bag[k]>1))
   row(it.name,'มี '+s.bag[k],'ขาย '+Math.floor(it.price/2),()=>command('sell',k));
 } else {
  $('panel-title').textContent='วิวัฒนาการ';intro('ร่างปัจจุบัน '+num(s.tier)+' · ทุกขั้นเพิ่มพลังและออร่า ไม่มีขั้นสุดท้ายที่กำหนดไว้');
  row('ร่างขั้น '+num(s.tier+1),'ต้องการ Lv. '+num(evolveLevel(s))+' · '+num(evolveCost(s))+' ทอง','วิวัฒน์',()=>command('evolve'),s.level<evolveLevel(s)||s.gold<evolveCost(s));
 }
}
function clearInput(){keys.clear();hold=null;resetStick();}
function resetStick(){joy={id:null,x:0,y:0};knob.style.transform='';}
for(const btn of document.querySelectorAll('[data-panel]'))btn.onclick=()=>{clearInput();panel=btn.dataset.panel;renderPanel();dialog.showModal();};
$('close').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{panel=null;clearInput();});window.addEventListener('blur',clearInput);
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInput();});
const controls=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','ShiftLeft','ShiftRight'];
window.addEventListener('keydown',e=>{if(dialog.open||!controls.includes(e.code)||e.metaKey||e.ctrlKey||e.altKey)return;
 if(e.code==='Space'&&e.target instanceof HTMLButtonElement)return;e.preventDefault();keys.add(e.code);});
window.addEventListener('keyup',e=>keys.delete(e.code));
function steer(e){const b=stick.getBoundingClientRect(),x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2,l=Math.max(29,Math.hypot(x,y));joy.x=x/l;joy.y=y/l;knob.style.transform='translate('+joy.x*27+'px,'+joy.y*27+'px)';}
stick.onpointerdown=e=>{if(joy.id!==null)return;stick.setPointerCapture(e.pointerId);joy.id=e.pointerId;steer(e);};
stick.onpointermove=e=>{if(e.pointerId===joy.id)steer(e);};
stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=e=>{if(e.pointerId===joy.id)resetStick();};
$('attack').onpointerdown=e=>{if(hold!==null)return;$('attack').setPointerCapture(e.pointerId);hold=e.pointerId;attempt();};
$('attack').onpointerup=$('attack').onpointercancel=$('attack').onlostpointercapture=e=>{if(e.pointerId===hold)hold=null;};
$('attack').onclick=e=>{if(e.detail===0)attempt();};
function hit(m,damage){
 if(m.hp<=0)return;m.hp-=damage;m.flash=.15;
 fx.push({x:m.x,y:m.y-26,life:.53,max:.53,color:'#ffe8a6',text:String(damage)});
 if(m.hp>0)return;
 const before=s.level;
 api.command({type:'victory',xp:12+m.lev*5,gold:6+m.lev*2});
 drops.push({x:m.x,y:m.y,item:rollDrop(Math.random(),m.kind,s.level)});
 if(s.level>before){p.hp=stats(s).hp;say('เลเวลขึ้น! Lv. '+num(s.level)+' · เดินเก็บของที่ดรอป');}
 else say('ชนะ '+types[m.kind].name+' · เดินเก็บของที่ดรอป');
 hud();
}
function attempt(){
 if(cd>0||dialog.open)return;
 const st=stats(s), a=st.weapon;
 if(!facing){
  const near=mobs.filter(m=>m.hp>0&&Math.hypot(m.x-p.x,m.y-p.y)<=a.range+8)
   .sort((u,v)=>Math.hypot(u.x-p.x,u.y-p.y)-Math.hypot(v.x-p.x,v.y-p.y))[0];
  if(near)p.a=Math.atan2(near.y-p.y,near.x-p.x);
 }
 cd=a.cd;
 if(a.ranged){
  const speed=a===items.bow?410:290;shots.push({x:p.x,y:p.y,a:p.a,speed,remaining:a.range,dmg:st.damage,color:a.color});
  fx.push({x:p.x,y:p.y,r:24,life:.21,max:.21,color:a.color});
 } else {
  fx.push({x:p.x,y:p.y,a:p.a,arc:a.arc,r:a.range,life:.25,max:.25,color:a.color});
  for(const m of mobs){
   const dx=m.x-p.x,dy=m.y-p.y;
   if(Math.hypot(dx,dy)<=a.range&&inArc(p.a,Math.atan2(dy,dx),a.arc))hit(m,st.damage);
  }
 }
}
function update(dt){
 clock+=dt;cd=Math.max(0,cd-dt);p.flash=Math.max(0,p.flash-dt);
 const pressed=(a,b)=>Number(keys.has(a)||keys.has(b));
 let x=joy.x+pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft'),y=joy.y+pressed('KeyS','ArrowDown')-pressed('KeyW','ArrowUp');
 facing=Math.hypot(x,y)>.12;
 if(facing){p.a=Math.atan2(y,x);const l=Math.max(1,Math.hypot(x,y));const speed=keys.has('ShiftLeft')||keys.has('ShiftRight')?173:122;
  p.x=clamp(p.x+x/l*dt*speed,-W,W);p.y=clamp(p.y+y/l*dt*speed,-H,H);p.move+=dt*13;}else p.move=0;
 if(hold!==null||keys.has('Space'))attempt();
 for(const m of mobs){
  if(m.hp<=0)continue;m.flash=Math.max(0,m.flash-dt);m.cd=Math.max(0,m.cd-dt);
  const dx=p.x-m.x,dy=p.y-m.y,d=Math.hypot(dx,dy);
  if(m.wind>0){m.wind-=dt;if(m.wind<=0){m.cd=1.2;
   fx.push({x:m.x,y:m.y,r:36,life:.27,max:.27,color:'#fb8b80'});
   if(d<39){p.hp-=Math.max(1,types[m.kind].dmg+2*(m.lev-1)-stats(s).def);p.flash=.22;
    if(p.hp<=0){p.x=0;p.y=0;p.hp=stats(s).hp;mobs.length=0;shots.length=0;spawn=0;say('กลับจุดเริ่มต้น · ของและความคืบหน้ายังอยู่');}hud();}
  }}else if(d<31&&m.cd===0)m.wind=.48;
  else if(d<240&&d>30){m.x+=dx/d*dt*types[m.kind].pace;m.y+=dy/d*dt*types[m.kind].pace;m.move+=dt*10;}
  else m.move=0;
 }
 for(let i=shots.length-1;i>=0;i--){
  const q=shots[i],d=Math.min(q.remaining,q.speed*dt);
  q.x+=Math.cos(q.a)*d;q.y+=Math.sin(q.a)*d;q.remaining-=d;
  const target=mobs.find(m=>m.hp>0&&Math.hypot(q.x-m.x,q.y-m.y)<20);
  if(target){hit(target,q.dmg);shots.splice(i,1);}else if(q.remaining<=0)shots.splice(i,1);
 }
 for(let i=mobs.length-1;i>=0;i--)if(mobs[i].hp<=0)mobs.splice(i,1);
 for(let i=drops.length-1;i>=0;i--){const d=drops[i];if(Math.hypot(p.x-d.x,p.y-d.y)<24){
  api.command({type:'pickup',item:d.item});say('เก็บ '+items[d.item].name+' แล้ว');drops.splice(i,1);
 }}
 if(drops.length>60)drops.splice(0,drops.length-60);
 for(let i=fx.length-1;i>=0;i--)if((fx[i].life-=dt)<=0)fx.splice(i,1);
 if(mobs.length<5&&(spawn-=dt)<=0){
  const angle=Math.random()*Math.PI*2,r=125+Math.random()*95;
  spawnMob(clamp(p.x+Math.cos(angle)*r,-W,W),clamp(p.y+Math.sin(angle)*r,-H,H),Math.floor(Math.random()*types.length));spawn=2.1;
 }
}
function ellipse(x,y,rx,ry,color){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,7);ctx.fill();}
function polygon(x,y,coords,color){ctx.beginPath();for(let i=0;i<coords.length;i+=2){const xx=x+coords[i],yy=y+coords[i+1];if(i===0)ctx.moveTo(xx,yy);else ctx.lineTo(xx,yy);}ctx.closePath();ctx.fillStyle=color;ctx.fill();}
function line(x,y,u,v,color,width=2){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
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
 ctx.strokeStyle='#64a48867';ctx.lineWidth=3;ctx.strokeRect(-W,-H,2*W,2*H);
 ctx.strokeStyle='#77cabb38';ctx.beginPath();ctx.ellipse(0,0,40,23,0,0,7);ctx.stroke();ellipse(0,0,10,5,'#72c4bb38');
}
function monster(m){
 const t=types[m.kind],x=m.x,y=m.y, b=Math.sin(clock*5+m.phase)*2+Math.sin(m.move)*2;
 ellipse(x,y+1,17,7,'#081217a0');
 if(m.wind>0){ctx.beginPath();ctx.arc(x,y,36,0,7);ctx.strokeStyle='#ff9a73';ctx.lineWidth=2;ctx.stroke();}
 const color=m.flash>0?'#fff0bc':t.color;
 if(m.kind===0){ellipse(x,y-10+b,16,13,color);ellipse(x-6,y-14+b,5,4,'#e2ffe0');}
 if(m.kind===1){polygon(x,y+b,[-20,-7,-16,-27,-5,-17,8,-17,17,-25,19,-5,5,1,-6,0],color);ellipse(x,y-5+b,10,5,'#675142');}
 if(m.kind===2){polygon(x,y+b,[0,-34,17,-15,17,-1,6,-7,0,0,-7,-6,-17,0,-17,-16],color);ellipse(x,y-13+b,10,8,'#452d61');}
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
 for(const d of drops){const y=d.y-7+Math.sin(clock*6)*3;ellipse(d.x,d.y+2,8,4,'#10312a');polygon(d.x,y,[0,-7,6,0,0,7,-6,0],items[d.item].color);}
 for(const a of [p,...mobs].sort((u,v)=>u.y-v.y)){if(a===p)hero();else monster(a);}
 for(const q of shots){line(q.x-Math.cos(q.a)*10,q.y-Math.sin(q.a)*10,q.x,q.y,q.color,3);ellipse(q.x,q.y,3,3,q.color);}
 for(const f of fx){ctx.globalAlpha=f.life/f.max;
  if(f.text){ctx.font='bold 15px system-ui';ctx.fillStyle=f.color;ctx.textAlign='center';ctx.fillText(f.text,f.x,f.y-(1-f.life/f.max)*21);}
  else {ctx.beginPath();ctx.arc(f.x,f.y,f.r*(.84+.16*(1-f.life/f.max)),f.a===undefined?0:f.a-f.arc,f.a===undefined?Math.PI*2:f.a+f.arc);ctx.strokeStyle=f.color;ctx.lineWidth=f.a===undefined?3:6;ctx.stroke();}
 }ctx.globalAlpha=1;ctx.restore();
}
function frame(t){const dt=Math.min(.035,(t-(previous||t))/1000);previous=t;if(!dialog.open&&!document.hidden)update(dt);draw();requestAnimationFrame(frame);}
hud();if(!api.persistent)say('เล่นได้ แต่ความคืบหน้าจะไม่ถูกบันทึก');requestAnimationFrame(frame);
