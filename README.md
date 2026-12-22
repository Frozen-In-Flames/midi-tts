# midi-tts

**Published December 21, 2026 — publish word given by Aries.**

MIDI TTS is a prototype that takes fine-tuned text-to-speech output and pitch-shifts it to MIDI notes, so spoken/sung text can be placed on a musical grid.

## What's here

- `midi_tts.py` — prototype script
- `midi-tts-demo.wav` — demo audio rendered from the prototype
- `index.html` plus `src/schedule.js` and `src/player.js` — browser demo with one shared playback/WAV schedule
- `tests/schedule.test.mjs` — regression tests for tempo scaling, monophonic syllable assignment, overlap prevention, pitch folding, and identical playback/WAV scheduling
- This README — design notes, corrective-chain design, and honest status labels

Related voice work: [aries-voice-tts](https://github.com/Frozen-In-Flames/aries-voice-tts)

## Honest status labels

- **Prototype, not a finished instrument.** This is a first working path from fine-tuned TTS to MIDI-targeted pitch.
- **Formants shift in this prototype.** Pitch-shifting moves formants with pitch, so vowel color and perceived vocal-tract size change as notes move away from the source pitch. This is not formant-preserving synthesis.
- **Formant-preserving PSOLA is the next build.** The planned next step is a PSOLA-based (pitch-synchronous overlap-add) path intended to move pitch while preserving formant structure.
- No claim is made here that the corrective chain below is already fully implemented in the prototype script; it is the design for compensating the artifacts the prototype exposes.

## How it works (prototype)

1. Generate speech with the fine-tuned TTS voice.
2. Choose target MIDI note(s) for the phrase.
3. Pitch-shift the TTS audio toward each target note (semitone distance = target MIDI note − source pitch in MIDI terms).
4. Render the result as audio (`midi-tts-demo.wav` is an example render).

## Corrective chain design

The farther the target note is from the source pitch, the stronger the artifacts — shifted formants, thinning or thickening of the voice, harshness, and level instability. The corrective chain is therefore **mapped to pitch distance**: every stage's amount scales with the absolute semitone distance from the source, rather than using one fixed setting for all notes.

Let `d` = absolute pitch distance in semitones. A suggested mapping shape is a soft ramp: near `d = 0` corrections approach bypass; amounts rise through the first octave and saturate beyond it so extreme shifts do not over-correct into new artifacts.

### 1. Formant inverse

Counter-shift the spectral envelope opposite to the pitch move. When pitch is shifted up, formants have moved up with it; the inverse stage pulls the envelope back down toward the source vowel positions (and vice versa for downward shifts). Amount scales with `d`, capped so the correction never exceeds the original formant displacement.

### 2. Tilt EQ

Pitch-shifting tilts perceived brightness: upward shifts tend to sound thinner/brighter, downward shifts darker/heavier. A tilt EQ (gentle low/high shelf seesaw around a mid pivot) compensates in the opposite direction, with slope in dB per octave proportional to signed pitch distance.

### 3. Saturation

Mild harmonic saturation restores body and presence lost to shifting, especially on larger moves. Drive increases with `d` but stays low near the source pitch to avoid coloring unshifted or near-unshifted notes. Saturation also helps the voice sit as an instrument rather than exposed shifted speech.

### 4. Compression

Level and transient consistency degrade as shift distance grows. Compression ratio/threshold mapping tightens with `d`: gentle or bypassed near the source, firmer control on far notes, with makeup gain matched so corrected notes do not jump in loudness across a melody.

### Mapping summary

| Stage | Near source (small d) | Far from source (large d) |
| --- | --- | --- |
| Formant inverse | ~bypass | Strong counter-shift, capped at original displacement |
| Tilt EQ | Flat | Opposite tilt proportional to signed distance |
| Saturation | Minimal | More drive for body/presence |
| Compression | Gentle / bypass | Firmer ratio, lower threshold, matched makeup gain |

## Next build

- Formant-preserving PSOLA pitch path, replacing naive shifting as the primary engine
- Implement and tune the corrective chain above against listening tests across pitch distances
- Note-by-note rendering with per-note correction amounts derived from each note's distance

## License / ownership note

Published by Frozen-In-Flames (Aries). See the repository for any license file added by the owner; no license is asserted by this README alone.

## Live demo

**Try it: https://frozen-in-flames.github.io/midi-tts/**

Both prompts are in the demo:

1. **Genre prompt** — prompt for a MIDI genre (e.g. "dark trap, 140 BPM, D harmonic minor") and the demo generates MIDI, connected to the Text To MIDI space/repo [Frozen-In-Flames/text-to-midi](https://github.com/Frozen-In-Flames/text-to-midi), where a genre prompt makes MIDI and that MIDI drives the voice.
2. **Text prompt** — prompt the text to speak; the Aries voice sings/raps it, syllable by syllable on the MIDI notes.

Optional MIDI upload overrides the genre prompt and controls pitch and cadence. The corrective chain runs automatically as audio-engineering QC. Play in the browser; download the WAV render and the generated `.mid`.

Full pipeline documentation: [PIPELINE.md](PIPELINE.md) — text → TTS → MIDI pitch → corrective chain → sing/rap output.

## Schedule regression tests

Run `npm test`. The tests prove that tempo scales note starts, durations, cycles, and total span; simultaneous MIDI notes reduce to the highest melody note per onset; syllables stay in order without overlap; performed pitch distance is folded/clamped to 12 semitones; and playback and WAV rendering consume identical scheduled starts and notes. Audible browser playback still depends on the visitor's audio device and is not claimed by these headless tests.
