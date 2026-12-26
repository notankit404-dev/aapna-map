#!/usr/bin/env python3
"""Fetch a small OSM fallback dataset (Overpass) and write assets/js/data.js.
The app refreshes nearby places live; this snapshot keeps search useful offline."""
import json, math, time, urllib.parse, urllib.request, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = 'AapnaMapDemo/1.0 (https://github.com/notankit404-dev/aapna-map)'
CENTER = (26.161517, 91.726908)

def haversine(lat1,lon1,lat2,lon2):
    R=6371000; p=math.pi/180
    a=math.sin((lat2-lat1)*p/2)**2+math.cos(lat1*p)*math.cos(lat2*p)*math.sin((lon2-lon1)*p/2)**2
    return 2*R*math.asin(math.sqrt(a))

CATS = [
 ('gas','Gas Stations','Gas station','Fuel','#0a7cff','fuel','nwr["amenity"="fuel"]'),
 ('train','Train Stations','Train station','Rail','#2f7cf6','train','nwr["railway"="station"]'),
 ('hotel','Hotels','Hotel','Stay','#a855f7','bed','nwr["tourism"="hotel"]'),
 ('lunch','Lunch','Restaurant','Food','#ff8a00','utensils','nwr["amenity"~"^(restaurant|fast_food|food_court)$"]'),
 ('attraction','Tourist Attractions','Tourist attraction','Explore','#5e5ce6','star','nwr["tourism"~"^(attraction|museum|viewpoint|zoo|theme_park|gallery|planetarium)$"]'),
 ('parking','Parking','Parking','Park','#007aff','parking','nwr["amenity"="parking"]'),
 ('cafe','Cafes','Cafe','Coffee','#d97706','cup','nwr["amenity"="cafe"]'),
]

def query(filt, around_m=6500, limit=45):
    q = f'[out:json][timeout:25];({filt}(around:{around_m},{CENTER[0]},{CENTER[1]}););out center tags {limit};'
    url = 'https://overpass-api.de/api/interpreter?' + urllib.parse.urlencode({'data': q})
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=50) as r:
        return json.load(r)['elements']

def address_of(t):
    city = t.get('addr:city') or 'Guwahati'
    parts = []
    if t.get('addr:housenumber'): parts.append(t['addr:housenumber'])
    if t.get('addr:street'): parts.append(t['addr:street'])
    if t.get('addr:suburb') and t.get('addr:suburb') != city: parts.append(t['addr:suburb'])
    parts.append(city)
    if t.get('addr:state') and t['addr:state'] != 'Assam': parts.append(t['addr:state'])
    parts.append('Assam')
    if t.get('addr:postcode'): parts.append(t['addr:postcode'])
    return ', '.join(parts)

def place_from(e, cat):
    t = e.get('tags', {})
    c = e.get('center') or {'lat': e.get('lat'), 'lon': e.get('lon')}
    if c.get('lat') is None: return None
    cid, label, singular, kind, color, icon, _ = cat
    name = t.get('name') or t.get('brand') or t.get('operator')
    if not name:
        if cid == 'parking':
            street = t.get('addr:street') or t.get('addr:full')
            name = 'Parking' + (f' · {street}' if street else '')
        else:
            name = singular
    return {
        'id': f"osm-{e['type']}-{e['id']}",
        'name': name,
        'category': cid,
        'lat': round(float(c['lat']), 7),
        'lon': round(float(c['lon']), 7),
        'address': address_of(t),
        'source': 'osm',
    }

def main():
    fallback = {}
    for cat in CATS:
        els = query(cat[6])
        places, seen = [], set()
        for e in els:
            t = e.get('tags', {})
            c = e.get('center') or {'lat': e.get('lat'), 'lon': e.get('lon')}
            if c.get('lat') is None: continue
            p = place_from(e, cat)
            key = (p['name'].strip().lower(), round(p['lat'], 2), round(p['lon'], 2))
            if key in seen: continue
            # skip obvious non-matches for train stations / attractions
            if cat[0] == 'train' and t.get('railway') != 'station': continue
            if cat[0] == 'attraction' and t.get('tourism') in (None, 'hotel'): continue
            if cat[0] == 'lunch' and t.get('amenity') not in ('restaurant','fast_food','food_court'): continue
            if cat[0] == 'cafe' and t.get('amenity') != 'cafe': continue
            if not t.get('name') and cat[0] in ('train','attraction','hotel','lunch','cafe','gas'): continue
            seen.add(key)
            p['_d'] = haversine(CENTER[0], CENTER[1], p['lat'], p['lon'])
            places.append(p)
        places.sort(key=lambda p: (not p['name'].lower().startswith(('parking', 'fuel', 'gas')), p['_d']))
        out = []
        for p in places[:12]:
            p.pop('_d', None); out.append(p)
        fallback[cat[0]] = out
        print(cat[0], len(els), '->', len(out), file=sys.stderr)
        time.sleep(1.2)

    def mk(id, name, lat, lon, cat, address):
        return {'id': 'curated-'+id, 'name': name, 'category': cat, 'lat': lat, 'lon': lon, 'address': address, 'source': 'curated'}

    P = {
      'kamakhya': mk('kamakhya','Kamakhya Temple',26.165107,91.7059298,'attraction','Kamakhya Dham, Maligaon, Guwahati, Assam 781010'),
      'umananda': mk('umananda','Umananda Mandir',26.19658,91.74514,'attraction','Umananda Island, Brahmaputra River, Guwahati, Assam'),
      'museum': mk('museum','Assam State Museum',26.1852883,91.752382,'attraction','G.N.B. Road, Ambari, Guwahati, Assam 781001'),
      'nehru': mk('nehru','Nehru Park',26.1886293,91.7470545,'attraction','Pan Bazar, Guwahati, Assam 781001'),
      'sukreshwar': mk('sukreshwar','Sukreshwar Ghat',26.1871964,91.7402039,'attraction','Sukreshwar Ghat, Brahmaputra Riverfront, Guwahati, Assam'),
      'navagraha': mk('navagraha','Navagraha Temple',26.1909555,91.7652763,'attraction','Navagraha Hills, Silpukhuri, Guwahati, Assam 781003'),
      'basistha': mk('basistha','Basistha Temple',26.0958,91.7860,'attraction','Basistha, Guwahati, Assam 781029'),
      'paltan': mk('paltan','Paltan Bazaar',26.1809,91.7498,'market','Paltan Bazaar, Guwahati, Assam 781008'),
      'fancy': mk('fancy','Fancy Bazaar',26.1799322,91.7362163,'market','Fancy Bazaar, Guwahati, Assam 781001'),
      'uzan': mk('uzan','Uzan Bazaar',26.1919617,91.755303,'market','Uzan Bazaar, Guwahati Club, Guwahati, Assam 781001'),
      'mocha': mk('mocha','Mocha',26.1613281,91.7739445,'cafe','G.S. Road, Bhangagarh, Guwahati, Assam 781005'),
      'terramaya': mk('terramaya','Terra Maya',26.1612414,91.7739767,'lunch','G.S. Road, Bhangagarh, Guwahati, Assam 781005'),
      'planetarium': mk('planetarium','Guwahati Planetarium',26.1914795,91.7519783,'attraction','M.G. Road, Latasil, Guwahati, Assam 781001'),
      'zoo': mk('zoo','Assam State Zoo cum Botanical Garden',26.1636522,91.7827055,'attraction','R.G. Baruah Road, Japorigog, Guwahati, Assam 781005'),
      'gandhi': mk('gandhi','Gandhi Mandap',26.177378,91.7681022,'attraction','Sarania Hills, Guwahati, Assam 781007'),
    }
    guides = [
      {
        'id': 'day', 'title': 'Guwahati in a Day', 'tagline': "First-timer's loop",
        'description': "From the sacred hills of Kamakhya to a slow sunset on the Brahmaputra — the classic first day in the city.",
        'meta': '5 stops · Full day', 'theme': 'blue', 'icon': 'sun',
        'stops': [
          {'ref': 'kamakhya', 'note': 'Start early. The climb and the queue both grow quickly after 9 am.'},
          {'ref': 'umananda', 'note': 'Take the ferry from Umananda Ghat for the river views on the way.'},
          {'ref': 'museum', 'note': 'A cool, quiet break in the middle of the day — good for Assam’s art and history.'},
          {'ref': 'nehru', 'note': 'A short wander by the pond and the old street food carts.'},
          {'ref': 'sukreshwar', 'note': 'End here at golden hour, when the ghat and the river turn soft.'},
        ],
      },
      {
        'id': 'temples', 'title': 'Temples & Riverfront', 'tagline': 'Slow & sacred',
        'description': "Five calm stops across the city’s oldest shrines and the river that shaped it.",
        'meta': '5 stops · Half to full day', 'theme': 'saffron', 'icon': 'temple',
        'stops': [
          {'ref': 'kamakhya', 'note': 'The city’s most famous shakti peetha, set on Nilachal Hill.'},
          {'ref': 'umananda', 'note': 'A quiet island temple in the middle of the Brahmaputra.'},
          {'ref': 'sukreshwar', 'note': 'Come for the evening aarti and the wide riverfront steps.'},
          {'ref': 'navagraha', 'note': 'Nine planets, nine lingas, and one of the best views over Guwahati.'},
          {'ref': 'basistha', 'note': 'A peaceful ashram at the foot of the hills, away from the crowds.'},
        ],
      },
      {
        'id': 'food', 'title': 'Food & Bazaars', 'tagline': 'Eat like a local',
        'description': "Street snacks, morning markets and a proper cup of Assam tea in the heart of the city.",
        'meta': '5 stops · Half day', 'theme': 'green', 'icon': 'cup',
        'stops': [
          {'ref': 'paltan', 'note': 'Start with breakfast and jhalmuri around the old market lanes.'},
          {'ref': 'fancy', 'note': 'The city’s busiest bazaar — go for textiles, spices and people-watching.'},
          {'ref': 'uzan', 'note': 'Slower and leafier, with small shops and river glimpses.'},
          {'ref': 'mocha', 'note': 'A proper sit-down coffee stop on G.S. Road.'},
          {'ref': 'terramaya', 'note': 'Finish with an Assamese thali — ask for the day’s fish curry.'},
        ],
      },
    ]
    for g in guides:
        g['places'] = [P[s['ref']] for s in g['stops']]
        g['notes'] = [s['note'] for s in g['stops']]
        for s in g['stops']:
            pass

    data = {
      'center': {'lat': CENTER[0], 'lon': CENTER[1], 'name': 'Guwahati', 'region': 'Assam, India'},
      'span': {'lat': 0.034667, 'lng': 0.031543},
      'categories': [
        {'id': c[0], 'label': c[1], 'singular': c[2], 'kind': c[3], 'color': c[4], 'icon': c[5]}
        for c in CATS
      ],
      'icons': {'market': {'color': '#ff9500', 'icon': 'bag', 'label': 'Market'}},
      'guides': guides,
      'fallback': fallback,
      'curated': P,
    }
    out = os.path.join(ROOT, 'assets', 'js', 'data.js')
    with open(out, 'w', encoding='utf-8') as f:
        f.write('/* Curated guide content + small OpenStreetMap fallback snapshot. Data (c) OpenStreetMap contributors, ODbL. */\n')
        f.write('window.AAPNA_DATA = ' + json.dumps(data, ensure_ascii=False, indent=2) + ';\n')
    print('wrote', out, os.path.getsize(out), 'bytes', file=sys.stderr)

if __name__ == '__main__':
    main()
