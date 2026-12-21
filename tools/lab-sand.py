import json,re,html
import os
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'
S=json.load(open(R+'content/site.json'))
idx=open(R+'index.html').read()
logo=re.search(r'<svg viewBox="0 0 132 28" aria-hidden="true">.*?</svg>',idx).group(0)
cases=[json.load(open(R+f'content/cases/{k}.json')) for k in S['work']['order']]
poster={'pp':'media/work-pp.webp','naihc':'media/work-naihc.webp','ofa':'media/work-ofa.webp','drape':'media/work-drape.webp','nec':'media/work-nec.webp','rafi':'media/work-rafi.webp'}
tones=['#C2DDAE','#C992DE','#C6CDC0','#A7CEA7','#D8F1D1','#A1B998']
e=html.escape
work=''.join(f'''<a class="case" href="work/{c['slug']}.html" style="--tone:{tones[i%len(tones)]}">
  <div class="media"><video muted playsinline loop preload="none" poster="{poster[c['key']]}" data-src="media/work-{c['key']}-sm.mp4" data-big="media/work-{c['key']}.mp4" aria-hidden="true"></video></div>
  <div class="meta"><h3>{e(c['name'])}</h3><p>{e(c['lede'])}</p><ul>{''.join(f'<li>{e(s)}</li>' for s in c['services'])}</ul></div>
</a>''' for i,c in enumerate(cases))
logos=''.join(f'<li><img src="{l["src"]}" alt="{e(l["name"])}" style="height:{l["height"]}" loading="lazy"></li>' for l in S['trusted']['logos'])
def cover(c):
    cv=c['cover']
    if 'video' in cv: return f'<video muted playsinline loop preload="none" poster="{cv["video"]}.webp" data-src="{cv["video"]}-sm.mp4" aria-hidden="true"></video>'
    return f'<img src="{cv["image"]}-sm.webp" alt="" loading="lazy">'
ideas=''.join(f'''<a class="idea" href="{('ideas/'+c['essay']+'.html') if c.get('essay') else 'index.html#ideas'}"><div class="cover">{cover(c)}</div><h3>{e(c['title'])}</h3><p>{e(c['text'])}</p></a>''' for c in S['ideas']['cards'])
tpl=open(R+'tools/lab-sand-template.html').read()
out=tpl.replace('{{LOGO}}',logo).replace('{{WORK}}',work).replace('{{LOGOS}}',logos).replace('{{IDEAS}}',ideas).replace('{{INTRO}}',e(S['meta']['description'])).replace('{{PLACE}}',e(S['footer']['place'])).replace('{{END_Q}}',e(S['contact']['end']['question'])).replace('{{END_H}}',e(S['contact']['end']['hint']))
open(R+'lab/sand.html','w').write(out);print(len(out))
