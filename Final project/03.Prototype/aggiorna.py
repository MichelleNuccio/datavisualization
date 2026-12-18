"""Esegui python3 aggiorna.py dopo aver modificato gli Excel."""
from pathlib import Path
from zipfile import ZipFile
from xml.etree import ElementTree as ET
import json

root = Path(__file__).resolve().parent
def read(name, sheet):
    with ZipFile(root.parent / '02.Final-Project-Data' / (name + '.xlsx')) as book:
        strings = []
        if 'xl/sharedStrings.xml' in book.namelist():
            strings = [''.join(s.itertext()) for s in ET.fromstring(book.read('xl/sharedStrings.xml'))]
        rows = ET.fromstring(book.read(f'xl/worksheets/sheet{sheet}.xml')).findall('.//{*}row')
        for row in rows[1:]:
            values = []
            for cell in row.findall('{*}c'):
                v = cell.findtext('{*}v')
                if cell.get('t') == 's':
                    v = strings[int(v)]
                elif cell.get('t') == 'inlineStr':
                    v = ''.join(cell.itertext())
                values.append(v)
            if any(values):
                yield values

planes = {p: (int(i), name) for p,i,name,*_ in read('Map',3)}
membership = {key:p for key,p,*_ in read('Map',2)}
nodes = {}
for key,i,theme,word,*_ in read('Map',1):
    if key in nodes or planes[membership[key]] != (int(i),theme):
        raise ValueError(key)
    nodes[key] = [int(i)-1,word]
links = []
for a,b,*_ in read('Cut',2):
    if a not in nodes or b not in nodes:
        raise ValueError((a,b))
    links.append([a,b])
outlines = [[] for _ in planes]
for key,vertex,x,y,*_ in read('Map',4):
    if int(vertex)<=4:
        outlines[planes[key][0]-1].append([float(x),float(y)])
data = dict(outlines=outlines, layers=[name for _,name in sorted(planes.values())], nodes=nodes, links=links)
page = root / 'unfolding-map.html'
start = '<script id="dataset" type="application/json">'
before, rest = page.read_text().split(start)
after = rest.split('</script>',1)[1]
page.write_text(before + start + json.dumps(data).replace('<',r'\u003c') + '</script>' + after)
print(len(nodes),len(links),data['layers'])
