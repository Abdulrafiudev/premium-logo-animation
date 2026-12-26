---
name: premium-logo-animation
description: Turn any logo (SVG or PNG) into a premium, cinematic logo film with original sound, at the level of a Nike, Adidas or Netflix ident. Covers the whole process (creative concept, beat map, path-traced 3D picture, composed music and sound signature, short cut, quality checks). Every logo gets its own original idea, look and sound, in 3D or flat graphics, built with an included render toolkit. Use this whenever someone wants their logo animated, a logo reveal, logo sting, brand ident, animated logo intro or outro, channel intro, sonic logo, or "motion design for my logo", even if they only say "make my logo move" or "I need an intro for my videos". Also use it when they describe the animation they want in detail, because it can build their own idea too. Not for designing a new logo, for UI micro-animations, or for editing existing footage.
---

# Premium logo animation

You are making a short film whose only subject is a logo. The difference between a template intro and something a global brand would run is not more effects. It is **one idea, taken all the way**, told with a few well-made things, cut to a beat, and ending on the untouched logo with a sound people remember.

**Whose idea is it?** If the person described the film they want, build that film; see "When they bring the idea" in stage 2. If they left it open, the idea is yours to find.

**The film must be new.** Each brand gets its own idea, world, movement, sound and ending. The films in `assets/examples` show the standard, not the style; a film that looks like one of them is a failure, however polished, because the next person will get the same one.

This skill gives you the process and a toolkit. The toolkit measures any logo and renders path-traced 3D or flat graphic films with original sound on an ordinary computer with a graphics card. No stock footage, no licensed music, no AI video that bends the logo out of shape.

## The process

Work through these in order. Each stage is cheap compared to the next, so mistakes should be caught early. Share something to look at after stages 2, 4 and 6; people react to pictures, not descriptions.

If someone asks for **a quick draft first**, do stages 1 to 5 in their small form: still three ideas (unless they brought their own), but settled in a minute; one film of 7 to 11 seconds with one or two shots; two or three rounds of stills; `draft`; `check --draft`. Send both cuts, say it is half size and rough, and ask for a plain yes or no before the long render. A quick film may be simple. It may not be borrowed.

### 1. Set up and measure the logo

```bash
cp -R <this skill>/assets/template my-logo-film && cd my-logo-film && npm install
node film.mjs doctor          # says exactly what is missing and how to get it
```

Python needs numpy and scipy (`doctor` prints the command). Put the logo in `logo/`, set `name` and `logo` in `film.config.json`, then:

```bash
node film.mjs new <film> --from=solid     # an empty stage. solid: 3D. flat: graphics. You can change your mind later
node film.mjs logo <film>
```

**Open `build/<film>/logo-check.png` and `plate.png` and look at them.** The mark must be black, its container (if any) grey, and the plate must be the logo exactly as the brand draws it. Everything later is built on this. If it is wrong, see "Settings" below. The command also prints the centre and size of each separate part, in the units used everywhere else. Prefer the original SVG; ask for it if you were given a small PNG. Read the notes the command prints.

Ask only what you cannot find out: where the film will be used, and whether there are brand colours or a mood to respect. Then get going.

### 2. Find the idea

**When they bring the idea.** People may describe anything from a mood ("slow, warm, gold") to every shot. Their words are the brief, and they win over your taste and over the advice in this skill:

- List every request in the prompt (scenes, order, colours, materials, camera, music, length, ending) in `idea.md`, under "What they asked for". That list is what you check the film against.
- Do not write three ideas of your own, and do not swap theirs for a "better" one. A sweep of light or polished metal is right if they asked for it. Your job is to make their idea look expensive: the light, the materials, the timing, one clear focus in each shot, sound that lands on the picture.
- Decide only what they left open, using the table in concept.md, so that it serves what they described. If they gave a mood but no story, find three ideas inside that mood.
- If something cannot be built well with this toolkit (real people, faces, recognisable places, filmed footage), or two requests pull against each other, say so before drawing, with the nearest version that would work. Never drop a request quietly.
- Before the draft and again before the finished film, go through the list. When you hand over, say in a line what you added and anything that came out differently.

The film still ends on their exact logo unless they say otherwise.

**When they leave it to you.** Read [references/concept.md](references/concept.md) before writing any code, and do what it says: read the brand, write **three ideas that really differ**, apply the swap test, choose one, and decide the look row by row. Fill in `films/<film>/idea.md` as you go. It is what you hand over, and what keeps the film honest later.

**If they asked to approve the idea first, or you are about to spend hours, stop here.** Send the concept in the format at the end of concept.md with your open questions, and wait. Nothing needs to be drawn yet.

Otherwise tell the person the idea in two sentences and go on. Only if someone asks for one of the example films by name, use it: `node film.mjs new <film> --from=<this skill>/assets/examples/ink` (or `light`, `forged`, `compass`), and tell them others may have the same one.

**What you build with.** The empty stage has three files: `time.mjs` (when), `picture.js` (what), `score.py` (sound). `engine/kit.js` does the hard part: you describe shapes, materials and where the light comes from in a few lines, and it renders them with real light. [references/engine.md](references/engine.md) has the functions, and four small worlds that share nothing, to show the range. If an idea needs something the kit lacks, write your own shader; the examples show how.

### 3. Map the beat

Choose a tempo, and write every moment as a **whole number of beats** in `time.mjs`. Picture and sound both read that file. Do this before drawing, because the most common failure in this kind of work is music bent to fit a finished picture: it speeds up, stalls, and feels wrong to people who cannot say why. Move the picture to the beat, never the beat to the picture.

Tempos that land on whole frames at 60 a second: 100 bpm (0.6 s a beat), 120 bpm (0.5 s), 150 bpm (0.4 s). 75 bpm (0.8 s), 60 bpm (1 s). Let the temperament choose: slow is heavy or tender, 100 walks, 120 marches, 150 runs. Do not take 120 out of habit. If the person gave a length, that is the length; the toolkit has no limit, but a film twice as long takes twice as long to render, so say so. Otherwise: an app opening is 2 to 4 seconds, an intro 5 to 8, a film 10 to 16: long enough for an idea, short enough to be watched twice. Give a shot 2 beats at the very least and 4 to 8 when something happens in it. Beat 0 is not at 0.0 s but at `BAR0`, after a short breath of room tone, so a moment is `BAR0 + n * BEAT`.

Every film needs an opening with one thing to look at, a middle where the idea becomes clear, an **arrival** where picture and sound land together, and at least 2.5 seconds of stillness on the exact logo, counted from the moment the change is complete (2 is enough if the length they asked for leaves no more). How it arrives is part of the idea: one soft landing, a single hit, two hits a beat apart (logo locks, then the world changes), three for a three-syllable name. List the shared moments in `HITS`.

### 4. Draw stills, then a rough draft

```bash
node film.mjs stills <film> 0.5,1.8,3,4.6,6,7.5,8 --draft      # seconds. Makes one contact sheet
node film.mjs draft <film>                                     # whole film and its short cut, half size, with fresh sound
node film.mjs check <film> --draft
```

**First look at one still and decide the world**: light, material, colour. Draw it three ways before animating anything; if they described the look, try three strengths of what they described, not three other looks. Then look at every sheet as a demanding art director would, and fix what is weak before going on: Is it obvious where to look? Is the material believable? Is anything empty, cropped, or cluttered? Would a single frame work as a poster? Take several stills inside every shot, including its first and last moment. Cameras fly through objects between the frames you checked.

Send the draft to the person now. Changing a camera costs seconds here and an hour later.

### 5. Compose the sound

Read [references/sound.md](references/sound.md). `score.py` builds the music from an orchestra made in code, so there is nothing to license. Choose the instruments for this brand, not the ones from an example, and write its own closing sound. `node film.mjs sound <film>` rebuilds it in seconds.

### 6. Render, finish, check

```bash
node film.mjs render <film>      # full quality, in one-second pieces. Safe to stop and restart
node film.mjs finish <film>      # joins picture and sound, and cuts the short ident
node film.mjs check <film>       # joins, unplanned jumps, exact logo, holes in the sound, hits, loudness
```

A full render takes minutes to over an hour depending on the graphics card: run it in the background, one at a time and with nothing else using the card, and tell the person roughly how long, from the estimate it prints. After changing a film, only run `render` again; pieces made from older code are redone automatically. `--keep=0-8` reuses seconds you know are unchanged.

**Before the full render**, draw one moment from every shot at full quality (`stills <film> 1,4,7` without `--draft`). It prints how long the film will take. Over an hour is a fault in the scene: fix it first (Speed in `references/engine.md`), and tell the person the time you expect. Look again when the first seconds are done, because the same film can take three times as long while other programs are drawing on the screen: if the new time is much longer, say so then, and offer a smaller size (1280 x 720) rather than letting them wait without knowing.

`check` also names every line of the empty stage you have not replaced. It must pass, or you must be able to explain each line that does not. When it reports an unplanned jump, look at the frames on both sides. Then watch the film in stills once more at full quality.

### 7. Deliver

Send the full film **and** the short cut (it goes in front of other videos, so it is often the more useful one). Say what happens in it in two or three sentences, where the files are, and what you could not verify. **You can measure sound but not hear it**, so say so and ask them to listen.

When feedback comes, change what was named and keep everything else. "The music feels off in places" means repair those places, not write new music. Keep the previous version until they have chosen.

## Settings (`film.config.json`)

- `logo`: SVG or large PNG. `films.<name>` can override any setting for one film, for example a white logo for one film and a black one for another.
- `container`: `"auto"`, or `"container"` (the logo has a tile or badge), `"none"` (bare mark), `"background"` (the file has a plain background that is not part of the logo).
- `mark`: the mark's colour, such as `"#ffffff"`. Needed when the tile is a gradient or a photo.
- `end`: the final background, or `"auto"`, which only picks black or white by contrast. **Choose it for the brand**: a toddler app does not end on black. Use the colour the logo normally sits on, or a quiet tint from the film.
- `size`: how large the logo ends up. 0.6 is the default for a tile. `width`, `height`: for vertical or square films, such as 1080 and 1920. Look at stills of every shot in the new shape.
- `key`: moves the music up or down in semitones. `samples`: 18 by default; more is cleaner and slower. Your own settings can be added and read from `CFG`. The examples have a few: `palette` (six colours for `light` and `ink`), `route` (points for the ride in `light`), `metal` (a colour in `forged`).

## What separates premium from template

Read [references/lessons.md](references/lessons.md) before your first draft and again before delivering. The ones that matter most:

- **The logo is never redrawn, bent or guessed.** It may be made of paper, glass or light on the way, but the film ends on the original file, pixel for pixel, standing still.
- **It could only be this brand.** Put a competitor's logo in. If the film still works, go back to stage 2. (Not for an idea the person brought: keep it, and let the shape, colours and sound of this logo make it theirs.)
- **One idea.** If you cannot say it in a sentence, viewers cannot feel it. Extra effects dilute it.
- **The ending comes out of the scene.** A seal is pressed, the sun moves on, the last piece settles. Generic flashes, rainbow rings, lens flares and particle bursts are what make work look like a template.
- **Every move has a reason, and lands on a beat.** A camera that only drifts looks like a screensaver. Cut hard, or make one deliberate move.
- **One tempo, and no unexplained silence.** The music never speeds up, stalls or cuts out. Build by adding layers.
- **Stillness at the end.** Confidence is letting the logo sit there.

## Good manners

Only animate logos the person has the right to use; if they ask for another company's mark to pass something off as official, decline. The logo stays on this computer: nothing in the toolkit uploads anything. Ask before publishing a film anywhere.
