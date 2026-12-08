import os,re,json,math,sys,collections
root=sys.argv[1]; out=[]; cats=collections.Counter()
def hav(a,b):
    R=6371000; la1,lo1,la2,lo2=map(math.radians,[a[0],a[1],b[0],b[1]])
    return 2*R*math.asin(math.sqrt(math.sin((la2-la1)/2)**2+math.cos(la1)*math.cos(la2)*math.sin((lo2-lo1)/2)**2))
for m in sorted(os.listdir(root)):
    for f in sorted(os.listdir(os.path.join(root,m))):
        s=open(os.path.join(root,m,f),encoding='utf-8',errors='ignore').read()
        wpts=[]
        for w in re.finditer(r'<wpt lat="([\d.]+)" lon="([\d.]+)">(.*?)</wpt>',s,re.S):
            body=w.group(3); nm=re.search(r'<name><!\[CDATA\[(.*?)\]\]>',body); ct=re.search(r'<category><!\[CDATA\[(.*?)\]\]>',body); el=re.search(r'<ele>([\d.\-]+)',body)
            c=ct.group(1) if ct else ''; cats[c]+=1
            wpts.append((nm.group(1).strip() if nm else '',c,float(el.group(1)) if el else 0))
        pts=[(float(a),float(b),float(e)) for a,b,e in re.findall(r'<trkpt lat="([\d.]+)" lon="([\d.]+)">\s*<ele>([\d.\-]+)',s)]
        if len(pts)<5: continue
        d=sum(hav(pts[i],pts[i+1]) for i in range(len(pts)-1))
        # 오르막: 20m 이상 누적 스무딩
        asc=0; base=pts[0][2]
        for p in pts[1:]:
            if p[2]-base>10: asc+=p[2]-base; base=p[2]
            elif base-p[2]>10: base=p[2]
        trk=re.search(r'<trk>\s*<name><!\[CDATA\[(.*?)\]\]>',s)
        out.append(dict(m=m,f=f,trk=trk.group(1) if trk else '',km=round(d/1000,1),asc=round(asc),maxe=round(max(p[2] for p in pts)),
            start=wpts[0][0] if wpts else '',end=wpts[-1][0] if wpts else '',loop=hav(pts[0],pts[-1])<300,
            wpts=[(n,c,round(e)) for n,c,e in wpts if n]))
json.dump(out,open(sys.argv[2],'w'),ensure_ascii=False)
print(len(out)); print(cats.most_common(25))
