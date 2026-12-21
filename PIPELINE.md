# Pipeline — Text → TTS → MIDI Pitch → Corrective Chain → Sing/Rap

**Published December 21, 2026 — publish word given by Aries.**

Live demo: https://frozen-in-flames.github.io/midi-tts/ (`index.html` in this repo, served by GitHub Pages from `main`).

## The two prompts

The demo takes **both** prompts:

1. **Genre prompt** — the user prompts for a MIDI genre (for example, "dark trap, 140 BPM, D harmonic minor"). This makes the MIDI.
2. **Text prompt** — the user prompts the text to speak. This is what the Aries voice performs.

An **optional MIDI upload** overrides the genre prompt: a user can bring their own MIDI file (including one from Text To MIDI), and that file controls pitch and cadence instead.

## Pipeline

```text
Genre prompt ──► Text To MIDI ──► MIDI (notes, tempo, cadence) ──┐
                                                                 ├─► pitch + cadence control
Optional MIDI upload ────────────────────────────────────────────┘

Text prompt ──► TTS (Aries voice) ──► voice segments per syllable
                                            │
                                            ▼
                              pitch-shift each segment to its MIDI note
                                            │
                                            ▼
              corrective chain (automatic audio-engineering QC),
              mapped to pitch distance:
              formant inverse → tilt EQ → saturation → compression
              → master limiter
                                            │
                                            ▼
                              sing/rap output (play + WAV download)
```

Step by step:

1. **Text → TTS.** The user types text; the fine-tuned TTS speaks it in the Aries voice. In the browser demo, the bundled Aries TTS demo recording (`midi-tts-demo.wav`) is segmented per syllable (concatenative); the fine-tuned TTS rendering path is the prototype script (`midi_tts.py`).
2. **Genre prompt → MIDI.** Connected to the Text To MIDI space/repo, [Frozen-In-Flames/text-to-midi](https://github.com/Frozen-In-Flames/text-to-midi), where a genre prompt makes MIDI songs and each `.mid` ships with its prompt and title. In the demo, the genre prompt generates a starter MIDI in-browser (tempo, root, and scale inferred from the prompt; downloadable as `.mid`), and any `.mid` from text-to-midi can be uploaded instead.
3. **MIDI drives the voice.** Each text syllable is placed on the next MIDI note, so MIDI controls **pitch and cadence** while text controls what is performed. Voice segments are pitch-shifted from the source pitch to each target note.
4. **Corrective chain = automatic audio-engineering QC.** No manual mixing: formant inverse, tilt EQ, saturation, and compression are applied per note, with amounts mapped to pitch distance (near the source pitch ≈ bypass; far notes get stronger correction, saturating beyond an octave), plus a master limiter. The demo reports an auto-QC summary (performed notes, max pitch distance, far-note count).
5. **Output.** Play in the browser, download the rendered WAV, and download the generated MIDI.

## Honest labels

- **Prototype.** Formants shift with pitch in this build; vowel color changes on far notes.
- **Formant-preserving PSOLA is the next build.** The corrective chain compensates; it does not make the prototype formant-preserving.
- The browser demo's genre-to-MIDI generation is a starter generator; the Text To MIDI space/repo is the fuller genre-prompt MIDI source.

## Related

- [text-to-midi](https://github.com/Frozen-In-Flames/text-to-midi) — genre prompt makes MIDI; MIDI drives the voice
- [aries-voice-tts](https://github.com/Frozen-In-Flames/aries-voice-tts) — the Aries voice
- [frozen-in-flames-llm](https://github.com/Frozen-In-Flames/frozen-in-flames-llm) — text base and multimodal manifest (`docs/multimodal-manifest.md`)

## Three demo paths — prepared for all three

Every path gets the full system (Aries voice, corrective-chain QC, play, WAV/MIDI download). They differ only in where the MIDI comes from:

- **Path A — Upload your own MIDI, skip text-to-midi.** Bring a `.mid` file; it controls pitch and cadence directly. No genre prompt needed.
- **Path B — Prompt the MIDI.** Prompt a genre; Text To MIDI makes the MIDI, and that MIDI drives the voice.
- **Path C — No MIDI knowledge at all.** Defaults are pre-loaded in the demo (default genre: dark trap, 140 BPM, D harmonic minor; default text; Aries voice; automatic corrective chain). Press Play, or just change the words. Nothing to configure, nothing to know about MIDI.
