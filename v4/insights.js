// ===== ส่วนวิเคราะห์เพิ่ม (โหลดหลังสคริปต์ของหน้า) =====
// สถิติ: ไม้ต่อวัน vs กำไร · เทียบเฟส · ชั่วโมง×วัน   วินัย: หัวร้อน
(()=>{if(typeof T==='undefined'||!T.length)return;
const el=id=>document.getElementById(id);
const pct=(v,d=0)=>fmt(v,d)+'%';
const svgBars=(vals,labels,H=180,fmtV=v=>money(v))=>{const W=innerWidth<=640?Math.max(320,innerWidth-70):640, // มือถือ: ใช้ความกว้างจริง ตัวหนังสือไม่หด
 n=vals.length,mx=Math.max(0,...vals),mn=Math.min(0,...vals),Y=v=>18+(mx-v)/((mx-mn)||1)*(H-60),z=Y(0),cw=W/n,bw=Math.min(70,cw*.6),
 dense=cw<46,iMax=vals.indexOf(Math.max(...vals)),iMin=vals.indexOf(Math.min(...vals)),step=dense?Math.ceil(46/cw):1; // แท่งเยอะ: ป้ายตัวเลขเฉพาะสูงสุด/ต่ำสุด ป้ายแกนเว้นระยะ
 return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:${H}px;display:block;overflow:visible" class="num"><line x1="0" x2="${W}" y1="${z}" y2="${z}" stroke="#d2d2d7"/>${vals.map((v,i)=>{const x=i*cw+(cw-bw)/2,y=Math.min(Y(v),z),h=Math.max(2,Math.abs(Y(v)-z)),lab=!dense||i===iMax||i===iMin;
  return `<rect x="${x}" y="${y}" width="${bw}" height="${h}" rx="${Math.min(6,bw/3)}" fill="${v>=0?'#34c759':'#ff3b30'}"/>${lab?`<text x="${x+bw/2}" y="${v>=0?y-6:y+h+14}" text-anchor="middle" font-size="12" font-weight="600" fill="${v>=0?'#248a3d':'#e30000'}">${fmtV(v)}</text>`:''}${i%step?'':`<text x="${x+bw/2}" y="${H-4}" text-anchor="middle" font-size="12" fill="#86868b">${labels[i]}</text>`}`}).join('')}</svg>`};
const short=v=>{if(SET.hide)return money(v);const a=Math.abs(v);return (v<0?'−':v>0?'+':'')+'$'+(a>=1000?fmt(a/1000,1)+'k':fmt(a,0))};

// ---------- 1) ไม้ต่อวัน เทียบกำไร (นับตามวันที่เปิดไม้) ----------
if(el('perday')){const D=new Map();T.forEach(t=>{const k=dkey(t.t0),o=D.get(k)||{n:0,p:0};o.n++;o.p+=t.profit;D.set(k,o)});
 const B=[[1,1,'1'],[2,2,'2'],[3,3,'3'],[4,4,'4'],[5,5,'5'],[6,9,'6–9'],[10,999,'10+']].map(([a,b,l])=>{const ds=[...D.values()].filter(o=>o.n>=a&&o.n<=b);return {l,a,days:ds.length,avg:ds.length?sum(ds,o=>o.p)/ds.length:0,red:ds.length?ds.filter(o=>o.p<0).length/ds.length*100:0,tot:sum(ds,o=>o.p)}}).filter(b=>b.days);
 let lim=null;for(let i=0;i<B.length;i++)if(B.slice(i).every(b=>b.avg<0)){lim=B[i];break}
 el('perday').innerHTML=`<div class="b">${lim?`<div class="pd-h">ตั้งแต่ <b class="l">${lim.l} ไม้/วัน</b> ขึ้นไป เฉลี่ยขาดทุนทุกกลุ่ม → เพดานที่ควรตั้ง <b>${Math.max(1,lim.a-1)} ไม้/วัน</b></div>`:'<div class="pd-h">ยังไม่เจอจุดที่เปิดเยอะแล้วขาดทุนทุกกลุ่ม</div>'}
  <div class="m" style="font-size:13px;margin:4px 0 14px">กำไรเฉลี่ยต่อวัน แยกตามจำนวนไม้ที่เปิดในวันนั้น · ${D.size} วันที่เทรด</div>
  ${svgBars(B.map(b=>b.avg),B.map(b=>b.l+' ไม้'),200,short)}
  <table class="xt" style="margin-top:14px"><thead><tr><th>ไม้/วัน</th><th>จำนวนวัน</th><th>วันแดง</th><th>เฉลี่ย/วัน</th><th>รวม</th></tr></thead><tbody>${B.map(b=>`<tr><td>${b.l}</td><td class="num">${b.days}</td><td class="num ${b.red>50?'l':''}">${pct(b.red)}</td><td class="num ${cls(b.avg)}">${money(b.avg)}</td><td class="num ${cls(b.tot)}"><b>${money(b.tot)}</b></td></tr>`).join('')}</tbody></table></div>`}

// ---------- 2) เทียบเฟส (ทุกบัญชี ตลอดอายุ) ----------
if(el('phases')){const PH=Object.fromEntries(ACCTS.map(a=>[a.login,a.phase])),L=RAW_TRADES.filter(t=>!t.open&&PH[t.acct]);
 const PN={1:'เฟส 1 · เริ่มเทรด',2:'เฟส 2 · ทรงตัว',3:'เฟส 3 · ปัจจุบัน'};
 const rows=[1,2,3].map(p=>{const X=L.filter(t=>PH[t.acct]===p).sort((a,b)=>a.t1-b.t1);if(!X.length)return null;const s=stats(X),days=new Set(X.map(t=>dkey(t.t0))).size;
  return {p,a:X[0].t0,b:X.at(-1).t1,n:s.n,tpd:s.n/days,wr:s.wr,pf:s.pf,exp:s.exp,rr:s.rr,worst:s.worst.profit,net:s.net,accts:[...new Set(X.map(t=>ANAME[t.acct]))].join(', ')}}).filter(Boolean);
 const best=(k,hi=true)=>rows.reduce((b,r)=>r[k]!=null&&(b==null||(hi?r[k]>b[k]:r[k]<b[k]))?r:b,null);
 const mark=(r,k,hi=true)=>best(k,hi)===r&&rows.length>1?' style="font-weight:700;color:var(--win)"':'';
 el('phases').innerHTML=`<div class="b" style="overflow-x:auto"><table class="xt ph"><thead><tr><th>เฟส</th><th>ไม้</th><th>ไม้/วัน</th><th>วินเรท</th><th>PF</th><th>ได้เฉลี่ย/ไม้</th><th>RR</th><th>เสียหนักสุด</th><th>สุทธิ</th></tr></thead><tbody>${rows.map(r=>`<tr><td><b>${PN[r.p]}</b><span class="m" style="display:block;font-size:11.5px">${dmy(r.a)}/${String(D(r.a).getUTCFullYear()).slice(2)} – ${dmy(r.b)}/${String(D(r.b).getUTCFullYear()).slice(2)} · ${r.accts}</span></td>
  <td class="num">${r.n}</td><td class="num"${mark(r,'tpd',false)}>${fmt(r.tpd,1)}</td><td class="num"${mark(r,'wr')}>${pct(r.wr)}</td><td class="num"${mark(r,'pf')}>${fmtF(r.pf)}</td><td class="num ${cls(r.exp)}"${mark(r,'exp')}>${money(r.exp)}</td><td class="num"${mark(r,'rr')}>${fmtF(r.rr)}</td><td class="num l"${mark(r,'worst',false)?'':''}>${money(r.worst)}</td><td class="num ${cls(r.net)}"><b>${money(r.net)}</b></td></tr>`).join('')}</tbody></table>
  <div class="m" style="font-size:12.5px;margin-top:10px">ทุกบัญชีตลอดอายุ ไม่ขึ้นกับบัญชี/ช่วงที่เลือก · สีเขียว = ดีสุดในคอลัมน์ · ไม้/วัน ยิ่งน้อยยิ่งดี · ตั้งเฟสของแต่ละบัญชีได้ใน config.json ("phase")</div></div>`}

// ---------- 3) ชั่วโมง × วัน (เวลาเปิดไม้ เวลาไทย) ----------
if(el('heat')){const days=[1,2,3,4,5,6,0].filter(d=>T.some(t=>D(t.t0).getUTCDay()===d)),G={};T.forEach(t=>{const d=D(t.t0),k=d.getUTCHours()+'-'+d.getUTCDay(),o=G[k]||(G[k]={n:0,p:0,w:0});o.n++;o.p+=t.profit;o.w+=t.profit>0});
 const hours=[...Array(24).keys()].filter(h=>days.some(d=>G[h+'-'+d])),mx=Math.max(1,...Object.values(G).map(o=>Math.abs(o.p)));
 const hrow=h=>{const tot=sum(days,d=>G[h+'-'+d]?.p||0);return `<div class="hm-h num">${pad(h)}:00</div>${days.map(d=>{const o=G[h+'-'+d];if(!o)return '<div class="hm-c"></div>';const a=.15+.85*Math.min(1,Math.abs(o.p)/mx);
  return `<div class="hm-c x" style="background:rgba(${o.p>=0?'52,199,89':'255,59,48'},${a})" title="${TD[d]} ${pad(h)}:00 · ${o.n} ไม้ · ชนะ ${Math.round(o.w/o.n*100)}% · ${money(o.p)}"><span>${short(o.p)}</span></div>`}).join('')}<div class="hm-t num ${cls(tot)}">${short(tot)}</div>`};
 const worst=Object.entries(G).filter(([,o])=>o.n>=3).sort((a,b)=>a[1].p-b[1].p).slice(0,3),best=Object.entries(G).filter(([,o])=>o.n>=3).sort((a,b)=>b[1].p-a[1].p).slice(0,3);
 const lab=k=>{const [h,d]=k.split('-');return `${TD[d]} ${pad(h)}:00`};
 el('heat').innerHTML=`<div class="b"><div class="hm" style="grid-template-columns:52px repeat(${days.length},1fr) 64px"><div></div>${days.map(d=>`<div class="hm-d">${TD[d]}</div>`).join('')}<div class="hm-d">รวม</div>${hours.map(hrow).join('')}</div>
  <div class="hm-s num"><div><small class="m">ช่องที่เสียหนักสุด (≥3 ไม้)</small>${worst.map(([k,o])=>`<b class="l">${lab(k)} ${money(o.p)}</b>`).join('')||'–'}</div><div><small class="m">ช่องที่ทำเงินสุด</small>${best.map(([k,o])=>`<b class="w">${lab(k)} ${money(o.p)}</b>`).join('')||'–'}</div></div>
  <div class="m" style="font-size:12.5px;margin-top:8px">เวลาที่เปิดไม้ (เวลาไทย) · สีเข้ม = เงินเยอะ · แตะช่องค้างไว้ดูรายละเอียด</div></div>`}

// ---------- 4) หัวร้อน: เปิดไม้ใหม่ภายใน 60 นาที หลังแพ้ติดกัน ≥2 ไม้ ----------
if(el('tilt')){const W=60*60,byA={};TALL.forEach(t=>(byA[t.acct]=byA[t.acct]||[]).push(t));const tilt=new Set();
 T.forEach(t=>{const prev=(byA[t.acct]||[]).filter(o=>o.t1<=t.t0&&o!==t).sort((a,b)=>b.t1-a.t1);let k=0;for(const o of prev){if(o.profit<0)k++;else break}
  if(k>=2&&t.t0-prev[0].t1<=W)tilt.add(t)});
 const X=T.filter(t=>tilt.has(t)),N=T.filter(t=>!tilt.has(t)),sx=stats(X),sn=stats(N),M=groupBy(X,'m');
 const days=[...new Set(X.map(t=>dkey(t.t0)))].map(k=>({k,L:X.filter(t=>dkey(t.t0)===k)})).map(d=>({...d,p:sum(d.L,t=>t.profit)})).sort((a,b)=>a.p-b.p).slice(0,6);
 el('tilt').innerHTML=X.length?`<div class="bento"><div class="b c4"><small>ไม้ตอนหัวร้อน</small><div class="v num l">${X.length}</div><div class="d">${pct(X.length/T.length*100)} ของไม้ทั้งหมดในช่วงนี้</div></div>
  <div class="b c4"><small>เสียไปกับไม้พวกนี้</small><div class="v num ${cls(sx.net)}">${money(sx.net)}</div><div class="d">ถ้าไม่เปิดไม้พวกนี้ = ${money(sn.net)}</div></div>
  <div class="b c4"><small>วินเรท หัวร้อน / ปกติ</small><div class="v num">${pct(sx.wr)} <span class="m" style="font-size:24px">/ ${pct(sn.wr)}</span></div><div class="d">ได้เฉลี่ย/ไม้ ${money(sx.exp)} เทียบ ${money(sn.exp)}</div></div>
  <div class="b c12"><div class="bt">วันที่หัวร้อนหนักสุด</div><div class="xl" style="margin-top:8px">${days.map(d=>`<a class="xr" href="trades.html#${d.L[0].i}"><span class="tg">${d.L.length} ไม้</span><span class="xl-m"><span class="num">${TD[D(dStart(d.k)).getUTCDay()]} ${dmy(dStart(d.k))}/${d.k.slice(2,4)}</span><i>หลังแพ้ติด ${d.L.length>1?'หลายรอบ':'2 ไม้ขึ้นไป'} แล้วเปิดใหม่ภายใน 1 ชม.</i></span><b class="num ${cls(d.p)}">${money(d.p)}</b><span class="xa">›</span></a>`).join('')}</div>
   ${M.length>1?`<div class="bt" style="margin-top:22px">รายเดือน</div>${svgBars(M.map(([,o])=>o.p),M.map(([k])=>mY(k).replace(/\/20/,'/')),170,short)}`:''}</div></div>`
  :`<div class="b"><b class="w">ช่วงนี้ไม่มีไม้หัวร้อน</b><div class="m" style="margin-top:4px">ไม่เคยเปิดไม้ภายใน 1 ชม. หลังแพ้ติดกัน 2 ไม้</div></div>`}

})();
