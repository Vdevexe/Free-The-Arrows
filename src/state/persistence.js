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
