# wav -> trimmed, levelled mp3; lines into one .bin per speaker, names as small files
import json,os,re,subprocess,sys,concurrent.futures as cf
D=sys.argv[1]+'/docs/vo';P=json.load(open('pieces.json'));slug=lambda t:re.sub(r'[^a-z0-9]+','',t.lower())
os.makedirs('mp3',exist_ok=True)
def enc(p):
    o='mp3/'+p['file'][4:].replace('/','_')[:-4]+'.mp3'
    if not os.path.exists(o):
        gate='silenceremove=start_periods=1:start_threshold=-42dB,areverse,silenceremove=start_periods=1:start_threshold=-46dB,areverse'
        subprocess.run(['ffmpeg','-loglevel','error','-y','-i',p['file'],'-af',gate+',acompressor=threshold=-20dB:ratio=3:attack=5:release=80,treble=g=2:f=5000,speechnorm=p=0.9:e=4,alimiter=limit=0.89','-ar','24000','-ac','1','-b:a','48k',o],check=True)
    return p,o
with cf.ThreadPoolExecutor(3) as x: R=list(x.map(enc,[p for p in P if os.path.exists(p['file'])]))
I={'ray':{},'dani':{},'names':[]};B={'ray':bytearray(),'dani':bytearray()}
for p,o in R:
    d=open(o,'rb').read();w=p['who']
    if p['kind']=='n' and ' ' not in p['text']:
        os.makedirs(f'{D}/n/{w}',exist_ok=True);open(f"{D}/n/{w}/{slug(p['text'])}.mp3",'wb').write(d)
        if slug(p['text']) not in I['names']: I['names'].append(slug(p['text']))
    else: I[w][slug(p['text'])]=[len(B[w]),len(d)];B[w]+=d
for w in B: open(f'{D}/{w}.bin','wb').write(B[w]);print(w,len(I[w]),'pieces',len(B[w])//1024,'KB')
json.dump(I,open(f'{D}/index.json','w'),separators=(',',':'));print(len(I['names']),'names;',len(P)-len(R),'missing')
