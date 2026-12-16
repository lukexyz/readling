import { DECKS, NAMES, promptFor } from '../dist/numberling/numbers.js';
import { TEA_LINES } from '../dist/numberling/tea.js';

// The tablet plays these recordings directly. Each key names one MP3 in dist/numberling/voice.
// Ana Rita (wJqPPQ618aTW29mptyoc), ElevenLabs Multilingual v2, English.
// Stability .38 / style .39 (.53 / .18 when counting), similarity .78, speaker boost on, speed .94.
export function spokenLines() {
  const lines = new Map(Object.entries({
    'missing-cups': 'Have another look. Does every rabbit have a cup?',
    'extra-cups': 'There are extra cups. Tap a cup to put it back.',
    'try-lanterns': 'Let’s peek under the leaf together. How many are hiding?',
    'try-stones': 'Start where Rabbit is. Tap Hop with me to try each step.',
    saved: 'You found a way!'
  }));
  for(const [id,line] of Object.entries(TEA_LINES)) lines.set('tea-'+id,line);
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
