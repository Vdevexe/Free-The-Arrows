/* src/game/renderer.js — split verbatim from the single-file build; see docs/ARCHITECTURE.md */
import { keyboardArrowId } from "./input.js";
import { animToken, animating, blockerMarkId, board, bufferedTapId, fadeIn, hintIds, introOrder, introStart, pressedId } from "../state/game-state.js";
import { COL, reducedMotion } from "../ui/themes.js";
import { baseOx, baseOy, canvas, cellX, cellY, dpr, view, viewH, viewW } from "./session.js";
import { blockerInfo } from "./gameplay.js";

/* ================= rendering ================= */
export function resize(){
  const wrap=document.getElementById("boardWrap");
  viewW=wrap.clientWidth;viewH=wrap.clientHeight;
  if(!board||!viewW||!viewH)return;
  /* square cells, board edge-to-edge across the middle section
     (only arrowhead clearance at the borders) */
  const fit=Math.min((viewW-4)/Math.max(1,board.cols-0.4),
                     (viewH-4)/Math.max(1,board.rows-0.4));
  cellX=cellY=Math.min(58,fit);
  dpr=Math.min(window.devicePixelRatio||1,2);
  canvas.width=viewW*dpr;canvas.height=viewH*dpr;
  canvas.style.width=viewW+"px";canvas.style.height=viewH+"px";
  baseOx=(viewW-(board.cols-1)*cellX)/2;
  baseOy=(viewH-(board.rows-1)*cellY)/2;
  clampPan();
  draw();
}
export const px=c=>[viewW/2+(baseOx+c[0]*cellX-viewW/2)*view.z+view.panX,
             viewH/2+(baseOy+c[1]*cellY-viewH/2)*view.z+view.panY];
export function inverseScreen(x,y){
  return [viewW/2+(x-viewW/2-view.panX)/view.z,
          viewH/2+(y-viewH/2-view.panY)/view.z];
}
/* thin arrows, like the reference game: ~0.11 of a cell, neat small heads */
export function baseStroke(){return Math.max(1.8,Math.min(4.6,cellX*0.12))*view.z}
export function headSize(){return cellX*0.30*view.z}
export function clampPanValues(z,panX,panY){
  if(!board)return [0,0];
  const left=baseOx-cellX*0.7,right=baseOx+(board.cols-1)*cellX+cellX*0.7;
  const top=baseOy-cellY*0.7,bottom=baseOy+(board.rows-1)*cellY+cellY*0.7;
  const cx=viewW/2,cy=viewH/2;
  if((right-left)*z>=viewW){
    const lo=viewW-24-cx-(right-cx)*z,hi=24-cx-(left-cx)*z;
    panX=Math.max(Math.min(lo,hi),Math.min(Math.max(lo,hi),panX));
  }else{
    const lim=(viewW-(right-left)*z)/2*Math.min(1,Math.max(0,z-1)*1.5);
    panX=Math.max(-lim,Math.min(lim,panX));
  }
  if((bottom-top)*z>=viewH){
    const lo=viewH-24-cy-(bottom-cy)*z,hi=24-cy-(top-cy)*z;
    panY=Math.max(Math.min(lo,hi),Math.min(Math.max(lo,hi),panY));
  }else{
    const lim=(viewH-(bottom-top)*z)/2*Math.min(1,Math.max(0,z-1)*1.5);
    panY=Math.max(-lim,Math.min(lim,panY));
  }
  return [panX,panY];
}
export function clampPan(){
  const c=clampPanValues(view.z,view.panX,view.panY);
  view.panX=c[0];view.panY=c[1];
}
export function updateZoomState(){
  document.getElementById("boardWrap").classList.toggle("zoomed",view.z>1.02);
}
export function resetView(){
  view.z=1;view.panX=0;view.panY=0;updateZoomState();
}
/* zoom so the board point under (x,y) stays under (x,y) */
export function setZoomAt(x,y,newZ){
  const b=inverseScreen(x,y);
  view.z=Math.max(1,Math.min(3,newZ));
  view.panX=x-viewW/2-(b[0]-viewW/2)*view.z;
  view.panY=y-viewH/2-(b[1]-viewH/2)*view.z;
  clampPan();updateZoomState();
  if(!animating)draw();
}
export function introFrac(a,now){
  if(reducedMotion)return 1;
  const delay=Math.min((introOrder.get(a.id)||0)*4,260);
  const t=(now-introStart-delay)/190;
  if(t>=1)return 1;if(t<=0)return 0;
  return 1-Math.pow(1-t,2);
}
export function runIntroLoop(){
  if(reducedMotion)return;
  const token=animToken;
  function frame(){
    if(token!==animToken)return;
    if(!animating)draw();
    if(performance.now()-introStart<560)requestAnimationFrame(frame);
    else if(!animating)draw();
  }
  requestAnimationFrame(frame);
}
export function roundedRect(x,y,w,h,r){
  ctx.beginPath();
  if(ctx.roundRect){ctx.roundRect(x,y,w,h,r);return}
  ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);
  ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();
}
export function drawArrowPath(points,color,width,alpha,frac,headMult){
  ctx.save();ctx.globalAlpha=alpha==null?1:alpha;
  ctx.strokeStyle=color;ctx.fillStyle=color;
  ctx.lineWidth=width;ctx.lineCap="round";ctx.lineJoin="round";
  let pts=points;
  if(frac!=null&&frac<1){
    const segs=[];let total=0;
    for(let i=1;i<points.length;i++){
      const l=Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]);
      segs.push(l);total+=l;
    }
    let remain=total*Math.max(0.001,frac);pts=[points[0]];
    for(let i=0;i<segs.length&&remain>0;i++){
      if(remain>=segs[i]){pts.push(points[i+1]);remain-=segs[i]}
      else{
        const t=segs[i]?remain/segs[i]:0;
        pts.push([points[i][0]+(points[i+1][0]-points[i][0])*t,
                  points[i][1]+(points[i+1][1]-points[i][1])*t]);
        remain=0;
      }
    }
    if(pts.length<2)pts=[points[0],points[0]];
  }
  ctx.beginPath();
  pts.forEach((p,i)=>{const q=px(p);i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1])});
  ctx.stroke();
  if(frac!=null&&frac<1){
    /* head pops in as the snake finishes drawing */
    if(frac>0.55&&pts.length>1){
      const hp=px(pts[pts.length-1]),pp=px(pts[pts.length-2]);
      let dx=hp[0]-pp[0],dy=hp[1]-pp[1];const m=Math.hypot(dx,dy)||1;dx/=m;dy/=m;
      const s=headSize()*(headMult||1)*((frac-0.55)/0.45);
      ctx.beginPath();
      ctx.moveTo(hp[0]+dx*s,hp[1]+dy*s);
      ctx.lineTo(hp[0]-dy*s*0.50-dx*s*0.22,hp[1]+dx*s*0.50-dy*s*0.22);
      ctx.lineTo(hp[0]+dy*s*0.50-dx*s*0.22,hp[1]-dx*s*0.50-dy*s*0.22);
      ctx.closePath();ctx.fill();
    }
    ctx.restore();return}
  const head=points[points.length-1],prev=points[points.length-2]||head;
  let dx=head[0]-prev[0],dy=head[1]-prev[1];
  const m=Math.hypot(dx,dy)||1;dx/=m;dy/=m;
  const hp=px(head),s=headSize()*(headMult||1);
  ctx.beginPath();
  ctx.moveTo(hp[0]+dx*s,hp[1]+dy*s);
  ctx.lineTo(hp[0]-dy*s*0.50-dx*s*0.22,hp[1]+dx*s*0.50-dy*s*0.22);
  ctx.lineTo(hp[0]+dy*s*0.50-dx*s*0.22,hp[1]-dx*s*0.50-dy*s*0.22);
  ctx.closePath();ctx.fill();ctx.restore();
}
export function draw(anim){
  if(!board)return;
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.clearRect(0,0,canvas.width,canvas.height);
  const now=performance.now();
  /* shape boards: a soft tinted silhouette behind the arrows so the
     object (apple, tiger...) reads at a glance */
  if(board.shape){
    /* soft silhouette tint so the object (apple, tiger...) reads, and
       is revealed as arrows clear */
    ctx.fillStyle=COL.shapeTint;
    const cs=cellX*view.z;
    ctx.beginPath();
    for(const c of board.maskCells){
      const d=px(c);
      if(d[0]<-cs||d[1]<-cs||d[0]>viewW+cs||d[1]>viewH+cs)continue;
      ctx.rect(d[0]-cs/2,d[1]-cs/2,cs,cs);
    }
    ctx.fill();
  }
  /* hint lane: a soft halo along the hinted arrow's exit lane
     (no text, no chips). Only Hint shows a path — tapping an
     arrow releases it, it never just previews the lane. */
  const previewId=hintIds.size===1?[...hintIds][0]:null;
  if(previewId!=null&&!anim){
    const held=board.arrows.find(a=>a.id===previewId);
    if(held){
      const info=blockerInfo(held);
      const head=held.path[held.path.length-1];
      let end;
      if(info)end=info.cell;
      else{
        let x=head[0],y=head[1];
        while(x+held.dir[0]>=0&&y+held.dir[1]>=0&&
              x+held.dir[0]<board.cols&&y+held.dir[1]<board.rows){
          x+=held.dir[0];y+=held.dir[1];
        }
        end=[x+held.dir[0]*0.55,y+held.dir[1]*0.55];
      }
      const p0=px([head[0]+held.dir[0]*0.35,head[1]+held.dir[1]*0.35]),p1=px(end);
      ctx.save();
      ctx.globalAlpha=info?0.20:0.16;
      ctx.strokeStyle=info?COL.amber:COL.blue;
      ctx.lineWidth=cellX*0.46*view.z;ctx.lineCap="round";
      ctx.beginPath();ctx.moveTo(p0[0],p0[1]);ctx.lineTo(p1[0],p1[1]);
      ctx.stroke();ctx.restore();
    }
  }
  const animIds=anim?new Set(anim.items.map(i=>i.arrow.id)):new Set();
  const baseW=baseStroke();
  for(const a of board.arrows){
    if(animIds.has(a.id))continue;
    let color=COL.ink,w=baseW,headMult=1;
    if(blockerMarkId===a.id){color=COL.amber;w=baseW*1.3}
    if(hintIds.has(a.id)){color=COL.blue;
      w=baseW*(reducedMotion?1.3:1.3+0.22*Math.sin(now/170));
      headMult=reducedMotion?1.08:1.08+0.07*Math.sin(now/170)}
    if(bufferedTapId===a.id){color=COL.blue;w=baseW*1.25}
    if(keyboardArrowId===a.id){
      const [x,y]=px(a.path.at(-1));
      ctx.save();ctx.strokeStyle=COL.blue;ctx.lineWidth=2;ctx.beginPath();
      ctx.arc(x,y,cellX*view.z*0.48,0,2*Math.PI);ctx.stroke();ctx.restore();
    }
    if(pressedId===a.id){color=COL.blue;w=baseW*1.45;headMult=1.12}
    let alpha=1;
    if(fadeIn&&fadeIn.ids.has(a.id))
      alpha=reducedMotion?1:Math.min(1,(now-fadeIn.start)/220);
    drawArrowPath(a.path,color,w,alpha,introFrac(a,now),headMult);
  }
  if(anim)for(const item of anim.items){
    if(item.trail)for(const d of item.trail){
      const p=px(d.point);
      ctx.save();ctx.globalAlpha=d.alpha;ctx.fillStyle=COL.blue;
      ctx.beginPath();ctx.arc(p[0],p[1],d.r*cellX*view.z,0,7);ctx.fill();ctx.restore();
    }
    drawArrowPath(item.points,item.color||COL.blue,
      baseW*(item.widthMult||1),item.alpha==null?1:item.alpha,1,item.headMult);
  }
  if(anim&&anim.impact&&anim.impact.scale>0){
    const p=px(anim.impact.cell),sc=anim.impact.scale;
    ctx.save();
    ctx.globalAlpha=Math.max(0,0.55*(1-sc));
    ctx.strokeStyle=COL.red;ctx.lineWidth=3*Math.min(view.z,1.8);
    ctx.beginPath();ctx.arc(p[0],p[1],cellX*(0.16+0.32*sc)*view.z,0,7);ctx.stroke();
    ctx.restore();
  }
}
