# Sound

Sound is half of the film. `films/<film>/score.py` places notes and hits on a timeline; `engine/sound.py` holds the instruments, reverb and mastering. Everything is generated, so the brand owns it.

## Rules that came from real feedback

Viewers who loved the picture called the music "really off-putting" when it broke any of these:

1. **One tempo, first note to last.** No accelerating drum rolls, no arpeggio that doubles its speed. To raise energy, add layers, open the filter, or play the same rhythm louder.
2. **What has started does not drop out.** If the music has a beat, keep a softer pulse walking underneath after a big moment. (Music without drums is fine. Then something else carries the time, and it carries it to the end.) The one exception is the final hold: after the last hit the pulse stops and the chord rings out. A few seconds without it feels like the file broke.
3. **No cut to silence before a hit.** It reads as a glitch, not as drama. Lower the build-up slightly instead, so the hit has room.
4. **Every hit is on the grid.** Put every rhythmic sound through `on(t)` (nearest beat) or `on(t, 4)` (nearest sixteenth). The picture's moments are beats already, because `time.mjs` says so.
5. **Sound effects belong to the music.** Tune them to the key and place them on the grid. Whooshes that follow camera speed exactly make the whole track lurch, so smooth them.

## Building a score

**Choose a sound world for this brand first.** Two brands should not share an orchestra. Pick one family, or cross two, and leave the rest out. The families are starting points; do not take the first one that matches the trade (every bakery does not need a marimba). Ask what *this* film sounds like: flour, a timer, a door, an oven fan:

| Family | Instruments | Feels like | Often |
|---|---|---|---|
| Kitchen table | `marimba`, `upright`, `shaker`, `snap`, `wood` | warm, quick, human | 100, major or mixolydian |
| Late at night | `felt`, `strings`, room tone, no drums | tender, honest | 60 to 75, any minor, `PULSE = false` |
| Parade | `tom`, `clap`, `wood`, `brass` | bold, physical, sport | 100 or 150 |
| Machine | `synth`, `kick`, `noise` clicks | exact, modern, fast | 120 to 150, dorian or phrygian |
| Chapel | `organ`, `choir`, `bell` | old, calm, important | 60, lydian |
| Toy box | `marimba` high, `bell`, `wood`, `synth(wave='square')` | playful, small | 120 to 150, pentatonic |
| Cinema | `slam`, `brass`, `pad`, `kick`, `harp` | huge, serious. The example films live here, so go elsewhere unless the brand insists | 120, minor to major |

Then:

- **Key and mode.** `note(root, 'lydian', k)` gives the k-th note of a scale, so nothing is out of tune. Major is open, mixolydian relaxed, dorian cool, lydian wondering, minor serious, pentatonic innocent. D minor belongs to the examples.
- **Layers.** Start with one sound. Add one every bar or two and let each stay once it has entered, up to the arrival.
- **One musical idea tied to the picture.** Each part that lands plays its own note; together they are the closing chord. A crack is a wood tick. The melody rises when the thing rises.
- **Space.** `master(room=, size=, bright=, drive=)`: a dry kitchen (.12, .5), a cathedral (.8, 1.8). `drive=1` keeps soft music soft; 2.4 is dense and loud.

## The closing sound

The last sound is what people remember, so write one for this brand. It is short, it works alone (the ident, a podcast, a button press), and it lands exactly on the arrival.

- **One arrival**: one round low sound, and one clear bright one that belongs to the brand's instruments.
- **Two hits**, a beat apart: short, low and dry when the logo locks; lower, wider and longer when the world changes.
- **Three or more notes** for a name with more syllables. Say the name aloud and write down its rhythm: "A... R" is two hits, "Ko-da-ma" is three quick notes.
- Or no hit at all: a melody that comes home, a chord that opens. Leave `HITS` empty and check the timing by eye.

The examples each define their own `signature()`. Do not reuse them.

## Voices

`choir` and short filtered `synth` notes can hum the rhythm of a name, which suits playful brands. They will not pass for a person speaking. If the name should be spoken, ask for a recording. Synthetic voices are the riskiest sound here, so name them when you ask the person to listen.

## Instruments

All take MIDI note numbers (62 = D above middle C) and seconds, and return sound for `put(sound, time, gain, pan, reverb)`:

Warm and small: `marimba(note, length)`, `felt(note, length, brightness)` (soft piano), `upright(note, length)` (double bass), `strings(notes, length, attack, release, brightness)`, `choir(notes, length, attack, release, 'a'|'o'|'u')`, `organ(notes, length)`, `wood(hz)`, `tom(note, length)`, `shaker()`, `snap()`, `brush()`, `synth(note, length, cutoff, resonance, 'saw'|'square')`.

Big and cinematic:

`kick(gain)`, `clap()`, `bass(note, length)`, `slam(low_note, length)`, `boom()`, `harp(note, length, brightness)`, `bell(note, length)`, `pad(notes, length, attack, release, brightness)`, `brass(notes, length, attack, release, brightness)`, `sweep(length, from_hz, to_hz)`, `noise(length)`, `drone(length, note)`, and the filters `lp`, `hp`, `bp`, `env`.

Typical gains: marimba, felt and upright 0.3-0.6, strings and choir 0.4-0.8, wood, shaker and snap 0.1-0.35, tom 0.5-1.0, kick 0.6-0.95, bass 0.3-0.5, harp 0.2-0.35, pad 0.4-0.8, brass 0.4-1.0, slam 0.6-1.6, sweeps below 0.5.

## Judging it without ears

You cannot hear the result, so measure and be open about that. `check` reports gaps in the beat, holes, hit timing and loudness. Also look at the "level each second" line: it should rise gently, peak at the signature, then fall away. A louder build-up than the hit is the usual mistake. Then ask a person to play it loud, on speakers or headphones rather than a phone.
