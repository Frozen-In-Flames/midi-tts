import { buildPerformance, melodyLine, planInfo, scheduleList, LEAD_SECONDS, TAIL_SECONDS } from './schedule.js';

const $ = id => document.getElementById(id);
const app = window.MidiTtsApp;
if (!app) throw new Error('MIDI TTS application state was not initialized');

const midiName = n => ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'][((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1) + ' (' + n + ')';
const currentPlan = () => buildPerformance(app.notes, $('text').value, +$('tempo').value, +$('srcPitch').value);
const qcText = list => {
  const p = planInfo(list, +$('tempo').value);
  return 'QC: ' + list.length + ' syllables on ' + melodyLine(app.notes).length +
    ' melody onsets (from ' + app.notes.length + ' raw notes, highest note per onset, monophonic) - tempo ' +
    p.tempo + '% - planned duration ' + p.span.toFixed(2) + 's - max pitch distance ' + p.maxSemi +
    ' semitones performed (' + p.rawMax + ' raw, ' + p.folded +
    ' octave-folded/clamped to <=12) - overlapping syllables: ' + (p.overlap ? 'YES' : 'none') + '.';
};
const refreshQc = () => { if (app.notes.length) $('qc').textContent = qcText(currentPlan()); };

window.setNotes = function setNotes(list, label, isGenerated) {
  app.notes = list.slice(0, 2000);
  app.generated = !!isGenerated;
  const melody = melodyLine(app.notes);
  $('midiStatus').textContent = label + ' - ' + app.notes.length + ' raw notes -> ' + melody.length +
    ' melody onsets (highest note per simultaneous onset, monophonic, leading silence trimmed).';
  $('notes').textContent = melody.slice(0, 80).map(n => midiName(n.note) + '@' + n.start.toFixed(2) + 's').join(' - ') +
    (melody.length > 80 ? ' ...' : '');
  $('play').disabled = $('download').disabled = !melody.length;
  $('dlMidi').disabled = !app.generated;
  $('status').textContent = melody.length ? 'Ready — press Play. Text syllables will ride these notes.' : 'No notes found.';
  refreshQc();
};
window.__midiTtsPlan = () => {
  const list = currentPlan();
  return { list, info: planInfo(list, +$('tempo').value), qc: qcText(list) };
};

function replaceButton(id, handler) {
  const old = $(id), button = old.cloneNode(true);
  old.replaceWith(button);
  button.addEventListener('click', handler);
  return button;
}

replaceButton('play', async () => {
  try {
    $('status').textContent = 'Loading Aries voice...';
    const buffer = await app.ensureVoice();
    if (app.actx.state === 'suspended') {
      try { await Promise.race([app.actx.resume(), new Promise(resolve => setTimeout(resolve, 800))]); } catch {}
    }
    app.stopAll();
    const list = currentPlan();
    if (!list.length) throw new Error('No MIDI notes loaded');
    const info = planInfo(list, +$('tempo').value);
    const destination = app.masterChain(app.actx, app.actx.destination);
    app.playing = scheduleList(list, app.actx.currentTime + LEAD_SECONDS,
      (note, i, when) => app.buildNote(app.actx, destination, buffer, note, i, when));
    window.__midiTtsLastRender = { kind: 'playback', duration: LEAD_SECONDS + info.span, sampleRate: app.actx.sampleRate, notes: list.length, tempo: info.tempo };
    $('stop').disabled = false;
    $('qc').textContent = qcText(list);
    $('status').textContent = 'Playing ' + list.length + ' syllables - ' + info.span.toFixed(2) +
      's at tempo ' + info.tempo + '% - ' + app.actx.sampleRate + ' Hz.';
  } catch (error) {
    $('status').textContent = 'Playback error: ' + error.message;
  }
});

replaceButton('download', async () => {
  try {
    $('status').textContent = 'Rendering WAV (identical schedule to playback)...';
    const buffer = await app.ensureVoice();
    const list = currentPlan();
    if (!list.length) throw new Error('No MIDI notes loaded');
    const info = planInfo(list, +$('tempo').value);
    const rate = app.actx.sampleRate;
    const total = LEAD_SECONDS + info.span + TAIL_SECONDS;
    const offline = new OfflineAudioContext(2, Math.ceil(total * rate), rate);
    const destination = app.masterChain(offline, offline.destination);
    scheduleList(list, LEAD_SECONDS,
      (note, i, when) => app.buildNote(offline, destination, buffer, note, i, when));
    const rendered = await offline.startRendering();
    const blob = app.encodeWAV(rendered);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'midi-tts-render.wav';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 4000);
    window.__midiTtsLastRender = { kind: 'wav', duration: rendered.duration, sampleRate: rendered.sampleRate, notes: list.length, tempo: info.tempo, bytes: blob.size };
    $('qc').textContent = qcText(list);
    $('status').textContent = 'Downloaded midi-tts-render.wav - ' + rendered.duration.toFixed(2) + 's (' +
      info.span.toFixed(2) + 's performance + ' + LEAD_SECONDS + 's lead-in + ' + TAIL_SECONDS +
      's tail, same schedule as playback) - ' + rendered.sampleRate + ' Hz stereo - ' + list.length +
      ' syllables - tempo ' + info.tempo + '% - ' + Math.round(blob.size / 1024) + ' KB.';
  } catch (error) {
    $('status').textContent = 'WAV render error: ' + error.message;
  }
});

['tempo', 'srcPitch', 'text'].forEach(id => $(id).addEventListener('input', refreshQc));
if (app.notes.length) window.setNotes(app.notes, 'MIDI ready', app.generated);
