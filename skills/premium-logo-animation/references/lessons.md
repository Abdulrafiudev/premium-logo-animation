# Lessons from making these films

They come from big, cinematic films, but the principles hold in any style.

Each of these cost a re-render or a disappointed client.

## Picture

- **"Everything was great except that bunch of colours when the background changes."** Coloured rings and bands at a transition look like a preset. Let the background change for a reason inside the scene, in one plain colour.
- **More ambitious means a bigger idea, not more objects.** The leap from version 1 to 2 was "the logo is a city", not extra particles. When the city was too busy, removing windows and lights made it look larger.
- **Contact sheets every 0.1 s inside fast shots.** Stills once a second missed a camera flying straight through a splash, a glitch that lasted six frames and that everyone felt.
- **Check the first and last frame of every shot.** Things pop in at cuts: ripples that start at full strength, lights that switch on. Grow them in over at least half a second.
- **Leave room.** Letters cropped by the frame edge during a move look like a mistake. Pull back further than seems necessary. A close-up someone asked for is different: crop boldly, so that it is clearly meant.
- **Reflections make or break black objects.** A black ball with nothing to reflect is a hole. Give it tall strip lights and a floor.
- **Let the idea finish.** Each splash needed a full beat to be seen. Faster cutting made the film feel smaller.

## Sound

- **Never time the music to a finished picture.** See sound.md; this was the single most criticised thing.
- **Fix, do not replace.** The sound had three rough spots. Replacing the whole track lost what people loved about it. Find the exact seconds, repair them, and prove the rest is unchanged.
- **Leave headroom.** The AAC encoder adds up to 1 dB to peaks. The mastering step already limits for that.

## Working

- **Reusing old pieces of a render is the easiest way to ship a glitch.** The toolkit tracks what each second was made from. Use `--keep` only when you are sure, and read what `check` says after.
- **Check the finished file, not the source.** Join errors, colour shifts and clipped audio only exist in the final mp4.
- **A pass is not a verdict.** Checks find faults. Whether it is *good* takes looking, and a person listening.
- **Name files so people know what they are**: "Brand - Light.mp4", "Brand - Light (6 seconds).mp4". Keep older versions until the new one is approved.
- **Say what you did not verify.** Especially sound.

## Before delivering

If the person described the film themselves, the first point is: every request on the list in `idea.md` is in the film, or was talked about. Points 2 and 3 below are then theirs to decide, not yours.

- [ ] The idea fits in one sentence, and a stranger would get it
- [ ] A competitor's logo would ruin the film
- [ ] It does not share its material, light and ending with any film in `assets/examples`, nor with the last film you made
- [ ] The instruments were chosen for this brand
- [ ] First second makes you want the second one; no slow fade on nothing
- [ ] Every cut and landing on a beat; no two similar shots in a row
- [ ] Any frame could be a poster
- [ ] Final logo exact, still, and held for 2.5 seconds or more (2 if their length leaves no more)
- [ ] `check` passes, or each remaining line is explained
- [ ] The short cut works on its own, from its first frame
- [ ] The person knows where the files are, and is asked to listen
