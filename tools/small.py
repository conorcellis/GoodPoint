#!/usr/bin/env python3
"""Makes the small version of every still: name.webp gets name-sm.webp.
Phones and small tiles load these. The gradients only come in one size. Run it after adding pictures or film posters: python3 tools/small.py  (needs pillow)"""
import glob, os
from PIL import Image
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'media'); made = 0
for f in sorted(glob.glob(root + '/**/*.webp', recursive=True)):
    b = os.path.splitext(f)[0]
    if b.endswith('-sm') or '/gradient/' in b or os.path.exists(b + '-sm.webp'): continue
    m = Image.open(f).convert('RGB'); w = 900 if m.width >= m.height else 640
    if m.width > w: m = m.resize((w, round(m.height * w / m.width)), Image.LANCZOS)
    m.save(b + '-sm.webp', quality=76, method=6); made += 1
print('made', made)
