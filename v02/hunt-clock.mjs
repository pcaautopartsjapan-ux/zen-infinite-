export function createHuntClock(){
 let remaining=300_000;
 let runningSince=null;
 const timeLeft=now=>runningSince===null?remaining:Math.max(0,remaining-(now-runningSince));
 return {
  timeLeft,
  setRunning(running,now){
   if(running&&runningSince===null)runningSince=now;
   if(!running&&runningSince!==null){
    remaining=timeLeft(now);
    runningSince=null;
   }
  }
 };
}
