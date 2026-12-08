import json,sys
for l in open(sys.argv[1]):
    d=json.loads(l)
    print({k:v for k,v in d.items() if k not in("fallas","dudas")})
    for k in("fallas","dudas"):
        for h in d.get(k,[]): print(k[0],h["regla"],"|",h["selector"],"|",h["medido"],"|",h["recorte"][:130])
