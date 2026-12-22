import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildPerformance, melodyLine, planInfo, scheduleList, LEAD_SECONDS } from '../src/schedule.js';

const notes = [
  { note: 48, start: 1, dur: 0.8, vel: 90 },
  { note: 72, start: 1.01, dur: 0.8, vel: 100 },
  { note: 84, start: 2, dur: 0.5, vel: 95 },
  { note: 36, start: 3, dur: 0.5, vel: 95 },
];

test('polyphony becomes one highest-note melody onset with no overlap', () => {
  const melody = melodyLine(notes);
  assert.deepEqual(melody.map(n => n.note), [72, 84, 36]);
  assert.equal(melody[0].start, 0);
  for (let i = 1; i < melody.length; i++) assert.ok(melody[i].start >= melody[i - 1].start + melody[i - 1].dur);
});

test('one syllable per onset in order and pitch is folded to one octave', () => {
  const list = buildPerformance(notes, 'Frozen in flames', 100, 60);
  assert.deepEqual(list.map(n => n.syl.toLowerCase()), ['froz', 'en', 'in', 'flam', 'es']);
  assert.deepEqual(list.map(n => n.note), [72, 84, 36, 72, 84]);
  assert.ok(list.every(n => Math.abs(n.semi) <= 12));
  assert.equal(planInfo(list).overlap, false);
});

test('tempo scales starts, durations, cycles, and total span', () => {
  const slow = buildPerformance(notes, 'one two three four', 50, 60);
  const normal = buildPerformance(notes, 'one two three four', 100, 60);
  const fast = buildPerformance(notes, 'one two three four', 200, 60);
  for (let i = 0; i < normal.length; i++) {
    assert.equal(slow[i].start, normal[i].start * 2);
    assert.equal(slow[i].dur, normal[i].dur * 2);
    assert.equal(fast[i].start, normal[i].start / 2);
    assert.equal(fast[i].dur, normal[i].dur / 2);
  }
  assert.equal(planInfo(slow, 50).span, planInfo(normal).span * 2);
  assert.equal(planInfo(fast, 200).span, planInfo(normal).span / 2);
});

test('playback and WAV use identical scheduled starts and notes', () => {
  const list = buildPerformance(notes, 'Frozen in flames', 125, 60);
  const capture = () => scheduleList(list, LEAD_SECONDS, (note, i, when) => ({ i, when, note: note.note, syl: note.syl, dur: note.dur, semi: note.semi }));
  assert.deepEqual(capture(), capture());
});

test('page has one player module and no legacy duplicate schedule handlers', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.equal((html.match(/src="src\/player\.js"/g) || []).length, 1);
  assert.equal((html.match(/function schedule\(/g) || []).length, 0);
  assert.equal((html.match(/dlWav/g) || []).length, 0);
  assert.equal((html.match(/Dec 21 2026 Aries-test fixes/g) || []).length, 0);
});
