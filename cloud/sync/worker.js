// Trade Replay · ดึงข้อมูลสดจาก MetaApi ทุก 15 นาที -> KV "live" (หน้าเว็บอ่านผ่าน /api/live แล้วรวมกับ data.js เอง)
// Live sync: every 15 min pull deals / open positions / balance / recent candles of ONE account from MetaApi into KV.
// ตรรกะเดียวกับ build.py + common.py (จับคู่ดีลเป็นไม้, ชื่อสินค้ากลาง, ppu, swap/ค่าคอม, กฎเงิน XM, SL snapshot)
// env: METAAPI_TOKEN (secret), MA_ACCOUNT (MetaApi account id), MA_REGION (new-york/london/...), LOGIN (เลข MT5), TZ (7), BROKER (xm)
// ไม่ใช้ CPU หนัก: Worker ฟรีได้ 10ms ต่อรอบ -> ไม่แตะ data.js ก้อนใหญ่เลย

const ASSET_ALIAS = [[['GOLD', 'XAU'], 'XAUUSD'], [['SILVER', 'XAG'], 'XAGUSD']];
export function assetOf(sym) {
  const s = String(sym || '').trim(), u = s.toUpperCase();
  for (const [keys, name] of ASSET_ALIAS) if (keys.some(k => u.includes(k))) return name;
  const t = s.replace(/(?<=[A-Z0-9])[a-z]+$/, '').toUpperCase().replace(/(CASH)?[#.\-_+!].*$/, '').replace(/CASH$/, '');
  return t || u || '?';
}
const r2 = v => Math.round(v * 100) / 100, r6 = v => Math.round(v * 1e6) / 1e6;

async function api(env, path, host = 'mt-client-api-v1') {
  const url = `https://${host}.${env.MA_REGION || 'new-york'}.agiliumtrade.ai/users/current/accounts/${env.MA_ACCOUNT}${path}`;
  const r = await fetch(url, { headers: { 'auth-token': env.METAAPI_TOKEN, Accept: 'application/json' } });
  if (!r.ok) throw new Error(`${path.split('?')[0]} -> ${r.status} ${(await r.text()).slice(0, 200)}`);
  return r.json();
}
async function allPages(env, path) {
  const out = [];
  for (let off = 0; off < 20000; off += 1000) {
    const p = await api(env, `${path}?offset=${off}&limit=1000`);
    out.push(...p);
    if (p.length < 1000) break;
  }
  return out;
}

export async function sync(env) {
  const TZ = +(env.TZ ?? 7), LOGIN = +env.LOGIN, L = iso => Math.floor(Date.parse(iso.endsWith('Z') ? iso : iso + 'Z') / 1000) + TZ * 3600;
  const nowL = Math.floor(Date.now() / 1000) + TZ * 3600, end = new Date(Date.now() + 86400e3).toISOString(), start = '2000-01-01T00:00:00.000Z';
  const prev = (await env.LIVE.get('live', 'json')) || {}, slh = prev.slh || {}, mfe = prev.mfe || {};
  const [deals, orders, positions, info] = await Promise.all([
    allPages(env, `/history-deals/time/${start}/${end}`), allPages(env, `/history-orders/time/${start}/${end}`),
    api(env, '/positions'), api(env, '/account-information')]);
  const ordSL = Object.fromEntries(orders.map(o => [String(o.id), o.stopLoss || null]));

  // ไม้ = ดีลที่ positionId เดียวกัน (เข้า/ออก)
  const pos = {};
  for (const d of deals) {
    if (d.type !== 'DEAL_TYPE_BUY' && d.type !== 'DEAL_TYPE_SELL') continue;
    const p = pos[d.positionId] || (pos[d.positionId] = { in: [], out: [] });
    (d.entryType === 'DEAL_ENTRY_IN' ? p.in : p.out).push(d);
  }
  const vwap = ds => { const v = ds.reduce((a, x) => a + x.volume, 0); return [ds.reduce((a, x) => a + x.price * x.volume, 0) / v, v] };
  const fee = x => (x.commission || 0) + (x.fee || 0), trades = [];
  for (const [pid, p] of Object.entries(pos)) {
    if (!p.in.length || !p.out.length) continue;
    const [ep, vol] = vwap(p.in), [xp] = vwap(p.out), all = [...p.in, ...p.out], side = p.in[0].type === 'DEAL_TYPE_BUY' ? 'buy' : 'sell';
    const t = { id: +pid, acct: LOGIN, sym: p.in[0].symbol, asset: assetOf(p.in[0].symbol), side, vol: r2(vol), entry: ep, exit: xp,
      t0: L(p.in.map(x => x.time).sort()[0]), t1: L(p.out.map(x => x.time).sort().at(-1)), open: false,
      profit: r2(all.reduce((a, x) => a + x.profit + (x.swap || 0) + fee(x), 0)), swap: r2(all.reduce((a, x) => a + (x.swap || 0), 0)),
      comm: r2(all.reduce((a, x) => a + fee(x), 0)), comment: p.out.at(-1).comment || '', tp: null, src: 'live' };
    t.sl0o = ordSL[String(p.in[0].orderId)] || null;
    trades.push(t);
  }
  for (const o of positions) {  // ไม้ที่เปิดอยู่ + จด SL ทุกรอบ (MT5 ไม่เก็บ SL ที่ลากทีหลัง)
    const k = String(o.id), h = slh[k] || (slh[k] = []), v = [o.stopLoss || 0, o.takeProfit || 0];
    if (!h.length || h.at(-1)[1] !== v[0] || h.at(-1)[2] !== v[1]) h.push([nowL, ...v]);
    trades.push({ id: +o.id, acct: LOGIN, sym: o.symbol, asset: assetOf(o.symbol), side: o.type === 'POSITION_TYPE_BUY' ? 'buy' : 'sell', vol: o.volume,
      entry: o.openPrice, exit: o.currentPrice, t0: L(o.time), t1: nowL, open: true, profit: r2(o.profit + (o.swap || 0)), swap: r2(o.swap || 0),
      sl: o.stopLoss || null, tp: o.takeProfit || null, comment: 'OPEN', src: 'live' });
  }
  for (const t of trades) {  // SL: ตอนเปิด (order) + snapshot + โดน SL (comment [sl x])
    const h = [...(t.sl0o ? [[t.t0, t.sl0o, 'o']] : []), ...(slh[t.id] || []).map(x => [x[0], x[1], 's'])];
    const g = /\[sl\s*([\d.]+)/i.exec(t.comment);
    if (g) h.push([t.t1, +g[1], 'h']);
    const nz = h.filter(x => x[1]);
    if (!t.open) { t.sl0 = nz.length ? nz[0][1] : null; t.sl = h.length ? (h.at(-1)[1] || null) : null; t.slsrc = h.length && h.at(-1)[1] ? h.at(-1)[2] : null }
    else t.sl0 = nz.length ? nz[0][1] : null;
    t.slh = h.length > 1 ? h : null; delete t.sl0o;
    t.pct = r2((t.exit - t.entry) / t.entry * 100 * (t.side === 'buy' ? 1 : -1));
  }
  // ppu = เงินต่อราคาขยับ 1.0 ของไม้ (จากกำไรจริง) · ราคาเข้า=ออก ใช้ค่ากลางต่อ lot ของ symbol
  const per = {};
  for (const t of trades) {
    const mv = (t.exit - t.entry) * (t.side === 'buy' ? 1 : -1), raw = t.profit - (t.swap || 0) - (t.comm || 0);
    if (!t.open && Math.abs(mv) > 1e-9 && t.vol && Math.abs(raw) >= .01) { t.ppu = r6(raw / mv); (per[t.sym] = per[t.sym] || []).push(t.ppu / t.vol) }
  }
  const med = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] };
  for (const t of trades) if (t.ppu == null) t.ppu = r6((per[t.sym] ? med(per[t.sym]) : 100) * t.vol);
  for (const t of trades) t.cs = r6(t.ppu / (t.vol || 1));

  // MFE/MAE ของไม้ที่ปิดแล้ว (ทีละไม้ คำนวณครั้งเดียวแล้วจำ) — จำกัดต่อรอบ ไม่ให้เกินโควต้า subrequest ของ Worker ฟรี
  let budget = 18;
  for (const t of trades.filter(t => !t.open && !mfe[t.id]).sort((a, b) => b.t1 - a.t1)) {
    if (budget-- <= 0) break;
    const mins = Math.ceil((t.t1 - t.t0) / 60) + 2, tf = mins <= 1000 ? '1m' : mins / 15 <= 1000 ? '15m' : '1h', n = Math.min(1000, Math.ceil(mins / { '1m': 1, '15m': 15, '1h': 60 }[tf]) + 1);
    try {
      const c = (await api(env, `/historical-market-data/symbols/${encodeURIComponent(t.sym)}/timeframes/${tf}/candles?startTime=${new Date((t.t1 - TZ * 3600) * 1000).toISOString()}&limit=${n}`, 'mt-market-data-client-api-v1'))
        .filter(x => L(x.time) >= t.t0 - 3600 && L(x.time) <= t.t1);
      if (c.length) {
        const hi = Math.max(...c.map(x => x.high), t.entry, t.exit), lo = Math.min(...c.map(x => x.low), t.entry, t.exit);
        mfe[t.id] = [+(t.side === 'buy' ? hi - t.entry : t.entry - lo).toFixed(5), +(t.side === 'buy' ? t.entry - lo : hi - t.entry).toFixed(5)];
      } else mfe[t.id] = [null, null];
    } catch (e) { mfe[t.id] = [null, null] }
  }
  for (const t of trades) if (mfe[t.id]) [t.mfe, t.mae] = mfe[t.id];

  // เงินเข้าออก (balance) + รายการอื่นที่ไม่ใช่ไม้ · กฎ XM เหมือน common.fix_cash
  const cash = [], other = [], xm = (env.BROKER || 'xm') === 'xm';
  for (const d of deals) {
    if (d.type === 'DEAL_TYPE_BUY' || d.type === 'DEAL_TYPE_SELL' || d.type === 'DEAL_TYPE_CREDIT') continue;
    const amt = r2(d.profit + (d.swap || 0) + fee(d)), note = (d.comment || '').trim(), c = { t: L(d.time), amt, note, acct: LOGIN };
    if (Math.abs(amt) < .005) continue;
    if (d.type !== 'DEAL_TYPE_BALANCE' || /^(DIV-|FVA-|FEE)/i.test(note)) { if (d.type !== 'DEAL_TYPE_BALANCE' && !note) c.note = d.type.replace('DEAL_TYPE_', '').toLowerCase(); other.push(c); continue }
    if (xm && /^EXP0[16]$/i.test(note)) { c.note = `XM ล้างยอดติดลบ (${note})`; other.push(c); continue }
    if (xm && /\(MW\)/i.test(note) && amt > 0) { c.note = `XM เงินรางวัล (${note})`; other.push(c); continue }
    cash.push(c);
  }

  // แท่งเทียนล่าสุดของสินค้าที่เทรดเยอะสุด (data.js มีของเก่าอยู่แล้ว) — 15m ~10 วัน, 1h ~6 สัปดาห์, 4h/1d
  const cnt = {}; trades.forEach(t => cnt[t.sym] = (cnt[t.sym] || 0) + 1);
  const mainSym = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0] || prev.mainSym, bars = {};
  if (mainSym) {
    const B = {};
    for (const [k, tf, n] of [['M15', '15m', 1000], ['H1', '1h', 1000], ['H4', '4h', 400], ['D1', '1d', 200]]) {
      try { B[k] = (await api(env, `/historical-market-data/symbols/${encodeURIComponent(mainSym)}/timeframes/${tf}/candles?limit=${n}`, 'mt-market-data-client-api-v1')).map(x => [L(x.time), x.open, x.high, x.low, x.close]).sort((a, b) => a[0] - b[0]) }
      catch (e) { B[k] = [] }
    }
    bars[assetOf(mainSym)] = B;
  }
  // ตัด snapshot SL ของไม้ที่ปิดไปนานแล้ว (เก็บ 120 วัน)
  const keep = new Set(trades.filter(t => t.open || t.t1 > nowL - 120 * 86400).map(t => String(t.id)));
  for (const k of Object.keys(slh)) if (!keep.has(k)) delete slh[k];
  const at = new Date((nowL) * 1000).toISOString().replace('T', ' ').slice(0, 19);
  const live = { acct: LOGIN, at, mainSym, info: { balance: info.balance, equity: info.equity }, trades, cash, other, bars, slh, mfe };
  await env.LIVE.put('live', JSON.stringify(live));
  return { at, trades: trades.length, open: positions.length, cash: cash.length, bars: Object.keys(bars) };
}

export default {
  async scheduled(ev, env, ctx) { ctx.waitUntil(sync(env).catch(e => env.LIVE.put('error', new Date().toISOString() + ' ' + e.message))) },
  // เรียกเองเพื่อทดสอบ: GET https://<worker>/run?key=<SYNC_KEY>
  async fetch(req, env) {
    const u = new URL(req.url);
    if (u.pathname !== '/run' || !env.SYNC_KEY || u.searchParams.get('key') !== env.SYNC_KEY) return new Response('not found', { status: 404 });
    try { return Response.json(await sync(env)) } catch (e) { await env.LIVE.put('error', new Date().toISOString() + ' ' + e.message); return Response.json({ error: e.message }, { status: 500 }) }
  },
};
