#!/usr/bin/env python3
"""Makes the site's clips from full-quality phone footage, all with the same look.

    python3 tools/film.py <folder of originals> [name ...]      (needs ffmpeg, numpy, pillow)

Every clip is scaled down from its original in one step, given the color in tools/look.py and a faint glow around the brightest spots, and saved as
    <name>.mp4 and <name>.webp          for tiles three or more squares wide
    <name>-sm.mp4 and <name>-sm.webp    for smaller tiles and phones
The grain isn't in the files. The site lays it over the film (see .grain in style.css), so it stays sharp and can be changed in one place.
Use a new name when a clip changes: browsers keep films for a week."""
import os, subprocess, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from look import cube
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'media')

# name: (original, start, length, shape, width of the big one, width of the small one). Shape is the part that's kept, as width/height,
# taken from the middle unless a last number says how far down to take it (0 is the top, 1 the bottom)
CLIPS = {
    'film/city':  ('IMG_7469_S1.mov', 0, None, 1 / 2, 960, 560),
    'film/synth': ('IMG_7539.MOV', 0, None, 2 / 3, 1080, 640),
    'film/sky':   ('IMG_7477_S1.mov', 0, None, 1, 1080, 640),
    'film/hands': ('IMG_7544_S1.mov', 0, None, 2 / 3, 1080, 640, .12),
    'film/hands-tall': ('IMG_7544_S1.mov', 0, None, 1 / 2, 960, 560),
    'film/tower': ('IMG_7498.MOV', 0, None, 1, 720, 480),
    # the only copy of this one is 360 pixels wide, so it was enlarged first (Real-ESRGAN). Use the phone original when it turns up
    'film/dog':   ('dog-enlarged.mp4', 0, None, 1, 960, 560, .62),
    'st/pp-duane':  ('IMG_7524.MOV', 5 / 24, 7.125, 9 / 16, 1080, 640),
    'st/pp-crates': ('IMG_7512_S1.mov', 0, 5.125, 9 / 16, 1080, 640),
}
def run(*a): subprocess.run(['ffmpeg', '-v', 'error', '-y', *map(str, a)], check=True)
def chain(shape, w, lut, down=.5):
    h = round(w / shape / 2) * 2
    crop = f"crop='min(iw,ih*{shape})':'min(ih,iw/{shape})':(iw-ow)/2:(ih-oh)*{down}"
    # the glow: only what's nearly white, spread wide, slightly warm, added back faintly
    return (f"[0:v]{crop},scale={w}:{h}:flags=lanczos+accurate_rnd+full_chroma_int:in_color_matrix=bt709,format=gbrp10le,lut3d='{lut}':interp=tetrahedral,split[a][b];"
            f"[b]curves=all='0/0 0.78/0 1/1',gblur=sigma={w / 70:.1f},colorchannelmixer=rr=1:gg=.62:bb=.42[g];[a][g]blend=all_mode=screen:all_opacity=.22,"
            f"scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int:sws_dither=ed,format=yuv420p[v]")
def make(name, src, start, length, shape, big, small, down=.5):
    out = os.path.join(ROOT, name); os.makedirs(os.path.dirname(out), exist_ok=True)
    with tempfile.TemporaryDirectory() as t:
        lut = os.path.join(t, 'look.cube'); cube(lut)
        for w, end, crf, rate in ((big, '', 23, 5200), (small, '-sm', 24, 2000)):
            run('-ss', start, *(['-t', length] if length else []), '-i', src, '-filter_complex', chain(shape, w, lut, down), '-map', '[v]', '-an', '-c:v', 'libx264', '-preset', 'slower', '-crf', crf, '-maxrate', f'{rate}k', '-bufsize', f'{rate * 2}k',
                '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-movflags', '+faststart', out + end + '.mp4')
            # the still is the film's own first frame, so one takes over from the other without a jump
            png = os.path.join(t, 'f.png'); run('-i', out + end + '.mp4', '-frames:v', 1, png); Image.open(png).convert('RGB').save(out + end + '.webp', quality=84, method=6)
    print(name, ' '.join(f"{os.path.getsize(out + e) // 1024}K" for e in ('.mp4', '-sm.mp4', '.webp', '-sm.webp')), flush=True)
if __name__ == '__main__':
    folder, only = sys.argv[1], sys.argv[2:]
    for n, (f, *a) in CLIPS.items():
        if not only or n in only or n.split('/')[-1] in only: make(n, os.path.join(folder, f), *a)
