import { DECKS, NAMES, promptFor } from '../dist/numberling/numbers.js';

// The tablet plays these recordings directly. Each key names one MP3 in dist/numberling/voice.
// Narrator: ElevenLabs Amelia, British English (ZF6FPAbjXT4488VcRRnw), Multilingual v2.
// Stories use stability .43 / style .29, hints .53 / .16, counting .56 / .10.
// Similarity .78, speaker boost on, speed .96 (.95 for counting).
export function spokenLines() {
  const lines = new Map(Object.entries({
    'missing-cups': 'Have another look. Does every rabbit have a cup?',
    'extra-cups': 'There are extra cups. Tap a cup to put it back.',
    'try-lanterns': 'Let’s peek under the leaf together. How many are hiding?',
    'try-stones': 'Start where Rabbit is. Tap Hop with me to try each step.',
    saved: 'You found a way!'
  }));
  NAMES.forEach((word, n) => lines.set('number-' + n, word[0].toUpperCase() + word.slice(1) + '.'));
  for (const [range, games] of Object.entries(DECKS)) {
    for (const [game, tasks] of Object.entries(games)) {
      for (const task of tasks) {
        const stages = [{}];
        if (game === 'picnic' && task.start !== undefined) stages.push({before:true}, {done:true});
        if (game === 'lanterns' && Number(range) > 5) stages.push({before:true});
        if (task.release) stages.push({released:true});
        for (const stage of stages) {
          const {clip, line} = promptFor(game, task, stage);
          if (lines.has(clip) && lines.get(clip) !== line) throw Error('Conflicting lines for ' + clip);
          lines.set(clip, line);
        }
      }
    }
  }
  return lines;
}
