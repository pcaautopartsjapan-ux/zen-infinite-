export const rarities = ['Common','Uncommon','Rare','Epic','Legendary','Mythic','Divine','Infinite'];
export const difficulties = {
 story:{name:'ผ่อนคลาย',hp:.8,damage:.7},
 standard:{name:'ปกติ',hp:1,damage:1},
 veteran:{name:'ท้าทาย',hp:1.35,damage:1.3}
};
export const traits = {
 force:{name:'พลังดาว',hint:'พลังโจมตี +2'},
 guard:{name:'เกราะดาว',hint:'HP +8 และป้องกัน +1'},
 agility:{name:'เท้าลม',hint:'คล่องตัวขึ้น'}
};
export const skills = {
 sword:{name:'กวาดดาว',cd:5},
 spear:{name:'แทงทะลวง',cd:5},
 bow:{name:'ยิงถอย',cd:6},
 staff:{name:'เขตหน่วง',cd:7}
};
export const items = Object.freeze({
 sword:{slot:'weapon',rarity:0,name:'ดาบนักล่า',lv:1,power:8,range:61,arc:1.1,cd:.36,color:'#cdeeff',price:25},
 bow:{slot:'weapon',rarity:1,name:'ธนูจันทร์',lv:1,power:7,range:190,arc:.49,cd:.51,color:'#ecca83',price:28,ranged:true},
 spear:{slot:'weapon',rarity:1,name:'หอกเพลิง',lv:2,power:12,range:103,arc:.64,cd:.46,color:'#fc906a',price:42},
 staff:{slot:'weapon',rarity:2,name:'คทาดาว',lv:3,power:13,range:165,arc:.71,cd:.64,color:'#bf9dff',price:58,ranged:true},
 coat:{slot:'armor',rarity:0,speed:1.12,name:'เสื้อคลุมนักล่า',lv:1,def:1,hp:0,color:'#459fa3',price:18},
 plate:{slot:'armor',rarity:1,speed:.88,name:'เกราะอุกกาบาต',lv:2,def:3,hp:16,color:'#c6744f',price:46},
 frost:{slot:'armor',rarity:3,speed:.84,name:'เกราะจันทรา',lv:4,def:6,hp:29,color:'#6b79c4',price:78},
 ring:{slot:'charm',rarity:1,name:'วงแหวนตะวัน',lv:1,power:2,color:'#ffdb78',price:18},
 crystal:{slot:'charm',rarity:2,name:'ผลึกจักรวาล',lv:3,power:5,color:'#f1a0ff',price:56},
 guardian:{slot:'charm',rarity:2,name:'ตราผู้พิทักษ์',lv:1,power:4,color:'#ffe499',price:0,reward:true},
 shard:{slot:'material',rarity:0,name:'เศษผลึก',lv:1,color:'#84fadc',price:8}
});
const known = (k) => typeof k === 'string' && Object.hasOwn(items,k);
export const saveKey = 'zen-system-v02';
export const start = () => ({version:1,level:1,xp:0,gold:28,tier:0,kills:0,tokens:0,difficulty:'standard',traits:{force:0,guard:0,agility:0},bag:{sword:1,coat:1},gear:{weapon:'sword',armor:'coat',charm:null}});
const valid = (x) => Number.isSafeInteger(x) && x >= 0;
export const need = s => 20 + 10*s.level;
export const evolveLevel = s => 2 + s.tier;
export const evolveCost = s => 20 + 12*s.tier;
export const stats = s => {
 const weapon=items[s.gear.weapon], armor=items[s.gear.armor], charm=items[s.gear.charm];
 const growth = value => 10*Math.log1p(value/10);
 return {hp:70+6*(1+growth(s.level-1))+7*growth(s.tier)+armor.hp+8*s.traits.guard,
  def:armor.def+Math.floor(growth(s.tier)/2)+s.traits.guard,
  damage:weapon.power+2*growth(s.level-1)+3*growth(s.tier)+(charm?.power??0)+2*s.traits.force,
  speed:122*armor.speed*(1+.04*growth(s.traits.agility)),weapon,armor,charm};
};
export const traitChoices = s => Math.floor(s.tier/5)-Object.values(s.traits).reduce((sum,n)=>sum+n,0);
export function withinLane(dx,dy,angle,length,halfWidth){
 const along=dx*Math.cos(angle)+dy*Math.sin(angle);
 const across=dy*Math.cos(angle)-dx*Math.sin(angle);
 return along>=0&&along<=length&&Math.abs(across)<=halfWidth;
};
export function decode(raw){
 const fresh=start();
 try {
  const a=JSON.parse(raw);
  if(!a || a.version!==1 || !['level','xp','gold','tier','kills'].every(k=>valid(a[k])) || !a.level || a.xp>=need(a)) return fresh;
  for(const k of Object.keys(items)) if(valid(a.bag?.[k]) && a.bag[k]) fresh.bag[k]=a.bag[k];
  for(const k of Object.keys(fresh.bag)) if(!(valid(a.bag?.[k])&&a.bag[k])) delete fresh.bag[k];
  for(const slot of Object.keys(fresh.gear)){
   const k=a.gear?.[slot];
   if(known(k)&&items[k].slot===slot&&fresh.bag[k]&&a.level>=items[k].lv) fresh.gear[slot]=k;
   else if(slot!=='charm') fresh.bag[fresh.gear[slot]]=Math.max(1,fresh.bag[fresh.gear[slot]]??0);
  }
  for(const k of ['level','xp','gold','tier','kills']) fresh[k]=a[k];
  if(valid(a.tokens))fresh.tokens=a.tokens;
  if(typeof a.difficulty==='string'&&Object.hasOwn(difficulties,a.difficulty))fresh.difficulty=a.difficulty;
  if(Object.keys(traits).every(k=>valid(a.traits?.[k])) &&
   Object.keys(traits).reduce((sum,k)=>sum+a.traits[k],0)<=Math.floor(a.tier/5)){
   for(const k of Object.keys(traits))fresh.traits[k]=a.traits[k];
  }
  return fresh;
 } catch {return fresh;}
}
// The UI emits domain commands. The local adapter owns state; a future authenticated
// server can validate the same command intents. Combat rewards are local-only today.
export function apply(s,action){
 const k=action.item, it=known(k)?items[k]:null;
 switch(action.type){
 case 'equip':
  if(!it||it.slot==='material'||!s.bag[k]||s.level<it.lv) return false;
  s.gear[it.slot]=k;return true;
 case 'difficulty':
  if(typeof action.value!=='string'||!Object.hasOwn(difficulties,action.value))return false;
  s.difficulty=action.value;return true;
 case 'trait':
  if(typeof action.value!=='string'||!Object.hasOwn(traits,action.value)||traitChoices(s)<1)return false;
  s.traits[action.value]++;return true;
 case 'redeem':
  if(s.tokens<5||s.bag.guardian)return false;
  s.tokens-=5;s.bag.guardian=1;return true;
 case 'buy':
  if(!it||it.reward||it.slot==='material'||s.gold<it.price||s.bag[k])return false;
  s.gold-=it.price;s.bag[k]=1;return true;
 case 'sell':
  if(!it||it.reward||!s.bag[k]||(s.gear[it.slot]===k&&s.bag[k]===1))return false;
  if(--s.bag[k]===0)delete s.bag[k];s.gold+=Math.floor(it.price/2);return true;
 case 'unequipCharm':
  if(!s.gear.charm)return false;s.gear.charm=null;return true;
 case 'evolve':
  if(s.level<evolveLevel(s)||s.gold<evolveCost(s))return false;
  s.gold-=evolveCost(s);s.tier++;return true;
 case 'victory': {
  if(!valid(action.xp)||!valid(action.gold))return false;
  if(action.boss===true)s.tokens++;
  s.kills++;s.xp+=action.xp;s.gold+=action.gold;
  while(s.xp>=need(s)){s.xp-=need(s);s.level++;}
  return true;
 }
 case 'pickup':
  if(!it)return false;s.bag[k]=(s.bag[k]??0)+1;return true;
 default:return false;
 }
}
export function localAdapter(storage){
 let raw=null, persistent=true;
 try{raw=storage.getItem(saveKey);}catch{persistent=false;}
 const state=decode(raw);
 return {state, command(action){if(!apply(state,action))return false;
  try{storage.setItem(saveKey,JSON.stringify(state));}catch{persistent=false;} return true;
 },get persistent(){return persistent;}};
}
export function inArc(angle,target,arc){return Math.abs(Math.atan2(Math.sin(target-angle),Math.cos(target-angle)))<=arc;}
export function rollDrop(roll,variant,level){
 if(roll<.21)return variant===0?(level>=2?'spear':'ring'):variant===1?'plate':(level>=3?'crystal':'bow');
 return 'shard';
}
