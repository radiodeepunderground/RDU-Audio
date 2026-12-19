"""Cross-check synthetic limiter output against two FFmpeg measurements in memory."""
import array
import math
import re
import subprocess


def check(rate, lookahead):
    samples = subprocess.check_output(['build/peaks', str(rate), str(lookahead)])
    cmd = ['ffmpeg', '-hide_banner', '-nostats', '-f', 'f32le', '-ar', str(rate),
           '-ac', '1', '-i', 'pipe:0', '-af']
    ebu = subprocess.run(cmd + ['ebur128=peak=true:framelog=verbose', '-f', 'null', '-'],
                         input=samples, capture_output=True, check=True)
    peak = float(re.findall(rb'Peak:\s+(-?[\d.]+) dBFS', ebu.stderr)[-1])
    filt = f'aresample={rate * 8}:resampler=swr:filter_size=128:cutoff=1.0'
    high = subprocess.check_output(cmd + [filt, '-f', 'f32le', '-'], input=samples)
    reconstructed = 20 * math.log10(max(map(abs, array.array('f', high))))
    ceiling = lookahead if lookahead < 0 else -2.7
    mode = f'Sillon {ceiling} dBTP' if lookahead < 0 else f'Deep {lookahead} ms'
    print(f'{rate} Hz, {mode}: EBU {peak:.1f}, SWR 8x {reconstructed:.3f} dBTP')
    assert ceiling-2.3 < peak <= ceiling and ceiling-2.3 < reconstructed <= ceiling


for rate in (44100, 48000):
    for ahead in (0, 3, 10, -2, -4, -6):
        check(rate, ahead)
