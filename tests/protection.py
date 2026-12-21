"""Measure true peaks after a live enable or ceiling change and on steady noise."""
import array
import math
import subprocess

for sr in (44100, 48000):
    for ahead in (0, 3, 10):
        for mode, name in enumerate(('noise', 'enable', 'lower')):
            pcm = subprocess.check_output(['build/protection', str(sr), str(ahead), str(mode)])
            raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(sr),
                '-ac', '1', '-i', 'pipe:0', '-af',
                f'aresample={sr*8}:resampler=swr:filter_size=128:cutoff=1.0', '-f', 'f32le', '-'], input=pcm)
            x = array.array('f', raw)
            if mode:
                # Include the first output sample of the edit, all queued audio
                # and the steady state. Exclude only the end-of-stream padding.
                assert max(map(abs, x[3000*8:4900*8])) > .8
                x = x[5120*8:-128*8]
            db = 20*math.log10(max(map(abs, x)))
            ceiling = -6 if mode else -2.7
            print(f'{sr} Hz, {ahead} ms, {name}: {db:.3f} dBTP')
            assert ceiling-2 < db <= ceiling
