"""Build the offline player and Twine source from src/story.json using Python 3."""
from pathlib import Path
from shutil import copyfile
import json, html, hashlib, zipfile
ROOT = Path(__file__).resolve().parent
data=json.loads((ROOT/"src/story.json").read_text())
(ROOT/"dist").mkdir(exist_ok=True)

css=(ROOT/'src/style.css').read_text()
js=(ROOT/'src/game.js').read_text()
embedded='window.PGC_STORY = '+json.dumps(data,ensure_ascii=False).replace('</','<\\/')+';\n'+js
ifid='9E2C6394-820A-4AEC-9F7D-594B7D077253'
passages=[]
def passage(name,macro,links=(),position='100,100'):
    content='<<pgc '+macro+'>>'
    if links: content+='\n/% Map links for the Twine editor; navigation is handled by the paired forms.\n'+'\n'.join('[['+l+']]' for l in links)+'\n%/'
    passages.append({'name':name,'text':content,'position':position})
passage('Start','"start"',['Library','Stopped'],'400,0')
passage('Library','"library"',['Bridge WW','Bridge WU','Bridge UW','Bridge UU','Stopped'],'400,150')
for i,key in enumerate(['WW','WU','UW','UU']): passage('Bridge '+key,'"bridge" "'+key+'"',['Cafeteria','Stopped'],f'{i*260},300')
passage('Cafeteria','"cafeteria"',[f'Route {n:02}' for n in range(1,17)]+['Stopped'],'400,470')
for i,r in enumerate(data['routes']):passage(f'Route {r["id"]:02}','"route" '+str(r['id']),['Ending '+r['ending'],'Stopped'],f'{(i%4)*260},{650+(i//4)*160}')
for i,key in enumerate('ABCD'):passage('Ending '+key,'"ending" "'+key+'"',['Discussion','Cafeteria','Library','Stopped'],f'{i*260},1350')
passage('Discussion','"discussion"',['Cafeteria','Library','Stopped'],'400,1530')
passage('Stopped','"stopped"',[],'1150,150')

storydata=f'<tw-storydata name="{html.escape(data["title"])}" startnode="1" creator="Twine" creator-version="2.10.0" ifid="{ifid}" zoom="0.75" format="SugarCube" format-version="2.37.3" options="" hidden>\n'
storydata+='<style role="stylesheet" id="twine-user-stylesheet" type="text/twine-css">'+css+'</style>\n'
storydata+='<script role="script" id="twine-user-script" type="text/twine-javascript">'+embedded+'</script>\n'
for i,p in enumerate(passages,1):storydata+=f'<tw-passagedata pid="{i}" name="{html.escape(p["name"])}" tags="nobr" position="{p["position"]}" size="220,100">{html.escape(p["text"])}</tw-passagedata>\n'
storydata+='</tw-storydata>'
template='''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>The Parallel Group Chat</title><link rel="icon" href="./icon.svg" type="image/svg+xml" sizes="any"><style>__CSS__</style></head>
<body><noscript>This game needs JavaScript. Enable it, then reopen this file.</noscript><main id="offline-root"></main>
__STORYDATA__
<script>__JS__</script>
<script>window.PGC.startOffline(document.getElementById('offline-root'));</script>
</body></html>'''
compiled=template.replace('__CSS__',css).replace('__STORYDATA__',storydata).replace('__JS__',embedded)
(ROOT/'dist/The_Parallel_Group_Chat.html').write_text(compiled)
for filename in ('icon.svg', 'experience.json', 'preview.webp'):
    copyfile(ROOT.parent / filename, ROOT / 'dist' / filename)
twee=':: StoryTitle\n'+data['title']+'\n\n:: StoryData\n'+json.dumps({'ifid':ifid,'format':'SugarCube','format-version':'2.37.3','start':'Start','tag-colors':{}},indent=2)+'\n\n:: StoryStylesheet [stylesheet]\n'+css+'\n\n:: StoryScript [script]\n'+embedded+'\n\n'
for p in passages:twee+=':: '+p['name']+' [nobr] '+json.dumps({'position':p['position'],'size':'220,100'})+'\n'+p['text']+'\n\n'
(ROOT/'dist/The_Parallel_Group_Chat.twee').write_text(twee)
print(f'Built {len(passages)} passages and {len(data["routes"])} routes.')
