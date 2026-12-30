/* src/game/animation.js — split verbatim from the single-file build; see docs/ARCHITECTURE.md */
import { laneCells } from "./solver.js";
import { animKind, animToken, animating, blockerMarkId, board } from "../state/game-state.js";
import { COL, reducedMotion } from "../ui/themes.js";
import { updateHud } from "./session.js";
import { draw } from "./renderer.js";

/* ================= animation ================= */
export function trackGeom(arrow){
  const pts=arrow.path.map(p=>[p[0],p[1]]);
  const head=pts[pts.length-1];
  const ext=[head[0]+arrow.dir[0]*(board.cols+board.rows+4),
             head[1]+arrow.dir[1]*(board.cols+board.rows+4)];
  const track=pts.concat([ext]),segs=[];
  for(let i=1;i<track.length;i++)
    segs.push(Math.hypot(track[i][0]-track[i-1][0],track[i][1]-track[i-1][1]));
  const pathLen=segs.slice(0,-1).reduce((s,l)=>s+l,0);
  function pointAt(d){
    let acc=0;
    for(let i=0;i<segs.length;i++){
      if(d<=acc+segs[i]||i===segs.length-1){
        const t=segs[i]?(d-acc)/segs[i]:0;
        return [track[i][0]+(track[i+1][0]-track[i][0])*t,
                track[i][1]+(track[i+1][1]-track[i][1])*t];
      }
      acc+=segs[i];
    }
    return track[track.length-1];
  }
  return {pathLen,pointAt};
}
export function trackPoints(arrow,dist){
  const g=trackGeom(arrow),out=[];
  const steps=Math.max(2,Math.round(g.pathLen*4));
  for(let i=0;i<=steps;i++)out.push(g.pointAt(dist+g.pathLen*i/steps));
  return out;
}
/* distance-scaled escape: 340-640ms, easeOutCubic-family so motion starts
   the instant the tap lands; fade only in the last quarter of travel */
export function animateEscape(arrows,done){
  animating=true;animKind="escape";updateHud();
  const token=animToken;
  const travels=arrows.map(a=>
    (a.path.length-1)+laneCells(a,board.cols,board.rows).length+1.6);
  const maxTravel=Math.max.apply(null,travels);
  const slide=reducedMotion?180:Math.max(340,Math.min(640,300+38*maxTravel));
  const antic=reducedMotion?0:70,total=antic+slide;
  const geoms=arrows.map(trackGeom);
  const start=performance.now();
  function frame(now){
    if(token!==animToken)return;
    const elapsed=now-start;
    let items;
    if(elapsed<antic){
      const u=elapsed/antic,off=0.07*u*u; /* lean into the lane */
      items=arrows.map(a=>({arrow:a,
        points:a.path.map(p=>[p[0]+a.dir[0]*off,p[1]+a.dir[1]*off]),
        widthMult:1+0.08*u,headMult:1+0.06*u}));
    }else{
      const t=Math.min(1,(elapsed-antic)/slide);
      const ease=reducedMotion?t:1-Math.pow(1-t,2.2);
      const alpha=t<0.75?1:1-(t-0.75)/0.25;
      items=arrows.map((a,i)=>{
        const dist=reducedMotion?ease*0.5:0.07+ease*(travels[i]-0.07);
        const trail=[];
        if(!reducedMotion)for(let k=1;k<=8;k++){
          const d=dist-k*0.42;
          if(d<=0.05)break;
          trail.push({point:geoms[i].pointAt(d),
            alpha:(1-k/9)*0.34*alpha,r:0.075-k*0.006});
        }
        return {arrow:a,points:trackPoints(a,dist),trail,
          alpha:reducedMotion?1-t:alpha,widthMult:1.05-0.05*t,
          headMult:1+0.14*Math.sin(Math.min(1,t)*Math.PI)};
      });
    }
    draw({items});
    if(elapsed<total)requestAnimationFrame(frame);
    else{animating=false;animKind=null;done()}
  }
  requestAnimationFrame(frame);
}
/* collide: the arrow slides into the blocker, impact ring + blocker jolt,
   holds a beat, then springs home. The blocker flashes amber and stays
   marked until the next escape. */
export function easeOutBack(u){
  const c1=1.70158,c3=c1+1;
  return 1+c3*Math.pow(u-1,3)+c1*Math.pow(u-1,2);
}
export function animateBump(member,blocker,gap,done,blockerCell){
  animating=true;animKind="bump";blockerMarkId=blocker.id;updateHud();
  const token=animToken;
  const dist=Math.max(0.24,Math.min(0.65,(gap-0.3)*0.85));
  const dur=reducedMotion?220:480;
  const start=performance.now();
  function offsetAt(t){
    if(reducedMotion)return 0;
    if(t<0.3){const u=t/0.3;return dist*(1-(1-u)*(1-u))}
    if(t<0.44)return dist;
    return dist*(1-easeOutBack((t-0.44)/0.56)); /* spring home, slight overshoot */
  }
  function frame(now){
    if(token!==animToken)return;
    const t=Math.min(1,(now-start)/dur),off=offsetAt(t);
    const items=[{arrow:member,
      points:member.path.map(p=>[p[0]+member.dir[0]*off,p[1]+member.dir[1]*off]),
      color:t<0.44?COL.red:COL.ink}];
    /* blocker jolts from the hit, then settles */
    const shake=(!reducedMotion&&t>0.3)?
      0.07*Math.exp(-(t-0.3)*6)*Math.cos((t-0.3)*42):0;
    items.push({arrow:blocker,
      points:blocker.path.map(p=>[p[0]+member.dir[0]*shake,
                                   p[1]+member.dir[1]*shake]),
      color:COL.amber,widthMult:1.6-0.6*t});
    const impactScale=reducedMotion?0:
      t<0.3?0:Math.min(1,(t-0.3)/0.45);
    draw({items,impact:blockerCell?{cell:blockerCell,scale:impactScale}:null});
    if(t<1)requestAnimationFrame(frame);
    else{animating=false;animKind=null;draw();done()}
  }
  requestAnimationFrame(frame);
}
