import json, re, glob, collections, sys
rows=[json.loads(l) for l in open('netlog.jsonl')]
cur=None; by=collections.OrderedDict()
for r in rows:
    if r['kind']=='command': cur=r['label']; by.setdefault(cur,{'argv':r['argv'],'hosts':collections.Counter(),'up':0,'down':0,'exit':None})
    elif r['kind']=='connect' and cur: 
        h=r['target']; by[cur]['hosts'][h]+=1; by[cur]['up']+=r['upBytes']; by[cur]['down']+=r['downBytes']
    elif r['kind']=='exit' and cur: by[cur]['exit']=r['status']
for k,v in by.items():
    print(f"{k}: exit={v['exit']} up={v['up']} down={v['down']} hosts={dict(v['hosts'])}")
print('--- direct sockets (bypassing the log proxy) per strace:')
for f in sorted(glob.glob('*.strace')):
    direct=collections.Counter(); dns=collections.Counter()
    for line in open(f):
        m=re.search(r'connect\(\d+, \{sa_family=AF_INET6?, sin6?_port=htons\((\d+)\), (?:sin6?_addr|inet_addr|inet_pton)\(?[^)]*?"([^"]+)"',line)
        if m:
            port,ip=m.group(1),m.group(2)
            if ip not in ('127.0.0.1','::1') : direct[f'{ip}:{port}']+=1
        if 'htons(53)' in line or re.search(r'sendto\(.*\\x00\\x01\\x00\\x00',line):
            for q in re.findall(r'\\x0[0-9a-f]([a-z0-9-]{2,})',line): pass
    print(f, dict(direct) or 'none')
