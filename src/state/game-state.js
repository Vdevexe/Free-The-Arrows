/* src/state/game-state.js — split verbatim from the single-file build; see docs/ARCHITECTURE.md */

/* ================= state ================= */
export let level=1,board=null,hearts=3,mistakes=0,hintsUsed=0,endMode=null;
export let dailyMode=false,dailyKey=null;
export let removedStack=[],animating=false,animKind=null;
export let hintIds=new Set(),hintSignature=null,blockerMarkId=null,pressedId=null;
export let holdPreviewId=null,bumpForgiven=false;
export let bufferedTapId=null,animToken=0;
export let escapeLadder=0,lastEscapeAt=0;
export let introStart=0,introOrder=new Map(),fadeIn=null;
export let celebrateTimers=[],celebrateFinish=null;
export let pendingUnlock=null; /* {completed,unlocked} awaiting its grid animation */
