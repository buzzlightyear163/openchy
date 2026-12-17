'use strict';
{
/* ---------- settings: fill in at launch ---------- */
const CONFIG = {
  ca: 'D2sq1pYsb4WKP1sCsX4m7qVYrApPC8Lmyr3ovi3cbQ3D',                         // $OPENCHY contract address
  buy: 'https://etchy.fun/rune/D2sq1pYsb4WKP1sCsX4m7qVYrApPC8Lmyr3ovi3cbQ3D', // link for the Buy button (coin page)
  x: ''                           // X profile link
};

/* ---------- rune math (ord: Rune::minimum_at_height) ---------- */
const STEPS = [0, 26, 702, 18278, 475254, 12356630, 321272406, 8353082582, 217180147158, 5646683826134, 146813779479510, 3817158266467286, 99246114928149462];
const INT = 17500, START = 840000, FIRST = 980000, LAST = 997499, MAXV = 475254;
const T0 = 1797180399;            // block 980,000 (13 Dec 2026 16:46:39 UTC)
const minAt = h => {
  const p = h + 1 - START;
  if (p < 0) return STEPS[12];
  if (p >= 12 * INT) return 0;
  const l = 12 - Math.floor(p / INT), e = STEPS[l - 1], s = STEPS[l], r = p % INT;
  return s - Math.floor((s - e) * r / INT);
};
const val = n => { let v = 0; for (let i = 0; i < n.length; i++) { if (i) v++; v = v * 26 + (n.charCodeAt(i) - 65); } return v; };
const nameOf = v => { let n = v + 1, s = ''; while (n > 0) { s = String.fromCharCode(65 + (n - 1) % 26) + s; n = Math.floor((n - 1) / 26); } return s; };
const opensAt = n => {
  const L = n.length;
  if (L >= 13) return 0;
  const v = val(n);
  let lo = START + (12 - L) * INT - 1, hi = START + (13 - L) * INT - 1;
  if (minAt(lo) <= v) return lo;
  while (lo < hi) { const m = Math.floor((lo + hi) / 2); if (minAt(m) <= v) hi = m; else lo = m + 1; }
  return lo;
};
const RES = 6402364363415443603228541259936211926n;
const reservedBlock = n => {
  if (n.length !== 27 || !n.startsWith('AAAAAAAAAA')) return null;
  let v = 0n;
  for (let i = 0; i < n.length; i++) { if (i) v += 1n; v = v * 26n + BigInt(n.charCodeAt(i) - 65); }
  const d = v - RES;
  return d < 0n ? null : Number(d >> 32n);
};

/* ---------- helpers ---------- */
const $ = id => document.getElementById(id);
const fmt = n => Number(n).toLocaleString('en-US');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const when = t => new Date(t * 1000).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const day = t => new Date(t * 1000).toLocaleString('en-GB', { day: 'numeric', month: 'short' });
const ago = t => { const s = Math.max(0, Date.now() / 1000 - t); if (s < 90) return 'just now'; if (s < 5400) return Math.round(s / 60) + 'm ago'; if (s < 172800) return Math.round(s / 3600) + 'h ago'; return Math.round(s / 86400) + 'd ago'; };
const span = s => { s = Math.max(0, s); const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60); return d ? d + 'd ' + h + 'h' : h ? h + 'h ' + m + 'm' : m + 'm'; };
const short = a => a ? a.slice(0, 6) + '…' + a.slice(-4) : '';
const usd = n => n == null ? '' : n >= 1e6 ? '$' + (n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? '$' + (n / 1e3).toFixed(1) + 'K' : '$' + Math.round(n);
const plain = s => String(s || '').toUpperCase().replace(/[•.\s_\-]/g, '');
const mf = (n, cls = '') => '<span class="mf ' + cls + '">' + [...n].map(c => '<i>' + esc(c) + '</i>').join('') + '</span>';
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const sget = (k, maxAge) => { try { const v = JSON.parse(sessionStorage.getItem(k)); return v && Date.now() - v.t < maxAge ? v.d : null; } catch { return null; } };
const sset = (k, d) => { try { sessionStorage.setItem(k, JSON.stringify({ t: Date.now(), d })); } catch {} };
async function get(url, type = 'json', ms = 12000) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(url, { signal: c.signal }); if (type === 'raw') return r; if (!r.ok) throw new Error(r.status); return type === 'json' ? await r.json() : await r.text(); }
  finally { clearTimeout(t); }
}
async function pool(items, n, fn) { const out = []; let i = 0; const run = async () => { while (i < items.length) { const k = i++; try { out[k] = await fn(items[k]); } catch (e) { out[k] = null; } } }; await Promise.all(Array.from({ length: Math.min(n, items.length) }, run)); return out; }
let soonT = {}; const soon = (k, fn, ms = 120) => { clearTimeout(soonT[k]); soonT[k] = setTimeout(fn, ms); };

/* ---------- state ---------- */
const KNOWN = ['ZORA', 'ZERO', 'YOLO', 'XMAS', 'SATS', 'ORDI', 'PEPE', 'MOON', 'DOGE'];
const ANCHOR = [980113, 1797240650];
const NOISE = ['TEST'];   // test launches, not worth a spot on the wall
let tip = 0, tipT = 0, live = false, sel = null, lastFront = '', lastTip = 0;
let etchy = null;                 // { byRune, byTicker, byMint, list }
let watch = store.get('oc-watch', []).filter(n => /^[A-Z]{4}$/.test(n) && !KNOWN.includes(n)).slice(0, 12);
let bBlock = null, bFollow = true, bHi = '';
const eta = b => tipT + (b - tip) * 600;
const isOpen = b => b <= tip + 1;
const estimate = () => { const k = Math.max(0, Math.floor((Date.now() / 1000 - ANCHOR[1]) / 600)); tip = ANCHOR[0] + k; tipT = ANCHOR[1] + k * 600; };

/* ---------- live sources ---------- */
async function pull() {
  try { const j = await get('https://mempool.space/api/v1/blocks', 'json', 8000); tip = j[0].height; tipT = j[0].timestamp; live = true; }
  catch { if (!live) estimate(); }
  if (tip !== lastTip) { const first = !lastTip; lastTip = tip; onBlock(first); }
}

const runeCache = new Map();
function runeInfo(name) {
  if (runeCache.has(name)) return runeCache.get(name);
  const p = (async () => {
    const r = await get('https://ordinals.com/rune/' + encodeURIComponent(name), 'raw');
    if (r.status === 404) return { etched: false };
    if (!r.ok) throw new Error(r.status);
    const doc = new DOMParser().parseFromString(await r.text(), 'text/html'), m = {};
    doc.querySelectorAll('dt').forEach(dt => { const dd = dt.nextElementSibling; if (!dd) return; const k = dt.textContent.trim(), a = dd.querySelector('a[href^="/tx/"]'); m[k] = k === 'etching' && a ? a.getAttribute('href').slice(4) : dd.textContent.trim(); });
    const ts = Date.parse((m.timestamp || '').replace(' UTC', 'Z').replace(' ', 'T'));
    return { etched: true, block: +m['etching block'] || null, id: m.id || '', txid: m.etching || '', time: isNaN(ts) ? null : ts / 1000, number: +m.number || null, supply: m.supply || '' };
  })();
  runeCache.set(name, p);
  p.then(v => { if (!v.etched) setTimeout(() => runeCache.delete(name), 60000); }, () => runeCache.delete(name));
  return p;
}
const peek = name => { const p = runeCache.get(name); return p && p.done ? p.v : undefined; };
function track(name) { const p = runeInfo(name); if (!('done' in p)) { p.done = false; p.then(v => { p.done = true; p.v = v; }, () => { p.done = true; p.v = null; }); } return p; }

const txCache = new Map();
function etcherOf(txid) {
  if (!txid) return Promise.resolve(null);
  if (!txCache.has(txid)) {
    const p = get('https://mempool.space/api/tx/' + txid).then(tx => {
      const out = (tx.vout || []).find(o => o.scriptpubkey_address && o.scriptpubkey_type !== 'op_return');
      return out ? out.scriptpubkey_address : null;
    });
    p.catch(() => txCache.delete(txid));
    txCache.set(txid, p);
  }
  return txCache.get(txid);
}

async function loadEtchy() {
  let list = sget('oc-etchy', 90000);
  if (!list) {
    try {
      const j = await get('https://api.etchy.fun/api/v1/runes', 'json', 20000);
      list = (j.runes || []).map(r => ({ rune: r.runeName, spaced: r.spacedRuneName || r.runeName, ticker: plain(r.ticker), name: r.name || r.ticker || '', url: r.url, mcap: r.marketCapUsd, mint: r.solana && r.solana.mint, id: r.runeId }));
      sset('oc-etchy', list);
    } catch { etchy = { err: true, byRune: new Map(), byTicker: new Map(), byMint: new Map(), list: [] }; renderEtchyBits(); return; }
  }
  const byRune = new Map(), byTicker = new Map(), byMint = new Map();
  list.forEach(c => { byRune.set(c.rune, c); if (c.mint) byMint.set(c.mint, c); if (!byTicker.has(c.ticker)) byTicker.set(c.ticker, []); byTicker.get(c.ticker).push(c); });
  etchy = { byRune, byTicker, byMint, list };
  renderEtchyBits();
}
const fakesFor = n => etchy && !etchy.err ? (etchy.byTicker.get(n) || []).filter(c => c.rune !== n).sort((a, b) => (b.mcap || 0) - (a.mcap || 0)) : [];
const realFor = n => etchy && !etchy.err ? etchy.byRune.get(n) || null : null;
function renderEtchyBits() { cd(); depRender(); wall(); feedRender(); }

/* ---------- hero ---------- */
function flaps(name) {
  [...name].forEach((ch, i) => {
    const el = $('f' + i); if (!el || el.textContent === ch) return;
    const p = el.parentNode; p.classList.remove('flip'); void p.offsetWidth; p.classList.add('flip');
    setTimeout(() => { el.textContent = ch; }, 190);
  });
}
function hero() {
  const m1 = minAt(tip + 1), m2 = minAt(tip + 2), front = nameOf(m1);
  if (front !== lastFront) { flaps(front); lastFront = front; }
  $('openCount').innerHTML = '<b>' + fmt(MAXV - m1) + '</b> names open';
  $('sNext').textContent = nameOf(m2) + ' → ' + nameOf(m1 - 1);
  $('perBlock').textContent = (m1 - m2) + ' new names next block.';
  $('sDay').textContent = String(Math.max(1, Math.floor((tipT - T0) / 86400) + 1));
  $('hTip').textContent = fmt(tip);
  const progress = Math.min(1, Math.max(0, (tip + 1 - FIRST) / INT));
  $('pct').innerHTML = '<b>' + (progress * 100).toFixed(2) + '%</b> of four-letter names open';
  $('fill').style.width = (progress * 100) + '%';
  $('now').style.left = (progress * 100) + '%';
  $('endDate').textContent = '~' + new Date(eta(LAST) * 1000).toLocaleString('en-GB', { month: 'short', year: 'numeric' });
  const curL = front[0];
  document.querySelectorAll('#alpha [data-l]').forEach(d => { d.className = d.dataset.l > curL ? 'done' : d.dataset.l === curL ? 'cur' : ''; });
  if (!sel) sel = (KNOWN.map(n => ({ n, b: opensAt(n) })).sort((a, b) => a.b - b.b).find(x => !isOpen(x.b)) || { n: 'DOGE' }).n;
  chips(); cd(); marks();
}
const known = () => KNOWN.map(n => ({ n, b: opensAt(n) })).sort((a, b) => a.b - b.b);
function chips() {
  $('chips').innerHTML = known().map(x => '<button class="chip' + (x.n === sel ? ' on' : '') + (isOpen(x.b) ? ' done' : '') + '" role="tab" aria-selected="' + (x.n === sel) + '" data-n="' + x.n + '">' + x.n + '</button>').join('');
}
function cd() {
  if (!sel) return;
  const b = opensAt(sel), open = isOpen(b);
  $('cdName').textContent = sel;
  $('cdLab').textContent = open ? 'Open since block ' + fmt(b) : 'Opens in';
  $('cdWhenLab').textContent = open ? 'Opened' : 'Earliest etch';
  $('cdWhen').textContent = open ? 'Block ' + fmt(b) : '~' + when(eta(b));
  $('rBlock').textContent = fmt(b);
  const btc = $('rBtc');
  if (!open) { btc.textContent = 'Not etched. It can’t be yet.'; btc.className = ''; }
  else {
    const name = sel;
    btc.textContent = 'Checking ordinals.com…'; btc.className = '';
    track(name).then(v => {
      if (sel !== name) return;
      if (!v) { btc.textContent = 'Couldn’t reach ordinals.com'; return; }
      if (v.etched) { btc.innerHTML = '<a href="https://ordinals.com/rune/' + name + '" target="_blank" rel="noopener">Etched in block ' + fmt(v.block) + '</a>'; btc.className = 'warm'; }
      else { btc.textContent = 'Open and nobody has etched it'; btc.className = 'ok'; }
    });
  }
  const e = $('rEtchy');
  if (!etchy) { e.textContent = 'Loading…'; e.className = ''; }
  else if (etchy.err) { e.textContent = 'Etchy didn’t answer'; e.className = ''; }
  else {
    const real = realFor(sel), f = fakesFor(sel).length;
    if (real) { e.innerHTML = '<a href="' + esc(real.url) + '" target="_blank" rel="noopener">Real ' + sel + ' coin ' + usd(real.mcap) + '</a>' + (f ? ' · ' + f + ' fakes' : ''); e.className = 'ok'; }
    else if (f) { e.textContent = f + ' coins use the ticker. None is the real Rune.'; e.className = 'bad'; }
    else { e.textContent = 'No ' + sel + ' Rune coin yet.'; e.className = ''; }
  }
  cdClock();
}
function cdClock() {
  if (!sel) return;
  const b = opensAt(sel), bl = Math.max(0, b - tip), s = Math.max(0, eta(b) - Date.now() / 1000), open = isOpen(b);
  $('uD').textContent = open ? 0 : Math.floor(s / 86400);
  $('uH').textContent = String(open ? 0 : Math.floor(s % 86400 / 3600)).padStart(2, '0');
  $('uM').textContent = String(open ? 0 : Math.floor(s % 3600 / 60)).padStart(2, '0');
  $('uB').textContent = fmt(open ? 0 : bl);
}
function marks() {
  const t = $('track'), w = t.clientWidth, lv = [];
  t.querySelectorAll('.mk').forEach(e => e.remove());
  known().forEach(x => {
    const p = (x.b - FIRST) / INT, px = p * w; let L = 0;
    while (lv[L] !== undefined && px - lv[L] < (w < 640 ? 44 : 54)) L++;
    lv[L] = px;
    const b = document.createElement('button');
    b.className = 'mk' + (x.n === sel ? ' on' : ''); b.textContent = x.n; b.dataset.n = x.n; b.type = 'button';
    b.style.left = Math.max(22, Math.min(w - 22, px)) + 'px'; b.style.top = (L * 20) + 'px'; b.style.setProperty('--h', (86 - L * 20 - 22) + 'px');
    t.appendChild(b);
  });
}
function tick() {
  const since = Math.max(0, Date.now() / 1000 - tipT);
  $('hAgo').textContent = live ? '· ' + Math.floor(since / 60) + 'm ago' : '· est.';
  const left = 600 - since;
  $('sEta').textContent = left > 0 ? '~' + Math.ceil(left / 60) + ' min' : 'any second';
  $('nbar').style.width = Math.min(100, since / 6) + '%';
  cdClock();
}

/* ---------- departures ---------- */
function depRender() {
  const names = [...KNOWN, ...watch].map(n => ({ n, b: opensAt(n) })).sort((a, b) => a.b - b.b);
  $('depRows').innerHTML = names.map(({ n, b }) => {
    const open = isOpen(b), left = b - tip, info = open ? peek(n) : undefined;
    if (open && info === undefined) track(n).then(() => soon('dep', depRender));
    let st, by = '<span class="cell" style="color:var(--dim)">' + (open ? 'Nobody yet' : '—') + '</span>';
    if (!open) st = left <= 6 ? '<span class="tag brd">Boarding · ' + left + ' block' + (left === 1 ? '' : 's') + '</span>' : '<span class="tag sch">In ' + span(eta(b) - Date.now() / 1000) + '</span>';
    else if (info === undefined) st = '<span class="tag chk">Checking…</span>';
    else if (info === null) st = '<span class="tag chk">Open · couldn’t check</span>';
    else if (info.etched) {
      st = '<span class="tag etc">Etched</span>';
      const real = realFor(n), k = 'by-' + n;
      by = '<div class="cell c4b" id="' + k + '"><b>' + (real ? 'Via Etchy' : '…') + '</b><small>Block ' + fmt(info.block) + (info.time ? ' · ' + ago(info.time) : '') + '</small></div>';
      if (!real) etcherOf(info.txid).then(a => { const el = $(k); if (el && a) el.querySelector('b').innerHTML = '<a class="mono" href="https://mempool.space/address/' + esc(a) + '" target="_blank" rel="noopener">' + esc(short(a)) + '</a>'; else if (el) el.querySelector('b').textContent = 'Unknown'; });
    }
    else st = '<span class="tag opn">Open · free</span>';
    let et;
    if (!etchy) et = '<span style="color:var(--dim)">Loading…</span>';
    else {
      const real = realFor(n), f = fakesFor(n).length;
      et = real ? '<b><a href="' + esc(real.url) + '" target="_blank" rel="noopener">Real coin ' + usd(real.mcap) + '</a></b>' + (f ? '<small>' + f + ' fake tickers</small>' : '')
        : f ? '<b class="bad">' + f + ' fake ticker' + (f === 1 ? '' : 's') + '</b><small>None is the ' + n + ' Rune</small>' : '<span style="color:var(--dim)">No coin yet</span>';
    }
    const rm = watch.includes(n) ? '<button class="x" data-rm="' + n + '" aria-label="Remove ' + n + '">×</button>' : '';
    return '<div class="dr" role="row">'
      + '<div class="cell c1" role="cell">' + mf(n) + '</div>'
      + '<div class="cell c2" role="cell" data-l="Opens"><b class="mono">' + fmt(b) + '</b><small>' + (open ? 'Opened' : '~' + when(eta(b))) + '</small></div>'
      + '<div class="cell c3" role="cell">' + st + '</div>'
      + '<div class="cell c4" role="cell" data-l="Etched by">' + by + '</div>'
      + '<div class="cell c5" role="cell" data-l="Etchy">' + et + '</div>'
      + '<div class="cell c6" role="cell">' + rm + '</div></div>';
  }).join('');
}

/* ---------- just etched (ordinals.com) ---------- */
let feed = null; // { items:[{name, block, time, id, txid}], since, full }
async function scanEtched() {
  const cached = sget('oc-feed', 150000);
  if (cached) { feed = cached; feedRender(); return; }
  const found = []; let since = null, full = false, stop = false;
  for (let p0 = 0; p0 < 24 && !stop; p0 += 6) {
    const pages = await pool([0, 1, 2, 3, 4, 5].map(i => p0 + i), 6, p => get('https://ordinals.com/runes' + (p ? '/' + p : ''), 'text'));
    for (const html of pages) {
      if (!html) { stop = true; break; }
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const names = [...doc.querySelectorAll('main li a')].map(a => plain(a.textContent));
      if (!names.length) { stop = true; break; }
      names.forEach(n => { if (/^[A-Z]{4}$/.test(n) && !found.includes(n)) found.push(n); const rb = reservedBlock(n); if (rb != null) since = since == null ? rb : Math.min(since, rb); });
      if (since != null && since < FIRST) { full = true; stop = true; break; }
    }
  }
  const infos = await pool(found, 4, n => runeInfo(n));
  const items = found.map((n, i) => infos[i] && infos[i].etched ? { name: n, ...infos[i] } : null).filter(Boolean).filter(x => x.block >= FIRST);
  feed = { items, since: full ? FIRST : since, full };
  sset('oc-feed', feed);
  feedRender();
}
function feedRender() {
  if (!feed) return;
  const its = feed.items;
  $('feedSub').textContent = its.length
    ? its.length + ' four-letter Rune' + (its.length === 1 ? '' : 's') + ' etched ' + (feed.full ? 'since the window opened' : 'since block ' + fmt(feed.since || FIRST)) + '.'
    : 'No four-letter Runes etched ' + (feed.full ? 'yet' : 'since block ' + fmt(feed.since || FIRST)) + '.';
  $('feed').innerHTML = its.length ? its.map((x, i) => {
    const real = realFor(x.name), k = 'fe-' + i;
    if (!real) etcherOf(x.txid).then(a => { const el = $(k); if (el && a) el.innerHTML = 'by <a class="mono" href="https://mempool.space/address/' + esc(a) + '" target="_blank" rel="noopener">' + esc(short(a)) + '</a>'; });
    return '<div class="fi">' + mf(x.name, 'sm') + '<div><b class="mono">Block ' + fmt(x.block) + '</b><small>' + (x.time ? ago(x.time) : '') + ' · <a href="https://ordinals.com/rune/' + x.name + '" target="_blank" rel="noopener">ordinals.com</a></small></div>'
      + '<div class="r">' + (real ? '<a href="' + esc(real.url) + '" target="_blank" rel="noopener">Etchy coin ' + usd(real.mcap) + '</a>' : '<span id="' + k + '" style="color:var(--mute)">…</span>') + '</div></div>';
  }).join('') : '<div class="empty">Nothing yet. The first one to etch shows up here.</div>';
}

/* ---------- block inspector ---------- */
const namesIn = h => { const hiV = minAt(h - 1) - 1, loV = minAt(h); const out = []; for (let v = hiV; v >= loV; v--) out.push(nameOf(v)); return out; };
function inspector() {
  if (bBlock == null || bFollow) bBlock = Math.min(LAST, Math.max(FIRST, tip));
  const h = bBlock, open = isOpen(h), names = namesIn(h);
  $('bNum').textContent = 'Block ' + fmt(h);
  $('bSub').textContent = names[names.length - 1] + ' → ' + names[0] + ' · ' + (open ? (h === tip + 1 ? 'opens in the next block' : h === tip ? 'opened in the latest block' : 'opened ' + (tip - h) + ' block' + (tip - h === 1 ? '' : 's') + ' ago') : 'opens in ' + (h - tip) + ' blocks, ~' + when(eta(h)));
  $('bPrev').disabled = h <= FIRST; $('bNext').disabled = h >= LAST;
  const tiles = names.map(n => {
    let cls = 'tile', lab = '';
    if (!open) { cls += ' wait'; lab = 'Not open'; }
    else { const v = peek(n); if (v === undefined) { cls += ' ld'; lab = 'Checking'; track(n).then(() => soon('ins', inspector, 80)); } else if (v === null) lab = 'No answer'; else if (v.etched) { cls += ' etched'; lab = 'Etched'; } else { cls += ' free'; lab = 'Free'; } }
    if (n === bHi) cls += ' hi';
    return '<button class="' + cls + '" data-q="' + n + '" type="button"' + (n === bHi ? ' style="box-shadow:0 0 0 2px var(--or2)"' : '') + '><b>' + n + '</b><span>' + lab + '</span></button>';
  });
  $('tiles').innerHTML = tiles.join('');
}

/* ---------- check ---------- */
async function analyse(raw) {
  raw = raw.trim();
  if (!raw) return { kind: 'empty' };
  const looksCoin = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(raw) && /[a-z0-9]/.test(raw);
  if (looksCoin) {
    let c = etchy && !etchy.err ? etchy.byMint.get(raw) : null;
    if (!c) {
      try {
        const r = await get('https://api.etchy.fun/api/v1/runes/' + encodeURIComponent(raw), 'raw');
        if (r.ok) { const j = await r.json(); const x = j.rune || (j.runes && j.runes[0]) || j; if (x && x.runeName) c = { rune: x.runeName, spaced: x.spacedRuneName || x.runeName, ticker: plain(x.ticker), name: x.name || x.ticker, url: x.url, mcap: x.marketCapUsd, mint: raw, id: x.runeId }; }
      } catch {}
    }
    if (!c) return { kind: 'coin-none', raw };
    const t = c.ticker, res = { kind: 'coin', c, t };
    if (c.rune === t) res.verdict = 'real';
    else if (/^[A-Z]{4}$/.test(t)) {
      res.b = opensAt(t); res.open = isOpen(res.b);
      res.verdict = 'wrong';
      if (res.open) { try { res.info = await runeInfo(t); } catch { res.info = null; } res.real = realFor(t); }
    } else res.verdict = 'plain';
    return res;
  }
  const n = plain(raw);
  if (!/^[A-Z]+$/.test(n)) return { kind: 'bad', raw };
  if (n.length > 28) return { kind: 'bad', raw };
  const b = n.length >= 5 ? FIRST - 1 : opensAt(n), open = isOpen(b);
  const res = { kind: 'name', n, b, open, fakes: fakesFor(n), real: realFor(n) };
  if (open) { try { res.info = await runeInfo(n); } catch { res.info = null; } }
  return res;
}
const link = (u, t) => '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + t + '</a>';
function compact(r) {
  if (r.kind === 'empty') return 'Paste a Rune name like <b>SATS</b>, or a coin address.';
  if (r.kind === 'bad') return 'Rune names are letters A to Z only.';
  if (r.kind === 'coin-none') return 'Etchy doesn’t know this coin, so no Bitcoin Rune is tied to it there. <a href="#check">Details ↓</a>';
  if (r.kind === 'coin') {
    const c = r.c;
    if (r.verdict === 'real') return '<b>' + esc(c.ticker) + '</b> <span class="ok">is the real ' + esc(c.ticker) + ' Rune.</span>';
    if (r.verdict === 'wrong') return 'Calls itself <b>' + esc(r.t) + '</b>, but its Rune on Bitcoin is <b>' + esc(c.spaced) + '</b>. <span class="bad">Not the ' + esc(r.t) + ' Rune.</span> <a href="#check">Details ↓</a>';
    return 'Its Bitcoin Rune is <b>' + esc(c.spaced) + '</b>. <a href="#check">Details ↓</a>';
  }
  const { n, b, open, info, fakes } = r;
  if (!open) return '<b>' + n + '</b> opens at block ' + fmt(b) + ', in ' + fmt(b - tip) + ' blocks (~' + when(eta(b)) + '). <span class="bad">Any ' + n + ' Rune today is fake.</span>' + (fakes.length ? ' ' + fakes.length + ' coins on Etchy already use the ticker.' : '');
  if (info && info.etched) return '<b>' + n + '</b> <span class="warm">was etched in block ' + fmt(info.block) + '.</span>' + (r.real ? ' The real coin: ' + link(r.real.url, 'Etchy ' + usd(r.real.mcap)) + '.' : ' <a href="#check">Who etched it ↓</a>');
  if (info) return '<b>' + n + '</b> <span class="ok">is open and nobody has etched it.</span>' + (n.length === 4 ? ' It opened at block ' + fmt(b) + '.' : '');
  return '<b>' + n + '</b> is open. Couldn’t reach ordinals.com to see if it’s etched.';
}
function rows(list) { return list.map(([a, b]) => '<div class="row"><span>' + a + '</span><b>' + b + '</b></div>').join(''); }
async function cardRender(r) {
  const el = $('fcard');
  let top = '', rs = [];
  if (r.kind === 'empty' || r.kind === 'bad') { el.innerHTML = '<p class="hint">' + compact(r) + '</p>'; return; }
  if (r.kind === 'coin-none') {
    top = '<div><small class="hint">Coin</small><p class="verdict warm">No Rune found</p></div>';
    rs = [['Address', '<span class="mono">' + esc(short(r.raw)) + '</span>'], ['On Etchy', 'Not an Etchy Rune'], ['What it means', 'No Bitcoin Rune is tied to this coin on Etchy. If it says it’s a Rune, ask for the Rune ID.']];
  } else if (r.kind === 'coin') {
    const c = r.c;
    const v = r.verdict === 'real' ? '<p class="verdict ok">Real ' + esc(c.ticker) + ' Rune</p>' : r.verdict === 'wrong' ? '<p class="verdict bad">Not the ' + esc(r.t) + ' Rune</p>' : '<p class="verdict">Etchy Rune</p>';
    top = '<div><small class="hint">' + esc(c.name) + ' · $' + esc(c.ticker) + '</small>' + v + '</div>';
    rs = [['Its Rune on Bitcoin', link('https://ordinals.com/rune/' + c.rune, esc(c.spaced))], ['Rune ID', '<span class="mono">' + esc(c.id || '—') + '</span>'], ['Market cap', usd(c.mcap) || '—'], ['On Etchy', link(c.url, 'Coin page')]];
    if (r.verdict === 'wrong') {
      if (!r.open) rs.push(['The real ' + esc(r.t), 'Can’t exist before block ' + fmt(r.b) + ' (~' + when(eta(r.b)) + ')']);
      else if (r.info && r.info.etched) rs.push(['The real ' + esc(r.t), 'Etched in block ' + fmt(r.info.block) + (r.real ? ' · ' + link(r.real.url, 'real coin') : '')]);
      else rs.push(['The real ' + esc(r.t), 'Open since block ' + fmt(r.b) + '. Nobody has etched it.']);
    }
  } else {
    const { n, b, open, info, fakes, real } = r;
    let v;
    if (!open) v = '<p class="verdict bad">Not open yet</p>';
    else if (info && info.etched) v = '<p class="verdict warm">Etched</p>';
    else if (info) v = '<p class="verdict ok">Open and free</p>';
    else v = '<p class="verdict">Open</p>';
    top = '<div>' + mf(n.length <= 8 ? n : n.slice(0, 8) + '…') + v + '</div>';
    if (n.length === 4 || !open) rs.push([open ? 'Opened at block' : 'Opens at block', fmt(b) + (open ? '' : ' · in ' + fmt(b - tip) + ' blocks, ~' + when(eta(b)))]);
    else rs.push(['Opened', 'Names with ' + n.length + ' letters are already open']);
    if (!open) rs.push(['On Bitcoin', 'Nobody can etch it yet. Any ' + n + ' Rune today is fake.']);
    else if (info && info.etched) {
      rs.push(['Etched', 'Block ' + fmt(info.block) + (info.time ? ' · ' + when(info.time) : '')]);
      rs.push(['Rune ID', link('https://ordinals.com/rune/' + n, '<span class="mono">' + esc(info.id) + '</span>')]);
      rs.push(['Etched by', '<span id="fcBy">…</span>']);
    } else if (info) rs.push(['On Bitcoin', 'Nobody has etched it yet']);
    rs.push(['Real coin', real ? link(real.url, 'Etchy · ' + usd(real.mcap)) : 'None on Etchy']);
    if (fakes.length) rs.push(['Fake tickers', '<span class="bad">' + fakes.length + ' on Etchy</span> · ' + fakes.slice(0, 3).map(f => link(f.url, usd(f.mcap) || 'coin')).join(', ')]);
    else if (!etchy) rs.push(['Fake tickers', 'Loading…']);
    if (info && info.etched) etcherOf(info.txid).then(a => { const s = $('fcBy'); if (s) s.innerHTML = real ? 'Etchy' : a ? link('https://mempool.space/address/' + a, '<span class="mono">' + esc(short(a)) + '</span>') : 'Unknown'; });
  }
  el.innerHTML = '<div class="top">' + top + '</div>' + rows(rs);
}
async function runCheck(q, where) {
  if (where === 'hero') $('qres').innerHTML = 'Checking…'; else $('fcard').innerHTML = '<p class="hint">Checking…</p>';
  const r = await analyse(q);
  if (where === 'hero') { $('qres').innerHTML = compact(r); if (r.kind !== 'empty') { $('fq').value = q.trim(); cardRender(r); } }
  else { cardRender(r); }
}

/* ---------- wall of names that haven't opened ---------- */
function wall() {
  const el = $('wall');
  if (!etchy) return;
  if (etchy.err) { el.innerHTML = '<div class="empty">Etchy didn’t answer. Try again in a minute.</div>'; return; }
  const g = new Map();
  etchy.list.forEach(c => { const t = c.ticker; if (!/^[A-Z]{4}$/.test(t) || c.rune === t || NOISE.includes(t)) return; const b = opensAt(t); if (isOpen(b)) return; if (!g.has(t)) g.set(t, { t, b, n: 0, top: 0 }); const x = g.get(t); x.n++; x.top = Math.max(x.top, c.mcap || 0); });
  const top = [...g.values()].sort((a, b) => b.n - a.n || a.b - b.b).slice(0, 10);
  el.innerHTML = top.length ? top.map(x => '<button class="wl" type="button" data-q="' + x.t + '">' + mf(x.t, 'sm ink') + '<div><b>Opens at block ' + fmt(x.b) + '</b><small>~' + day(eta(x.b)) + ' · biggest ' + (usd(x.top) || '$0') + '</small></div><div class="n">' + x.n + '<span>' + (x.n === 1 ? 'coin' : 'coins') + '</span></div></button>').join('') : '<div class="empty">No coins wearing unopened names right now.</div>';
}

/* ---------- wiring ---------- */
let bgOn = false;
function waveFromClock(h) {
  const r = document.querySelector('.flaps').getBoundingClientRect();
  window.OCBG.wave(namesIn(h), r.left + r.width * 0.4, r.top + r.height / 2);
}
function background() {
  if (!window.OCBG) return;
  if (bgOn) { waveFromClock(tip); return; }
  bgOn = true;
  window.OCBG.start({
    opened: n => { const m = minAt(tip + 1), out = []; for (let v = m; v < Math.min(MAXV, m + n); v++) out.push(nameOf(v)); return out; },
    upcoming: n => { const m = minAt(tip + 1), out = []; for (let v = m - 1; v >= Math.max(18278, m - n); v--) out.push(nameOf(v)); return out; }
  });
  setTimeout(() => waveFromClock(tip), 1200);
}
function onBlock(first) {
  hero(); depRender(); if (bFollow || first) inspector();
  background();
  if (!first && feed) soon('scan', () => { sessionStorage.removeItem('oc-feed'); scanEtched(); }, 4000);
  wall();
}
$('alpha').insertAdjacentHTML('beforeend', 'ZYXWVUTSRQPONMLKJIHGFEDCBA'.split('').map(l => '<div data-l="' + l + '">' + l + '</div>').join(''));
const pick = e => { const n = e.target.closest('[data-n]'); if (!n) return; sel = n.dataset.n; chips(); cd(); marks(); };
$('chips').addEventListener('click', pick);
$('track').addEventListener('click', pick);
$('qchk').addEventListener('submit', e => { e.preventDefault(); runCheck($('qq').value, 'hero'); });
$('fchk').addEventListener('submit', e => { e.preventDefault(); runCheck($('fq').value, 'card'); });
const toCheck = q => { $('fq').value = q; runCheck(q, 'card'); $('check').scrollIntoView({ behavior: 'smooth' }); };
$('wall').addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (b) toCheck(b.dataset.q); });
$('tiles').addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (b) toCheck(b.dataset.q); });
$('depRows').addEventListener('click', e => {
  const r = e.target.closest('[data-rm]');
  if (r) { watch = watch.filter(n => n !== r.dataset.rm); store.set('oc-watch', watch); depRender(); }
});
$('addForm').addEventListener('submit', e => {
  e.preventDefault();
  const n = plain($('addIn').value), msg = $('addMsg');
  if (!/^[A-Z]{4}$/.test(n)) { msg.textContent = 'Four letters, A to Z.'; return; }
  if (KNOWN.includes(n) || watch.includes(n)) { msg.textContent = n + ' is already on the board.'; return; }
  if (watch.length >= 12) { msg.textContent = 'The board holds 12 of your names. Remove one first.'; return; }
  watch.push(n); store.set('oc-watch', watch); $('addIn').value = ''; msg.textContent = n + ' added. Saved in this browser.'; depRender();
});
$('bPrev').addEventListener('click', () => { bFollow = false; bBlock = Math.max(FIRST, bBlock - 1); bHi = ''; inspector(); });
$('bNext').addEventListener('click', () => { bBlock = Math.min(LAST, bBlock + 1); bFollow = bBlock === tip; bHi = ''; inspector(); });
$('bGo').addEventListener('submit', e => { e.preventDefault(); const n = plain($('bIn').value); if (!/^[A-Z]{4}$/.test(n)) return; bFollow = false; bBlock = opensAt(n); bHi = n; inspector(); });
['fx1', 'fx2', 'fx3'].forEach((id, i) => { $(id).textContent = fmt(opensAt(['XMAS', 'SATS', 'PEPE'][i])); });
if (CONFIG.ca) { $('caBox').hidden = false; $('caText').textContent = CONFIG.ca; $('caCopy').addEventListener('click', () => { navigator.clipboard.writeText(CONFIG.ca).then(() => { $('caCopy').textContent = 'Copied'; setTimeout(() => $('caCopy').textContent = 'Copy CA', 1500); }, () => {}); }); }
if (CONFIG.buy) $('buyTop').href = CONFIG.buy;
if (CONFIG.x) $('xLink').href = CONFIG.x; else $('xLink').parentNode.remove();
const navLinks = [...document.querySelectorAll('nav a')];
const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) navLinks.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + en.target.id)); }), { rootMargin: '-45% 0px -50% 0px' });
['departures', 'etched', 'check', 'how'].forEach(id => io.observe($(id)));
io.observe($('clock'));
const ro = new ResizeObserver(() => marks()); ro.observe($('track'));

pull();
setTimeout(() => { if (!lastTip) { estimate(); lastTip = tip; onBlock(true); } }, 2500);
loadEtchy();
scanEtched();
setInterval(tick, 1000);
setInterval(pull, 20000);
setInterval(() => { if (document.visibilityState === 'visible') { sessionStorage.removeItem('oc-feed'); scanEtched(); } }, 180000);
setInterval(() => { depRender(); wall(); }, 60000);
}
