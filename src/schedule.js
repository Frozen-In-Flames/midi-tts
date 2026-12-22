// Pure performance scheduling for MIDI TTS. Playback and WAV rendering both
// consume the list returned here through scheduleList(), so their timing,
// syllable order, pitch folding, and durations cannot drift apart.
export const LEAD_SECONDS = 0.1;
export const TAIL_SECONDS = 0.3;
export const MAX_SEMITONES = 12;
const ONSET_EPSILON = 0.03;

export function foldSemi(note, sourcePitch) {
  let semi = note - sourcePitch;
  while (semi > MAX_SEMITONES) semi -= 12;
  while (semi < -MAX_SEMITONES) semi += 12;
  return Math.max(-MAX_SEMITONES, Math.min(MAX_SEMITONES, semi));
}

export function syllabify(text) {
  return String(text || '').trim().split(/\s+/).filter(Boolean).flatMap(word => {
    const parts = word.match(/[^aeiouy]*[aeiouy]+[^aeiouy]*/gi);
    return parts?.length ? parts : [word];
  });
}

// Reduce simultaneous notes to one melody onset, keeping the highest note.
// Durations are capped before the next onset so performed syllables do not overlap.
export function melodyLine(list) {
  if (!list?.length) return [];
  const sorted = [...list]
    .filter(n => Number.isFinite(n.start) && Number.isFinite(n.note))
    .sort((a, b) => a.start - b.start || b.note - a.note);
  const groups = [];
  for (const note of sorted) {
    const group = groups[groups.length - 1];
    if (group && note.start - group.start <= ONSET_EPSILON) {
      if (note.note > group.note) { group.note = note.note; group.vel = note.vel; }
      group.dur = Math.max(group.dur, note.dur || 0.25);
    } else {
      groups.push({ start: note.start, dur: note.dur || 0.25, note: note.note, vel: note.vel });
    }
  }
  if (!groups.length) return [];
  const first = groups[0].start;
  return groups.map((group, i) => {
    const next = groups[i + 1];
    let dur = Math.max(0.05, group.dur);
    if (next) dur = Math.min(dur, Math.max(0.04, (next.start - group.start) * 0.92));
    return { start: group.start - first, dur, note: group.note, vel: group.vel };
  });
}

export function buildPerformance(notes, text, tempoPercent = 100, sourcePitch = 60) {
  const tempo = Number(tempoPercent) || 100;
  const scale = 100 / tempo;
  const base = melodyLine(notes).map(note => ({
    start: note.start * scale,
    dur: note.dur * scale,
    note: note.note,
    vel: note.vel,
    semi: foldSemi(note.note, sourcePitch),
    rawSemi: note.note - sourcePitch,
    tempoScale: scale,
  }));
  if (!base.length) return [];
  const syllables = syllabify(text);
  if (!syllables.length) return base.map(note => ({ ...note, syl: '' }));
  const span = base[base.length - 1].start + base[base.length - 1].dur;
  const cycleLength = span + 0.3 * scale;
  return syllables.map((syl, i) => {
    const note = base[i % base.length];
    const cycle = Math.floor(i / base.length);
    return { ...note, start: note.start + cycle * cycleLength, syl };
  });
}

export function planInfo(list, tempoPercent = 100) {
  return {
    span: list.length ? Math.max(...list.map(n => n.start + n.dur)) : 0,
    rawMax: list.length ? Math.max(...list.map(n => Math.abs(n.rawSemi ?? 0))) : 0,
    maxSemi: list.length ? Math.max(...list.map(n => Math.abs(n.semi ?? 0))) : 0,
    folded: list.filter(n => Math.abs(n.rawSemi ?? 0) > MAX_SEMITONES).length,
    overlap: list.some((n, i) => i > 0 && n.start < list[i - 1].start + list[i - 1].dur - 1e-6),
    tempo: Number(tempoPercent) || 100,
  };
}

// The one scheduling operation shared by live playback and offline WAV render.
export function scheduleList(list, startAt, buildNote) {
  return list.map((note, i) => buildNote(note, i, startAt + note.start));
}
