#!/usr/bin/env python3
"""Makes the small version of every still: name.webp gets name-sm.webp (name.jpg gets name-sm.webp too).
Phones and small tiles load these. Run it after adding pictures or film posters: python3 tools/small.py  (needs pillow)"""
import glob, os
from PIL import Image
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'media'); made = 0
for f in sorted(glob.glob(root + '/**/*.webp', recursive=True) + glob.glob(root + '/ambient/*.jpg') + glob.glob(root + '/clip*.jpg')):
    b = os.path.splitext(f)[0]
    if b.endswith('-sm') or os.path.exists(b + '-sm.webp'): continue
    m = Image.open(f).convert('RGB'); w = 900 if m.width >= m.height else 640
    if m.width > w: m = m.resize((w, round(m.height * w / m.width)), Image.LANCZOS)
    m.save(b + '-sm.webp', quality=76, method=6); made += 1
print('made', made)
