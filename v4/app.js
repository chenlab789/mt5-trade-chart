// ===== Trade Replay v4 — ข้อมูลจาก ../data.js ที่ build.py สร้าง =====
// ข้อมูลสด LIVED (/api/live จาก Worker ที่ดึง MetaApi ทุก 15 นาที) รวมเข้ากับ data.js: ไม้ที่ data.js ยังไม่มี + ไม้ที่เปิดอยู่ตอนนี้ + เงินเข้าออกใหม่ + แท่งเทียนล่าสุด
// ไม้ที่มีทั้งสองที่ ใช้ของ data.js (มี SL จาก log/MFE ครบกว่า) · ไม่มี LIVE (เปิดในเครื่อง/ยังไม่ตั้ง) = ใช้ data.js อย่างเดียว
const LIVEAT=(()=>{if(typeof LIVED==='undefined'||!LIVED||!LIVED.acct||LIVED.at<=BUILT)return null;const A=LIVED.acct,has=new Set(RAW_TRADES.filter(t=>t.acct===A&&!t.open).map(t=>t.id));
 for(let i=RAW_TRADES.length-1;i>=0;i--)if(RAW_TRADES[i].acct===A&&RAW_TRADES[i].open)RAW_TRADES.splice(i,1);
 LIVED.trades.forEach(t=>{if(t.open||!has.has(t.id))RAW_TRADES.push(t)});
 const add=(dst,src)=>{const k=c=>c.t+'|'+c.amt,seen=new Set(dst.filter(c=>c.acct===A).map(k));src.forEach(c=>{if(!seen.has(k(c)))dst.push(c)})};
 add(RAW_CASH,LIVED.cash||[]);if(typeof RAW_OTHER!=='undefined')add(RAW_OTHER,LIVED.other||[]);
 const a=ACCTS.find(x=>x.login===A);if(a&&LIVED.info){a.balance=LIVED.info.balance;a.equity=LIVED.info.equity}
 const BB=BARS.H1?{[META.primary||'XAUUSD']:BARS}:BARS;
 for(const [as,B] of Object.entries(LIVED.bars||{})){const dst=BB[as]||(BB[as]={M15:[],H1:[],H4:[],D1:[]});for(const k of ['M15','H1','H4','D1']){const m=new Map((dst[k]||[]).map(x=>[x[0],x]));(B[k]||[]).forEach(x=>m.set(x[0],x));dst[k]=[...m.values()].sort((x,y)=>x[0]-y[0])}}
 return LIVED.at})();
// แท่งเทียนต่อสินค้า {asset:{M15,H1,H4,D1}} (data.js รุ่นเก่า = สินค้าเดียว {M15,H1,..} -> ห่อเป็นของสินค้าหลัก)
const BA=BARS.H1?{[META.primary||'XAUUSD']:BARS}:BARS,NOB={M15:[],H1:[],H4:[],D1:[]},barsOf=a=>BA[a]||NOB;
if(typeof BARS_M15!=='undefined')for(const a in BARS_M15)if(BA[a])BA[a].M15=BARS_M15[a]; // แท่ง 15 นาทีแยกไฟล์ โหลดเฉพาะหน้าไม้ทั้งหมด
// ชื่อสินค้า: ชื่อกลางจาก build.py (GOLD#/GOLD24-7# = XAUUSD) · ตัวที่ไม่รู้จัก = ใช้รหัสตรงๆ
const ASSETN={XAUUSD:'ทอง',XAGUSD:'เงิน',BTCUSD:'Bitcoin',ETHUSD:'Ethereum',US500:'S&P 500',US30:'Dow Jones',US100:'Nasdaq 100',USTEC:'Nasdaq 100',OIL:'น้ำมัน',USOIL:'น้ำมัน',UKOIL:'น้ำมันเบรนท์',GER40:'DAX'};
const assetOf=t=>t.asset||(/GOLD|XAU/i.test(t.sym||'')?'XAUUSD':String(t.sym||'?').replace(/(Cash)?[#.\-_].*$/i,'').toUpperCase()),aName=a=>ASSETN[a]?`${ASSETN[a]} <span class="m">${a}</span>`:a,aTxt=a=>ASSETN[a]||a;
RAW_TRADES.forEach(t=>t.asset=assetOf(t));
const ls=(k,d)=>{try{return localStorage.getItem(k)??d}catch(e){return d}},lset=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
// ----- ตั้งค่า (จำใน localStorage) -----
const SET_DEF={maxLot:META.maxLot||0.01,maxOpen:5,slDay:2,revMin:30,rules:{rev:true,add:false,lot:true,nosl:true},hide:false,vaultPct:+(META.vaultPct||0),battle:null,vault:null}; // vaultPct 0 = ไม่ใช้กฎโยกกำไร (ค่าเริ่มจาก config "vault_pct" · แก้ในหน้าตั้งค่า)
const SET=(()=>{try{const s=JSON.parse(ls('v4-set','{}'));return {...SET_DEF,...s,rules:{...SET_DEF.rules,...(s.rules||{})}}}catch(e){return structuredClone(SET_DEF)}})();
const saveSet=()=>lset('v4-set',JSON.stringify(SET));
// ----- บัญชี + ช่วงเวลา -----
const LIVE=ACCTS.find(a=>a.equity>0&&!a.cash_only&&RAW_TRADES.some(t=>t.acct===a.login))||ACCTS.filter(a=>!a.cash_only&&RAW_TRADES.some(t=>t.acct===a.login)).at(-1)||ACCTS.find(a=>a.equity>0&&!a.cash_only)||ACCTS.filter(a=>!a.cash_only).at(-1)||ACCTS.at(-1); // พอร์ตรบ = บัญชีที่มีเงิน+มีไม้ (ไม่ใช่ vault)
// ค่าเริ่มต้นหาเองจากข้อมูล (ไม่ฝังเลขบัญชีในโค้ด): พอร์ตรบ = บัญชีที่มีเงินอยู่ · vault = ปลายทางที่พอร์ตรบโอนออกไปบ่อยสุด
if(!SET.battle)SET.battle=LIVE.login;
if(!SET.vault){const c={};RAW_CASH.filter(x=>x.acct===SET.battle&&x.amt<0).forEach(x=>{const m=/transfer to\s*(\d+)/i.exec(x.note||'');if(m)c[m[1]]=(c[m[1]]||0)+1});const top=Object.entries(c).sort((a,b)=>b[1]-a[1])[0];SET.vault=top?+top[0]:0}
let SEL=ls('v4-acct',String(LIVE.login));if(SEL!=='all'&&!ACCTS.some(a=>String(a.login)===SEL))SEL=String(LIVE.login);
// ช่วงสำเร็จรูป = นับเป็นเดือนปฏิทิน: 1 เดือน = วันที่ 1 ถึงวันนี้ · 3 เดือน = 2 เดือนก่อนเต็มเดือน + เดือนนี้ถึงวันนี้ ฯลฯ
// ‹ › เลื่อนย้อนทีละช่วง (v4-off = ย้อนกี่เดือน) ช่วงย้อนหลัง = วันที่ 1 ถึงสิ้นเดือน
// จุดเปลี่ยน = เวลาที่ถือเป็นจุดตั้งต้นใหม่ (ตั้งในหน้าตั้งค่า หรือ config "pivot") รูปแบบ YYYY-MM-DDTHH:MM เวลาเดียวกับไม้ · ไม่ตั้ง = ไม่มีปุ่ม/หมุด
const PIVS=String(SET.pivot||META.pivot||'').trim().replace(' ','T'),PIV=(()=>{if(!PIVS)return null;const v=Date.parse((PIVS.length<=10?PIVS+'T00:00':PIVS.slice(0,16))+':00Z')/1000;return isNaN(v)?null:v})();
const PSHORT={m1:'1M',m3:'3M',m6:'6M',m12:'1Y',pv:'จุดเปลี่ยน',all:'ทั้งหมด'}; // มือถือ: ป้ายสั้น ให้ครบในแถวเดียว
const PERS=[['m1','1 เดือน',1],['m3','3 เดือน',3],['m6','6 เดือน',6],['m12','12 เดือน',12],...(PIV?[['pv','ตั้งแต่จุดเปลี่ยน',0]]:[]),['all','ทั้งหมด',0]];
let PER=ls('v4-per','all');PER={d30:'m1',d90:'m3',d365:'m12'}[PER]||PER;const OFF=Math.max(0,+ls('v4-off','0')||0);const CF=ls('v4-from',''),CT=ls('v4-to','');if(PER==='custom'?!(CF&&CT):!PERS.some(p=>p[0]===PER))PER='all';
const dStart=k=>Date.parse(k+'T00:00:00Z')/1000; // วันที่ YYYY-MM-DD -> วินาที (สเกลเวลาเครื่องเดียวกับไม้)
const ASSETS=[...new Set(RAW_TRADES.map(t=>t.asset))].sort((a,b)=>RAW_TRADES.filter(t=>t.asset===b).length-RAW_TRADES.filter(t=>t.asset===a).length);
let SYM=ls('v4-sym','all');if(SYM!=='all'&&!ASSETS.includes(SYM))SYM='all';
const PRIMARY=SYM!=='all'?SYM:(META.primary&&BA[META.primary]?META.primary:ASSETS.find(a=>BA[a])||ASSETS[0]);
// สกุลเงิน: แต่ละบัญชีใช้สกุลของตัวเอง · "ทุกบัญชี" รวมเฉพาะบัญชีสกุลหลัก (สกุลที่มีไม้เยอะสุด) ไม่เอาคนละสกุลมาบวกกัน
const CURA=Object.fromEntries(ACCTS.map(a=>[a.login,(a.currency||'USD').toUpperCase()]));
const MAINCUR=(()=>{const c={};ACCTS.forEach(a=>{c[CURA[a.login]]=(c[CURA[a.login]]||0)+1+RAW_TRADES.filter(t=>t.acct===a.login).length});return Object.entries(c).sort((a,b)=>b[1]-a[1])[0]?.[0]||'USD'})();
const CURSYM={USD:'$',USC:'¢',USX:'¢',EUR:'€',EUC:'€¢',GBP:'£',JPY:'¥',THB:'฿',AUD:'A$',CAD:'C$',NZD:'NZ$',SGD:'S$',CHF:'CHF ',HKD:'HK$',INR:'₹',IDR:'Rp',MYR:'RM',VND:'₫',PHP:'₱',CNY:'¥',CNH:'¥',ZAR:'R',BTC:'₿'};
const csym=c=>CURSYM[c]??(c+' '),OTHERCUR=ACCTS.filter(a=>CURA[a.login]!==MAINCUR);
const inSel=x=>SEL==='all'?(CURA[x.acct]??MAINCUR)===MAINCUR:String(x.acct)===SEL,inSelT=t=>inSel(t)&&(SYM==='all'||t.asset===SYM),ACC=SEL==='all'?null:+SEL,MAXLOT=SET.maxLot,TZ=+(META.tz??7);
const ANAME=Object.fromEntries(ACCTS.map(a=>[a.login,a.name||('#'+a.login)])),SELNAME=SEL==='all'?'ทุกบัญชี':ANAME[ACC];
const CUR=SEL==='all'?MAINCUR:CURA[ACC]||'USD',CS=csym(CUR);
const NOWT=Math.max(Math.floor(Date.now()/1000)+(+(META.tz??7))*3600-86400,...RAW_TRADES.map(t=>t.t1||t.t0),...Object.values(BA).map(b=>b.H1.length?b.H1.at(-1)[0]:0)); // ไม่มีไม้/แท่ง = ใช้เวลาตอนนี้
const TALL=RAW_TRADES.filter(t=>!t.open&&inSelT(t)).sort((a,b)=>a.t1-b.t1);
// ช่วงเวลา: ปุ่มสำเร็จรูปนับย้อนจากข้อมูลล่าสุด · เลือกวันที่เอง = ตั้งแต่ 00:00 วันแรก ถึง 24:00 วันสุดท้าย
const NOWD=new Date((Math.floor(Date.now()/1000)+TZ*3600)*1000),NOWY=NOWD.getUTCFullYear(),NOWM=NOWD.getUTCMonth(),mS=(y,m)=>Date.UTC(y,m,1)/1000;
const pRange=(k,off=0)=>{const p=PERS.find(x=>x[0]===k);if(k==='pv')return {a:PIV,b:NOWT};if(p[2]){const e=NOWM-off,a=mS(NOWY,e-p[2]+1);return {a,b:off?mS(NOWY,e+1):Math.max(NOWT,Date.UTC(NOWY,NOWM,NOWD.getUTCDate()+1)/1000)}}return {a:TALL.length?Math.min(TALL[0].t0,...TALL.map(t=>t.t0)):NOWT,b:NOWT}};
const RANGE=PER==='custom'?{a:dStart(CF),b:dStart(CT)+86400}:pRange(PER,PER==='all'?0:OFF);
const T=TALL.filter(t=>t.t1>RANGE.a&&t.t1<=RANGE.b),OPEN=RAW_TRADES.filter(t=>t.open&&inSelT(t));
// ----- เตรียมไม้: ทิศ, ระยะวิ่ง, SL/TP, R -----
// SL มาจาก build.py: sl0 = SL แรกที่รู้ (คิด R), sl = SL สุดท้าย, slsrc = h โดน SL / s จดตอน build / l ประมาณจาก log / o ตอนกดเปิด
const num=(s,re)=>{const m=re.exec(s||'');return m?+m[1]:null};
for(const t of [...TALL,...OPEN]){t.ppt=t.ppu||t.vol*(t.cs||1);t.dir=t.side==='buy'?1:-1;t.mv=(t.exit-t.entry)*t.dir;
 t.slHit=/\[sl/i.test(t.comment||'');t.tpHit=/\[tp/i.test(t.comment||'');
 t.slp=num(t.comment,/\[sl\s*([\d.]+)/i)||t.sl;t.tpp=num(t.comment,/\[tp\s*([\d.]+)/i)||t.tp;
 t.sl0=t.sl0||t.slp;t.slEst=!t.slHit&&t.slsrc==='l';
 const risk=t.sl0?(t.entry-t.sl0)*t.dir*t.ppt:null;t.risk=risk;t.R=risk>0?t.profit/risk:null}
T.forEach((t,i)=>{t.i=i+1;t.flags=[];
 if(t.vol>MAXLOT+1e-9)t.flags.push('lot');
 if(TALL.some(o=>o.acct===t.acct&&o.profit<0&&o.t1<=t.t0&&t.t0-o.t1<=SET.revMin*60))t.flags.push('rev');
 if(TALL.some(o=>o!==t&&o.acct===t.acct&&o.side===t.side&&o.t0<t.t0&&o.t1>t.t0&&(t.entry-o.entry)*t.dir<0))t.flags.push('add');
 if(t.profit<0&&!t.slHit&&-t.mv/t.entry*100>0.5)t.flags.push('nosl')});
function applyRules(){T.forEach(t=>t.fl=t.flags.filter(f=>SET.rules[f]))}applyRules();
const FLN={rev:'แก้มือ',add:'เติมไม้สวนทาง',lot:'lot เกิน',nosl:'ไม่ตัดขาดทุน'};
const FLD={rev:`เปิดไม้ใหม่ภายใน ${SET.revMin} นาทีหลังปิดไม้แพ้`,add:'เปิดฝั่งเดิมเพิ่มตอนไม้ที่ถืออยู่ติดลบ',lot:`เปิดใหญ่กว่า ${MAXLOT} lot`,nosl:'ปิดขาดทุนเกิน 0.5% ของราคาโดยไม่โดน SL'};
// ===== helpers =====
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const D=t=>new Date(t*1000),pad=n=>String(n).padStart(2,'0');
const TM=['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'],TD=['อา.','จ.','อ.','พ.','พฤ.','ศ.','ส.'];
const dmy=t=>{const d=D(t);return d.getUTCDate()+'/'+(d.getUTCMonth()+1)},mY=t=>{const d=D(t);return (d.getUTCMonth()+1)+'/'+d.getUTCFullYear()},hm=t=>{const d=D(t);return pad(d.getUTCHours())+':'+pad(d.getUTCMinutes())},dts=t=>dmy(t)+' '+hm(t);
const dkey=t=>D(t).toISOString().slice(0,10),TODAY=dkey(Math.floor(Date.now()/1000)+TZ*3600);
const rangeTxt=r=>{const a=D(r.a),b=D(r.b-1),y=a.getUTCFullYear()!==b.getUTCFullYear();return `${a.getUTCDate()}/${a.getUTCMonth()+1}${y?'/'+a.getUTCFullYear():''} – ${b.getUTCDate()}/${b.getUTCMonth()+1}/${b.getUTCFullYear()}`};
const PERNAME=PER==='custom'?'ช่วงที่เลือก':PERS.find(p=>p[0]===PER)[1],RANGETXT=rangeTxt(RANGE);
const NF={},fmt=(n,d=2)=>(NF[d]||(NF[d]=new Intl.NumberFormat('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}))).format(n);
const cls=v=>v>0?'w':v<0?'l':'m';
const dur=s=>{const h=s/3600;return h<1?Math.round(h*60)+' นาที':h<48?h.toFixed(1)+' ชม.':(h/24).toFixed(1)+' วัน'};
const sum=(a,f)=>a.reduce((s,x)=>s+f(x),0),avg=(a,f)=>a.length?sum(a,f)/a.length:0;
const VAULT=(()=>{if(!(SET.vaultPct>0))return null;const L=RAW_TRADES.filter(t=>!t.open&&t.acct===SET.battle);if(!L.length)return null;const gw=L.filter(t=>t.profit>0).reduce((a,t)=>a+t.profit,0),
 tr=RAW_CASH.filter(c=>c.acct===SET.battle&&c.amt<0&&new RegExp('transfer to\\s*'+SET.vault,'i').test(c.note||'')).sort((a,b)=>a.t-b.t),done=-tr.reduce((a,c)=>a+c.amt,0),target=gw*SET.vaultPct/100;
 const lastT=tr.at(-1),since=L.filter(t=>t.profit>0&&(!lastT||t.t1>lastT.t)).reduce((a,t)=>a+t.profit,0);return {gw,target,done,owe:target-done,tr,lastT,since}})();
const fmtP=v=>v==null?'–':fmt(v,Math.abs(v)<10?5:Math.abs(v)<100?3:2),PXTXT=()=>{const H=barsOf(PRIMARY).H1;return H.length?`${aTxt(PRIMARY)} ${fmtP(H.at(-1)[4])}`:''};
const fmtF=f=>f==null?'–':fmt(f),fmtR=r=>r==null?'–':(r>0?'+':r<0?'−':'')+fmt(Math.abs(r),1)+'R';
// เงินเข้า-ออก นับทั้งหมดของบัญชีที่เลือก (ไม่ขึ้นกับช่วงเวลา)
// RAW_OTHER = ปันผล/ค่าธรรมเนียม/ปรับยอด (เงินพอร์ตเปลี่ยนจริง แต่ไม่ใช่ไม้ ไม่ใช่ฝาก/ถอน)
const OTHER=(typeof RAW_OTHER!=='undefined'?RAW_OTHER:[]).filter(inSel);
// ประเภทเงินเข้า-ออก จากหมายเหตุของ XM:
//  CD-/EXP05- = ฝากจริง · CW- = ถอนจริง · CW-ERR + CN-ERR = กดถอนแล้ว error ยกเลิกทันที (มาคู่วินาทีเดียวกัน ยอดเท่ากัน) -> ตัดทิ้ง ไม่โชว์
//  Transfer to/from <vault> = โยกเข้า/ออก vault · <บัญชีที่แอปดู> = โอนภายใน (ดูทุกบัญชี = หักล้างกัน ไม่นับ)
//  Transfer อื่นๆ = บัญชีเก่าของตัวเองที่แอปไม่ได้ดู · (MW) เข้า = เงินรางวัล XM (build.py ย้ายเป็น kind other)
const TRK=new Set(ACCTS.map(a=>a.login));
// โปรไฟล์โบรกต่อบัญชี (build.py ใส่ให้จากชื่อ server) · กฎรหัสหมายเหตุ/ช่องทางเงินใช้เฉพาะ XM · โบรกอื่น = ดูบวก/ลบ + transfer
const BRK=Object.fromEntries(ACCTS.map(a=>[a.login,a.broker||'generic'])),isXM=c=>BRK[c.acct]==='xm',HASXM=ACCTS.some(a=>a.broker==='xm'&&inSel({acct:a.login}));
// ยกไปยกกลับ: โอนออกไปบัญชีหนึ่ง แล้วยอดเท่าเดิมกลับจากบัญชีเดียวกันใน 60 วัน (เช่น ย้ายไปทำเงื่อนไขเข้ากลุ่ม) = เงินก้อนเดิม ไม่ใช่ทุนใหม่ · RTP = รายการ -> คู่ของมัน
const RTP=(()=>{const P=new Map(),op=[];for(const c of [...RAW_CASH].sort((a,b)=>a.t-b.t)){const m=/transfer\s+(?:to|from)\s*(\d+)/i.exec(c.note||'');if(!m||/\(MW\)/i.test(c.note))continue;const o=+m[1];if(o===+SET.vault||TRK.has(o))continue;
 if(c.amt<0){op.push({c,o});continue}const i=op.findIndex(x=>x.o===o&&x.c.acct===c.acct&&Math.abs(x.c.amt+c.amt)<0.005&&c.t-x.c.t<=60*86400);if(i<0)continue;const x=op.splice(i,1)[0].c;P.set(x,c);P.set(c,x)}return P})();
function ckind(c){if(RTP.has(c))return 'rt';const n=c.note||'';let m;if(isXM(c)){if(/^C[WN]-ERR/i.test(n))return 'err';if(/^(CD|EXP\d*)-/i.test(n))return 'dep';if(/^CW-/i.test(n))return 'wd';
 if(/\(MW\)/i.test(n))return c.amt>0?'dep':'wd'} // MW = กระเป๋าเงินในหน้าสมาชิก XM: เงินจากกระเป๋ามึงผ่านทางนี้ = ฝาก
 if((m=/transfer\s+(?:to|from)\s*(\d+)/i.exec(n))){const o=+m[1];if(o===+SET.vault)return SEL==='all'&&TRK.has(o)?'int':'vault';if(TRK.has(o))return SEL==='all'?'int':'trk';return 'own'}return c.amt>0?'dep':'wd'}
// ช่องทางเงิน จากรหัสท้ายหมายเหตุ XM: -BWR = ธนาคาร (โอน/QR/Mobile Banking) · -BC = คริปโต · (MW) = กระเป๋า XM · EXP06/EXP01 = XM ล้างยอดติดลบ (build.py ย้ายเป็น kind other)
// (เทียบกับรายการฝาก-ถอนที่ XM ส่งเมลมา 24/6: CD-...-BC = Cryptocurrencies, CD-...-BWR = Mobile Banking/Online Bank Transfer)
function cmeth(c){const n=c.note||'';let m;if(!isXM(c))return 'other';if((m=/^(?:CD|EXP\d*|CW)-[A-Z0-9]+-(BC|BWR)\b/i.exec(n)))return m[1].toUpperCase()==='BC'?'crypto':'bank';if(/\(MW\)/i.test(n))return 'wallet';return 'other'}
const CMN={bank:'ธนาคาร',crypto:'คริปโต',wallet:'กระเป๋า XM',other:'ไม่ระบุช่องทาง'};
// XM: ถอนต้องคืนช่องทางที่ฝากจนครบยอดฝากของช่องทางนั้นก่อน ส่วนเกิน (กำไร) ถึงจะเลือกช่องทางได้
const SRC=(()=>{const o={};for(const c of RAW_CASH){const k=ckind(c);if(k!=='dep'&&k!=='wd')continue;const m=cmeth(c),r=o[m]||(o[m]={dep:0,wd:0,n:0,last:0});
 if(k==='dep')r.dep+=c.amt;else r.wd-=c.amt;r.n++;r.last=Math.max(r.last,c.t)}for(const r of Object.values(o))r.owe=Math.max(0,r.dep-r.wd);return o})();
const CKN={dep:'ฝากจริง',wd:'ถอนจริง',err:'ถอนแล้ว error ยกเลิก',vault:'vault',trk:'โอนกับบัญชีอื่นที่แอปดู',own:'โอนกับบัญชีเก่า/กระเป๋า XM',rt:'ยกไปยกกลับ ไม่นับ',int:'โอนภายใน (หักล้างกัน)'};
// แยกยอด: ทุน (เข้า) / ออก ไม่นับโอนภายใน · DEP − WD = เงินเข้าออกสุทธิเสมอ (กำไรจริงไม่เพี้ยน)
function flows(C){const o={dep:0,wd:0,vault:0,own:0,trk:0,in:0,out:0,n:0};const S=new Set(C);for(const c of C){let k=ckind(c);if(k==='int'||k==='err')continue;if(k==='rt'){if(S.has(RTP.get(c)))continue;k='own'}o.n++; // ช่วงเวลาที่มีแค่ขาเดียว ต้องนับ ไม่งั้นกำไรจริงช่วงนั้นเพี้ยน
 if(k==='dep')o.dep+=c.amt;else if(k==='wd'||k==='rev')o.wd-=c.amt;else o[k]+=c.amt;
 if(k==='dep')o.in+=c.amt;else if(k==='wd'||k==='rev')o.out-=c.amt;else if(c.amt>0)o.in+=c.amt;else o.out-=c.amt}return o}
const CASH=RAW_CASH.filter(inSel),FL=flows(CASH),DEP=Math.max(1,FL.in),WD=FL.out,EQ=sum(ACCTS.filter(a=>inSel({acct:a.login})),a=>a.equity||0);
// โหมดซ่อนยอดเงิน: ทุกตัวเลขเงินแสดงเป็น % ของเงินฝากรวม
const money=(v,sign=true)=>SET.hide?(v<0?'−':sign&&v>0?'+':'')+fmt(Math.abs(v)/PBASE*100,1)+'%':(v<0?'−⁠':sign&&v>0?'+⁠':'')+CS+fmt(Math.abs(v)); // ⁠ = ห้ามตัดบรรทัดระหว่างเครื่องหมายกับ $
const moneyC=(v,cur)=>(v<0?'−':v>0?'+':'')+csym(cur)+fmt(Math.abs(v)); // เมนูบัญชี: แต่ละบัญชีโชว์สกุลของตัวเอง
function stats(L){const W=L.filter(t=>t.profit>0),Lo=L.filter(t=>t.profit<=0),gw=sum(W,t=>t.profit),gl=-sum(Lo,t=>t.profit);
 let c=0,pk=0,dd=0,sw=0,sl=0,mw=0,ml=0;for(const t of L){c+=t.profit;pk=Math.max(pk,c);dd=Math.min(dd,c-pk);if(t.profit>0){sw++;sl=0;mw=Math.max(mw,sw)}else{sl++;sw=0;ml=Math.max(ml,sl)}}
 const aw=avg(W,t=>t.profit),al=-avg(Lo,t=>t.profit),Wm=W.filter(t=>t.mfe>0),RR=L.filter(t=>t.R!=null);
 return {n:L.length,w:W.length,wr:L.length?W.length/L.length*100:0,net:gw-gl,gw,gl,pf:gl?gw/gl:null,rr:al?aw/al:null,aw,al,exp:L.length?(gw-gl)/L.length:0,dd,mw,ml,
  best:L.reduce((b,t)=>!b||t.profit>b.profit?t:b,null),worst:L.reduce((b,t)=>!b||t.profit<b.profit?t:b,null),hold:avg(L,t=>t.t1-t.t0),
  cap:Wm.length?avg(Wm,t=>Math.min(1,t.mv/t.mfe))*100:0,left:sum(L.filter(t=>t.mfe!=null),t=>Math.max(0,t.mfe-t.mv)*t.ppt),
  nR:RR.length,avgR:RR.length?avg(RR,t=>t.R):null,expR:RR.length?avg(RR,t=>t.R):null}}
const ALL=stats(T);
// Max DD จาก balance จริงต่อบัญชี ในช่วงที่เลือก (ฝาก/ถอนไม่นับเป็นการร่วง) · ดูทุกบัญชี = บัญชีที่ร่วงหนักสุด
const BAL=(()=>{const inT=new Set(T),out={mdd:0,mddP:0,R:[],RT:new Map()};
 for(const a of new Set(T.map(t=>t.acct))){let bal=0,pk=0,started=false;const ev=[...RAW_CASH.filter(c=>c.acct===a).map(c=>({t:c.t,c:c.amt})),...(typeof RAW_OTHER!=='undefined'?RAW_OTHER:[]).filter(c=>c.acct===a).map(c=>({t:c.t,c:c.amt})),...TALL.filter(t=>t.acct===a).map(t=>({t:t.t1,tr:t}))].sort((x,y)=>x.t-y.t);
  for(const e of ev){if(e.c!=null){bal+=e.c;pk=Math.max(pk+e.c,bal);continue}if(!inT.has(e.tr)){bal+=e.tr.profit;pk=bal;continue}
   if(!started){started=true;pk=bal}if(bal>=10){out.R.push(Math.max(-.99,e.tr.profit/bal));out.RT.set(e.tr,out.R.at(-1))}/* balance < $10 (พอร์ตแตก) = % เพี้ยนเป็นล้าน ไม่นับใน Sharpe/AHPR */bal+=e.tr.profit;if(bal>pk)pk=bal;const p=pk>0?Math.min(100,(pk-bal)/pk*100):0;if(pk-bal>out.mdd){out.mdd=pk-bal;out.mddP=p}}}
 return out})();
// สถานะวันนี้ (ใช้ทั้งหน้าสรุปและหน้าวินัย)
const TODAYL=TALL.filter(t=>dkey(t.t1)===TODAY),SLTODAY=TODAYL.filter(t=>t.slHit).length;
const OPENRISK=OPEN.length?{noSL:OPEN.filter(t=>!(t.risk>0)&&!t.slp).length,loss:sum(OPEN.filter(t=>t.slp),t=>(t.slp-t.entry)*t.dir*t.ppt)}:null;

// ===== กำไรรายวันตามเงินในพอร์ต (equity สิ้นวัน เทียบเมื่อวาน หักฝาก/ถอน) =====
// equity(E) = ฝาก/ถอนถึง E + กำไรไม้ที่ปิดแล้วถึง E + ไม้ที่ยังเปิดตอน E คิดจากราคาปิดแท่ง 1H สุดท้ายก่อน E
// วัน = 00:00–24:00 ตามเวลาเครื่อง (UTC+7) · วันนี้ใช้ราคาล่าสุด + ไม้ที่เปิดอยู่จริง
// ราคาปิดแท่ง 1H สุดท้ายที่ปิดก่อนเวลา E ของสินค้านั้น (ไม่มีแท่ง = null)
function pxAt(asset,E){const H=barsOf(asset).H1;let lo=0,hi=H.length-1,r=-1;while(lo<=hi){const m=(lo+hi)>>1;if(H[m][0]+3600<=E){r=m;lo=m+1}else hi=m-1}return r<0?null:H[r][4]}
const flt=(t,E)=>{const p=pxAt(t.asset,E);return p==null?0:(p-t.entry)*(t.side==='buy'?1:-1)*(t.ppu||t.vol*(t.cs||1))};
function dailyPL(){const H=barsOf(PRIMARY).H1;
 const TR=RAW_TRADES.filter(inSelT),CA=RAW_CASH.filter(inSel),OT=SYM==='all'?OTHER:[],nowT=Math.min(Math.floor(Date.now()/1000)+TZ*3600,Math.max(NOWT,H.length?H.at(-1)[0]+3600:NOWT));
 if(!TR.length&&!CA.length)return new Map();
 const f0=D(Math.min(...TR.map(t=>t.t0),...CA.map(c=>c.t)));let s=Date.UTC(f0.getUTCFullYear(),f0.getUTCMonth(),f0.getUTCDate())/1000;
 let prev=0;const out=new Map();
 for(;s<nowT;s+=86400){const E=Math.min(s+86400,nowT),live=E===nowT;
  let eq=0,cash=0,real=0,flo=0,nC=0,nO=0,oth=0;
  for(const c of CA)if(c.t<=E){eq+=c.amt;if(c.t>s)cash+=c.amt}
  for(const c of OT)if(c.t<=E){eq+=c.amt;if(c.t>s){oth+=c.amt}}
  for(const t of TR){if(t.t0>E)continue;
   if(!t.open&&t.t1<=E){eq+=t.profit;if(t.t1>s){nC++;real+=t.profit}}
   else{const f=(t.open&&live)?t.profit:flt(t,E);eq+=f;flo+=f;nO++}}
  out.set(dkey(s),{pl:eq-prev-cash,eq,cash,real,flo,nC,nO,oth,live});prev=eq}
 return out}
// ===== เงินเข้า-ออก ตามช่วงที่เลือก =====
// เงินต้นช่วง = เงินในพอร์ตสิ้นวันก่อนวันแรกของช่วง · ท้ายช่วง = สิ้นวันสุดท้ายของช่วง (วันนี้ = ราคาล่าสุด) ทั้งคู่จาก dailyPL
// กำไรจริงช่วงนี้ = ท้ายช่วง − ต้นช่วง − (ฝาก − ถอน)
const PCASH=(()=>{const all=PER==='all',a0=all?-Infinity:dStart(dkey(RANGE.a)),b0=RANGE.b,C=CASH.filter(c=>c.t>=a0&&c.t<=b0);
 const F=flows(C),dep=F.in,wd=F.out;let e0=0,e1=EQ;
 if(!all||b0<NOWT-1||SYM!=='all'){const DP=dailyPL(),sk=all?'':dkey(a0),ek=dkey(b0-1),endNow=b0>=NOWT-1;
  // ใช้ equity จาก dailyPL ทั้งต้นและท้ายช่วง -> กำไรช่วงนี้ = ผลรวมปฏิทินรายวันในช่วง (ทุกบัญชีมีส่วนต่าง x ที่ยังไม่รู้ที่มา ใช้ EQ จริงปนจะเพี้ยน)
  e1=null;for(const [k,o] of DP){if(!all&&k<sk)e0=o.eq;if(k<=ek)e1=o.eq}if(e1==null)e1=e0}
 return {all,C,F,dep,wd,e0,e1,pl:e1-e0-(dep-wd)}})();
// ฐานคิด % : ดูทั้งหมด = เงินเข้ารวม · เลือกช่วง = เงินต้นช่วง + เงินเข้าในช่วง (เดิมใช้ยอดฝากตลอดอายุเสมอ ช่วงสั้น % ต่ำเกินจริง)
const PBASE=PCASH.all?DEP:Math.max(1,PCASH.e0+PCASH.dep),PBLAB=PCASH.all?'ของเงินฝาก':'ของทุนช่วงนี้';
// ===== nav (ทุกหน้าใช้ร่วมกัน) =====
const IC={gear:'<svg viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round"><path d="M12.22 2h-.44a2 2 0 00-2 2v.18a2 2 0 01-1 1.73l-.43.25a2 2 0 01-2 0l-.15-.08a2 2 0 00-2.73.73l-.22.38a2 2 0 00.73 2.73l.15.1a2 2 0 011 1.72v.51a2 2 0 01-1 1.74l-.15.09a2 2 0 00-.73 2.73l.22.38a2 2 0 002.73.73l.15-.08a2 2 0 012 0l.43.25a2 2 0 011 1.73V20a2 2 0 002 2h.44a2 2 0 002-2v-.18a2 2 0 011-1.73l.43-.25a2 2 0 012 0l.15.08a2 2 0 002.73-.73l.22-.39a2 2 0 00-.73-2.73l-.15-.08a2 2 0 01-1-1.74v-.5a2 2 0 011-1.74l.15-.09a2 2 0 00.73-2.73l-.22-.38a2 2 0 00-2.73-.73l-.15.08a2 2 0 01-2 0l-.43-.25a2 2 0 01-1-1.73V4a2 2 0 00-2-2z"/><circle cx="12" cy="12" r="3"/></svg>',
 share:'<svg viewBox="0 0 24 24"><path d="M12 15V3M7 8l5-5 5 5M5 13v7h14v-7"/></svg>',
 side:'<svg viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/></svg>',
 wallet:'<svg class="ci" viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="14" rx="3"/><path d="M3 10h18M16 15h2"/></svg>',
 box:'<svg class="ci" viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/></svg>',back:'<svg viewBox="0 0 24 24"><path d="M9 14L4 9l5-5M4 9h11a5 5 0 010 10h-3"/></svg>'};
const TABI={"index":'<path d="M4 19V5M4 19h16M8 15V9M12 15V6M16 15v-4"/>',"trades":'<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',"stats":'<path d="M12 3a9 9 0 109 9h-9z"/><path d="M15 3.5A9 9 0 0120.5 9H15z"/>',"discipline":'<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>'};
function nav(page,title,right='',opt={}){const navC=()=>{const v=ls('v4-nav','');return v==='c'||(v===''&&innerWidth<1400)};document.documentElement.classList.toggle('nc',navC()); /* ไม่เคยกดเอง: จอแคบกว่า 1400 หดให้เอง */const P=[['index','สรุป'],['trades','ไม้ทั้งหมด'],['stats','สถิติ'],['discipline','วินัย']];
 const net=a=>sum(RAW_TRADES.filter(t=>!t.open&&t.acct===a.login),t=>t.profit),allNet=sum(RAW_TRADES.filter(t=>!t.open&&(CURA[t.acct]??MAINCUR)===MAINCUR),t=>t.profit),live=a=>a&&(a.equity>0||RAW_TRADES.some(t=>t.open&&t.acct===a.login));
 const menu=[...ACCTS].reverse().map(a=>`<div data-a="${a.login}" class="${String(a.login)===SEL?'on':''}"><span><i class="dd${live(a)?' live':''}"></i>${a.name||a.login}<small>#${a.login}</small></span><b class="num ${cls(net(a))}">${SET.hide?money(net(a)):moneyC(net(a),CURA[a.login])}</b></div>`).join('')+
  `<div data-a="all" class="${SEL==='all'?'on':''}" style="border-top:1px solid var(--sep)"><span><i class="dd" style="background:transparent;border:1.5px solid #86868b"></i>ทุกบัญชีรวมกัน${OTHERCUR.length?`<small>${MAINCUR}</small>`:''}</span><b class="num ${cls(allNet)}">${SET.hide?money(allNet):moneyC(allNet,MAINCUR)}</b></div>`;
 const sn=x=>sum(RAW_TRADES.filter(t=>!t.open&&inSel(t)&&(x==='all'||t.asset===x)),t=>t.profit),sc=x=>RAW_TRADES.filter(t=>!t.open&&inSel(t)&&(x==='all'||t.asset===x)).length;
 const smenu=ASSETS.filter(x=>sc(x)).map(x=>`<div data-s="${x}" class="${x===SYM?'on':''}"><span>${aTxt(x)}<small>${x} · ${sc(x)} ไม้</small></span><b class="num ${cls(sn(x))}">${money(sn(x))}</b></div>`).join('')+
  `<div data-s="all" class="${SYM==='all'?'on':''}" style="border-top:1px solid var(--sep)"><span>ทุกสินค้ารวมกัน<small>${sc('all')} ไม้</small></span><b class="num ${cls(sn('all'))}">${money(sn('all'))}</b></div>`;
 const symBtn=ASSETS.length>1?`<div style="position:relative"><span class="acct" id="syb" title="สินค้า">${IC.box}<span class="t">${SYM==='all'?'ทุกสินค้า':aTxt(SYM)}</span> <svg viewBox="0 0 24 24" style="width:11px;height:11px;stroke:#424245;fill:none;stroke-width:2.6"><path d="M6 9l6 6 6-6"/></svg></span><div class="amenu" id="sm">${smenu}</div></div>`:'';
 const minD=TALL.length?dkey(TALL[0].t0):TODAY;
 const STEP=PER[0]==='m',canOld=STEP&&TALL.length&&RANGE.a>TALL[0].t1;
 const pills=opt.per===false?'':`<span class="rng num${STEP?' st':''}">${STEP?`<i id="pold" class="${canOld?'':'dis'}" title="ช่วงก่อนหน้า">‹</i>`:''}<span id="rng">${RANGETXT}</span>${STEP?`<i id="pnew" class="${OFF?'':'dis'}" title="ช่วงถัดไป">›</i>`:''}</span><div class="pills" id="per">${PERS.map(([k,l])=>`<b data-p="${k}" class="${k===PER?'on':''}" title="${rangeTxt(pRange(k))}"><span class="pl">${l}</span><span class="ps">${PSHORT[k]}</span></b>`).join('')}<b data-p="custom" class="pc${PER==='custom'?' on':''}" title="เลือกวันที่"><span class="pl">เลือกวันที่</span><svg class="ps" viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg></b></div>`+
  `<div class="dpop" id="dpop"></div>`;
 document.body.insertAdjacentHTML('afterbegin',`<nav class="gn"><div class="in"><div class="lg"><a class="logo" href="index.html"><img src="icon.png" alt="">Trade Replay</a><span class="nvt" id="nvt" title="ย่อ/ขยายแถบเมนู">${IC.side}</span></div>
 <div class="links">${P.map(([f,n])=>`<a href="${f}.html" class="${f===page?'on':''}" title="${n}"><svg viewBox="0 0 24 24">${TABI[f]}</svg>${n}</a>`).join('')}</div><div class="sp"></div>
 <div class="ic"><div style="position:relative"><span class="acct" id="acb" title="บัญชี"><span class="d"${SEL!=='all'&&!live(ACCTS.find(a=>String(a.login)===SEL))?' style="background:#c7c7cc;animation:none"':''}></span>${IC.wallet}<span class="t">${SELNAME}</span> <svg viewBox="0 0 24 24" style="width:11px;height:11px;stroke:#424245;fill:none;stroke-width:2.6"><path d="M6 9l6 6 6-6"/></svg></span><div class="amenu" id="am">${menu}</div></div>${symBtn}
 <span class="m num" style="font-size:12px" id="sync">${PXTXT()}</span>${SET.hide?'<span class="pv" title="ซ่อนยอดเงินอยู่ · ปิดได้ในตั้งค่า">ซ่อน $</span>':''}
 <span class="icb" id="shareBtn" title="Export รูป">${IC.share}</span>${IS_APP?'<span class="icb" id="mt5Btn" title="ซ่อน/แสดงหน้าต่าง MT5"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/></svg></span>':''}<span class="icb" id="setBtn" title="ตั้งค่า">${IC.gear}</span></div></div></nav>
 <div class="ln"><div class="in"><h2>${title}</h2><span class="m" style="font-size:13px">${SELNAME}${SYM!=='all'?' · '+aTxt(SYM):''} · อัปเดต ${(()=>{const u=LIVEAT||BUILT;return `${+u.slice(8,10)}/${+u.slice(5,7)} ${u.slice(11,16)}`})()}${LIVEAT?' <span class="pv" title="ข้อมูลสดจาก MetaApi ทุก 15 นาที">สด</span>':''}</span><div class="sp"></div>${pills}${right}</div></div>`);
 document.body.insertAdjacentHTML('beforeend',`<nav class="tabbar">${P.map(([f,n])=>`<a href="${f}.html" class="${f===page?'on':''}"><svg viewBox="0 0 24 24">${TABI[f]}</svg>${n}</a>`).join('')}</nav>`);
 $('#acb').onclick=e=>{e.stopPropagation();$('#sm')&&$('#sm').classList.remove('on');$('#am').classList.toggle('on')};document.addEventListener('click',()=>{$('#am').classList.remove('on');$('#sm')&&$('#sm').classList.remove('on')});
 if($('#syb')){$('#syb').onclick=e=>{e.stopPropagation();$('#am').classList.remove('on');$('#sm').classList.toggle('on')};$$('#sm div').forEach(d=>d.onclick=()=>{lset('v4-sym',d.dataset.s);location.hash='';location.reload()})}
 $$('#am div').forEach(d=>d.onclick=()=>{lset('v4-acct',d.dataset.a);location.hash='';location.reload()});
 if($('#per')){$('#per').onclick=e=>{const b=e.target.closest('b');if(!b)return;if(b.dataset.p==='custom'){e.stopPropagation();const o=$('#dpop').classList.toggle('on');if(o)datePicker.open();return}lset('v4-per',b.dataset.p);lset('v4-off','0');location.hash='';location.reload()};
  const stp=d=>{lset('v4-off',String(Math.max(0,OFF+d)));location.hash='';location.reload()};if($('#pold'))$('#pold').onclick=()=>{if(canOld)stp(+(PERS.find(p=>p[0]===PER)[2]))};if($('#pnew'))$('#pnew').onclick=()=>{if(OFF)stp(-(PERS.find(p=>p[0]===PER)[2]))};
  $('#per').onmouseover=e=>{const b=e.target.closest('b');if(b&&b.dataset.p!=='custom')$('#rng').textContent=b.title};$('#per').onmouseleave=()=>$('#rng').textContent=RANGETXT;
  $('#dpop').onclick=e=>e.stopPropagation();document.addEventListener('click',()=>$('#dpop').classList.remove('on'));datePicker(minD)}
 $('#nvt').onclick=e=>{e.preventDefault();const c=!document.documentElement.classList.contains('nc');document.documentElement.classList.toggle('nc',c);lset('v4-nav',c?'c':'e')};
 addEventListener('resize',()=>{if(ls('v4-nav','')==='')document.documentElement.classList.toggle('nc',navC())});
 $('#setBtn').onclick=openSettings;if($('#mt5Btn'))$('#mt5Btn').onclick=()=>{const h=!(LV&&LV.mt5hide);fetch('/api/mt5win',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({hide:h})}).then(r=>r.json()).then(j=>{LV=LV||{};LV.mt5hide=j.hide;mt5Btn()})};$('#shareBtn').onclick=openShare;
 document.addEventListener('keydown',e=>{if(e.key==='Escape')closeSheet()});
 poll();
 if(IS_APP&&!sessionStorage.getItem('tr-upd'))fetch('/api/version').then(r=>r.json()).then(v=>{try{sessionStorage.setItem('tr-upd',v.newer?v.latest:'-')}catch(e){}if(v.newer)updBadge(v.latest)}).catch(()=>{});
 else if(IS_APP&&sessionStorage.getItem('tr-upd')!=='-')updBadge(sessionStorage.getItem('tr-upd'));
 if(!T.length){const none=!RAW_TRADES.some(t=>!t.open);document.querySelector('body>.in').innerHTML=none?`<div class="hero"><div class="eyebrow">${SELNAME}</div><div class="h1" style="font-size:56px">ยังไม่มีไม้ที่ปิด</div><p class="lead">บัญชีที่ดึงมายังไม่เคยเทรด${IS_APP?' — เพิ่มบัญชีที่คุณเทรดก่อน':''}</p>${IS_APP?'<p style="margin-top:24px"><a class="btn" href="setup.html" style="text-decoration:none;font-size:16px;padding:12px 22px">เพิ่มบัญชี / ดึงข้อมูลใหม่</a></p>':''}</div>`
  :`<div class="hero"><div class="eyebrow">${SELNAME}</div><div class="h1" style="font-size:56px">${RANGETXT}<br>ไม่มีไม้ที่ปิด</div><p class="lead">ลองเลือกช่วงเวลาให้ยาวขึ้น หรือเปลี่ยนบัญชี/สินค้าที่มุมขวาบน</p></div>`;throw new Error('no trades')}}

// มีเวอร์ชันใหม่ -> ป้ายเล็กในแถบเมนู กดแล้วไปหน้าตั้งค่า (มีปุ่มดาวน์โหลด)
function updBadge(v){const ic=document.querySelector('.gn .ic');if(!ic||document.querySelector('.upd'))return;ic.insertAdjacentHTML('afterbegin',`<a class="upd" href="setup.html#ver" title="มีเวอร์ชันใหม่ ${v}">มีเวอร์ชันใหม่</a>`)}
// ===== ตัวเลือกช่วงวันที่ (ปฏิทิน 2 เดือน) =====
function datePicker(minD){const P=$('#dpop'),TD2=['จ','อ','พ','พฤ','ศ','ส','อา'],has=new Set(TALL.map(t=>dkey(t.t1)));
 const k2d=k=>{const [y,m,d]=k.split('-').map(Number);return {y,m:m-1,d}},key=(y,m,d)=>`${y}-${pad(m+1)}-${pad(d)}`,show=k=>{const o=k2d(k);return `${o.d}/${o.m+1}/${o.y}`};
 let a,b,hov=null,vy,vm;const ONE=()=>matchMedia('(max-width:640px)').matches;
 datePicker.open=()=>{a=PER==='custom'?CF:dkey(RANGE.a);b=PER==='custom'?CT:dkey(RANGE.b-1);hov=null;const o=k2d(b);vy=o.y;vm=o.m-(ONE()?0:1);if(vm<0){vm=11;vy--}draw()};
 const month=(y,m)=>{const dim=new Date(Date.UTC(y,m+1,0)).getUTCDate(),off=(new Date(Date.UTC(y,m,1)).getUTCDay()+6)%7,end=b||hov;
  let h=`<div class="dpm"><div class="dpt num">${m+1}/${y}</div><div class="dpg">${TD2.map(x=>`<span class="dph">${x}</span>`).join('')}`;
  for(let i=0;i<off;i++)h+='<span></span>';
  for(let d=1;d<=dim;d++){const k=key(y,m,d),dis=k<minD||k>TODAY,lo=end&&end<a?end:a,hi=end&&end<a?a:end,inr=lo&&hi&&k>=lo&&k<=hi,st=k===lo,en=k===hi;
   h+=`<button class="dpd num${dis?' dis':''}${inr?' rg':''}${st?' st':''}${en?' en':''}${k===TODAY?' td':''}" data-k="${k}"${dis?' disabled':''}>${d}${has.has(k)?'<i></i>':''}</button>`}
  return h+'</div></div>'};
 function draw(){const ny=vm===11?vy+1:vy,nm=(vm+1)%12,canP=key(vy,vm,1)>minD.slice(0,8)+'01',canN=ONE()?key(ny,nm,1)<=TODAY.slice(0,8)+'01':key(ny,nm,1)<TODAY.slice(0,8)+'01';
  const lo=b&&b<a?b:a,hi=b&&b<a?a:b,nT=lo&&hi?TALL.filter(t=>{const k=dkey(t.t1);return k>=lo&&k<=hi}).length:0;
  P.innerHTML=`<div class="dph2"><button class="navb" id="dpp"${canP?'':' disabled'}>‹</button><div style="flex:1"></div><button class="navb" id="dpn"${canN?'':' disabled'}>›</button></div>
   <div class="dpms">${month(vy,vm)}${month(ny,nm)}</div>
   <div class="dpq">${[['เดือนนี้',0],['เดือนที่แล้ว',1],['3 เดือนล่าสุด',3]].map(([l,k])=>`<button class="chip" data-q="${k}">${l}</button>`).join('')}</div>
   <div class="dpf"><div class="num"><b>${lo?show(lo):'เลือกวันเริ่ม'}</b> <span class="m">–</span> <b>${hi?show(hi):(lo?'เลือกวันจบ':'')}</b><div class="m" style="font-size:12.5px">${lo&&hi?`ปิดไม้ ${nT} ไม้ในช่วงนี้`:'กดวันเริ่ม แล้วกดวันจบ · จุด = วันที่มีไม้ปิด'}</div></div>
   <div style="display:flex;gap:8px"><button class="btn ghost" id="dcancel">ยกเลิก</button><button class="btn" id="dok"${lo&&hi?'':' disabled style="opacity:.4;pointer-events:none"'}>ใช้ช่วงนี้</button></div></div>`;
  P.querySelectorAll('.dpd:not(.dis)').forEach(x=>{x.onclick=()=>{const k=x.dataset.k;if(!a||b){a=k;b=null}else{b=k;if(b<a)[a,b]=[b,a]}hov=null;draw()};
   x.onmouseenter=()=>{if(a&&!b){hov=x.dataset.k;P.querySelectorAll('.dpd').forEach(y=>{const k=y.dataset.k,lo2=hov<a?hov:a,hi2=hov<a?a:hov;y.classList.toggle('rg',k>=lo2&&k<=hi2);y.classList.toggle('st',k===lo2);y.classList.toggle('en',k===hi2)})}}});
  $('#dpp').onclick=()=>{if(--vm<0){vm=11;vy--}draw()};$('#dpn').onclick=()=>{if(++vm>11){vm=0;vy++}draw()};
  P.querySelectorAll('.chip').forEach(c=>c.onclick=()=>{const n=new Date(Date.now()+TZ*3600e3),q=+c.dataset.q,y=n.getUTCFullYear(),m=n.getUTCMonth();
   if(q===0){a=key(y,m,1);b=TODAY}else if(q===1){const pm=new Date(Date.UTC(y,m-1,1));a=key(pm.getUTCFullYear(),pm.getUTCMonth(),1);b=new Date(Date.UTC(y,m,0)).toISOString().slice(0,10)}
   else{const s3=new Date(Date.UTC(y,m-2,1));a=key(s3.getUTCFullYear(),s3.getUTCMonth(),1);b=TODAY}
   if(a<minD)a=minD;const o=k2d(b);vy=o.y;vm=o.m-(ONE()?0:1);if(vm<0){vm=11;vy--}draw()});
  $('#dcancel').onclick=()=>P.classList.remove('on');
  $('#dok').onclick=()=>{lset('v4-off','0');lset('v4-from',lo);lset('v4-to',hi);lset('v4-per','custom');location.hash='';location.reload()}}}
// build.py รันข้างหลังตอนเปิดแอป เสร็จแล้ว reload เอง
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{}); // เปิดเร็ว + ไม่มีเน็ตก็ดูได้
// IS_APP = เปิดผ่านโปรแกรม Trade Replay (app.py / .exe) -> มีหน้าบัญชี/ดึงข้อมูล และ poll ไว้ให้โปรแกรมรู้ว่ายังเปิดหน้าอยู่
const IS_APP=location.hostname==='127.0.0.1'&&+location.port>=8787&&+location.port<8797;
function poll(){if(location.protocol!=='file:'&&!IS_APP)return; // บนเว็บไม่ต้อง poll (ข้อมูลอัปเดตตอนอัปโหลดใหม่)
 const s=document.createElement('script');s.src='../stamp.js?'+Date.now();
 s.onload=()=>{s.remove();const st=window.STAMP||{};if(st.built&&st.built!==BUILT&&(!st.sig||!META.sig||st.sig!==META.sig)){location.reload();return}
  BUSY=st.state==='building';syncTxt();setTimeout(poll,2500)};
 s.onerror=()=>{s.remove();setTimeout(poll,5000)};document.head.appendChild(s)}
// ข้อมูลสดในโปรแกรม (app.py live_loop, เฉพาะบัญชี live_login): ยอดลอย + ราคา ทุก 1 วิ ไม่ reload หน้า
// ไม้เปิด/ปิด/ลาก SL -> app.py ดึงบัญชีนั้นเอง แล้ว poll() ด้านบน reload ให้
let BUSY=false,LV=null;
function syncTxt(){const sy=$('#sync');if(!sy)return;if(BUSY){sy.innerHTML='กำลังดึงข้อมูลใหม่…';return}
 if(!LV||LV.why==='off'||LV.why==='error'){sy.innerHTML=PXTXT();return}
 if(!LV.ok){sy.innerHTML=`<span title="ดึงสดเฉพาะบัญชี ${ANAME[LV.login]||LV.login||''} — login บัญชีนั้นใน MT5 ก่อน">สดหยุด · ${LV.why==='other'?'MT5 อยู่บัญชีอื่น':'ต่อ MT5 ไม่ได้'}</span>`;return}
 const p=LV.open.find(o=>assetOf(o)===PRIMARY)||LV.open[0],px=p?`${aTxt(assetOf(p))} ${fmtP(p.price)}`:PXTXT(),fl=sum(LV.open,o=>o.profit);
 sy.innerHTML=`${px}${LV.open.length?` · ลอย <b class="${cls(fl)}">${money(fl)}</b> (${LV.open.length})`:''}`}
function mt5Btn(){const b=$('#mt5Btn');if(!b||!LV)return;b.title=LV.mt5hide?'MT5 ซ่อนอยู่ · กดเพื่อแสดง':'MT5 แสดงอยู่ · กดเพื่อซ่อน';b.style.opacity=LV.mt5hide?.45:1}
function livePoll(){if(!IS_APP)return;fetch('/api/live.json').then(r=>r.json()).then(j=>{LV=j;syncTxt();renderOpen();mt5Btn()}).catch(()=>{}).finally(()=>setTimeout(livePoll,1000))}
// การ์ด "เปิดอยู่ตอนนี้" (หน้าสรุป #opensec): ข้อมูลสด LV ถ้ามี ไม่งั้นใช้ไม้เปิดจาก data.js (ณ ตอนดึงล่าสุด)
function openRows(){const live=LV&&LV.ok&&(SEL==='all'||+SEL===LV.login);
 if(live)return {live,rows:LV.open.map(o=>{const s=OPEN.find(t=>t.id===o.id)||{},dir=o.side==='buy'?1:-1,mv=(o.price-o.entry)*dir;
  return {...o,dir,mv,ppt:s.ppt||(Math.abs(mv)>1e-9?o.profit/mv:null),t0:s.t0}})};
 return {live,rows:OPEN.map(t=>({id:t.id,sym:t.sym,side:t.side,vol:t.vol,entry:t.entry,price:t.exit,profit:t.profit,sl:t.slp||t.sl,tp:t.tpp||t.tp,dir:t.dir,mv:t.mv,ppt:t.ppt,t0:t.t0}))}}
function renderOpen(){const sec=$('#opensec');if(!sec)return;const fD=(v,ref)=>fmt(v,Math.abs(ref)<10?5:Math.abs(ref)<100?3:2);const {live,rows:R}=openRows();
 if(!R.length){sec.style.display='none';return}sec.style.display='';
 const now=Math.floor(Date.now()/1000)+TZ*3600,fl=sum(R,o=>o.profit),atSL=o=>o.sl&&o.ppt?(o.sl-o.entry)*o.dir*o.ppt:null,atTP=o=>o.tp&&o.ppt?(o.tp-o.entry)*o.dir*o.ppt:null;
 const risk=sum(R.filter(o=>atSL(o)!=null),atSL),nosl=R.filter(o=>!o.sl).length,eq=live?LV.equity:null;
 $('#opensub').textContent=live?'':`ณ ตอนดึงข้อมูลล่าสุด ${(LIVEAT||BUILT).slice(11,16)}`;
 $('#openc').innerHTML=`<div class="osum"><div><small>ลอยรวม ${R.length} ไม้</small><b class="num ${cls(fl)}">${money(fl)}</b></div>`+
  (eq!=null?`<div><small>Equity ตอนนี้</small><b class="num">${money(eq,false)}</b></div>`:'')+
  `${(()=>{const G={};R.forEach(o=>{const k=assetOf(o)+'|'+o.side;(G[k]=G[k]||[]).push(o)});return Object.entries(G).map(([k,L])=>{const v=sum(L,o=>o.vol),avg=sum(L,o=>o.entry*o.vol)/v,o=L[0],mv=(o.price-avg)*o.dir;
  return `<div><small>ต้นทุนเฉลี่ย ${aTxt(assetOf(o))} ${o.side.toUpperCase()} · ${+v.toFixed(2)} lot</small><b class="num">${fmtP(avg)}</b><div class="m num" style="font-size:13px;margin-top:2px">ตอนนี้ ${fmtP(o.price)} · <span class="${cls(mv)}">${mv>=0?'+':'−'}${fD(Math.abs(mv),avg)}</span></div></div>`}).join('')})()}
  <div><small>ถ้าโดน SL พร้อมกันหมด</small><b class="num ${cls(risk)}">${R.length>nosl?money(risk):'–'}</b>${nosl?`<div class="w8">${nosl} ไม้ไม่มี SL — เสี่ยงไม่จำกัด</div>`:''}</div></div>`+
  R.map(o=>{const s=atSL(o),p=atTP(o);return `<div class="orow"><div class="hd"><span class="tg ${o.side}">${o.side.toUpperCase()}</span><b>${aTxt(assetOf(o))}</b><span class="m num">${o.vol} lot${o.t0?` · เปิด ${dts(o.t0)} · ถือ ${dur(now-o.t0)}`:' · เพิ่งเปิด'}</span></div>
   <div class="pl num ${cls(o.profit)}">${money(o.profit)}</div>
   <div><div class="px num">${fmtP(o.entry)} → ${fmtP(o.price)}<i class="${cls(o.mv)}">${o.mv>=0?'+':'−'}${fD(Math.abs(o.mv),o.entry)}</i></div>
   <div class="lv num"><span>SL ${o.sl?`<b>${fmtP(o.sl)}</b> · ห่าง ${fD(Math.abs(o.price-o.sl),o.entry)}${s!=null?` · ถ้าโดน <b class="${cls(s)}">${money(s)}</b>`:''}`:'<b class="l">ไม่มี</b>'}</span>
   <span>TP ${o.tp?`<b>${fmtP(o.tp)}</b> · อีก ${fD(Math.abs(o.tp-o.price),o.entry)}${p!=null?` · ได้ <b class="${cls(p)}">${money(p)}</b>`:''}`:'<b>ไม่ได้ตั้ง</b>'}</span></div></div></div>`}).join('')}
livePoll();renderOpen();
// ===== sheet (ตั้งค่า / Export) =====
function sheet(html){closeSheet();document.body.insertAdjacentHTML('beforeend',`<div class="scrim" id="scrim"><div class="sheet">${html}</div></div>`);
 $('#scrim').onclick=e=>{if(e.target.id==='scrim')closeSheet()};requestAnimationFrame(()=>$('#scrim').classList.add('on'))}
function closeSheet(){const s=$('#scrim');if(s)s.remove()}
const LANGS=[['th','ไทย'],['en','English']]; // เพิ่มภาษา = เพิ่มแถวนี้ + พจนานุกรมใน i18n.js
function openSettings(){const n=(k,lab,sub,step,min)=>`<div class="row"><span>${lab}<i>${sub}</i></span><span class="stp"><button data-k="${k}" data-d="-${step}">−</button><input class="num" data-k="${k}" type="number" step="${step}" min="${min}" value="${SET[k]}"><button data-k="${k}" data-d="${step}">+</button></span></div>`;
 const ac=(k,lab,sub)=>`<div class="row"><span>${lab}<i>${sub}</i></span><input class="num acin" data-k="${k}" inputmode="numeric" value="${SET[k]}"></div>`;
 const tg=(k,lab,sub,on)=>`<div class="row"><span>${lab}<i>${sub}</i></span><span class="tg2${on?'':' off'}" data-t="${k}"></span></div>`;
 sheet(`<div class="sh-h"><b>ตั้งค่า</b><span class="sh-x" id="sx">ปิด</span></div>
  ${IS_APP?`<h4>ข้อมูลจาก MT5</h4><div class="grpw"><a class="row" href="setup.html" style="color:inherit;text-decoration:none;cursor:pointer"><span>บัญชี · ดึงข้อมูลใหม่ · อัปเดตอัตโนมัติ<i>เพิ่ม/ลบบัญชี MT5 และตั้งเวลาดึงข้อมูลเองทุกวัน</i></span><b style="color:var(--mute2)">›</b></a><a class="row" href="help.html" style="color:inherit;text-decoration:none;cursor:pointer"><span>วิธีใช้<i>อ่านทีละขั้น ตัวเลขแต่ละตัวหมายถึงอะไร</i></span><b style="color:var(--mute2)">›</b></a></div>`:''}
  <h4>กฎของคุณ</h4><div class="grpw">${n('maxLot','lot สูงสุดต่อไม้','เกินนี้ = ผิดกฎ lot เกิน',0.01,0.01)}${n('maxOpen','ไม้เปิดพร้อมกันสูงสุด','ใช้ในการ์ดวันนี้',1,1)}${n('slDay','โดน SL กี่ไม้แล้วหยุดวันนั้น','ใช้ในการ์ดวันนี้',1,1)}${n('revMin','เปิดใหม่เร็วกว่านี้หลังแพ้ = แก้มือ','หน่วยนาที',5,1)}</div>
  <h4>นับเป็นผิดกฎ</h4><div class="grpw">${Object.keys(FLN).map(f=>tg('r:'+f,FLN[f],FLD[f],SET.rules[f])).join('')}</div>
  <h4>โยกกำไรเก็บ (Vault)</h4><div class="grpw">${n('vaultPct','% ของกำไรไม้ชนะที่ต้องโยก','0 = ไม่ใช้ · ทุกครั้งที่ไม้ชนะ ควรโยกกำไรกี่ % ไปเก็บไว้อีกบัญชี',1,0)}${ac('battle','เลขบัญชีพอร์ตรบ','บัญชีที่ใช้กฎนี้')}${ac('vault','เลขบัญชี vault','นับเงินที่โอนเข้าบัญชีนี้เป็นการโยก')}</div>
  <h4>จุดเปลี่ยน</h4><div class="grpw"><div class="row"><span>ตั้งแต่เมื่อไหร่<i>ปุ่ม "ตั้งแต่จุดเปลี่ยน" + เส้นส้มบนกราฟ · ว่าง = ไม่ใช้</i></span><span style="display:flex;gap:8px;align-items:center"><input type="datetime-local" id="pvin" class="num" value="${PIVS.length<=10&&PIVS?PIVS+'T00:00':PIVS.slice(0,16)}" style="font:inherit;font-size:13px;padding:5px 8px;border:1px solid var(--sep);border-radius:8px;background:transparent;color:inherit"><button class="btn ghost" id="pvlow" title="ตั้งที่จุดต่ำสุดของกราฟกำไรสะสม (บัญชีที่เลือกอยู่ ตลอดอายุ)" style="white-space:nowrap">ใช้หลุมลึกสุด</button></span></div></div>
  <h4>การแสดงผล</h4><div class="grpw"><div class="row"><span>ธีม<i>อัตโนมัติ = ตามโหมดมืด/สว่างของเครื่อง</i></span><span class="seg" id="thm">${[['auto','อัตโนมัติ'],['light','สว่าง'],['dark','มืด']].map(([k,l])=>`<b data-t="${k}" class="${(window.THEME||'auto')===k?'on':''}">${l}</b>`).join('')}</span></div><div class="row"><span>ภาษา</span><select class="lsel" id="lng">${LANGS.map(([k,l])=>`<option value="${k}"${(window.LANG||'th')===k?' selected':''}>${l}</option>`).join('')}</select></div>${tg('hide','ซ่อนยอดเงิน','แสดงเป็น % ของเงินฝากแทน · ไว้แคปให้คนอื่นดู',SET.hide)}</div>
  <div class="sh-f"><button class="btn ghost" id="sreset">ค่าเริ่มต้น</button><button class="btn" id="ssave">บันทึก</button></div>`);
 $('#sx').onclick=closeSheet;
 $('#thm').onclick=e=>{const b=e.target.closest('b');if(!b)return;lset('v4-theme',b.dataset.t);location.reload()};$('#lng').onchange=e=>{lset('v4-lang',e.target.value);location.reload()};
 $$('.stp button').forEach(b=>b.onclick=()=>{const i=$(`.stp input[data-k="${b.dataset.k}"]`);i.value=Math.max(+i.min,+(+i.value+ +b.dataset.d).toFixed(2))});
 $$('.sheet .tg2').forEach(s=>s.onclick=()=>s.classList.toggle('off'));
 $('#sreset').onclick=()=>{lset('v4-set','{}');location.reload()};
 // หลุมลึกสุด = หลังไม้ที่ทำให้กำไรสะสมต่ำสุด (ปัดขึ้นเป็นนาทีถัดไป ไม้ที่ปิดนาทีเดียวกันอยู่ฝั่ง "ก่อน")
 $('#pvlow').onclick=()=>{let c=0,lo=0,at=null;for(const t of TALL){c+=t.profit;if(c<lo){lo=c;at=t.t1}}if(at==null)return;const d=D((Math.floor(at/60)+1)*60);$('#pvin').value=d.toISOString().slice(0,16)};
 $('#ssave').onclick=()=>{$$('.stp input').forEach(i=>SET[i.dataset.k]=Math.max(+i.min,+i.value||SET_DEF[i.dataset.k]));
  $$('.acin').forEach(i=>{const v=parseInt(i.value,10);if(v>0)SET[i.dataset.k]=v});SET.pivot=$('#pvin').value===String(META.pivot||'').slice(0,16)?'':$('#pvin').value||(META.pivot?'off':'');$$('.sheet .tg2').forEach(s=>{const on=!s.classList.contains('off'),k=s.dataset.t;if(k.startsWith('r:'))SET.rules[k.slice(2)]=on;else SET[k]=on});saveSet();location.reload()}}
// ===== Export รูปสรุป (1080x1350) =====
function openShare(){sheet(`<div class="sh-h"><b>Export รูป</b><span class="sh-x" id="sx">ปิด</span></div>
  <div class="row" style="background:#fff;border-radius:12px"><span>ซ่อนยอดเงิน<i>แสดงเป็น % ของเงินฝาก</i></span><span class="tg2${SET.hide?'':' off'}" id="shh"></span></div>
  <img id="shimg" alt="ตัวอย่างรูปที่จะบันทึก" style="height:min(58vh,620px);max-width:100%;object-fit:contain;border-radius:14px;margin:14px auto;box-shadow:0 6px 24px rgba(0,0,0,.12);display:block">
  <div class="sh-f"><button class="btn" id="shdl">บันทึกรูป</button></div>`);
 let hide=SET.hide;const draw=()=>{const c=shareCanvas(hide);$('#shimg').src=c.toDataURL('image/png');return c};
 document.fonts.ready.then(draw);$('#sx').onclick=closeSheet;$('#shh').onclick=e=>{hide=!hide;e.target.classList.toggle('off',!hide);draw()};
 $('#shdl').onclick=()=>draw().toBlob(b=>{const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=`trade-replay-${SELNAME.replace(/\s+/g,'-')}-${PER}-${TODAY}.png`;a.click()})}
function shareCanvas(hide){const W=1080,H=1350,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d'),S=ALL;
 const F='-apple-system,"SF Pro Display",Inter,"Noto Sans Thai",sans-serif',M=v=>hide?(v<0?'−':v>0?'+':'')+fmt(Math.abs(v)/PBASE*100,1)+'%':(v<0?'−':v>0?'+':'')+CS+fmt(Math.abs(v));
 const txt=(s,x,y,size,col,w=600,al='left')=>{g.font=`${w} ${size}px ${F}`;g.fillStyle=col;g.textAlign=al;g.fillText(s,x,y)};
 const rr=(x,y,w,h,r,col)=>{g.fillStyle=col;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()};
 g.fillStyle='#f5f5f7';g.fillRect(0,0,W,H);
 txt('Trade Replay',80,110,34,'#1d1d1f',700);txt(`${SELNAME}${SYM!=='all'?' · '+aTxt(SYM):''} · ${PERNAME} · ${RANGETXT}`,80,158,26,'#6e6e73',500);
 txt('กำไรสุทธิ',80,262,30,'#6e6e73',600);txt(M(S.net),76,370,118,S.net>=0?'#248a3d':'#e30000',700);
 txt(`${hide?'':`${S.net>=0?'+':''}${fmt(S.net/PBASE*100,1)}% ${PBLAB} · `}${S.n} ไม้`,80,425,30,'#1d1d1f',600);
 rr(60,470,W-120,400,36,'#fff');const V=[0,...T.reduce((a,t)=>(a.push((a.at(-1)||0)+t.profit),a),[])],mn=Math.min(...V),mx=Math.max(...V),X=i=>100+i/(V.length-1)*(W-200),Y=v=>820-(v-mn)/((mx-mn)||1)*300;
 const gr=g.createLinearGradient(0,520,0,840);gr.addColorStop(0,'rgba(0,113,227,.22)');gr.addColorStop(1,'rgba(0,113,227,0)');
 g.beginPath();V.forEach((v,i)=>i?g.lineTo(X(i),Y(v)):g.moveTo(X(i),Y(v)));g.lineTo(X(V.length-1),840);g.lineTo(X(0),840);g.closePath();g.fillStyle=gr;g.fill();
 g.beginPath();V.forEach((v,i)=>i?g.lineTo(X(i),Y(v)):g.moveTo(X(i),Y(v)));g.strokeStyle='#0071e3';g.lineWidth=5;g.lineJoin='round';g.stroke();
 g.setLineDash([8,10]);g.strokeStyle='rgba(0,0,0,.2)';g.lineWidth=2;g.beginPath();g.moveTo(100,Y(0));g.lineTo(W-100,Y(0));g.stroke();g.setLineDash([]);
 txt('กำไรสะสมต่อไม้',100,530,26,'#6e6e73',600);
 const ok=T.filter(t=>!t.fl.length).length,cells=[['วินเรท',fmt(S.wr,1)+'%','#1d1d1f'],['Profit Factor',fmtF(S.pf),'#1d1d1f'],['RR เฉลี่ย',fmtF(S.rr),'#1d1d1f'],['Max DD',fmt(BAL.mddP,1)+'%','#e30000'],['ไม้ทำตามกฎ',`${ok}/${S.n}`,'#1d1d1f'],['ไม้ได้ใหญ่สุด',M(S.best.profit),'#248a3d']];
 cells.forEach(([k,v,col],i)=>{const x=60+(i%3)*330,y=910+Math.floor(i/3)*190;rr(x,y,310,170,30,'#fff');txt(k,x+30,y+56,26,'#6e6e73',600);txt(v,x+28,y+130,v.length>7?46:58,col,700)});
 txt(`ข้อมูลจริงจาก MT5 · ${dmy(Math.floor(Date.now()/1000)+TZ*3600)} ${new Date().getFullYear()}`,80,1300,24,'#86868b',500);return c}
// ===== reveal on scroll =====
function reveal(){const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('on');io.unobserve(e.target);
  e.target.querySelectorAll("circle.rgv").forEach(c=>c.style.strokeDashoffset=c.dataset.to)}}),{threshold:.12});$$('.rv').forEach(el=>io.observe(el))}
// ===== วงแหวน =====
function rings(list,size=220,sw=20){const c=size/2;return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" class="ring">${list.map(([v,col],k)=>{const r=c-sw/2-4-k*(sw+5),L=2*Math.PI*r;
 return `<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${col}" stroke-opacity=".14" stroke-width="${sw}"/><circle class="rgv" cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${L}" stroke-dashoffset="${L}" data-to="${L*(1-v)}" transform="rotate(-90 ${c} ${c})"/>`}).join('')}</svg>`}
// ===== กราฟกำไรสะสม: ต่อไม้ หรือ ตามเวลา + hover =====
function equity(el,L,o={}){const W=1100,H=o.h||300,p=10,byTime=o.mode==='time',V=[0,...L.reduce((a,t)=>(a.push((a.at(-1)||0)+t.profit),a),[])];
 const ta=L[0].t0,tb=L.at(-1).t1,FX=V.map((_,i)=>byTime?(i?(L[i-1].t1-ta)/((tb-ta)||1):0):i/(V.length-1));
 const mn=Math.min(...V),mx=Math.max(...V),X=i=>p+FX[i]*(W-2*p),Y=y=>H-p-(y-mn)/(mx-mn||1)*(H-2*p);
 const d=V.map((y,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(y).toFixed(1)+(byTime&&i<V.length-1?' H'+X(i+1).toFixed(1):'')).join(' '),id='g'+Math.random().toString(36).slice(2,6);
 let g='';for(let k=0;k<=3;k++){const y=p+k*(H-2*p)/3;g+=`<line x1="0" x2="${W}" y1="${y}" y2="${y}" stroke="#f2f2f5"/>`}
 // หมุดฝาก (เขียว) / ถอน (แดง) / โยก vault (ม่วง) ใต้กราฟ เฉพาะโหมดตามเวลา
 const MK=byTime&&o.marks?o.marks.filter(c=>c.t>=ta&&c.t<=tb).map(c=>{const k=ckind(c),col=k==='dep'?'#34c759':k==='vault'?'#af52de':c.amt>0?'#34c759':'#ff3b30',x=(p+(c.t-ta)/((tb-ta)||1)*(W-2*p)).toFixed(1);
  return `<line x1="${x}" x2="${x}" y1="${H-18}" y2="${H}" stroke="${col}" stroke-width="3" stroke-linecap="round" vector-effect="non-scaling-stroke"><title>${dts(c.t)} · ${CKN[k]} ${money(c.amt)}</title></line>`}).join(''):'';
 // หมุดจุดเปลี่ยน (เส้นส้มประ) ต่อไม้ = หลังไม้สุดท้ายที่ปิดก่อนจุดเปลี่ยน · ตามเวลา = ตามเวลาจริง · อยู่นอกกราฟ = ไม่วาด
 const PX=(()=>{const v=o.pivot;if(v==null||v<=ta||v>=tb)return null;if(byTime)return p+(v-ta)/((tb-ta)||1)*(W-2*p);const n=L.filter(t=>t.t1<=v).length;return n&&n<L.length?X(n):null})();
 el.classList.add('cw');el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="width:100%;height:${o.hpx||H}px;display:block">
  <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0071e3" stop-opacity=".2"/><stop offset="1" stop-color="#0071e3" stop-opacity="0"/></linearGradient></defs>${o.grid===false?'':g}
  <line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" stroke="rgba(0,0,0,.18)" stroke-dasharray="3 4" vector-effect="non-scaling-stroke"/>
  <path d="${d} L ${X(V.length-1)} ${H} L ${X(0)} ${H} Z" fill="url(#${id})"/><path d="${d}" fill="none" stroke="#0071e3" stroke-width="2.4" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>${MK}${PX!=null?`<line x1="${PX}" x2="${PX}" y1="0" y2="${H}" stroke="#ff9500" stroke-width="1.6" stroke-dasharray="5 4" vector-effect="non-scaling-stroke"/>`:''}</svg>
  ${PX!=null?`<div class="pvl" style="position:absolute;top:-2px;left:${PX/W*100}%;transform:translateX(${PX/W>.85?'calc(-100% - 6px)':'6px'});font-size:12px;font-weight:600;color:#c93400;background:rgba(255,149,0,.12);border-radius:6px;padding:2px 7px;pointer-events:none;white-space:nowrap">จุดเปลี่ยน ${dmy(o.pivot)}</div>`:''}
  <div class="vl"></div><div class="hdot"></div><div class="tip num"></div>`;
 if(o.static)return;const vl=el.querySelector('.vl'),dot=el.querySelector('.hdot'),tip=el.querySelector('.tip');
 const near=e=>{const r=el.getBoundingClientRect(),f=((e.clientX-r.left)/r.width*W-p)/(W-2*p);let b=1;for(let i=1;i<V.length;i++)if(Math.abs(FX[i]-f)<Math.abs(FX[b]-f))b=i;return b};
 el.onmousemove=e=>{const r=el.getBoundingClientRect(),i=near(e),t=L[i-1];
  const px=X(i)/W*r.width,py=Y(V[i])/H*r.height,pk=Math.max(...V.slice(0,i+1)),dd=V[i]-pk;
  vl.style.display=dot.style.display=tip.style.display='block';vl.style.left=px+'px';dot.style.left=px+'px';dot.style.top=py+'px';
  tip.innerHTML=`<div class="m">ไม้ #${t.i} · ${dts(t.t1)} · ${t.side.toUpperCase()}</div><div>ไม้นี้ <b class="${cls(t.profit)}">${money(t.profit)}</b>${t.R!=null?` <span class="m">(${fmtR(t.R)})</span>`:''}</div><div>สะสม <b>${money(V[i],false)}</b></div><div class="m">${dd<0?'จากยอด <span class="l">'+money(dd)+'</span>':'อยู่ที่ยอดสูงสุด'}</div>`;
  tip.style.left=(px+tip.offsetWidth+24>r.width?px-tip.offsetWidth-16:px+16)+'px';tip.style.top=Math.max(0,Math.min(r.height-tip.offsetHeight,py-tip.offsetHeight-14))+'px'};
 el.onmouseleave=()=>{vl.style.display=dot.style.display=tip.style.display='none'};
 if(o.onClick)el.onclick=e=>o.onClick(L[near(e)-1])}
// ===== กราฟแท่งรายช่วง (บวกขึ้น ลบลงใต้เส้นศูนย์) + hover =====
// ป้ายบนแท่งตอนช่องแคบ (มือถือ): ไม่มีทศนิยม หลักพันเป็น k
const shortMoney=v=>{if(SET.hide)return money(v);const a=Math.abs(v);return (v<0?'−':v>0?'+':'')+CS+(a>=1000?fmt(a/1000,1)+'k':fmt(a,0))};
function periodBars(el,E,lab,tipLab,H=240){const W=Math.max(300,el.clientWidth||1100),mxp=Math.max(0,...E.map(e=>e[1].p)),mnp=Math.min(0,...E.map(e=>e[1].p)),Y=v=>28+(mxp-v)/((mxp-mnp)||1)*(H-56),z=Y(0),cw=W/E.length,bw=Math.min(110,cw*.62),
  dense=cw<52,iMx=E.findIndex(e=>e[1].p===mxp),iMn=E.findIndex(e=>e[1].p===mnp),step=Math.max(1,Math.ceil(46/cw)); // แท่งแคบ: ตัวเลขเฉพาะสูงสุด/ต่ำสุด (แตะแท่งดูตัวเลขเต็ม) ป้ายเดือนเว้นระยะ
 el.style.position='relative';el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:${H}px;display:block;overflow:visible" class="pbar num"><line x1="0" x2="${W}" y1="${z}" y2="${z}" stroke="#d2d2d7"/>`+E.map(([k,o],i)=>{const x=i*cw+(cw-bw)/2,y=Math.min(Y(o.p),z),h=Math.max(2,Math.abs(Y(o.p)-z));
  return `<g class="pg" data-i="${i}"><rect x="${i*cw}" y="0" width="${cw}" height="${H}" fill="transparent"/><rect class="pr" x="${x}" y="${y}" width="${bw}" height="${h}" rx="${Math.min(8,bw/4)}" fill="${o.p>=0?'#34c759':'#ff3b30'}" style="transform-origin:${x+bw/2}px ${z}px"/>${(!dense||i===iMx||i===iMn)?`<text x="${x+bw/2}" y="${o.p>=0?y-8:y+h+18}" text-anchor="middle" font-size="${cw<90?12:E.length<7?15:13}" font-weight="600" fill="${o.p>=0?'#248a3d':'#e30000'}">${cw<90?shortMoney(o.p):money(o.p)}</text>`:''}</g>`}).join('')+'</svg><div class="tip num"></div>'+
  `<div style="display:flex;margin-top:8px">${E.map(([k],i)=>`<div class="m num" style="flex:1;text-align:center;font-size:12px">${i%step?'':lab(k)}</div>`).join('')}</div>`;
 const tip=el.querySelector('.tip');el.querySelectorAll('.pg').forEach(g=>{g.onmouseenter=()=>{const [k,o]=E[g.dataset.i],r=el.getBoundingClientRect(),i=+g.dataset.i;
   tip.innerHTML=`<b>${tipLab(k)}</b><br><span class="${cls(o.p)}" style="font-weight:600">${money(o.p)}</span> · ${o.n} ไม้ · ชนะ ${Math.round(o.w/o.n*100)}%`;tip.style.display='block';
   const cx=(i+.5)/E.length*r.width;tip.style.left=Math.max(0,Math.min(r.width-tip.offsetWidth,cx-tip.offsetWidth/2))+'px';tip.style.top=Math.max(0,Y(Math.max(o.p,0))/H*H-tip.offsetHeight-12)+'px'};
  g.onmouseleave=()=>tip.style.display='none'})}
function groupBy(L,p){const key=t=>{const d=D(t.t1);if(p==='m')return Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1);if(p==='d')return Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate());return Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()-((d.getUTCDay()+6)%7))};
 const g=new Map();L.forEach(t=>{const k=key(t)/1000,o=g.get(k)||{p:0,n:0,w:0};o.p+=t.profit;o.n++;o.w+=t.profit>0;g.set(k,o)});return [...g].sort((a,b)=>a[0]-b[0])}
// ===== กราฟแท่งเทียน + กล่องไม้ =====
function candles(el,tf,sel){const B=barsOf(sel.asset)[tf],step={H1:3600,H4:14400,D1:86400}[tf],span=Math.max(sel.t1-sel.t0,step*20);
 const a=sel.t0-span*.8,b=sel.t1+span*.8;let bs=B.filter(x=>x[0]>=a&&x[0]<=b);if(bs.length>160)bs=bs.filter((x,i)=>i%Math.ceil(bs.length/160)===0);if(!bs.length){el.innerHTML='<div class="m" style="padding:40px;text-align:center">ไม่มีแท่งในช่วงนี้</div>';return}
 const lvl=[sel.entry,sel.exit,...(sel.slp?[sel.slp]:[]),...(sel.tpp?[sel.tpp]:[])],W=900,H=380,pr=62,lo=Math.min(...bs.map(x=>x[3]),...lvl),hi=Math.max(...bs.map(x=>x[2]),...lvl),pd=(hi-lo)*.08;
 const t0=bs[0][0],t1=bs.at(-1)[0]+step,X=t=>(t-t0)/(t1-t0)*(W-pr),Y=v=>12+(hi+pd-v)/(hi-lo+2*pd)*(H-40),bw=Math.max(1.5,(W-pr)/bs.length*.62);
 let g='';for(let k=0;k<5;k++){const v=lo-pd+k*(hi-lo+2*pd)/4,y=Y(v);g+=`<line x1="0" x2="${W-pr}" y1="${y}" y2="${y}" stroke="#f2f2f5"/><text x="${W-pr+8}" y="${y+4}" font-size="11" fill="#86868b">${fmtP(v)}</text>`}
 const others=T.filter(t=>t!==sel&&t.acct===sel.acct&&t.asset===sel.asset&&t.t1>t0&&t.t0<t1).map(t=>box(t,.07,.25)).join('');
 function box(t,fa,sa){const x0=Math.max(0,X(t.t0)),x1=Math.min(W-pr,X(t.t1)),c=t.profit>=0?'52,199,89':'255,59,48';
  return `<rect x="${x0}" y="${Math.min(Y(t.entry),Y(t.exit))}" width="${Math.max(2,x1-x0)}" height="${Math.max(2,Math.abs(Y(t.entry)-Y(t.exit)))}" fill="rgba(${c},${fa})" stroke="rgba(${c},${sa})" rx="3"/>`}
 const lv=(v,col,lab)=>`<line x1="${Math.max(0,X(sel.t0))}" x2="${Math.min(W-pr,X(sel.t1))}" y1="${Y(v)}" y2="${Y(v)}" stroke="${col}" stroke-width="1.5" stroke-dasharray="6 4"/><text x="${Math.max(0,X(sel.t0))+4}" y="${Y(v)-5}" font-size="11" font-weight="600" fill="${col}">${lab} ${fmtP(v)}</text>`;
 g+=others+bs.map(x=>{const cx=X(x[0]+step/2),up=x[4]>=x[1],c=up?'#34c759':'#ff3b30';return `<line x1="${cx}" x2="${cx}" y1="${Y(x[2])}" y2="${Y(x[3])}" stroke="${c}" stroke-width="1"/><rect x="${cx-bw/2}" y="${Y(Math.max(x[1],x[4]))}" width="${bw}" height="${Math.max(1,Math.abs(Y(x[1])-Y(x[4])))}" fill="${c}" rx="1"/>`}).join('');
 g+=box(sel,.16,.9)+(sel.slp?lv(sel.slp,'#e30000','SL'):'')+(sel.tpp?lv(sel.tpp,'#248a3d','TP'):'')+`<line x1="${X(sel.t0)}" x2="${X(sel.t1)}" y1="${Y(sel.entry)}" y2="${Y(sel.exit)}" stroke="#1d1d1f" stroke-dasharray="4 3" stroke-width="1.2"/>
  <circle cx="${X(sel.t0)}" cy="${Y(sel.entry)}" r="5" fill="#fff" stroke="#1d1d1f" stroke-width="2"/><circle cx="${X(sel.t1)}" cy="${Y(sel.exit)}" r="5" fill="#1d1d1f"/>
  <rect x="${W-pr+2}" y="${Y(B.at(-1)[4])-10}" width="${pr-4}" height="20" rx="5" fill="#1d1d1f"/><text x="${W-pr+8}" y="${Y(B.at(-1)[4])+4}" font-size="11" fill="#fff" font-weight="600">${fmtP(B.at(-1)[4])}</text>`;
 const ticks=[0,.25,.5,.75,1].map(k=>{const t=t0+k*(t1-t0);return `<text x="${Math.min(W-pr-30,X(t))}" y="${H-6}" font-size="11" fill="#86868b">${dmy(t)}</text>`}).join('');
 el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block" class="num">${g}${ticks}</svg>`}
// ===== scatter (MFE / MAE) =====
function scatter(P,xl,diag){const W=520,H=320,m={l:60,r:14,t:14,b:40},xs=P.map(p=>p.x),ys=P.map(p=>p.y);
 let x1=Math.max(...xs,1),y0=Math.min(0,...ys),y1=Math.max(0,...ys,1);if(diag)y1=Math.max(y1,x1);
 const X=v=>m.l+v/x1*(W-m.l-m.r),Y=v=>H-m.b-(v-y0)/(y1-y0)*(H-m.t-m.b);
 const tk=(a,b)=>{const s=Math.pow(10,Math.floor(Math.log10((b-a)/4))),st=[1,2,5,10].map(k=>k*s).find(k=>(b-a)/k<=5),o=[];for(let v=Math.ceil(a/st)*st;v<=b+1e-9;v+=st)o.push(v);return o};
 let g=tk(y0,y1).map(v=>`<line x1="${m.l}" x2="${W-m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="${Math.abs(v)<1e-9?'#c9ced8':'#f2f2f5'}"/><text x="${m.l-8}" y="${Y(v)+4}" text-anchor="end" font-size="11" fill="#86868b">${money(v,false)}</text>`).join('')+
  tk(0,x1).map(v=>`<text x="${X(v)}" y="${H-m.b+17}" text-anchor="middle" font-size="11" fill="#86868b">${money(v,false)}</text>`).join('');
 if(diag)g+=`<line x1="${X(0)}" y1="${Y(0)}" x2="${X(Math.min(x1,y1))}" y2="${Y(Math.min(x1,y1))}" stroke="#0071e3" stroke-dasharray="5 5" opacity=".55"/>`;
 g+=P.map(p=>`<circle class="sc" data-i="${p.t.i}" cx="${X(p.x)}" cy="${Y(p.y)}" r="7" fill="${p.y>0?'#34c759':'#ff3b30'}" fill-opacity=".7" stroke="#fff" stroke-width="2"><title>ไม้ #${p.t.i} · ${dts(p.t.t0)} · ${xl} ${money(p.x,false)} · ได้จริง ${money(p.y)}</title></circle>`).join('');
 return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block" class="num scat">${g}<text x="${(m.l+W)/2}" y="${H-4}" text-anchor="middle" font-size="12" fill="#6e6e73">${xl}</text></svg>`}
