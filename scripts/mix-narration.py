"""Prepare cached narration for tablets. No network, and no isolated sound edits."""
import base64
import io
import json
import sys
from fractions import Fraction
from pathlib import Path

import av
import numpy as np
from pocketsphinx import Decoder

RATE = 24000
SLOW = .58


def decode(source):
    with av.open(io.BytesIO(source)) as src:
        converter = av.AudioResampler(format="s16", layout="mono", rate=RATE)
        frames = [f for frame in src.decode(audio=0) for f in converter.resample(frame)]
        frames.extend(converter.resample(None))
    return np.concatenate([f.to_ndarray().ravel() for f in frames]).astype(float)


def frame(data):
    f = av.AudioFrame.from_ndarray(data.astype("<i2").reshape(1,-1), format="s16", layout="mono")
    f.sample_rate = RATE
    f.time_base = Fraction(1, RATE)
    f.pts = 0
    return f


def stretch(data, tempo):
    # Give FFmpeg enough tail to flush the release of a final stop like /t/.
    graph = av.filter.Graph()
    src = graph.add_abuffer(sample_rate=RATE, format="s16", layout="mono", time_base=Fraction(1, RATE))
    speed = graph.add("atempo", str(tempo))
    sink = graph.add("abuffersink")
    src.link_to(speed)
    speed.link_to(sink)
    graph.configure()
    src.push(frame(np.pad(data, (0, RATE//6))))
    src.push(None)
    frames = []
    while True:
        try:
            frames.append(sink.pull().to_ndarray().ravel())
        except av.error.EOFError:
            break
    return np.concatenate(frames).astype(float)[:round(len(data)/tempo)]


def level(data):
    active = np.abs(data) > max(28, .009*np.max(np.abs(data)))
    if active.sum() < RATE//40:
        raise ValueError("Check silent or truncated speech")
    first, last = np.flatnonzero(active)[[0,-1]]
    peak = np.max(np.abs(data))
    rms = np.sqrt(np.mean(data[active]**2))
    data *= min(24400/peak, 4350/rms)
    # Leave space for the attack and the final fricative. Trim only outside the word.
    before, after = int(.075*RATE), int(.14*RATE)
    data = np.pad(data,(before,after))[first:last+before+after+1]
    fade = np.linspace(0,1,RATE//200)
    data[:len(fade)] *= fade
    data[-len(fade):] *= fade[::-1]
    return data


def encode(samples, path, bitrate):
    path.parent.mkdir(parents=True, exist_ok=True)
    with av.open(str(path), "w", format="mp3") as dest:
        stream = dest.add_stream("libmp3lame", rate=RATE)
        stream.codec_context.layout = "mono"
        stream.codec_context.bit_rate = bitrate
        for packet in stream.encode(frame(samples)):
            dest.mux(packet)
        for packet in stream.encode(None):
            dest.mux(packet)


def align(decoder, word, groups, data):
    # Use Readling's spelling units, so sh, igh and split vowels get one cue each.
    phones = [group.split() for group in groups]
    key = "readling-" + word
    decoder.add_word(key, " ".join(groups), False)
    decoder.set_align_text(key)
    converter = av.AudioResampler(format="s16", layout="mono", rate=16000)
    pcm = b"".join(f.to_ndarray().tobytes() for f in converter.resample(frame(data)) + converter.resample(None))
    for step in range(2):
        decoder.start_utt()
        decoder.process_raw(pcm, full_utt=True)
        decoder.end_utt()
        if not step:
            decoder.set_alignment()
    frames = next((list(a) for a in decoder.get_alignment() if a.name == key), [])
    if len(frames) != sum(map(len, phones)):
        raise ValueError("Check phonemes for " + word)
    return [round(frames[i].start * .01 / SLOW, 3) for i in np.cumsum(list(map(len, phones)))[:-1]]


def mix(cache, destination, plan):
    cues = {}
    decoder = Decoder(lm=None, loglevel="ERROR")
    for entry in plan:
        source = json.loads((cache / (entry["key"] + ".json")).read_text(encoding="utf-8"))
        path = destination / entry["path"]
        samples = decode(base64.b64decode(source["audio_base64"]))
        if "cut" in source:
            start,end = source["cut"]
            samples = stretch(samples[round(start*RATE):round(end*RATE)], .93)
        samples = level(samples)
        encode(samples, path, 56000 if entry["kind"] in ("word","count") else 64000)
        if entry.get("phones"):
            word = path.stem
            slow = stretch(samples,SLOW)
            offsets = align(decoder, word, entry["phones"], samples)
            if not all(a < b for a,b in zip([0]+offsets, offsets+[len(slow)/RATE])):
                raise ValueError("Check blend timings for " + word)
            encode(slow, path.parent.parent / "blends" / path.name, 48000)
            cues[word] = offsets
    (destination / "cues.json").write_text(json.dumps(cues, indent=2)+"\n", encoding="utf-8")
    print(f"Prepared {len(plan)} clips and {len(cues)} slow blends.")


if __name__ == "__main__":
    work = Path(sys.argv[1])
    mix(work / "cache", work / "mixed", json.loads((work / "plan.json").read_text(encoding="utf-8")))
