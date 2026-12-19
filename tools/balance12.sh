#!/bin/sh
# kör 12 spel (4 nivåer × 3 paket) parallellt; $1 = startår (förval 1960)
D=${BAL_DIR:-/tmp/ab-balance}; mkdir -p $D
Y=${1:-1960}
cd "$(dirname "$0")/.." && rm -f $D/*.txt
(for d in easy normal hard expert; do for p in region:1 challenger:2 big:3; do echo "$d ${p%%:*} ${p#*:}"; done; done) | xargs -P 4 -L 1 sh -c 'node tools/balance.mjs --diff $0 --pack $1 --seed $2 --year '$Y' > '$D'/$0-$1.txt 2>&1'
for f in $D/*.txt; do grep -h RESULT $f | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const r=JSON.parse(s.slice(7));console.log([r.diff.padEnd(7),r.pack.padEnd(11),(r.over||"-").padEnd(9),r.endYear,"värde",String(r.valueM).padStart(6),"topp",String(r.peakM).padStart(6),"plan",String(r.fleet).padStart(4),"rank",String(r.rank).padStart(3),"paxM",r.paxM,"olyckor",r.accidents,"nav",r.hubs.length,JSON.stringify(r.decisions)].join(" "))})'; done
