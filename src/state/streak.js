/* src/state/streak.js — split verbatim from the single-file build; see docs/ARCHITECTURE.md */

/* Pure daily/streak logic (unit-tested in tests/). */
export function dateKey(d){
  return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+
    "-"+String(d.getDate()).padStart(2,"0");
}
export function addDaysKey(baseKey,delta){
  const p=baseKey.split("-").map(Number);
  const d=new Date(p[0],p[1]-1,p[2]+delta);
  return dateKey(d);
}
export function dailyLevelForDate(d){
  const day=Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000);
  return 31+(((day*37)%940)+940)%940;
}
/* record today's qualifying completion; returns the active streak */
export function recordActivityIn(st,today){
  today=today||dateKey(new Date());
  if(st.actLast===today)return st.actStreak;
  st.actStreak=st.actLast===addDaysKey(today,-1)?st.actStreak+1:1;
  st.actLast=today;
  st.longest=Math.max(st.longest,st.actStreak);
  if(!st.days.includes(today))st.days.push(today);
  return st.actStreak;
}
/* streak still alive if the last activity was today or yesterday */
export function effectiveStreak(st,today){
  today=today||dateKey(new Date());
  return (st.actLast===today||st.actLast===addDaysKey(today,-1))
    ?st.actStreak:0;
}
export function dailyStatus(st,today){
  today=today||dateKey(new Date());
  if(st.last===today)return "completed";
  if(st.dailyStarted===today)return "in-progress";
  return "ready";
}
