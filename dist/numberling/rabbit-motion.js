export const hopFrames = 13;
export const hopFps = 18;
export const hopMs = hopFrames * 1000 / hopFps;

// Horizontal travel complements the vertical lift baked into the sheet. The
// hind toe pushes off by cel 5 and the front paws touch down on cel 10.
export const hopTravel = [[0, 0], [2/13, 0], [4/13, .20], [9/13, .94], [10/13, 1], [1, 1]];

export function travelAt(time) {
  for (let i = 1; i < hopTravel.length; i++) {
    const [end, to] = hopTravel[i];
    if (time > end) continue;
    const [start, from] = hopTravel[i-1];
    return from + (to - from) * (time - start) / (end - start);
  }
  return 1;
}
