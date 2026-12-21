"""Build compact AppID metadata from an unmodified FronkonGames games.csv."""
import argparse, csv, gzip, html, json, re
from collections import Counter
from datetime import date
from pathlib import Path

root = Path(__file__).resolve().parents[1] / 'public'
parser = argparse.ArgumentParser()
parser.add_argument('csv', type=Path)
parser.add_argument('--revision', required=True, type=int)
parser.add_argument('--published', required=True, type=date.fromisoformat)
parser.add_argument('--descriptions-only', action='store_true')
parser.add_argument('--descriptions', action='store_true', help='Local excerpts for personal use')
args = parser.parse_args()
catalog = json.loads(gzip.decompress((root / 'games.bin').read_bytes()))
games = {row[0] for row in catalog['rows']}
stats, labels, entries, descriptions = Counter(), {}, {}, {}
csv.field_size_limit(8_000_000)

def number(cell):
    value = (cell or '').strip()
    if value.isascii() and value.isdecimal() and len(value) <= 15:
        return int(value)
    return None

def updated_day(cell):
    try:
        return date.fromisoformat((cell or '')[:10]).isoformat()
    except ValueError:
        return None

def save(path, data):
    raw = json.dumps(data, ensure_ascii=False, separators=(',', ':')).encode()
    tmp = path.with_suffix('.tmp')
    tmp.write_bytes(gzip.compress(raw, compresslevel=6, mtime=0))
    tmp.replace(path)
    print(path.name, path.stat().st_size, 'bytes')

with args.csv.open(encoding='utf-8-sig', newline='') as f:
    rows = csv.DictReader(f, restval='')
    fields = {'AppID','Tags','Genres','About the game','Peak CCU','Positive','Negative','Last updated','Header image'}
    if not fields.issubset(rows.fieldnames):
        raise ValueError('Expected FronkonGames CSV fields ' + str(fields))
    for row in rows:
        stats['input'] += 1
        app = number(row['AppID'])
        if app not in games:
            continue
        if app in entries:
            raise ValueError(f'Duplicate AppID {app}')
        tags = []
        for name in (row['Tags'] + ',' + row['Genres']).split(','):
            name = ' '.join(name.split())
            if name and len(name) <= 80 and not re.search(r'[<>]',name):
                tags.append(labels.setdefault(name,len(labels)))
        tags = list(dict.fromkeys(tags))
        if tags:
            stats['tagged'] += 1
        pos, neg, updated = None, None, None
        p, n = number(row['Positive']), number(row['Negative'])
        if p is not None and n is not None and 0 < p+n < 2**32:
            pos, neg = p, n
            stats['rated'] += 1
        # Preserve only the optional asset hash. Never accept arbitrary external URLs.
        match = re.search(r'/apps/([0-9]+)/([a-f0-9]{32,64})/header\.jpg',row['Header image'])
        peak = number(row['Peak CCU']) or 0
        if peak or pos is not None:
            updated = updated_day(row['Last updated'])
        if peak:
            stats['peaks' if pos is not None else 'peak_only'] += 1
        entries[app] = [app,tags,pos,neg,updated,match[2] if match and number(match[1])==app else '',peak]
        if args.descriptions or args.descriptions_only:
            about = ' '.join(html.unescape(re.sub('<[^>]*>', ' ', row['About the game'])).split())
            if about:
                descriptions[app] = about if len(about)<=220 else about[:220].rsplit(' ',1)[0]+'…'
if not entries or not stats['tagged'] or not stats['rated']:
    raise ValueError('No usable catalog coverage')
print(stats, len(entries), 'matched', len(labels), 'labels', len(descriptions), 'excerpts')
if not args.descriptions_only:
    save(root/'discovery.bin',dict(version=1,published=args.published.isoformat(),revision=args.revision,labels=list(labels),rows=list(entries.values())))
if args.descriptions or args.descriptions_only:
    save(root/'descriptions.bin',dict(revision=args.revision,items=descriptions))
