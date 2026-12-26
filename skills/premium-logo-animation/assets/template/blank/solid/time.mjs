// WHEN. The single source of truth for timing: picture and sound both read this file, so they cannot drift apart.
// This is an empty stage, not a style. Replace every line marked PLACEHOLDER; "check" reports the ones that are left.
import { LOGO, FPS, cl, mix, at, sm } from "../../engine/data.mjs";
import { look, home } from "../../engine/view.mjs";
export const IDEA = "PLACEHOLDER: the idea in one sentence, true of this brand and no other";
export const TITLE = "Untitled", LEN = 6, TOTAL = LEN * FPS;                    // PLACEHOLDER

// One tempo for the whole film. .4 (150 a minute), .5 (120), .6 (100), .75 (80) and 1 (60) land on whole frames.
export const BEAT = .6, BAR0 = .4; const beat = (n) => BAR0 + n * BEAT;        // PLACEHOLDER: the tempo that suits this brand

// The moments, as whole numbers of beats.
export const ARRIVE = beat(4);                                                 // the frame becomes the exact logo
export const CUTS = [];                                                        // hard cuts, if the film has any

export const camera = (t) => look([0, 0, home()], [0, 0, 0]);                  // PLACEHOLDER: the final framing. All cameras end here

// For the command line: planned jumps, the hits that sound and picture share (one, two, three or none), and the short cut.
// PULSE: false if the music has no steady low beat on purpose.
export const PLANNED = [...CUTS, ARRIVE], HITS = [ARRIVE], IDENT = [0, LEN], PULSE = true;
export const cues = () => ({ len: LEN, bt: BEAT, bar0: BAR0, cuts: CUTS, arrive: ARRIVE });
