/* src/game/solver.js — split verbatim from the single-file build; see docs/ARCHITECTURE.md */
import { board } from "../state/game-state.js";

export const DIRS=[[1,0],[-1,0],[0,1],[0,-1]];
export const key=(x,y)=>x+","+y;

/* ================= core puzzle logic ================= */
export function laneCells(arrow,cols,rows){
  const head=arrow.path[arrow.path.length-1],cells=[];
  let x=head[0]+arrow.dir[0],y=head[1]+arrow.dir[1];
  while(x>=0&&y>=0&&x<cols&&y<rows){cells.push([x,y]);x+=arrow.dir[0];y+=arrow.dir[1]}
  return cells;
}
export function occMap(arrows){
  const m=new Map();
  for(const a of arrows)for(const c of a.path)m.set(key(c[0],c[1]),a.id);
  return m;
}
export function blockersWithOcc(arrow,occ,cols,rows){
  const out=[];
  for(const c of laneCells(arrow,cols,rows)){
    const id=occ.get(key(c[0],c[1]));
    if(id!==undefined&&id!==arrow.id&&!out.includes(id))out.push(id);
  }
  return out;
}
export function blockersOf(arrow,arrows,cols,rows){
  return blockersWithOcc(arrow,occMap(arrows),cols,rows);
}
/* Every arrow is independent: it escapes exactly when its own lane
   is clear of the arrows still on the board. */
export function solvable(arrows,cols,rows){
  let rem=arrows.slice();
  while(rem.length){
    const occ=occMap(rem);
    const free=rem.filter(a=>blockersWithOcc(a,occ,cols,rows).length===0);
    if(!free.length)return false;
    const ids=new Set(free.map(a=>a.id));
    rem=rem.filter(a=>!ids.has(a.id));
  }
  return true;
}
/* Reject malformed boards instead of trusting them (QA solver blind spots):
   overlaps, duplicate ids, bad dir, self-blocking lane. */
export function validateBoard(arrows,cols,rows){
  const ids=new Set(),cells=new Set();
  for(const a of arrows){
    if(ids.has(a.id))return false;
    ids.add(a.id);
    if(!a.path||a.path.length<2)return false;
    const own=new Set();
    for(let i=0;i<a.path.length;i++){
      const c=a.path[i];
      if(c[0]<0||c[1]<0||c[0]>=cols||c[1]>=rows)return false;
      const k=key(c[0],c[1]);
      if(cells.has(k)||own.has(k))return false;
      cells.add(k);own.add(k);
      if(i>0){
        const p=a.path[i-1];
        if(Math.abs(c[0]-p[0])+Math.abs(c[1]-p[1])!==1)return false;
      }
    }
    const head=a.path[a.path.length-1],prev=a.path[a.path.length-2];
    if(a.dir[0]!==head[0]-prev[0]||a.dir[1]!==head[1]-prev[1])return false;
    for(const c of laneCells(a,cols,rows))if(own.has(key(c[0],c[1])))return false;
  }
  return true;
}
