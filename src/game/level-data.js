/* src/game/level-data.js — split verbatim from the single-file build; see docs/ARCHITECTURE.md */
import { blockersWithOcc, key, laneCells, occMap, solvable } from "./solver.js";

/* ================= 1000 frozen levels, generator v3 =================
   Boards were generated offline with the v3 logic: every board cell is
   covered exactly once by a long winding path (backbite-randomised
   Hamiltonian path; Warnsdorff path cover inside shape silhouettes),
   the path is cut into long multi-bend arrow segments, and simulated
   annealing over removal order + cut points chooses orientations so
   only a few arrows start free. Unsolvable cores are split/merged and
   re-annealed. Every board is solver-verified solvable at ~100% fill
   before freezing. Competitor scale: huge dense tangles from ~level
   30 (55-90 arrows), 90-115 after the level-200 step, up to ~140 at
   the end; shape boards every 3rd level at full scale (apple, tiger,
   40 kinds), milestone shapes every 50th, boxed compartment boards
   mixed in. Difficulty waves inside the rising trend: Hard levels,
   Super Hard every 10th, a relief level after each Super Hard.
   Encoding per level: "cols,rows;path.path;cuts.cuts;orient" where a
   path is its start cell (2 base64 chars) plus steps packed 3 per
   char, cuts are segment lengths (1 char each), and orient is one
   bit per arrow. Same board for every player, instant load. */
export const SHAPE_ORDER=["apple","tiger","cat","elephant","butterfly","owl","guitar",
  "rocket","fish","crown","dog","plane","tree","key","penguin","car","flower",
  "turtle","house","umbrella","fox","boat","sun","snail","heart","bird","moon",
  "star","mushroom","bell","leaf","diamond","anchor","balloon","icecream",
  "rabbit","frog","whale","cupcake","snowman"];
export const FAT_POOL=["apple","tiger","cat","dog","elephant","butterfly","owl",
  "turtle","fish","bird","penguin","fox","snail","car","boat","crown","tree",
  "flower","sun","heart","house","mushroom","bell","leaf","diamond","balloon",
  "icecream","rabbit","frog","whale","cupcake","snowman"];
export const MILESTONE_SHAPES=["tiger","elephant","guitar","rocket","butterfly","owl",
  "apple","penguin","fox","snail","flower","tree","turtle","house","cat","dog",
  "heart","mushroom","bell","balloon"];
export function shapeForLevel(n){
  if(n===5)return "heart";
  if(n===6)return "apple";
  if(n===9)return "house";
  if(n===1000)return "tiger";
  if(n%50===0)return MILESTONE_SHAPES[(n/50-1)%MILESTONE_SHAPES.length];
  if(n%3===0&&n>=12){
    const pool=n>300?FAT_POOL:SHAPE_ORDER;
    return pool[(Math.floor(n/3)*11)%pool.length];
  }
  return null;
}
export function difficultyForLevel(n){
  if(n>=30&&n%10===0)return "Super Hard";
  if(n>=20&&n%3===2)return "Hard";
  return "Normal";
}
import LEVEL_DATA from "../../data/levels.json" with { type: "json" };
export { LEVEL_DATA };
export const ALPH="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
export const ALPH_IDX={};[...ALPH].forEach((c,i)=>ALPH_IDX[c]=i);
export const CODE_STEP=[[1,0],[-1,0],[0,1],[0,-1]];
export function decodeLevel(levelNum){
  const parts=LEVEL_DATA[levelNum-1].split(";");
  const head=parts[0].split(",");
  const cols=parseInt(head[0],10),rows=parseInt(head[1],10);
  const pathStrs=parts[1].split("."),cutStrs=parts[2].split(".");
  const orientStr=parts[3]||"";
  const arrows=[];let oi=0;
  function orientBit(){
    const ch=orientStr[Math.floor(oi/6)];
    const v=ch===undefined?0:ALPH_IDX[ch];
    const bit=(v>>(5-(oi%6)))&1;oi++;return bit;
  }
  pathStrs.forEach((ps,pi)=>{
    const lens=[...cutStrs[pi]].map(c=>ALPH_IDX[c]);
    const total=lens.reduce((a,b)=>a+b,0);
    const startIdx=(ALPH_IDX[ps[0]]<<6)|ALPH_IDX[ps[1]];
    let x=startIdx%cols,y=Math.floor(startIdx/cols);
    const cells=[[x,y]];
    let stepIdx=0;
    for(let ci=2;ci<ps.length&&stepIdx<total-1;ci++){
      const v=ALPH_IDX[ps[ci]];
      for(let k=2;k>=0&&stepIdx<total-1;k--){
        const d=CODE_STEP[(v>>(k*2))&3];
        x+=d[0];y+=d[1];cells.push([x,y]);stepIdx++;
      }
    }
    let at=0;
    for(const len of lens){
      const seg=cells.slice(at,at+len);at+=len;
      if(len<2)continue;
      const path=orientBit()?seg.slice().reverse():seg;
      const headCell=path[path.length-1],prev=path[path.length-2];
      arrows.push({id:arrows.length,path,
        dir:[headCell[0]-prev[0],headCell[1]-prev[1]]});
    }
  });
  const maskCells=[],seen=new Set();
  for(const a of arrows)for(const c of a.path){
    const k=c[1]*cols+c[0];
    if(!seen.has(k)){seen.add(k);maskCells.push(c);}
  }
  return {cols,rows,arrows,maskCells,area:maskCells.length,
    shape:shapeForLevel(levelNum)};
}
export function levelMetrics(arrows,cols,rows,area){
  const occ=occMap(arrows),byId=new Map(arrows.map(a=>[a.id,a]));
  const blockers=new Map(arrows.map(a=>[a.id,
    blockersWithOcc(a,occ,cols,rows)]));
  const free=arrows.filter(a=>blockers.get(a.id).length===0).length;
  const memo=new Map(),vis=new Set();
  function depth(a){if(memo.has(a.id))return memo.get(a.id);
    if(vis.has(a.id))return 0;vis.add(a.id);
    const bl=blockers.get(a.id);
    const d=bl.length?1+Math.max.apply(null,bl.map(id=>depth(byId.get(id)))):0;
    vis.delete(a.id);memo.set(a.id,d);return d}
  const depths=arrows.map(depth);
  const maxDepth=Math.max.apply(null,depths);
  const meanDepth=depths.reduce((s,d)=>s+d,0)/depths.length;
  const removed=new Set();let choices=[],layer=0;
  while(removed.size<arrows.length){
    const freeNow=arrows.filter(a=>!removed.has(a.id)&&
      blockers.get(a.id).every(id=>removed.has(id)));
    if(!freeNow.length)break;
    choices.push(freeNow.length);
    for(const a of freeNow)removed.add(a.id);
    layer++;
  }
  const avgChoices=choices.length?choices.reduce((s,c)=>s+c,0)/choices.length:0;
  let decoys=0,blocked=0;
  for(const a of arrows){
    if(blockers.get(a.id).length)blocked++;
    const lane=laneCells(a,cols,rows);let run=0,isBlocked=false;
    for(const c of lane){const id=occ.get(key(c[0],c[1]));
      if(id!==undefined&&id!==a.id){isBlocked=true;break}run++}
    if(isBlocked&&run>=2)decoys++;
  }
  const meanLen=arrows.reduce((s,a)=>s+a.path.length,0)/arrows.length;
  const fill=arrows.reduce((s,a)=>s+a.path.length,0)/(area||cols*rows);
  let bends=0;
  for(const a of arrows)for(let i=2;i<a.path.length;i++){
    const d1=[a.path[i-1][0]-a.path[i-2][0],a.path[i-1][1]-a.path[i-2][1]];
    const d2=[a.path[i][0]-a.path[i-1][0],a.path[i][1]-a.path[i-1][1]];
    if(d1[0]!==d2[0]||d1[1]!==d2[1])bends++;
  }
  const meanBends=bends/arrows.length;
  const stubRatio=arrows.filter(a=>a.path.length<=2).length/arrows.length;
  const score=16*fill+0.6*arrows.length+0.5*Math.min(maxDepth,16)
    +0.7*Math.min(meanDepth,7)+9*(1-free/arrows.length)
    +1.5*meanBends+0.8*meanLen;
  return {n:arrows.length,free,maxDepth,
    meanDepth:+meanDepth.toFixed(2),avgChoices:+avgChoices.toFixed(2),decoys,
    meanLen:+meanLen.toFixed(2),fill:+fill.toFixed(3),
    meanBends:+meanBends.toFixed(2),stubRatio:+stubRatio.toFixed(3),
    blockedRatio:+(blocked/arrows.length).toFixed(2),
    score:+score.toFixed(3)};
}

/* cache pristine boards; hand out deep copies so play never mutates them */
export const levelCache=new Map();
export function generateLevel(levelNum){
  if(!levelCache.has(levelNum)){
    const b=decodeLevel(levelNum);
    b.metrics=levelMetrics(b.arrows,b.cols,b.rows,b.area);
    levelCache.set(levelNum,b);
  }
  const b=levelCache.get(levelNum);
  return {cols:b.cols,rows:b.rows,area:b.area,shape:b.shape,
    maskCells:b.maskCells,metrics:b.metrics,
    arrows:b.arrows.map(a=>({id:a.id,dir:a.dir.slice(),
      path:a.path.map(c=>c.slice())}))};
}
