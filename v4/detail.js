// ===== กดการ์ด -> ขยายเต็มจอแบบ App Store (ทุกการ์ดที่มี data-x) =====
// ใช้ตัวแปรกลางจาก app.js: T, TALL, OPEN, ALL, BAL, CASH, VAULT, stats, groupBy, periodBars, equity, money ...
(()=>{
const S0=ALL,isAll=SEL==='all';
// ---------- ชิ้นส่วน ----------
const sec=(h,body,sub='')=>`<section class="xs"><h3>${h}${sub?` <span>${sub}</span>`:''}</h3>${body}</section>`;
const kp=a=>`<div class="xk">${a.filter(Boolean).map(([k,v,c='',s=''])=>`<div><small>${k}</small><b class="num ${c}">${v}</b>${s?`<i>${s}</i>`:''}</div>`).join('')}</div>`;
const pct=(v,d=1)=>fmt(v,d)+'%';
function gtab(rows,first='กลุ่ม'){rows=rows.filter(r=>r[1].n);if(!rows.length)return '<div class="m">ไม่มีข้อมูล</div>';
 return `<table class="xt"><thead><tr><th>${first}</th><th>ไม้</th><th>วินเรท</th><th>PF</th><th>ได้เฉลี่ย/ไม้</th><th>สุทธิ</th></tr></thead><tbody>${rows.map(([k,s])=>
 `<tr><td>${k}</td><td class="num">${s.n}</td><td class="num">${pct(s.wr,0)}</td><td class="num">${fmtF(s.pf)}</td><td class="num ${cls(s.exp)}">${money(s.exp)}</td><td class="num ${cls(s.net)}"><b>${money(s.net)}</b></td></tr>`).join('')}</tbody></table>`}
const bySide=L=>gtab([['Buy',stats(L.filter(t=>t.side==='buy'))],['Sell',stats(L.filter(t=>t.side==='sell'))]],'ฝั่ง');
const byAcct=L=>isAll?sec('แยกตามบัญชี',gtab([...new Set(L.map(t=>t.acct))].map(a=>[ANAME[a],stats(L.filter(t=>t.acct===a))]),'บัญชี')):'';
const byMonth=L=>gtab(groupBy(L,'m').reverse().map(([k])=>[mY(k),stats(L.filter(t=>{const d=D(t.t1);return Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1)/1000===k}))]),'เดือน');
function tlist(L,n=30,note=''){if(!L.length)return '<div class="m">ไม่มีไม้</div>';
 return `<div class="xl">${L.slice(0,n).map(t=>{const fl=(t.fl||[]).map(f=>FLN[f]).join(', ');const inner=`<span class="tg ${t.side}">${t.side.toUpperCase()}</span>
  <span class="xl-m"><span class="num">${t.i?'#'+t.i+' · ':''}${dts(t.t0)} → ${t.open?'ยังเปิด':dts(t.t1)}</span><i class="num">${SYM==='all'&&ASSETS.length>1?aTxt(t.asset)+' · ':''}${fmtP(t.entry)} → ${fmtP(t.exit)} · ${t.vol} lot · ถือ ${dur(t.t1-t.t0)}${t.R!=null?' · '+fmtR(t.R):''}${isAll?' · '+ANAME[t.acct]:''}${fl?` · <em>${fl}</em>`:''}${note&&typeof note==='function'?' · '+note(t):''}</i></span>
  <b class="num ${cls(t.profit)}">${money(t.profit)}</b>`;return t.i?`<a class="xr" href="trades.html#${t.i}">${inner}<span class="xa">›</span></a>`:`<div class="xr">${inner}<span></span></div>`}).join('')}</div>${L.length>n?`<div class="m xmore">และอีก ${L.length-n} ไม้</div>`:''}`}
const mbars=(L,id='xmb')=>({html:`<div id="${id}"></div>`,after:()=>{const E=groupBy(L,'m');if(E.length)periodBars(document.getElementById(id),E.slice(-12),k=>mY(k),k=>'เดือน '+mY(k),200)}});
const top=(L,f,n)=>[...L].sort((a,b)=>f(b)-f(a)).slice(0,n);
const runsOf=L=>{const r=[];let c=null;for(const t of L){const w=t.profit>0;if(!c||c.w!==w){c={w,L:[],s:0};r.push(c)}c.L.push(t);c.s+=t.profit}return r};
// ช่วงร่วงหนักสุดของกำไรสะสม (ต่อไม้ในช่วงที่เลือก)
function ddSeg(L){let c=0,pk=0,pkI=-1,dd=0,a=-1,b=-1;L.forEach((t,i)=>{c+=t.profit;if(c>pk){pk=c;pkI=i}if(c-pk<dd){dd=c-pk;a=pkI;b=i}});
 let rec=-1;if(b>=0){let cc=L.slice(0,b+1).reduce((s,t)=>s+t.profit,0);const tgt=L.slice(0,a+1).reduce((s,t)=>s+t.profit,0);for(let i=b+1;i<L.length;i++){cc+=L[i].profit;if(cc>=tgt){rec=i;break}}}
 return {dd,a,b,rec,seg:b>=0?L.slice(a+1,b+1):[]}}
const eqBox=(L,id)=>({html:`<div id="${id}" style="margin-top:6px"></div>`,after:()=>{if(L.length>1)equity(document.getElementById(id),L,{hpx:200,h:220,onClick:t=>location.href='trades.html#'+t.i})}});
const join=(...p)=>({html:p.map(x=>typeof x==='string'?x:x.html).join(''),after:()=>p.forEach(x=>x&&x.after&&x.after())});
const groups={sess:[t=>{const h=D(t.t0).getUTCHours();return h>=5&&h<14?'เอเชีย':h<20&&h>=14?'ลอนดอน':'นิวยอร์ก'},['เอเชีย','ลอนดอน','นิวยอร์ก'],'ตามช่วงตลาด','เวลาเปิดไม้ (เวลาไทย) เอเชีย 05–14 · ลอนดอน 14–20 · นิวยอร์ก 20–05'],
 day:[t=>TD[D(t.t0).getUTCDay()],['จ.','อ.','พ.','พฤ.','ศ.','ส.','อา.'],'ตามวัน','วันที่เปิดไม้'],
 hold:[t=>{const h=(t.t1-t.t0)/3600;return ['< 1 ชม.','1–12 ชม.','12–24 ชม.','1–3 วัน','> 3 วัน'][h<1?0:h<12?1:h<24?2:h<72?3:4]},['< 1 ชม.','1–12 ชม.','12–24 ชม.','1–3 วัน','> 3 วัน'],'ตามเวลาถือ','ถือตั้งแต่เปิดจนปิด']};
function grpDetail(g){const [f,ord,title,sub]=groups[g],G={};T.forEach(t=>{(G[f(t)]=G[f(t)]||[]).push(t)});const rows=ord.filter(k=>G[k]).map(k=>[k,stats(G[k])]);
 const best=rows.reduce((b,r)=>!b||r[1].net>b[1].net?r:b,null),worst=rows.reduce((b,r)=>!b||r[1].net<b[1].net?r:b,null);
 return {k:'สถิติ',title,big:best?`${best[0]} ดีสุด`:'–',sub,html:sec('ทุกกลุ่ม',gtab(rows,'กลุ่ม'))+(worst&&worst[1].net<0?sec(`ไม้ที่เสียหนักสุดในกลุ่ม ${worst[0]}`,tlist(top(G[worst[0]],t=>-t.profit,15))):'')+(best?sec(`ไม้ที่ได้เยอะสุดในกลุ่ม ${best[0]}`,tlist(top(G[best[0]],t=>t.profit,10))):'')}}
// ---------- เนื้อหาแต่ละการ์ด ----------
const W=T.filter(t=>t.profit>0),Lo=T.filter(t=>t.profit<0),BE=T.filter(t=>t.profit===0);
const X={
 winrate:()=>({k:'สรุป',title:'วินเรท',big:pct(S0.wr),sub:`ชนะ ${W.length} · แพ้ ${Lo.length}${BE.length?` · เสมอ ${BE.length}`:''} จาก ${S0.n} ไม้`,
  html:kp([['ไม่นับไม้เสมอ',pct(W.length/Math.max(1,W.length+Lo.length)*100)],['ชนะติดยาวสุด',S0.mw+' ไม้','w'],['แพ้ติดยาวสุด',S0.ml+' ไม้','l'],['ได้เฉลี่ยต่อไม้',money(S0.exp),cls(S0.exp)]])+
   sec('แยกตามฝั่ง',bySide(T))+byAcct(T)+sec('รายเดือน',byMonth(T),'ใหม่สุดอยู่บน')+sec('20 ไม้ล่าสุด',tlist([...T].reverse(),20))}),
 pf:()=>({k:'สรุป',title:'Profit Factor',big:fmtF(S0.pf),sub:`กำไรรวมไม้ชนะ ÷ ขาดทุนรวมไม้แพ้ · เสีย $1 ได้คืน $${fmtF(S0.pf)}`,
  html:kp([['กำไรรวมไม้ชนะ',money(S0.gw),'w'],['ขาดทุนรวมไม้แพ้',money(-S0.gl),'l'],['สุทธิ',money(S0.net),cls(S0.net)],['ถ้าตัด 5 ไม้แพ้หนักสุด',fmtF((()=>{const x=top(Lo,t=>-t.profit,5),gl=S0.gl+sum(x,t=>t.profit);return gl?S0.gw/gl:null})())]])+
   sec('แยกตามฝั่ง',bySide(T))+byAcct(T)+sec('รายเดือน',byMonth(T))+sec('ไม้แพ้หนักสุด',tlist(top(Lo,t=>-t.profit,15)),'ตัวที่ดึง PF ลง')}),
 rr:()=>{const RR=T.filter(t=>t.R!=null);return {k:'สรุป',title:'RR เฉลี่ย',big:fmtF(S0.rr),sub:`ไม้ชนะเฉลี่ย ${money(S0.aw,false)} เทียบไม้แพ้เฉลี่ย ${money(S0.al,false)}`,
  html:kp([['ชนะเฉลี่ย',money(S0.aw,false),'w'],['แพ้เฉลี่ย',money(S0.al,false),'l'],['R เฉลี่ย (ไม้ที่รู้ SL)',RR.length?fmtR(avg(RR,t=>t.R)):'–','',`${RR.length} จาก ${S0.n} ไม้`],['ไม้ที่เสียเกิน 2 เท่าของแพ้เฉลี่ย',Lo.filter(t=>-t.profit>2*S0.al).length+' ไม้','l']])+
   sec('แยกตามฝั่ง',bySide(T))+sec('ไม้ชนะใหญ่สุด',tlist(top(W,t=>t.profit,10)))+sec('ไม้แพ้ใหญ่สุด',tlist(top(Lo,t=>-t.profit,10)))}},
 mdd:()=>{const d=ddSeg(T),seg=d.seg;return {k:'สรุป',title:'Max DD',big:money(-BAL.mdd),sub:`${fmt(BAL.mddP,1)}% ของ balance ตอนนั้น (คิดจาก balance จริงต่อบัญชี)`,
  ...join(kp([['ร่วงหนักสุดของกำไรสะสม',money(d.dd),'l','นับเฉพาะไม้ในช่วงที่เลือก'],seg.length&&['ช่วงร่วง',`${dmy(seg[0].t1)} → ${dmy(seg.at(-1).t1)}`,'',seg.length+' ไม้'],seg.length&&['ได้คืน',d.rec>=0?`${d.rec-d.b} ไม้`:'ยังไม่ได้คืน',d.rec>=0?'w':'l']]),
   sec('กำไรสะสมช่วงร่วง','',''),eqBox(seg,'xeq'),sec('ไม้ในช่วงร่วง',tlist(top(seg,t=>-t.profit,30)),'เรียงจากเสียหนักสุด'))}},
 disc:()=>{const fl=Object.keys(FLN).filter(f=>SET.rules[f]),ok=T.filter(t=>!t.fl.length),bad=T.filter(t=>t.fl.length);return {k:'สรุป',title:'วินัย',big:`${ok.length} / ${S0.n}`,sub:'ไม้ที่ไม่ผิดกฎเลย (กฎเปิด/ปิดได้ในตั้งค่า)',
  html:kp([['ไม้ไม่ผิดกฎ',money(sum(ok,t=>t.profit)),cls(sum(ok,t=>t.profit)),ok.length+' ไม้'],['ไม้ผิดกฎ',money(sum(bad,t=>t.profit)),cls(sum(bad,t=>t.profit)),bad.length+' ไม้'],['เก็บกำไรได้',pct(S0.cap,0),'','ของที่ราคาวิ่งไปทางเรา'],['ทิ้งกำไรไว้รวม',money(S0.left,false),'l']])+
   sec('แยกตามกฎ',gtab(fl.map(f=>[FLN[f],stats(T.filter(t=>t.fl.includes(f)))]),'กฎ'))+sec('ไม้ผิดกฎล่าสุด',tlist([...bad].reverse(),25))}},
 month:()=>{const E=groupBy(T,'m'),b=E.reduce((x,e)=>!x||e[1].p>x[1].p?e:x,null),w=E.reduce((x,e)=>!x||e[1].p<x[1].p?e:x,null);return {k:'สรุป',title:'กำไรรายเดือน',big:`${E.filter(e=>e[1].p>0).length} / ${E.length} เดือนบวก`,sub:'ทุกเดือนในช่วงที่เลือก',
  ...join(kp([b&&['เดือนดีสุด',mY(b[0]),b[1].p>0?'w':'l',money(b[1].p)],w&&['เดือนแย่สุด',mY(w[0]),w[1].p<0?'l':'w',money(w[1].p)],['เฉลี่ยต่อเดือน',money(sum(E,e=>e[1].p)/Math.max(1,E.length)),cls(S0.net)]]),mbars(T),sec('ทุกเดือน',byMonth(T)))}},
 cash:()=>{const CG={dep:'real',wd:'real',vault:'vault',own:'xfer',trk:'xfer',rt:'xfer',int:'xfer'};const P=PCASH,F=P.F,C=P.C.filter(c=>ckind(c)!=='err').sort((a,b)=>b.t-a.t),nz=v=>Math.abs(v)>=0.005;return {k:'สรุป',title:'เงินเข้า-ออก',big:money(P.pl),bc:cls(P.pl),sub:P.all?'กำไรจริง = เงินในพอร์ต + เงินออก − เงินเข้า · ไม่นับโอนระหว่างบัญชีตัวเอง':`${PERNAME} · ${RANGETXT} · กำไรจริงช่วงนี้ = เงินท้ายช่วง − เงินต้นช่วง − (เข้า − ออก)`,
  html:kp([!P.all&&['เงินต้นช่วง',money(P.e0,false)],['ฝากจริง',money(F.dep,false),'','เงินใหม่เข้าพอร์ต'],['ถอนจริง',money(F.wd,false),'','ถอนออกจากพอร์ต'],nz(F.vault)&&[F.vault<0?'โยกเข้า vault':'ดึงจาก vault',money(Math.abs(F.vault),false)],nz(F.own)&&['โอนกับบัญชีเก่า',money(F.own),'','บัญชีเก่าที่แอปไม่ได้ดู'],nz(F.trk)&&['โอนกับบัญชีอื่นที่แอปดู',money(F.trk)],['เงินในพอร์ต'+(P.all||RANGE.b>=NOWT-1?'':'ท้ายช่วง'),money(P.e1,false)],['กำไรจากไม้ที่ปิดในช่วง',money(S0.net),cls(S0.net)],...(()=>{const o=OTHER.filter(c=>P.all||(c.t>=dStart(dkey(RANGE.a))&&c.t<=RANGE.b));const nb=o.filter(c=>/^XM ล้างยอดติดลบ/.test(c.note)),rw=o.filter(c=>/^XM เงินรางวัล/.test(c.note)),ot=o.filter(c=>!nb.includes(c)&&!rw.includes(c));return [nb.length&&['XM ล้างยอดติดลบ',money(sum(nb,c=>c.amt)),'w',nb.length+' ครั้ง · พอร์ตแตกจนติดลบ XM ปัดเป็น 0 ให้'],rw.length&&['เงินรางวัลจาก XM',money(sum(rw,c=>c.amt)),'w',rw.length+' ครั้ง · เข้าทางกระเป๋า XM นับเป็นกำไร ไม่ใช่ทุน'],ot.length&&['รายการอื่น',money(sum(ot,c=>c.amt)),cls(sum(ot,c=>c.amt)),'ปันผล ค่าธรรมเนียม ปรับยอด (ไม่ใช่ไม้)']]})()])+
   (P.all?'':sec('ตลอดอายุบัญชี',kp([['ฝากจริงรวม',money(FL.dep,false)],['ถอนจริงรวม',money(FL.wd,false)],['กำไรจริงรวม',money(EQ+WD-DEP),cls(EQ+WD-DEP)]])))+
   (!HASXM?'':sec('ช่องทางฝาก-ถอน',`<table class="xt"><thead><tr><th>ช่องทาง</th><th>ฝาก</th><th>ถอน</th><th>ต้องคืนอีก</th></tr></thead><tbody>${['bank','crypto','wallet','other'].filter(k=>SRC[k]).map(k=>{const r=SRC[k];return `<tr><td>${CMN[k]}</td><td class="num">${money(r.dep,false)}</td><td class="num">${money(r.wd,false)}</td><td class="num ${r.owe>0.5&&(k==='bank'||k==='crypto')?'l':'m'}"><b>${k==='bank'||k==='crypto'?(r.owe>0.5?money(r.owe,false):'ครบแล้ว'):'–'}</b></td></tr>`}).join('')}</tbody></table>
    <div class="m" style="font-size:12.5px;margin-top:8px;line-height:1.6">XM ให้ถอนกลับช่องทางที่ฝากจนครบยอดฝากของช่องทางนั้นก่อน ส่วนที่เกิน (กำไร) ค่อยเลือกช่องทางได้ · นับทุกบัญชีรวมกันตลอดอายุ · ตัวเลขจริงเช็คได้ที่ my.xm.com (XM อาจนับฝากก่อน ก.ย. 2025 หรือหักค่าธรรมเนียมต่างจากนี้)${SRC.other?` · "ไม่ระบุช่องทาง" = รายการที่ไม่มีรหัสช่องทาง`:''}</div>`,'ตลอดอายุ · ทุกบัญชี'))+
   (!HASXM?'':(()=>{const EQA=sum(ACCTS,a=>a.equity||0),order=['crypto','bank'].filter(k=>SRC[k]&&SRC[k].owe>0.5);let left=EQA;const steps=order.map(k=>{const v=Math.min(left,SRC[k].owe);left-=v;return [k,v]}).filter(x=>x[1]>0.005);
    return sec('วางแผนถอน',`<div class="xk">${[['เงินในพอร์ตทุกบัญชีตอนนี้',money(EQA,false)],...steps.map(([k,v])=>[`ถอนได้ แต่ต้องเข้า${CMN[k]}`,money(v,false),'l',`ค้างคืน${CMN[k]}ทั้งหมด ${money(SRC[k].owe,false)}`]),['ถอนได้ เลือกช่องทางเอง',money(Math.max(0,left),false),left>0.5?'w':'m',left>0.5?'คืนต้นทางครบแล้ว ส่วนนี้คือกำไร':'ยังต้องคืนต้นทางก่อน']].map(([k,v,c='',s=''])=>`<div><small>${k}</small><b class="num ${c}">${v}</b>${s?`<i>${s}</i>`:''}</div>`).join('')}</div>
     <div class="m" style="font-size:12.5px;margin-top:8px">ถ้าถอนออกหมดตอนนี้ ลำดับที่ XM จะบังคับ: คริปโตที่ค้างก่อน แล้วธนาคาร ที่เหลือค่อยเลือกได้ (เช็คตัวเลขจริงที่ my.xm.com)</div>`,'ถ้าถอนตอนนี้')})())+
   sec('ดาวน์โหลด',`<button class="btn" id="xcsv">สรุปรายปี (Excel/CSV)</button><div class="m" style="font-size:12.5px;margin-top:8px">ฝากจริง · ถอนจริง · กำไรจากไม้ · รายการอื่น · XM ล้างยอดติดลบ แยกปีและบัญชี · ทุกบัญชีตลอดอายุ</div>`)+
   sec('รายการในช่วง',C.length?`<div class="xf" id="xcf">${[['all','ทั้งหมด'],['real','ฝาก-ถอนจริง'],['vault','vault'],['xfer','โอนบัญชีตัวเอง']].filter(([f])=>f==='all'||C.some(c=>CG[ckind(c)]===f)).map(([f,l])=>`<button class="chip${f==='all'?' on':''}" data-f="${f}">${l}</button>`).join('')}</div><div class="m" id="xcs" style="font-size:13px;margin:-4px 2px 8px"></div><table class="xt"><thead><tr><th>วันที่</th><th>ประเภท</th>${isAll?'<th>บัญชี</th>':''}<th>จำนวน</th></tr></thead><tbody>${C.map(c=>{const k=ckind(c);return `<tr data-g="${CG[k]}" data-k="${k}" data-a="${c.amt}"${k==='int'||k==='rt'?' style="opacity:.45"':''}><td class="num" style="white-space:nowrap">${dmy(c.t)}/${String(D(c.t).getUTCFullYear()).slice(2)}<br><span class="m" style="font-size:11.5px">${hm(c.t)}</span></td><td>${CKN[k]}${k==='dep'||k==='wd'?` <span class="tg info" style="font-size:10px;padding:2px 6px">${CMN[cmeth(c)]}</span>`:''}${c.note?` <span class="m" style="font-size:11.5px">· ${c.note}</span>`:''}</td>${isAll?`<td>${ANAME[c.acct]}</td>`:''}<td class="num ${cls(c.amt)}"><b>${money(c.amt)}</b></td></tr>`}).join('')}</tbody></table>`:'<div class="m">ไม่มีฝาก/ถอนในช่วงนี้</div>',C.length+' รายการ · จางๆ = โอนภายใน/ยกไปยกกลับ ไม่นับ'),
  after:()=>{const cb=document.getElementById('xcsv');if(cb)cb.onclick=yearCSV;const box=document.getElementById('xcf');if(!box)return;const sumTxt=f=>{const rows=[...document.querySelectorAll('#xp tr[data-g]')].filter(r=>f==='all'||r.dataset.g===f),v=rows.map(r=>+r.dataset.a),sk=k=>sum(rows.filter(r=>k.includes(r.dataset.k)),r=>+r.dataset.a);
    document.getElementById('xcs').textContent=f==='all'?'':f==='real'?`${rows.length} รายการ · ฝาก ${money(sk(['dep']),false)} · ถอน ${money(-sk(['wd']),false)}`:`${rows.length} รายการ · เข้า ${money(sum(v.filter(x=>x>0),x=>x),false)} · ออก ${money(-sum(v.filter(x=>x<0),x=>x),false)}`};
   box.onclick=e=>{const b=e.target.closest('button');if(!b)return;box.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));const f=b.dataset.f;
    document.querySelectorAll('#xp tr[data-g]').forEach(r=>r.style.display=f==='all'||r.dataset.g===f?'':'none');sumTxt(f)}}}},
 vault:()=>VAULT?{k:'สรุป',title:`Vault ${SET.vaultPct}%`,big:VAULT.owe>0.5?money(VAULT.owe,false):'ครบ',sub:VAULT.owe>0.5?'ค้างโยก':'โยกครบตามกฎ',
  html:kp([['กำไรรวมไม้ชนะ',money(VAULT.gw,false),'w','ทั้งชีวิตบัญชีพอร์ตรบ'],['ต้องโยก',money(VAULT.target,false)],['โยกแล้ว',money(VAULT.done,false)],['ไม้ชนะหลังโยกล่าสุด',money(VAULT.since,false),'w']])+
   sec('ประวัติการโยก',VAULT.tr.length?`<table class="xt"><thead><tr><th>วันที่</th><th>รายการ</th><th>จำนวน</th></tr></thead><tbody>${[...VAULT.tr].reverse().map(c=>`<tr><td class="num">${dts(c.t)}/${D(c.t).getUTCFullYear()}</td><td class="m">${c.note||''}</td><td class="num"><b>${money(-c.amt,false)}</b></td></tr>`).join('')}</tbody></table>`:'<div class="m">ยังไม่เคยโยก</div>')}:null,
 'hl-side':()=>{const B=T.filter(t=>t.side==='buy'),Sl=T.filter(t=>t.side==='sell');return {k:'ไฮไลต์',title:'ฝั่งที่ทำเงิน',big:`Sell ${money(sum(Sl,t=>t.profit))} · Buy ${money(sum(B,t=>t.profit))}`,sub:'เทียบ Buy กับ Sell ในช่วงที่เลือก',
  html:sec('เทียบกัน',bySide(T))+sec('Sell ได้เยอะสุด',tlist(top(Sl,t=>t.profit,8)))+sec('Buy ได้เยอะสุด',tlist(top(B,t=>t.profit,8)))+sec('ไม้เสียหนักสุดของแต่ละฝั่ง',tlist([...top(Sl,t=>-t.profit,4),...top(B,t=>-t.profit,4)].sort((a,b)=>a.profit-b.profit)))}},
 'hl-rev':()=>{const R=T.filter(t=>t.flags.includes('rev')),s=stats(R),o=stats(T.filter(t=>!t.flags.includes('rev')));return {k:'ไฮไลต์',title:'แก้มือ',big:`${R.length} ไม้`,sub:`เปิดไม้ใหม่ภายใน ${SET.revMin} นาทีหลังปิดไม้แพ้`,
  html:kp([['สุทธิของไม้แก้มือ',money(s.net),cls(s.net)],['วินเรทไม้แก้มือ',pct(s.wr,0),'',`ไม้อื่น ${pct(o.wr,0)}`],['ได้เฉลี่ย/ไม้',money(s.exp),cls(s.exp),`ไม้อื่น ${money(o.exp)}`]])+
   sec('เทียบกับไม้อื่น',gtab([['ไม้แก้มือ',s],['ไม้อื่น',o]],''))+sec('ไม้แก้มือทั้งหมด',tlist([...R].reverse(),30),'ใหม่สุดอยู่บน')}},
 'hl-dd':()=>X.mdd(),
 // สถิติ
 'st-profit':()=>({k:'สถิติ',title:'กำไร',big:money(S0.net),sub:'แยกให้ดูว่ากำไรมาจากไหน',...join(kp([['กำไรรวมไม้ชนะ',money(S0.gw),'w'],['ขาดทุนรวมไม้แพ้',money(-S0.gl),'l'],['ได้เฉลี่ยต่อไม้',money(S0.exp),cls(S0.exp)]]),mbars(T),sec('แยกตามฝั่ง',bySide(T)),{html:byAcct(T)},sec('รายเดือน',byMonth(T)))}),
 'st-trades':()=>({k:'สถิติ',title:'ไม้',big:S0.n+' ไม้',sub:`ชนะ ${W.length} · แพ้ ${Lo.length}`,html:sec('ไม้ได้ใหญ่สุด 10 ไม้',tlist(top(W,t=>t.profit,10)))+sec('ไม้เสียใหญ่สุด 10 ไม้',tlist(top(Lo,t=>-t.profit,10)))+sec('ถือนานสุด',tlist(top(T,t=>t.t1-t.t0,8)))}),
 'st-runs':()=>{const r=runsOf(T),w=top(r.filter(x=>x.w),x=>x.L.length,5),l=top(r.filter(x=>!x.w),x=>x.L.length,5);
  const rl=a=>`<table class="xt"><thead><tr><th>ช่วง</th><th>ไม้</th><th>รวม</th></tr></thead><tbody>${a.map(x=>`<tr><td class="num">${dts(x.L[0].t1)} → ${dts(x.L.at(-1).t1)}</td><td class="num">${x.L.length}</td><td class="num ${cls(x.s)}"><b>${money(x.s)}</b></td></tr>`).join('')}</tbody></table>`;
  return {k:'สถิติ',title:'ติดกัน · ร่วง',big:`ชนะติด ${S0.mw} · แพ้ติด ${S0.ml}`,sub:'ไม้ชนะ/แพ้ติดต่อกัน',...join(sec('ชนะติดกันยาวสุด',rl(w)),sec('แพ้ติดกันยาวสุด',rl(l)),sec('ช่วงร่วงหนักสุด','',''),eqBox(ddSeg(T).seg,'xeq2'))}},
 'side-sell':()=>sideD('sell'),'side-buy':()=>sideD('buy'),
 mfe:()=>{const P=T.filter(t=>t.mfe!=null),lt=top(P,t=>Math.max(0,t.mfe-t.mv)*t.ppt,15);return {k:'สถิติ',title:'MFE เทียบกำไรจริง',big:pct(S0.cap,0),sub:'ไม้ชนะเก็บกำไรได้กี่ % ของที่ราคาเคยวิ่งไปทางเรา',
  html:kp([['ทิ้งกำไรไว้รวม',money(S0.left,false),'l'],['ไม้แพ้ที่เคยบวกก่อน',P.filter(t=>t.profit<0&&t.mfe*t.ppt>1).length+' ไม้','l','เคยบวกเกิน $1 แล้วปิดขาดทุน']])+sec('ไม้ที่ทิ้งกำไรไว้เยอะสุด',tlist(lt,15,t=>'ทิ้งไว้ '+money(Math.max(0,t.mfe-t.mv)*t.ppt,false)))}},
 mae:()=>{const P=T.filter(t=>t.mae!=null),Wp=P.filter(t=>t.profit>0);return {k:'สถิติ',title:'MAE เทียบกำไรจริง',big:money(avg(Wp,t=>t.mae*t.ppt),false),sub:'ไม้ชนะเคยติดลบเฉลี่ยเท่านี้ก่อนจะกลับมาบวก',
  html:sec('ไม้ชนะที่เคยติดลบลึกสุด',tlist(top(Wp,t=>t.mae,12),12,t=>'เคยติดลบ '+money(t.mae*t.ppt,false)))+sec('ไม้แพ้ที่ติดลบลึกสุด',tlist(top(P.filter(t=>t.profit<0),t=>t.mae,12),12,t=>'ติดลบสุด '+money(t.mae*t.ppt,false)))}},
 'by-sess':()=>grpDetail('sess'),'by-day':()=>grpDetail('day'),'by-hold':()=>grpDetail('hold'),
 // วินัย
 'dc-sl':()=>{const L=TALL.filter(t=>dkey(t.t1)===TODAY);return {k:'วันนี้',title:'โดน SL วันนี้',big:`${SLTODAY} / ${SET.slDay}`,sub:`ครบ ${SET.slDay} ไม้ = หยุดเทรดวันนี้`,html:sec('ไม้ที่ปิดวันนี้',tlist(L.map(t=>T.includes(t)?t:{...t,i:0}).reverse(),30))}},
 'dc-open':()=>({k:'วันนี้',title:'ไม้ที่เปิดอยู่',big:`${OPEN.length} / ${SET.maxOpen}`,sub:'ข้อมูล ณ ตอน build ล่าสุด',html:OPEN.length?`<table class="xt"><thead><tr><th>ไม้</th><th>เข้า</th><th>SL</th><th>เสี่ยง</th><th>ตอนนี้</th></tr></thead><tbody>${OPEN.map(t=>`<tr><td><span class="tg ${t.side}">${t.side.toUpperCase()}</span> <span class="num">${dts(t.t0)}</span></td><td class="num">${fmtP(t.entry)}</td><td class="num ${t.slp?'l':'m'}">${t.slp?fmtP(t.slp):'ไม่มี'}</td><td class="num">${t.slp?money((t.slp-t.entry)*t.dir*t.ppt):'–'}</td><td class="num ${cls(t.profit)}"><b>${money(t.profit)}</b></td></tr>`).join('')}</tbody></table>`:'<div class="m">ไม่มีไม้เปิดอยู่</div>'}),
 'dc-risk':()=>({...X['dc-open'](),title:'ถ้าโดน SL พร้อมกันหมด',big:OPENRISK?money(OPENRISK.loss):'–',sub:OPENRISK&&OPENRISK.noSL?`มี ${OPENRISK.noSL} ไม้ที่ไม่มี SL — เสี่ยงไม่จำกัด`:'รวมขาดทุนถ้าทุกไม้ที่เปิดอยู่โดน SL ตอนนี้'}),
 'dc-lot':()=>{const L=T.filter(t=>t.vol>MAXLOT+1e-9),C={};T.forEach(t=>C[t.vol]=(C[t.vol]||0)+1);return {k:'วันนี้',title:'lot ต่อไม้',big:`เพดาน ${MAXLOT}`,sub:'แก้เพดานได้ในตั้งค่า',
  html:sec('lot ที่ใช้',gtab(Object.keys(C).map(Number).sort((a,b)=>a-b).map(v=>[v+' lot',stats(T.filter(t=>t.vol===v))]),'lot'))+sec('ไม้ที่ lot เกิน',tlist([...L].reverse(),30))}},
};
function sideD(sd){const L=T.filter(t=>t.side===sd),s=stats(L);return {k:'สถิติ',title:sd.toUpperCase(),big:money(s.net),sub:`${s.n} ไม้ · วินเรท ${pct(s.wr,0)} · PF ${fmtF(s.pf)}`,
 ...join(kp([['ได้เฉลี่ย/ไม้',money(s.exp),cls(s.exp)],['ถือเฉลี่ย',dur(s.hold)],['ชนะติดยาวสุด',s.mw+' ไม้','w'],['แพ้ติดยาวสุด',s.ml+' ไม้','l']]),mbars(L,'xmb'+sd),{html:byAcct(L)},sec('รายเดือน',byMonth(L)),sec('ได้เยอะสุด',tlist(top(L,t=>t.profit,8))),sec('เสียหนักสุด',tlist(top(L,t=>-t.profit,8))))}}
// ---------- วันในปฏิทิน: ไม้ที่ถือวันนั้น ต้นวัน -> สิ้นวัน ----------
function dayDetail(k){const H=barsOf(PRIMARY).H1,s=dStart(k),nowT=Math.floor(Date.now()/1000)+TZ*3600,live=k===TODAY,E=live?Math.min(nowT,Math.max(NOWT,H.length?H.at(-1)[0]+3600:NOWT)):s+86400;
 const fl=(t,T_)=>flt(t,T_);
 const TR=RAW_TRADES.filter(t=>inSelT(t)&&t.t0<E&&(t.open||t.t1>s)).sort((a,b)=>a.t0-b.t0);
 const rows=TR.map(t=>{const carried=t.t0<s,closed=!t.open&&t.t1<=E,v0=carried?fl(t,s):0,v1=closed?t.profit:(t.open&&live?t.profit:fl(t,E));return {t,carried,closed,v0,v1,d:v1-v0}});
 const CA=RAW_CASH.filter(c=>inSel(c)&&c.t>s&&c.t<=E),OT=SYM==='all'?OTHER.filter(c=>c.t>s&&c.t<=E):[],dpl=DPL_?DPL_.get(k):null,chg=sum(rows,r=>r.d)+sum(OT,c=>c.amt);
 const bars=H.filter(b=>b[0]>=s&&b[0]<E),o=bars[0],c=bars.at(-1),gold=o?{o:o[1],c:c[4],h:Math.max(...bars.map(b=>b[2])),l:Math.min(...bars.map(b=>b[3]))}:null;
 // พอร์ตระหว่างวันรายชั่วโมง (เทียบต้นวัน)
 const pts=[];for(let h=s;h<=E;h+=3600){const hh=Math.min(h,E);pts.push([hh,sum(rows,r=>{const t=r.t;if(t.t0>hh)return 0;const v=(!t.open&&t.t1<=hh)?t.profit:fl(t,hh);return v-r.v0})])}
 const wd=TD[new Date(s*1000).getUTCDay()],dd=new Date(s*1000),ttl=`${wd} ${dd.getUTCDate()}/${dd.getUTCMonth()+1}/${dd.getUTCFullYear()}`;
 const cell=r=>{const t=r.t,lk=t.i&&T.includes(t);const inner=`<span class="tg ${t.side}">${t.side.toUpperCase()}</span>
  <span class="xl-m"><span class="num">${lk?'#'+t.i+' · ':''}${SYM==='all'&&ASSETS.length>1?aTxt(t.asset)+' · ':''}${t.vol} lot @ ${fmtP(t.entry)}${isAll?' · '+ANAME[t.acct]:''}</span>
  <i class="num">${r.carried?`ถือมาจาก ${dts(t.t0)} · ต้นวัน <b class="${cls(r.v0)}">${money(r.v0)}</b>`:`เปิด ${hm(t.t0)}`} → ${r.closed?`ปิด ${hm(t.t1)} @ ${fmtP(t.exit)} <b class="${cls(t.profit)}">${money(t.profit)}</b>${t.slHit?' · โดน SL':t.tpHit?' · ถึง TP':''}`:`${t.open&&live?'ยังถือ ตอนนี้':'ถือข้ามคืน สิ้นวัน'} <b class="${cls(r.v1)}">${money(r.v1)}</b>`}</i></span>
  <span style="text-align:right"><b class="num ${cls(r.d)}">${money(r.d)}</b><i class="m" style="display:block;font-style:normal;font-size:11.5px">วันนี้</i></span>`;
  return lk?`<a class="xr" href="trades.html#${t.i}">${inner}<span class="xa">›</span></a>`:`<div class="xr">${inner}<span></span></div>`};
 const grp=(h,L,sub)=>L.length?sec(h,`<div class="xl">${L.map(cell).join('')}</div>`,sub):'';
 const R1=rows.filter(r=>!r.carried&&r.closed),R2=rows.filter(r=>r.carried&&r.closed),R3=rows.filter(r=>!r.closed);
 const spark=()=>{const el=document.getElementById('xday');if(!el||pts.length<2)return;const W=820,Hh=170,p=8,v=pts.map(x=>x[1]),mn=Math.min(0,...v),mx=Math.max(0,...v),X_=i=>p+i/(pts.length-1)*(W-2*p),Y_=y=>Hh-p-(y-mn)/((mx-mn)||1)*(Hh-2*p);
  const d=pts.map((x,i)=>(i?'L':'M')+X_(i).toFixed(1)+' '+Y_(x[1]).toFixed(1)).join(' '),col=v.at(-1)>=0?'#248a3d':'#e30000';
  el.innerHTML=`<svg viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="none" style="width:100%;height:${Hh}px;display:block"><line x1="0" x2="${W}" y1="${Y_(0)}" y2="${Y_(0)}" stroke="rgba(0,0,0,.2)" stroke-dasharray="3 4"/><path d="${d}" fill="none" stroke="${col}" stroke-width="2.4" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>
   <div class="xax num" style="display:flex;justify-content:space-between;font-size:12px;color:var(--mute2);margin-top:4px">${[0,.25,.5,.75,1].map(f=>`<span>${hm(pts[Math.round(f*(pts.length-1))][0])}</span>`).join('')}</div>`};
 return {k:'ปฏิทิน',title:ttl,big:money(dpl?dpl.pl:chg),bc:cls(dpl?dpl.pl:chg),sub:`${live?'ยังไม่จบวัน · ':''}พอร์ตเปลี่ยนไประหว่างวัน (ไม่นับฝาก/ถอน) · ไม้ที่ถือข้ามคืนคิดจากราคาปิดแท่ง 1H`,
  html:kp([['ปิดไม้',money(sum(rows.filter(r=>r.closed),r=>r.t.profit)),cls(sum(rows.filter(r=>r.closed),r=>r.t.profit)),rows.filter(r=>r.closed).length+' ไม้ (กำไรทั้งไม้)'],
   ['ไม้ที่ถืออยู่ขยับ',money(sum(rows.filter(r=>!r.closed||r.carried),r=>r.closed?r.v1-r.v0:r.d)),cls(sum(rows.filter(r=>!r.closed||r.carried),r=>r.closed?r.v1-r.v0:r.d)),rows.filter(r=>r.carried||!r.closed).length+' ไม้ที่ข้ามคืน'],
   dpl&&SYM==='all'&&['เงินในพอร์ตสิ้นวัน',money(dpl.eq,false)],CA.length&&['ฝาก/ถอน',money(sum(CA,c=>c.amt)),'',CA.length+' รายการ'],
   gold&&[aTxt(PRIMARY)+'วันนั้น',`<span style="font-size:19px">${fmtP(gold.o)} → ${fmtP(gold.c)}</span>`,cls(gold.c-gold.o),`${gold.c>=gold.o?'+':''}${fmt((gold.c-gold.o)/gold.o*100)}% · กว้าง ${fmt(gold.h-gold.l)}`]])+
   (rows.length?sec('พอร์ตระหว่างวัน','<div id="xday"></div>','เทียบกับต้นวัน รายชั่วโมง'):'')+
   grp('เปิดและปิดในวันนี้',R1)+grp('ถือมาจากก่อนหน้า แล้วปิดวันนี้',R2,'ตัวเลขวันนี้ = กำไรตอนปิด − ค่าต้นวัน')+grp('ยังถืออยู่ตอนสิ้นวัน',R3)+
   (OT.length?sec('รายการอื่นที่ไม่ใช่ไม้',`<div class="xl">${OT.map(c=>`<div class="xr"><span class="tg info">อื่น</span><span class="xl-m"><span class="num">${c.note}${isAll?' · '+ANAME[c.acct]:''}</span><i class="num">ปิด ${hm(c.t)} · ไม่นับในสถิติไม้</i></span><span style="text-align:right"><b class="num ${cls(c.amt)}">${money(c.amt)}</b><i class="m" style="display:block;font-style:normal;font-size:11.5px">วันนี้</i></span><span></span></div>`).join('')}</div>`,'นับในเงินพอร์ต'):'')+
   (CA.length?sec('ฝาก/ถอน',`<table class="xt"><tbody>${CA.map(c=>`<tr><td class="num">${hm(c.t)}</td><td>${c.amt>0?'ฝาก':'ถอน'} <span class="m">${c.note||''}</span></td><td class="num ${cls(c.amt)}"><b>${money(c.amt)}</b></td></tr>`).join('')}</tbody></table>`):'')+
   (!rows.length?'<div class="m" style="margin-top:20px">วันนี้ไม่มีไม้</div>':''),after:spark}}
const DPL_=typeof dailyPL==='function'?dailyPL():null;
// ---------- สรุปรายปี (CSV เปิดใน Excel ได้ มี BOM ภาษาไทยไม่เพี้ยน) ----------
function yearCSV(){const R={},yr=t=>D(t).getUTCFullYear(),row=(y,a)=>R[y+'|'+a]||(R[y+'|'+a]={y,a,dep:0,wd:0,gold:0,n:0,oth:0,nbp:0,int:0});
 for(const c of RAW_CASH){const k=ckind(c),r=row(yr(c.t),c.acct);if(k==='err')continue;if(k==='dep')r.dep+=c.amt;else if(k==='wd')r.wd-=c.amt;else r.int+=c.amt}
 for(const c of (typeof RAW_OTHER!=='undefined'?RAW_OTHER:[])){const r=row(yr(c.t),c.acct);if(/^XM (ล้างยอดติดลบ|เงินรางวัล)/.test(c.note))r.nbp+=c.amt;else r.oth+=c.amt}
 for(const t of RAW_TRADES)if(!t.open){const r=row(yr(t.t1),t.acct);r.gold+=t.profit;r.n++}
 const rows=Object.values(R).sort((a,b)=>a.y-b.y||String(ANAME[a.a]).localeCompare(ANAME[b.a])),f=v=>v.toFixed(2);
 const head=['ปี','บัญชี','เลขบัญชี','ฝากจริง','ถอนจริง','โอน/โยกระหว่างบัญชี (สุทธิ)','กำไรจากไม้','จำนวนไม้','ปันผล/ค่าธรรมเนียม/อื่นๆ','XM ให้ (ล้างยอดติดลบ+รางวัล)','กำไรจริงรวม'];
 const lines=[head,...rows.map(r=>[r.y,ANAME[r.a],r.a,f(r.dep),f(r.wd),f(r.int),f(r.gold),r.n,f(r.oth),f(r.nbp),f(r.gold+r.oth+r.nbp)])];
 for(const y of [...new Set(rows.map(r=>r.y))]){const X=rows.filter(r=>r.y===y),S=k=>X.reduce((s,r)=>s+r[k],0);lines.push([y,'รวมทุกบัญชี','',f(S('dep')),f(S('wd')),f(S('int')),f(S('gold')),S('n'),f(S('oth')),f(S('nbp')),f(S('gold')+S('oth')+S('nbp'))])}
 const csv='\ufeff'+lines.map(l=>l.map(v=>/[",\n]/.test(String(v))?`"${String(v).replace(/"/g,'""')}"`:v).join(',')).join('\r\n');
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download=`trade-replay-สรุปรายปี-${TODAY}.csv`;a.click()}
// ---------- กดทีละแถว (หน้าสถิติ): r:<ชื่อแถว> · avg:<รอบ> · sym:<สินค้า> ----------
const lots=L=>sum(L,t=>t.vol||0);
// ตารางทีละกลุ่ม (เดือน/ช่วง) ของค่าอะไรก็ได้
const vtab=(rows,h)=>`<table class="xt"><thead><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map((c,i)=>`<td class="${i?'num':''}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const byMonthOf=(L,f)=>{const G=new Map();L.forEach(t=>{const d=D(t.t1),k=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1)/1000;(G.get(k)||G.set(k,[]).get(k)).push(t)});return [...G].sort((a,b)=>b[0]-a[0]).map(([k,L])=>[mY(k),L,f(L)])};
const RTr=t=>BAL.RT.get(t);
const rmet={sharpe:r=>{const m=avg(r,x=>x),s=Math.sqrt(sum(r,x=>(x-m)**2)/Math.max(1,r.length-1));return s?m/s:null},sortino:r=>{const m=avg(r,x=>x),s=Math.sqrt(avg(r,x=>Math.min(0,x)**2));return s?m/s:null},
 ahpr:r=>1+avg(r,x=>x),ghpr:r=>Math.exp(avg(r,x=>Math.log(1+x)))};
const RTXT={sharpe:['Sharpe (ต่อไม้)','ผลตอบแทนเฉลี่ยต่อไม้ ÷ ความผันผวนของผลตอบแทน (ทั้งขึ้นและลง) · ยิ่งสูง = กำไรมาแบบนิ่ง ไม่สวิงหนัก · เกิน 0.3 ต่อไม้ถือว่าดี'],
 sortino:['Sortino (ต่อไม้)','เหมือน Sharpe แต่หารด้วยความผันผวนเฉพาะไม้ที่ขาดทุน · ไม้ชนะใหญ่ๆ ไม่ถูกนับเป็นความเสี่ยง · สูงกว่า Sharpe มาก = ชนะทีละก้อนใหญ่ แพ้ทีละนิด'],
 ahpr:['AHPR','พอร์ตโตเฉลี่ยต่อไม้ (แบบบวกกัน) · 1.01 = แต่ละไม้ทำให้พอร์ตโต 1% โดยเฉลี่ย'],ghpr:['GHPR','พอร์ตโตเฉลี่ยต่อไม้แบบทบต้น (ของจริงที่ได้) · ต่ำกว่า AHPR มาก = ไม้เสียหนักกินกำไรไปเยอะ']};
function retD(kind){const P=T.filter(t=>RTr(t)!=null),r=P.map(RTr),f=rmet[kind],v=r.length?f(r):null,[title,sub]=RTXT[kind],m=avg(r,x=>x)*100;
 const ms=byMonthOf(P,L=>{const x=L.map(RTr);return L.length>1?f(x):null});
 return {k:'สถิติ',title,big:v==null?'–':fmt(v,kind.endsWith('hpr')?4:2),sub,html:kp([['ผลตอบแทนเฉลี่ยต่อไม้',fmt(m,2)+'%',cls(m),'ของ balance ตอนเปิดไม้'],['ความผันผวน',fmt(Math.sqrt(sum(r,x=>(x/1-avg(r,y=>y))**2)/Math.max(1,r.length-1))*100,2)+'%'],['ความผันผวนขาลง',fmt(Math.sqrt(avg(r,x=>Math.min(0,x)**2))*100,2)+'%','l'],['ไม้ที่ใช้คิด',r.length+' ไม้','',r.length<T.length?`ตัด ${T.length-r.length} ไม้ที่ balance ต่ำกว่า $10`:'']])+
  sec('รายเดือน',vtab(ms.map(([k,L,x])=>[k,L.length,x==null?'–':fmt(x,kind.endsWith('hpr')?4:2)]),['เดือน','ไม้',title]),'ใหม่สุดอยู่บน')+
  sec('ไม้ที่ดึงค่านี้ขึ้น',tlist(top(P,t=>RTr(t),10),10,t=>'พอร์ต '+(RTr(t)>=0?'+':'')+fmt(RTr(t)*100,1)+'%'))+sec('ไม้ที่ดึงค่านี้ลง',tlist(top(P,t=>-RTr(t),10),10,t=>'พอร์ต '+fmt(RTr(t)*100,1)+'%'),'เสียเป็น % ของพอร์ตหนักสุด')}}
function feeD(f){const isS=f==='swap',L=T.filter(t=>Math.abs(t[f]||0)>=0.005),tot=sum(L,t=>t[f]),pos=sum(L.filter(t=>t[f]>0),t=>t[f]),neg=sum(L.filter(t=>t[f]<0),t=>t[f]);
 const title=isS?'Swap':'ค่าคอมมิชชั่น';
 if(!L.length)return {k:'สถิติ',title,big:money(0),sub:isS?'ไม่มีไม้ที่โดน swap ในช่วงนี้ (ไม่ได้ถือข้ามคืน หรือ swap เป็น 0)':'บัญชี XM แบบ Standard/Micro ไม่เก็บค่าคอม ต้นทุนการเทรดอยู่ใน spread แทน',html:''};
 return {k:'สถิติ',title,big:money(tot),bc:cls(tot),sub:(isS?'ค่าข้ามคืนของไม้ที่ถือผ่านรอบตัดวันของโบรก':'ค่าคอม + ค่าธรรมเนียมต่อไม้')+' · หักรวมในกำไรของแต่ละไม้แล้ว',
  html:kp([['ได้รับ',money(pos),'w'],['จ่าย',money(neg),'l'],['ไม้ที่โดน',L.length+' ไม้','',`จาก ${T.length} ไม้`],['เทียบกำไรสุทธิ',S0.net?fmt(Math.abs(tot/S0.net)*100,1)+'%':'–']])+
  sec('แยกตามฝั่ง',vtab(['buy','sell'].map(s=>{const x=L.filter(t=>t.side===s);return [s.toUpperCase(),x.length,`<b class="${cls(sum(x,t=>t[f]))}">${money(sum(x,t=>t[f]))}</b>`]}),['ฝั่ง','ไม้',title]))+
  sec('รายเดือน',vtab(byMonthOf(L,x=>sum(x,t=>t[f])).map(([k,x,v])=>[k,x.length,`<b class="${cls(v)}">${money(v)}</b>`]),['เดือน','ไม้',title]),'ใหม่สุดอยู่บน')+
  sec('ไม้ที่โดนเยอะสุด',tlist(top(L,t=>Math.abs(t[f]),30),30,t=>title+' '+money(t[f])))}}
function runD(win,byMoney){const r=runsOf(T).filter(x=>x.w===win),b=r.reduce((a,x)=>!a||(byMoney?Math.abs(x.s)>Math.abs(a.s):x.L.length>a.L.length)?x:a,null);
 if(!b)return {k:'สถิติ',title:win?'ชนะติดกัน':'แพ้ติดกัน',big:'–',sub:'ไม่มี',html:''};
 return {k:'สถิติ',title:`${win?'ชนะ':'แพ้'}ติดกัน${byMoney?(win?'ได้เงินมากสุด':'เสียมากสุด'):'นานสุด'}`,big:`${b.L.length} ไม้ · ${money(b.s)}`,bc:win?'w':'l',sub:`${dts(b.L[0].t0)} → ${dts(b.L.at(-1).t1)}`,
  ...join(sec('กำไรสะสมช่วงนี้','',''),eqBox(b.L,'xeqr'),sec('ไม้ในช่วงนี้',tlist(b.L,40)),sec(`ช่วง${win?'ชนะ':'แพ้'}ติดอื่นๆ`,vtab(top(r,x=>byMoney?Math.abs(x.s):x.L.length,8).map(x=>[`${dts(x.L[0].t1)} → ${dts(x.L.at(-1).t1)}`,x.L.length,`<b class="${cls(x.s)}">${money(x.s)}</b>`]),['ช่วง','ไม้','รวม'])))}}
function ruD(){let c=0,lo=0,loI=-1,ru=0,a=-1,b=-1;T.forEach((t,i)=>{c+=t.profit;if(c<lo){lo=c;loI=i}if(c-lo>ru){ru=c-lo;a=loI;b=i}});const seg=b>=0?T.slice(a+1,b+1):[];
 return {k:'สถิติ',title:'Max Run-up',big:money(ru),bc:'w',sub:seg.length?`กำไรสะสมพุ่งจากจุดต่ำสุด ${dts(seg[0].t0)} → ${dts(seg.at(-1).t1)} · ตัวตรงข้ามของ Max DD`:'ไม่มีช่วงขึ้น',
  ...join(kp([['ช่วงขึ้น',seg.length+' ไม้'],['วินเรทช่วงนี้',pct(stats(seg).wr,0)],['PF ช่วงนี้',fmtF(stats(seg).pf)]]),sec('กำไรสะสมช่วงขึ้น','',''),eqBox(seg,'xequ'),sec('ไม้ที่ทำเงินในช่วงนี้',tlist(top(seg,t=>t.profit,30)),'เรียงจากได้เยอะสุด'))}}
function sizeD(win){const L=win?W:Lo,a=Math.abs(avg(L,t=>t.profit)),B=[[0,.5],[.5,1],[1,2],[2,4],[4,Infinity]],lab=([x,y])=>y===Infinity?`> ${fmt(x,0)} เท่า`:`${x}–${y} เท่า`;
 return {k:'สถิติ',title:win?'กำไรเฉลี่ยไม้ชนะ':'ขาดทุนเฉลี่ยไม้แพ้',big:money(win?a:-a),bc:win?'w':'l',sub:`${L.length} ไม้ · แยกตามขนาดเทียบกับค่าเฉลี่ย`,
  html:sec('ขนาดไม้เทียบค่าเฉลี่ย',vtab(B.map(r=>{const x=L.filter(t=>{const v=Math.abs(t.profit)/(a||1);return v>=r[0]&&v<r[1]});return [lab(r),x.length,`<b class="${win?'w':'l'}">${money(sum(x,t=>t.profit))}</b>`]}),['ขนาด','ไม้','รวม']),win?'ไม้ใหญ่ไม่กี่ไม้ทำเงินส่วนใหญ่ไหม':'ไม้ที่เสียเกิน 2 เท่าคือตัวปัญหา')+
   sec(win?'ไม้ชนะใหญ่สุด':'ไม้แพ้หนักสุด',tlist(top(L,t=>win?t.profit:-t.profit,15)))+sec(win?'ไม้ชนะเล็กสุด':'ไม้แพ้เบาสุด',tlist(top(L,t=>win?-t.profit:t.profit,10)))}}
function rD(){const L=T.filter(t=>t.R!=null),B=[['< −1R',-Infinity,-1],['−1R ถึง 0',-1,0],['0 ถึง 1R',0,1],['1R ถึง 2R',1,2],['> 2R',2,Infinity]];
 return {k:'สถิติ',title:'ได้เฉลี่ยกี่ R',big:L.length?fmtR(avg(L,t=>t.R)):'–',sub:`จาก ${L.length} ไม้ที่รู้ SL ตอนเปิด · R = กำไร ÷ ความเสี่ยงที่ตั้งไว้`,
  html:sec('แยกตาม R',vtab(B.map(([k,a,b])=>{const x=L.filter(t=>t.R>=a&&t.R<b);return [k,x.length,`<b class="${cls(sum(x,t=>t.profit))}">${money(sum(x,t=>t.profit))}</b>`]}),['R','ไม้','รวม']),'เสียเกิน 1R = ไม่ได้ปิดตาม SL')+
   sec('ได้ R สูงสุด',tlist(top(L,t=>t.R,10)))+sec('เสียเกิน 1R',tlist(top(L.filter(t=>t.R<-1),t=>-t.R,15)))}}
function lrD(){let c=0;const y=T.map(t=>c+=t.profit),n=y.length,xm=(n-1)/2,ym=avg(y,v=>v),r=n>2?sum(y.map((v,i)=>(i-xm)*(v-ym)),v=>v)/Math.sqrt(sum(y.map((v,i)=>(i-xm)**2),v=>v)*sum(y,v=>(v-ym)**2)):null;
 return {k:'สถิติ',title:'LR Correlation',big:r==null?'–':fmt(r),sub:'วัดว่ากราฟกำไรสะสมเป็นเส้นตรงขึ้นแค่ไหน · 1 = ขึ้นเรียบเป็นเส้นตรง · 0 = มั่ว · ติดลบ = ลง',
  ...join(sec('กำไรสะสมทีละไม้','',''),eqBox(T,'xeql'),sec('ช่วงที่ทำให้เส้นไม่เรียบ','',`ร่วงหนักสุด ${money(ddSeg(T).dd)}`),{html:tlist(top(ddSeg(T).seg,t=>-t.profit,15))})}}
function listD(win){const L=win?W:Lo;return {k:'สถิติ',title:win?'ไม้ชนะ':'ไม้แพ้',big:`${L.length} ไม้ · ${money(sum(L,t=>t.profit))}`,bc:win?'w':'l',sub:`${pct(L.length/Math.max(1,T.length)*100)} ของทั้งหมด`,
 ...join(sec('แยกตามฝั่ง',vtab(['buy','sell'].map(s=>{const x=L.filter(t=>t.side===s);return [s.toUpperCase(),x.length,`<b class="${cls(sum(x,t=>t.profit))}">${money(sum(x,t=>t.profit))}</b>`]}),['ฝั่ง','ไม้','รวม'])),sec('รายเดือน',vtab(byMonthOf(L,x=>sum(x,t=>t.profit)).map(([k,x,v])=>[k,x.length,`<b class="${cls(v)}">${money(v)}</b>`]),['เดือน','ไม้','รวม'])),sec(win?'ได้เยอะสุด':'เสียหนักสุด',tlist(top(L,t=>win?t.profit:-t.profit,30))))}}
function rowD(k){const m={
 'กำไรสุทธิ':()=>X['st-profit'](),'กำไรรวมไม้ชนะ':()=>listD(true),'ขาดทุนรวมไม้แพ้':()=>listD(false),'Profit Factor':()=>X.pf(),
 'ได้เฉลี่ยต่อไม้':()=>({k:'สถิติ',title:'ได้เฉลี่ยต่อไม้',big:money(S0.exp),bc:cls(S0.exp),sub:'กำไรสุทธิ ÷ จำนวนไม้ = ความได้เปรียบต่อไม้ (Expected Payoff)',html:kp([['วินเรท × ชนะเฉลี่ย',money(S0.wr/100*S0.aw),'w'],['แพ้% × แพ้เฉลี่ย',money(-(1-S0.wr/100)*S0.al),'l'],['ได้เฉลี่ยต่อไม้',money(S0.exp),cls(S0.exp)]])+sec('แยกตามฝั่ง',bySide(T))+byAcct(T)+sec('รายเดือน',byMonth(T),'ดูคอลัมน์ ได้เฉลี่ย/ไม้')}),
 'Recovery Factor':()=>{const d=X.mdd();return {...d,title:'Recovery Factor',big:BAL.mdd?fmt(S0.net/BAL.mdd):'–',bc:'',sub:`กำไรสุทธิ ${money(S0.net)} ÷ Max DD ${money(BAL.mdd,false)} · เกิน 3 = ฟื้นจากการร่วงได้ดี`}},
 'Sharpe (ต่อไม้)':()=>retD('sharpe'),'Sortino (ต่อไม้)':()=>retD('sortino'),'AHPR':()=>retD('ahpr'),'GHPR':()=>retD('ghpr'),'Swap':()=>feeD('swap'),'ค่าคอมมิชชั่น':()=>feeD('comm'),'LR Correlation':lrD,
 'จำนวนไม้':()=>({...X['st-trades'](),html:sec('รายเดือน',byMonth(T),'ใหม่สุดอยู่บน')+X['st-trades']().html}),'วินเรท':()=>X.winrate(),'ไม้แพ้':()=>listD(false),
 'ไม้ได้ใหญ่สุด':()=>({k:'สถิติ',title:'ไม้ได้ใหญ่สุด',big:money(S0.best.profit),bc:'w',sub:'15 ไม้ที่ได้เยอะสุดในช่วงนี้ · กดไม้เพื่อดูบนกราฟ',html:tlist(top(W,t=>t.profit,15))}),
 'ไม้เสียใหญ่สุด':()=>({k:'สถิติ',title:'ไม้เสียใหญ่สุด',big:money(S0.worst.profit),bc:'l',sub:'15 ไม้ที่เสียหนักสุดในช่วงนี้ · กดไม้เพื่อดูบนกราฟ',html:tlist(top(Lo,t=>-t.profit,15))}),
 'กำไรเฉลี่ยไม้ชนะ':()=>sizeD(true),'ขาดทุนเฉลี่ยไม้แพ้':()=>sizeD(false),'RR เฉลี่ย':()=>X.rr(),'ได้เฉลี่ยกี่ R':rD,'ถือเฉลี่ย':()=>grpDetail('hold'),
 'ชนะติดกันนานสุด':()=>runD(true,false),'แพ้ติดกันนานสุด':()=>runD(false,false),'ชนะติดได้เงินมากสุด':()=>runD(true,true),'แพ้ติดเสียมากสุด':()=>runD(false,true),
 'Max DD (เงิน)':()=>X.mdd(),'Max DD (%)':()=>X.mdd(),'Max Run-up':ruD}[k];return m?m():null}
// ค่าเฉลี่ยต่อรอบ: แตกทุกวัน/สัปดาห์/เดือน/ไตรมาสในช่วงที่เลือก
function avgD(p){const K={td:'d',d:'d',w:'w',m:'m',q:'q'}[p],key=t=>{const d=D(t.t1),y=d.getUTCFullYear(),mo=d.getUTCMonth();return (K==='m'?Date.UTC(y,mo,1):K==='q'?Date.UTC(y,mo-mo%3,1):K==='d'?Date.UTC(y,mo,d.getUTCDate()):Date.UTC(y,mo,d.getUTCDate()-((d.getUTCDay()+6)%7)))/1000};
 const G=new Map();T.forEach(t=>{const k=key(t),o=G.get(k)||{p:0,n:0,w:0,v:0};o.p+=t.profit;o.n++;o.w+=t.profit>0;o.v+=t.vol||0;G.set(k,o)});const E=[...G].sort((a,b)=>a[0]-b[0]);
 const lab=k=>{const d=D(k);return K==='m'?mY(k):K==='q'?`Q${Math.floor(d.getUTCMonth()/3)+1}/${String(d.getUTCFullYear()).slice(2)}`:K==='w'?'สัปดาห์ '+dmy(k):dmy(k)};
 const NM={td:'วันที่เทรดจริง',d:'วัน',w:'สัปดาห์',m:'เดือน',q:'ไตรมาส'}[p],a=T.length?Math.max(RANGE.a,T[0].t0):0,days=Math.max(1,(Math.min(RANGE.b,NOWT)-a)/86400),per={td:E.length,d:days,w:days/7,m:days/30.44,q:days/91.31}[p];
 const b=E.reduce((x,e)=>!x||e[1].p>x[1].p?e:x,null),w=E.reduce((x,e)=>!x||e[1].p<x[1].p?e:x,null),pos=E.filter(e=>e[1].p>0).length;
 return {k:'ค่าเฉลี่ย',title:'เฉลี่ยต่อ'+NM,big:money(S0.net/Math.max(1e-9,per)),bc:cls(S0.net),sub:p==='d'?`กำไรสุทธิ ÷ ${fmt(days,0)} วันปฏิทิน (นับวันที่ไม่ได้เทรดเป็น 0 · เทรดจริง ${E.length} วัน)`:`กำไรสุทธิ ÷ ${fmt(per,1)} ${NM}`,
  ...join(kp([b&&[NM+'ที่ดีสุด',lab(b[0]),b[1].p>0?'w':'l',money(b[1].p)],w&&[NM+'ที่แย่สุด',lab(w[0]),w[1].p<0?'l':'w',money(w[1].p)],['บวก',`${pos} / ${E.length}`,'',`${pct(pos/Math.max(1,E.length)*100,0)} ของ${NM}ที่มีไม้`]]),
   {html:`<div id="xavb" style="margin-top:6px"></div>`,after:()=>{const el=document.getElementById('xavb');if(el&&E.length)periodBars(el,E.slice(-24),lab,lab,200)}},
   sec('ทุก'+NM,vtab([...E].reverse().map(([k,o])=>[lab(k),o.n,fmt(o.v,2),pct(o.w/o.n*100,0),`<b class="${cls(o.p)}">${money(o.p)}</b>`]),[NM,'ไม้','ล็อต','วินเรท','กำไร']),'ใหม่สุดอยู่บน'+(E.length>24?' · กราฟโชว์ 24 ล่าสุด':'')))}}
function symD(s){const L=T.filter(t=>t.asset===s),st=stats(L);return {k:'สินค้า',title:aTxt(s)+(ASSETN[s]?' · '+s:''),big:money(st.net),bc:cls(st.net),sub:`${st.n} ไม้ · ${fmt(lots(L),2)} ล็อต · วินเรท ${pct(st.wr,0)} · PF ${fmtF(st.pf)}`,
 ...join(kp([['ได้เฉลี่ย/ไม้',money(st.exp),cls(st.exp)],['ถือเฉลี่ย',dur(st.hold)],['Swap',money(sum(L,t=>t.swap||0)),cls(sum(L,t=>t.swap||0))],['ชื่อในโบรก',[...new Set(L.map(t=>t.sym))].join(', ')]]),mbars(L,'xmbs'),sec('แยกตามฝั่ง',bySide(L)),{html:byAcct(L)},sec('รายเดือน',byMonth(L)),sec('ได้เยอะสุด',tlist(top(L,t=>t.profit,8))),sec('เสียหนักสุด',tlist(top(L,t=>-t.profit,8))))}}
const find=k=>X[k]||(k.startsWith('r:')?()=>rowD(k.slice(2)):k.startsWith('avg:')?()=>avgD(k.slice(4)):k.startsWith('sym:')?()=>symD(k.slice(4)):null);
// ---------- เปิด/ปิด (ขยายจากตัวการ์ด) ----------
let cur=null;
const SELX='.lift[data-x],.xrow[data-x]';
function open(card){const f=find(card.dataset.x);if(!f)return;const d=f();if(!d)return;show(d,card)}
function show(d,card){close(true);
 const r=card.getBoundingClientRect();document.documentElement.style.overflow='hidden';
 document.body.insertAdjacentHTML('beforeend',`<div class="xp-s" id="xps"></div><div class="xp" id="xp" role="dialog" aria-modal="true" aria-label="${d.title}"><button class="xp-x" id="xpx" aria-label="ปิด">✕</button>
  <div class="xp-in"><div class="xp-k">${d.k||''}</div><h2>${d.title}</h2><div class="xp-big num ${d.bc||''}">${d.big||''}</div><p class="xp-sub">${d.sub||''}</p>${d.html||''}</div></div>`);
 const p=$('#xp'),s=$('#xps');Object.assign(p.style,{top:r.top+'px',left:r.left+'px',width:r.width+'px',height:r.height+'px'});card.style.visibility='hidden';
 cur={card,r};p.getBoundingClientRect();
 requestAnimationFrame(()=>{s.classList.add('on');p.classList.add('on');const m=innerWidth<=640,w=m?innerWidth:Math.min(900,innerWidth-32),top=m?Math.max(10,innerHeight*.04):24,h=innerHeight-(m?top:48);Object.assign(p.style,{top:top+'px',left:(innerWidth-w)/2+'px',width:w+'px',height:h+'px'})});
 setTimeout(()=>{p.classList.add('done');d.after&&d.after()},380);
 s.onclick=()=>close();$('#xpx').onclick=()=>close()}
function close(now){if(!cur)return;const p=$('#xp'),s=$('#xps'),{card}=cur;cur=null;document.documentElement.style.overflow='';
 if(now||!p){p&&p.remove();s&&s.remove();card.style.visibility='';return}
 const r=card.getBoundingClientRect();p.classList.remove('done');s.classList.remove('on');Object.assign(p.style,{top:r.top+'px',left:r.left+'px',width:r.width+'px',height:r.height+'px'});p.classList.add('out');
 setTimeout(()=>{p.remove();s.remove();card.style.visibility=''},360)}
window.XD={day:(k,el)=>{if(!cur)show(dayDetail(k),el)}};
document.addEventListener('click',e=>{const c=e.target.closest(SELX);if(!c||cur)return;if(e.target.closest('a,button,input,circle.sc,.tbg,.seg,.pills'))return;open(c)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&cur)close();if((e.key==='Enter'||e.key===' ')&&e.target.matches&&e.target.matches(SELX)){e.preventDefault();open(e.target)}});
// การ์ดที่กดได้ = โฟกัสด้วยคีย์บอร์ดได้
new MutationObserver(()=>$$('.lift[data-x]:not([tabindex]),.xrow[data-x]:not([tabindex])').forEach(c=>{c.tabIndex=0;c.setAttribute('role','button')})).observe(document.body,{childList:true,subtree:true});
})();
