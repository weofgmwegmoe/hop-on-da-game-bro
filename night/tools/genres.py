"""Offline replay: python tools/genres.py extract.json candidate.json
Online sample: python tools/genres.py --fetch extract.json
Only writes fresh files. Review before replacing public/tag-data.json.
"""
import sys,json,gzip,datetime,hashlib,time,urllib.request,urllib.parse,pathlib,re
root=pathlib.Path(__file__).resolve().parents[1]/'public'
sha=lambda b:hashlib.sha256(b).hexdigest()
binary=(root/'games.bin').read_bytes()
games={r[0]:r for r in json.loads(gzip.decompress(binary))['rows']}
data=json.loads((pathlib.Path(__file__).with_name('editorial.json')).read_bytes())
apps={a['appId']:a for a in data['apps']}
assert len(apps)==len(data['apps']) and apps.keys()<=games.keys()
url='https://query.wikidata.org/sparql'
def save(path,obj):
 with open(path,'x',encoding='utf8') as f:json.dump(obj,f,ensure_ascii=False,indent=1)
def fetch(path):
 ids=list(dict.fromkeys(sorted([*apps,1145360])+sorted(int(p.stem) for p in (root/'art').glob('*.jpg'))+sorted(n for n,g in games.items() if g[3] & ~127)))
 doc=dict(endpoint=url,license='CC0',catalog=sha(binary),utc=datetime.datetime.now(datetime.timezone.utc).isoformat(),batches=[])
 for i in range(0,min(len(ids),180),30):
  if i and path:time.sleep(5)
  values=' '.join('"'+str(n)+'"' for n in ids[i:i+30])
  query='SELECT DISTINCT ?app ?game ?genre ?name WHERE { VALUES ?app { '+values+' } ?game wdt:P1733 ?app; wdt:P136 ?genre. ?genre rdfs:label ?name. FILTER(lang(?name)="en") } LIMIT 1000'
  batch=dict(query=query,ids=ids[i:i+30]);doc['batches'].append(batch)
  if not path:continue
  try:
   req=urllib.request.Request(url+'?'+urllib.parse.urlencode(dict(query=query,format='json')),headers={'User-Agent':'HopOnPrivateGenreAudit/1.0 (offline catalog sample; Python urllib)','Accept':'application/sparql-results+json'})
   with urllib.request.urlopen(req,timeout=12) as response:rows=json.load(response)['results']['bindings']
   if len(rows)>=1000:raise ValueError('truncated')
   batch['rows']=rows
  except Exception as e:
   batch['error']=str(e)[:160];print(batch['error']);break
 if path:save(path,doc)
 else:print(json.dumps(doc))
def replay(path,out):
 raw=pathlib.Path(path).read_bytes();doc=json.loads(raw)
 assert doc['catalog']==sha(binary) and doc['endpoint']==url
 # Only reviewed English genre concepts. Never infer content or write curated tags.
 names={
  "action-adventure game": "Action Adventure",
  "first-person shooter": "First-Person Shooter",
  "third-person shooter": "Third-Person Shooter",
  "action role-playing game": "Action RPG",
  "survival horror": "Survival Horror",
  "walking simulator": "Walking Simulator",
  "visual novel": "Visual Novel",
  "graphic adventure game": "Graphic Adventure",
  "point-and-click adventure": "Point and Click",
  "interactive film": "Interactive Film",
  "mystery video game": "Mystery",
  "murder mystery game": "Mystery",
  "platform game": "Platformer",
  "2d platform game": "Platformer",
  "real-time strategy": "Real-Time Strategy",
  "turn-based strategy video game": "Turn-Based Strategy",
  "tactical shooter": "Tactical Shooter",
  "horde shooter": "Horde Shooter",
  "stealth game": "Stealth",
  "space flight simulation game": "Space Flight Simulator",
  "space trading and combat game": "Space Trading and Combat",
  "business simulation game": "Business Simulation",
  "construction and management simulation": "Management",
  "city-building game": "City Builder",
  "dungeon crawl": "Dungeon Crawler",
  "hack and slash": "Hack and Slash",
  "sandbox game": "Sandbox",
  "battle royale game": "Battle Royale",
  "tactical role-playing game": "Tactical RPG",
  "real-time tactics": "Real-Time Tactics",
  "submarine simulator": "Submarine Simulator",
  "music video game": "Rhythm and Music",
  "japanese role-playing video game": "JRPG",
  "metroidvania": "Metroidvania",
  "run and gun": "Run and Gun",
  "psychological horror fiction": "Psychological Horror",
  "cosmic horror video game": "Cosmic Horror"
}
 terms={t['label'].casefold():t['id'] for t in data['terms'] if t['kind']=='genre'}
 observations={};matches=set();added=set();before=len(apps);delta=0
 for b in doc['batches']:
  for r in b.get('rows',[]):
   n=int(r['app']['value'])
   if n not in games or n not in b['ids']:continue
   matches.add(n)
   observations.setdefault(n,set()).add((r['game']['value'],r['genre']['value'],r['name']['value'].casefold()))
 for n,items in sorted(observations.items()):
  if len({x[0] for x in items})!=1 or apps.get(n,{}).get('completeKinds'):continue
  for _,uri,name in sorted(items):
   if 'horror' in name:apps.setdefault(n,dict(appId=n,tag=[],genre=[]))['horror']=True
   label=names.get(name)
   if not label or not re.fullmatch(r'https?://www.wikidata.org/entity/Q\d+',uri):continue
   key=label.casefold()
   if key not in terms:
    terms[key]=max([1000,*terms.values()])+1
    data['terms'].append(dict(kind='genre',id=terms[key],label=label))
   row=apps.setdefault(n,dict(appId=n,tag=[],genre=[]))
   if terms[key] not in row['genre']:
    row['genre'].append(terms[key]);delta+=1
   added.add(n)
 data['apps']=list(apps.values());data['source']+=' + Wikidata P1733/P136 CC0'
 data['revision']+=' '+doc['utc']+' '+sha(raw)
 print(dict(matched=len(matches),normalized=len(added),unknown=len(games)-len(added),newApps=len(apps)-before,newAssignments=delta,labels=len(terms),extract=sha(raw)))
 save(out,data)
if __name__=='__main__':
 if sys.argv[1]=='--plan':fetch(None)
 elif sys.argv[1]=='--fetch':fetch(sys.argv[2])
 else:replay(*sys.argv[1:])
