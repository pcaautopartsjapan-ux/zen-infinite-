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
const xpBase = 20, xpPerLevel = 10;
export const need = s => xpBase + xpPerLevel*s.level;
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
const record = value => value!==null&&typeof value==='object'&&!Array.isArray(value);
function readSave(raw){
 if(raw===null)return {kind:'missing',state:start(),revision:0};
 const corrupt={kind:'corrupt'};
 let data;
 try{data=JSON.parse(raw);}catch{return corrupt;}
 if(!record(data)||!valid(data.version))return corrupt;
 if(data.version!==1)return {kind:'unsupported'};
 const fields=['level','xp','gold','tier','kills'];
 if(!fields.every(key=>valid(data[key]))||!data.level||data.xp>=need(data))return corrupt;
 if(!record(data.bag)||!Object.entries(data.bag).every(([key,value])=>known(key)&&valid(value)&&value>0))return corrupt;
 if(!record(data.gear))return corrupt;

 const state=start();
 for(const slot of Object.keys(state.gear)){
  const key=data.gear[slot];
  if(slot==='charm'&&key===null)continue;
  if(!known(key)||items[key].slot!==slot||!data.bag[key]||data.level<items[key].lv)return corrupt;
  state.gear[slot]=key;
 }
 state.bag={...data.bag};
 for(const key of fields)state[key]=data[key];
 if(Object.hasOwn(data,'tokens')){
  if(!valid(data.tokens))return corrupt;
  state.tokens=data.tokens;
 }
 if(Object.hasOwn(data,'difficulty')){
  if(typeof data.difficulty!=='string'||!Object.hasOwn(difficulties,data.difficulty))return corrupt;
  state.difficulty=data.difficulty;
 }
 if(Object.hasOwn(data,'traits')){
  const traitKeys=Object.keys(traits);
  if(!record(data.traits)||!traitKeys.every(key=>valid(data.traits[key])))return corrupt;
  for(const key of traitKeys)state.traits[key]=data.traits[key];
  if(traitChoices(state)<0)return corrupt;
 }
 const revision=Object.hasOwn(data,'revision')?data.revision:0;
 if(!valid(revision))return corrupt;
 return {kind:'valid',state,revision};
}
export function decode(raw){return readSave(raw).state??start();}
function gainExperience(s, reward){
 const available=BigInt(s.xp)+BigInt(reward);
 const level=BigInt(s.level), step=BigInt(xpPerLevel);
 const firstCost=BigInt(xpBase)+step*level;
 const cost=levels=>levels*firstCost+step*levels*(levels-1n)/2n;
 // Level costs form an arithmetic series. Find the affordable level count
 // without walking every level or rounding large intermediate XP totals.
 let earned=0n, tooMany=available/firstCost+1n;
 while(tooMany-earned>1n){
  const middle=(earned+tooMany)/2n;
  if(cost(middle)<=available)earned=middle;
  else tooMany=middle;
 }
 const nextLevel=Number(level+earned), remaining=Number(available-cost(earned));
 return valid(nextLevel)&&valid(remaining)?{level:nextLevel,xp:remaining}:null;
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
 case 'sell': {
  if(!it||it.reward||!s.bag[k]||(s.gear[it.slot]===k&&s.bag[k]===1))return false;
  const gold=s.gold+Math.floor(it.price/2);
  if(!valid(gold))return false;
  if(--s.bag[k]===0)delete s.bag[k];
  s.gold=gold;return true;
 }
 case 'unequipCharm':
  if(!s.gear.charm)return false;s.gear.charm=null;return true;
 case 'evolve': {
  const cost=evolveCost(s), tier=s.tier+1;
  if(!valid(cost)||!valid(tier)||s.level<evolveLevel(s)||s.gold<cost)return false;
  s.gold-=cost;s.tier=tier;return true;
 }
 case 'victory': {
  if(!valid(action.xp)||!valid(action.gold))return false;
  const gold=s.gold+action.gold, kills=s.kills+1, tokens=s.tokens+Number(action.boss===true);
  if(!valid(gold)||!valid(kills)||!valid(tokens))return false;
  const experience=gainExperience(s,action.xp);
  if(!experience)return false;
  Object.assign(s,experience,{gold,kills,tokens});
  return true;
 }
 case 'pickup': {
  if(!it)return false;
  const count=(s.bag[k]??0)+1;
  if(!valid(count))return false;
  s.bag[k]=count;return true;
 }
 default:return false;
 }
}
export function localAdapter(storage,locks){
 const state=start();
 let status='pending', raw=null, revision=0, recoveryRaw=null, release=null, closed=false;
 const lockName=saveKey+'-writer';

 function releaseLock(){
  release?.();
  release=null;
 }

 function load(blocked){
  try{raw=storage.getItem(saveKey);}catch{status='unreadable';releaseLock();return;}
  const saved=readSave(raw);
  if(saved.state){Object.assign(state,saved.state);revision=saved.revision;}
  else recoveryRaw=raw;
  status=blocked??(saved.state?'saved':saved.kind);
 }

 const ready=new Promise(resolve=>{
  function unavailable(){
   releaseLock();
   if(status==='pending')load('unavailable');
   else if(status==='saved')status='unavailable';
   resolve();
  }
  try{
   const request=locks.request(lockName,{mode:'exclusive',ifAvailable:true},lock=>{
    if(closed){resolve();return;}
    if(!lock){load('busy');resolve();return;}
    if(lock.name!==lockName||lock.mode!=='exclusive'){unavailable();return;}
    // Keep the exclusive lock until this page leaves. Read latest bytes only
    // after acquisition so a new writer never starts from a preview snapshot.
    const lifetime=new Promise(end=>{release=end;});
    load();
    resolve();
    return lifetime;
   });
   request.catch(unavailable);
  }catch{unavailable();}
 });

 function current(){
  try{
   // Compare the whole revision, including legacy bytes without a revision field.
   if(storage.getItem(saveKey)===raw)return true;
   status='stale';
  }catch{status='unreadable';}
  recoveryRaw=null;
  releaseLock();
  return false;
 }

 function write(next,nextRevision){
  const encoded=JSON.stringify({...next,revision:nextRevision});
  if(readSave(encoded).kind!=='valid')return 'rejected';
  try{storage.setItem(saveKey,encoded);}catch{status='write-failed';releaseLock();return 'temporary';}
  raw=encoded;revision=nextRevision;status='saved';
  return 'saved';
 }

 function canResetRecovery(){
  return !!release&&(status==='corrupt'||status==='unsupported')&&recoveryRaw!==null;
 }

 return {
  state,ready,
  get status(){return status;},
  get persistent(){return status==='saved';},
  get recoveryRaw(){return recoveryRaw;},
  get canResetRecovery(){return canResetRecovery();},
  command(action){
   if(status==='pending'||closed)return 'rejected';
   const next={...state,bag:{...state.bag},gear:{...state.gear},traits:{...state.traits}};
   if(!apply(next,action))return 'rejected';
   let result='temporary';
   if(status==='saved'){
    if(!release||!current())return 'rejected';
    result=write(next,revision+1);
    if(result==='rejected')return result;
   }
   Object.assign(state,next);
   return result;
  },
  resetRecovery(expectedRaw){
   if(!canResetRecovery()||expectedRaw!==recoveryRaw||!current())return 'rejected';
   const next=start();
   if(write(next,1)!=='saved')return 'rejected';
   Object.assign(state,next);
   recoveryRaw=null;
   return 'saved';
  },
  close(){
   closed=true;
   status='unavailable';
   releaseLock();
  }
 };
}
export function inArc(angle,target,arc){return Math.abs(Math.atan2(Math.sin(target-angle),Math.cos(target-angle)))<=arc;}
export function rollDrop(roll,variant,level){
 if(roll<.21)return variant===0?(level>=2?'spear':'ring'):variant===1?'plate':(level>=3?'crystal':'bow');
 return 'shard';
}
