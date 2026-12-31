/* src/state/persistence.js — split verbatim from the single-file build; see docs/ARCHITECTURE.md */

/* ================= saved progress (incognito-safe) ================= */
export const store={
  get(k,f){try{const v=localStorage.getItem(k);return v==null?f:v}catch(e){return f}},
  set(k,v){try{localStorage.setItem(k,v)}catch(e){}},
  remove(k){try{localStorage.removeItem(k)}catch(e){}}
};
export const TOTAL=1000;
export function parseStars(raw,total){
  if(!raw||typeof raw!=="object"||Array.isArray(raw))return {};
  const out={};
  for(let i=1;i<=total;i++){
    const v=raw[i];
    if(Number.isInteger(v)&&v>=0&&v<=3)out[i]=v;
  }
  return out;
}
export function loadStars(){
  try{return parseStars(JSON.parse(store.get("fta_stars","{}")),TOTAL)}
  catch(e){return {}}
}

export function mergeRatings(saved, incoming){
  const result={...saved};
  for(const [n,rating] of Object.entries(incoming)){
    result[n]=Math.max(result[n]||0,rating);
  }
  return result;
}

// Hold a reset generation for the lifetime of the current attempt. An old
// window must never reinsert a score after another window reset the game.
export let progressGeneration=store.get("fta_generation","");
export function profileCurrent(){
  return store.get("fta_generation",progressGeneration)===progressGeneration;
}
export function clearProgress(){
  progressGeneration=Date.now()+"-"+Math.random();
  store.set("fta_generation",progressGeneration);
  for(const k of ["fta_stars","fta_unlocked","fta_daily","fta_attempt"])store.remove(k);
}
export function saveBestScore(n,stars){
  const generation=progressGeneration;
  const commit=()=>{
    if(store.get("fta_generation",generation)!==generation)return;
    store.set("fta_stars",JSON.stringify(mergeRatings(loadStars(),{[n]:stars})));
  };
  // Serialize read/modify/write across tabs when supported. Never queue
  // a stale snapshot of the whole in-memory profile.
  if(navigator.locks?.request){
    return navigator.locks.request("fta-score",commit).catch(commit);
  }
  commit();
}
