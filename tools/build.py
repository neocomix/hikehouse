import json,sys,re
d=json.load(open(sys.argv[1])); out=[]
GEN=re.compile(r'갈림길|화장실|주차장|매표소|버스|정류장|이정표|안내판|삼거리|사거리|입구$|^$|들머리|날머리|현위치|지하철|^등산로$|^공영$|^교통$|위험|샛길|폐쇄|^쉼터$|^조망[점처터소]?$|^포토존$|^자연경관$|^계곡$|^다리$|^숲길$|^폭포$|^대피소$|^돌탑$')
def short(n): n=re.sub(r'\s+',' ',n); n=re.sub(r'(탐방지원센터|탐방안내소|분소|매표소|주차장|관리사무소|입구)$','',n).strip(); return n[:12] or n
for i,c in enumerate(d):
    w=c['wpts']; ents=[x for x in w if x[1] in('ENTRY','PARK','INFO','TRANS')]
    good=[x for x in w if not GEN.search(x[0]) and short(x[0]) not in (c['m'],c['m']+'국립공원','')]
    ge=[x for x in ents if x in good] or good[:1]
    st=short(ge[0][0]).replace(c['m'],'').strip() if ge else ''
    en=short(ge[-1][0]).replace(c['m'],'').strip() if ge else ''
    st=st or (good[0][0][:10] if good else '들머리'); en=en or st
    eles=[x[2] for x in w if x[2]>0]
    asc=max(c['asc'], (max(eles)-min(eles)) if eles else 0)
    peaks=[]; [peaks.append(x[0]) for x in w if x[1]=='PEAK' and x[0] not in peaks]
    hl=[]; 
    for x in w:
        if x[1] in('PEAK','SHELTER','SCENERY','VIEW','CULTURAL','SPRING','PHOTO','DANGER') and not GEN.search(x[0]) and x[0] not in [h[0] for h in hl]: hl.append((x[0],x[1]))
    hours=c['km']/3.2+asc/450
    tier=1 if hours<2.5 else 2 if hours<4 else 3 if hours<6 else 4 if hours<9 else 5
    danger=sum(1 for x in w if x[1]=='DANGER')
    if danger>=6 and tier<5: tier+=1
    loop=c['loop'] or st==en
    cand=[x for x in w if x[1] in('PEAK','SCENERY','VIEW','SHELTER') and not GEN.search(x[0])]
    mid=max(cand,key=lambda x:x[2])[0] if cand else (peaks[0] if peaks else c['m']+' 정상')
    mid=short(mid)
    name=f"{st} → {mid}" + (" 원점회귀" if loop else ("" if en in (st,mid) else f" → {en}"))
    kind='종주' if hours>=11 else '대피소' if (hours>=8 and any(x[1]=='SHELTER' and '대피소' in x[0] for x in w)) else '일반'
    out.append(dict(id=f"c{i+1:03d}",m=c['m'],name=name,km=c['km'],asc=round(asc),min=round(hours*60/10)*10,tier=tier,kind=kind,loop=loop,peaks=peaks[:3],hl=[h[0] for h in hl][:10],danger=danger))
seen={}
for o in out:
    k=(o['m'],o['name']); seen[k]=seen.get(k,0)+1
    if seen[k]>1: o['name']+=f" ({seen[k]})"
json.dump(out,open(sys.argv[2],'w'),ensure_ascii=False,separators=(',',':'))
import collections
print(len(out),collections.Counter(o['tier'] for o in out),collections.Counter(o['kind'] for o in out))
for o in out:
    if o['m'] in('설악산','지리산'): print(o['m'],o['name'],o['km'],o['asc'],o['min'],o['tier'],o['kind'],o['hl'][:6])
