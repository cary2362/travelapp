import * as S from './store.js';
import { fetchRate, todayStr } from './rates.js';
import { computeSplit, people, myShare, parseParticipants, ME } from './split.js';
import { convertImport, csvToExpenses } from './legacy.js';

const APP_VERSION = '2.1.2';

/* ==================== 常數 ==================== */
const CURRENCIES = ['JPY', 'TWD', 'KRW', 'USD', 'EUR', 'THB', 'HKD', 'CNY', 'SGD', 'VND', 'GBP', 'AUD', 'MYR', 'PHP', 'IDR', 'CAD', 'NZD', 'CHF', 'MOP'];
const SYMBOL = { JPY: '¥', TWD: 'NT$', KRW: '₩', USD: 'US$', EUR: '€', THB: '฿', HKD: 'HK$', CNY: 'CN¥', SGD: 'S$', VND: '₫', GBP: '£', AUD: 'A$', MYR: 'RM', PHP: '₱', CAD: 'C$', NZD: 'NZ$', MOP: 'MOP$' };
const ZERO_DEC = new Set(['JPY', 'KRW', 'TWD', 'VND', 'IDR']);
const DEFAULT_CATS = [
  ['餐飲', '#D9573B'], ['交通', '#2E6FA7'], ['住宿', '#7B5EA7'], ['購物', '#E39B2E'],
  ['門票景點', '#3E9E7E'], ['藥妝', '#E07A9A'], ['伴手禮', '#B5813F'], ['其他', '#8A8F98'],
].map(([name, color], i) => ({ id: 'cat_' + (i + 1), name, color, order: i + 1 }));
const SWATCHES = ['#D9573B', '#E39B2E', '#B5813F', '#3E9E7E', '#0F766E', '#2E6FA7', '#1D4ED8', '#7B5EA7', '#6D28D9', '#E07A9A', '#BE185D', '#C2410C', '#4D7C0F', '#475569', '#8A8F98'];
const GRADIENTS = [
  ['#2C3E73', '#6B5BA8'], ['#C8553D', '#E39B2E'], ['#1F6F5C', '#4FA37F'], ['#22577A', '#38A3A5'],
  ['#7B2D5B', '#C85A8A'], ['#3D405B', '#81B29A'], ['#8E3B46', '#E07A5F'], ['#264653', '#2A9D8F'],
];
const AVATAR_COLORS = ['#2E6FA7', '#D9573B', '#3E9E7E', '#7B5EA7', '#E39B2E', '#BE185D', '#0F766E', '#475569'];
const PAY_DEFAULTS = ['現金', '刷卡', '行動支付', '交通卡'];
const TABS = ['list', 'stats', 'split', 'cash'];
const TAB_LABEL = { list: '明細', stats: '統計', split: '分帳', cash: '換匯' };

/* ==================== 小工具 ==================== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const ntd = (n) => 'NT$' + Math.round(n || 0).toLocaleString('en-US');
function fmtCur(n, cur) {
  const d = ZERO_DEC.has(cur) ? 0 : 2;
  return (SYMBOL[cur] || cur + ' ') + Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: d });
}
const md = (d) => d ? `${+d.slice(5, 7)}/${+d.slice(8, 10)}` : '';
const wd = (d) => '日一二三四五六'[new Date(d + 'T00:00:00').getDay()];
const dayDiff = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5);
const gradient = (name) => { const [a, b] = GRADIENTS[hash(name) % GRADIENTS.length]; return `linear-gradient(135deg, ${a}, ${b})`; };
const avatarColor = (n) => n === ME ? 'var(--me, #1E2128)' : AVATAR_COLORS[hash(n) % AVATAR_COLORS.length];
const avatar = (n) => `<span class="avatar" style="background:${avatarColor(n)}">${esc(n.slice(0, 1))}</span>`;
const prefs = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem('travelapp:pref:' + k)) ?? d; } catch { return d; } },
  set: (k, v) => localStorage.setItem('travelapp:pref:' + k, JSON.stringify(v)),
};

const ICON = {
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg>',
  up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 15l6-6 6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg>',
  google: '<svg viewBox="0 0 48 48" width="22" height="22"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/></svg>',
};

/* ==================== 資料查詢 ==================== */
const categories = () => {
  const list = S.all('categories').sort((a, b) => (a.order || 0) - (b.order || 0));
  return list.length ? list : DEFAULT_CATS;
};
const catColor = (name) => (categories().find(c => c.name === name) || {}).color || '#8A8F98';
const tripExpenses = (tripId) => S.all('expenses').filter(e => e.tripId === tripId);
const tripExchanges = (tripId) => S.all('exchanges').filter(x => x.tripId === tripId);
const sortedTrips = () => S.all('trips').sort((a, b) => (b.start || '').localeCompare(a.start || ''));
const sum = (arr, f) => arr.reduce((s, x) => s + (f(x) || 0), 0);
function tripTotals(trip) {
  const ex = tripExpenses(trip.id);
  return { list: ex, total: sum(ex, e => e.twd), mine: sum(ex, e => myShare(e, trip)), count: ex.length };
}
function exchangeAvg(tripId, cur) {
  const xs = tripExchanges(tripId).filter(x => x.currency === cur && x.foreign > 0);
  const f = sum(xs, x => x.foreign), t = sum(xs, x => x.twd);
  return f > 0 ? +(t / f).toFixed(6) : null;
}
function dayLabel(trip, date) {
  if (trip.start && date < trip.start) return '行前';
  if (trip.end && date > trip.end) return '回程後';
  return trip.start ? `Day ${dayDiff(trip.start, date) + 1}` : '';
}
const tripDays = (t) => (t.start && t.end ? dayDiff(t.start, t.end) + 1 : 0);

/* ==================== 主題 ==================== */
function applyTheme() {
  const pref = prefs.get('theme', 'auto');
  const dark = pref === 'dark' || (pref === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  const glass = prefs.get('style', 'glass') === 'glass';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.documentElement.dataset.style = glass ? 'glass' : 'classic';
  const bar = glass ? (dark ? '#0D1020' : '#EEF0F6') : (dark ? '#131519' : '#F4F1EA');
  $$('meta[name="theme-color"]').forEach(m => m.setAttribute('content', bar));
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

/* ==================== 提示訊息 ==================== */
function toast(msg, { action, onAction, ms = 3200 } = {}) {
  const root = $('#toast-root');
  root.innerHTML = '';
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<span>${esc(msg)}</span>${action ? `<button>${esc(action)}</button>` : ''}`;
  root.appendChild(el);
  let done = false;
  const hide = () => { if (done) return; done = true; el.classList.add('out'); setTimeout(() => el.remove(), 260); };
  if (action) el.querySelector('button').onclick = () => { onAction?.(); hide(); };
  setTimeout(hide, ms);
}

/* ==================== 路由 ==================== */
function parseRoute() {
  const p = (location.hash.slice(1) || '/').split('/').filter(Boolean).map(decodeURIComponent);
  if (p[0] === 'trip' && p[1]) return { name: 'trip', id: p[1], tab: TABS.includes(p[2]) ? p[2] : 'list' };
  if (p[0] === 'settings') return { name: 'settings' };
  return { name: 'home' };
}
const go = (hash) => { location.hash = hash; };
const depth = (r) => (r.name === 'home' ? 0 : 1);
function navDir(prev, next) {
  if (!prev) return null;
  if (prev.name === 'trip' && next.name === 'trip' && prev.id === next.id) {
    if (prev.tab === next.tab) return null;
    return TABS.indexOf(next.tab) > TABS.indexOf(prev.tab) ? 'tab-next' : 'tab-prev';
  }
  return depth(next) < depth(prev) ? 'back' : 'forward';
}

/* ==================== 畫面組合 ==================== */
const ui = { filterCat: '', search: '', route: null };
let authed = false;

function syncPill() {
  const st = S.status;
  if (st.mode === 'local') return '<span class="sync offline"><i></i>本機</span>';
  if (!st.online) return '<span class="sync offline"><i></i>離線</span>';
  if (st.pending) return '<span class="sync pending"><i></i>上傳中</span>';
  return '<span class="sync"><i></i>已同步</span>';
}

function viewLogin() {
  return `<div class="login">
    <div class="brand-mark">旅</div>
    <h1>旅帳</h1>
    <p>出國記帳・多幣別・分帳・離線也能記</p>
    <button class="google-btn" data-act="signin">${ICON.google}使用 Google 登入</button>
    <p style="font-size:12px;margin-top:10px">登入後資料會同步到你的雲端，只有你看得到</p>
  </div>`;
}

function viewHome() {
  if (!S.status.ready) {
    return `<header class="appbar"><h1><span class="eyebrow">旅帳</span>我的旅程</h1>${syncPill()}</header>
      <div class="splash" style="min-height:60dvh"><div class="splash-mark">旅</div></div>`;
  }
  const trips = sortedTrips();
  const today = todayStr();
  const active = trips.find(t => t.start <= today && today <= t.end)
    || trips.filter(t => t.start > today).sort((a, b) => a.start.localeCompare(b.start))[0];
  let hero = '';
  if (active) {
    const t = tripTotals(active);
    const inTrip = active.start <= today;
    const tag = inTrip ? `旅行中 · Day ${dayDiff(active.start, today) + 1}` : `倒數 ${dayDiff(today, active.start)} 天`;
    hero = `<a class="hero rise" style="--i:0;--g:${gradient(active.name)};display:block;text-decoration:none" href="#/trip/${encodeURIComponent(active.id)}">
      <span class="tag">${tag}</span>
      <h2>${esc(active.name)}</h2>
      <div class="sub">${md(active.start)} – ${md(active.end)} · ${tripDays(active)} 天${active.members?.length ? ` · ${active.members.length + 1} 人` : ''}</div>
      <div class="big num" data-count="${Math.round(t.total)}">${ntd(t.total)}</div>
      <div class="stats"><span>${t.count} 筆</span>${active.members?.length ? `<span>我的負擔 ${ntd(t.mine)}</span>` : ''}</div>
    </a>`;
  }
  const list = trips.map((trip, i) => {
    const t = tripTotals(trip);
    return `<button class="trip-card rise" style="--i:${i + 1}" data-act="open-trip" data-id="${esc(trip.id)}">
      <span class="trip-thumb" style="--g:${gradient(trip.name)}">${esc([...trip.name.replace(/^\d+/, '')][0] || '旅')}</span>
      <span class="meta">
        <span class="name" style="display:block">${esc(trip.name)}</span>
        <span class="dates" style="display:block">${trip.start ? `${trip.start.replace(/-/g, '/')} · ${tripDays(trip)} 天` : ''} ${trip.members?.length ? `<span class="avatars" style="vertical-align:middle;margin-left:4px">${people(trip).map(avatar).join('')}</span>` : ''}</span>
      </span>
      <span class="amt num">${ntd(t.total)}<small>${t.count} 筆 · ${esc(trip.currency)}</small></span>
    </button>`;
  }).join('');

  return `
  <header class="appbar">
    <h1><span class="eyebrow">旅帳</span>我的旅程</h1>
    ${syncPill()}
    <a class="icon-btn" href="#/settings" aria-label="設定">${ICON.gear}</a>
  </header>
  ${hero}
  ${trips.length ? `<div class="section-title"><span>所有旅程</span><span>${trips.length} 趟</span></div><div class="trip-list">${list}</div>` : `
    <div class="empty rise"><div class="em">🧳</div><h3>還沒有旅程</h3><p>新增第一趟旅程，或到「設定」匯入舊版資料</p>
    <a class="btn sm" href="#/settings" style="margin-top:12px;text-decoration:none">前往匯入</a></div>`}
  <button class="fab" data-act="new-trip">${ICON.plus}新增旅程</button>`;
}

function viewTrip(r) {
  const trip = S.get('trips', r.id);
  if (!trip) {
    return `<header class="appbar"><a class="icon-btn" href="#/">${ICON.back}</a><h1>找不到旅程</h1></header>
      <div class="empty"><div class="em">🔍</div><h3>${S.status.ready ? '這趟旅程不存在或已刪除' : '載入中…'}</h3></div>`;
  }
  const t = tripTotals(trip);
  const days = tripDays(trip);
  const budgetHtml = trip.budget > 0 ? (() => {
    const pct = Math.min(100, (t.total / trip.budget) * 100);
    const over = t.total > trip.budget;
    return `<div class="budget"><div class="bar"><i class="${over ? 'over' : ''}" style="width:${pct}%"></i></div>
      <div class="cap"><span>預算 ${ntd(trip.budget)}</span><span class="${over ? 'neg' : ''}">${over ? '超支 ' + ntd(t.total - trip.budget) : '剩 ' + ntd(trip.budget - t.total)}</span></div></div>`;
  })() : '';
  const tabIdx = TABS.indexOf(r.tab);
  const panel = { list: panelList, stats: panelStats, split: panelSplit, cash: panelCash }[r.tab](trip, t);
  const fab = r.tab === 'cash'
    ? `<button class="fab" data-act="new-exchange" data-trip="${esc(trip.id)}">${ICON.plus}新增換匯</button>`
    : `<button class="fab" data-act="new-exp" data-trip="${esc(trip.id)}">${ICON.plus}記一筆</button>`;
  return `
  <header class="appbar">
    <a class="icon-btn" href="#/" aria-label="返回">${ICON.back}</a>
    <h1><span class="eyebrow">${trip.start ? `${trip.start.replace(/-/g, '/')} – ${md(trip.end)}` : ''}</span>${esc(trip.name)}</h1>
    ${syncPill()}
    <button class="icon-btn" data-act="edit-trip" data-id="${esc(trip.id)}" aria-label="編輯旅程">${ICON.edit}</button>
  </header>
  <section class="card summary rise" style="--i:0">
    <div class="label">總支出</div>
    <div class="total num" data-count="${Math.round(t.total)}">${ntd(t.total)}</div>
    <div class="row">
      <span><b class="num">${t.count}</b> 筆</span>
      ${days ? `<span>日均 <b class="num">${ntd(t.total / days)}</b></span>` : ''}
      ${trip.members?.length ? `<span>我的負擔 <b class="num">${ntd(t.mine)}</b></span>` : ''}
    </div>
    ${budgetHtml}
  </section>
  <nav class="seg">
    <span class="pill" data-to="${tabIdx}" style="transform:translateX(${(ui.pillFrom ?? tabIdx) * 100}%)"></span>
    ${TABS.map(k => `<a href="#/trip/${encodeURIComponent(trip.id)}/${k}" class="${k === r.tab ? 'on' : ''}">${TAB_LABEL[k]}</a>`).join('')}
  </nav>
  <div class="tab-panel">${panel}</div>
  ${fab}`;
}

/* ---------- 明細 ---------- */
function panelList(trip, t) {
  if (!t.count) return `<div class="empty rise"><div class="em">🧾</div><h3>還沒有任何支出</h3><p>點右下角「記一筆」開始記帳</p></div>`;
  const usedCats = [...new Set(t.list.map(e => e.category))];
  const cats = categories().filter(c => usedCats.includes(c.name));
  usedCats.filter(n => !cats.find(c => c.name === n)).forEach(n => cats.push({ name: n, color: '#8A8F98' }));
  const q = ui.search.trim().toLowerCase();
  const list = t.list
    .filter(e => !ui.filterCat || e.category === ui.filterCat)
    .filter(e => !q || [e.note, e.category, e.payMethod, e.payer, String(e.amount)].some(v => String(v || '').toLowerCase().includes(q)))
    .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || '').localeCompare(a.createdAt || ''));
  const byDate = new Map();
  list.forEach(e => { if (!byDate.has(e.date)) byDate.set(e.date, []); byDate.get(e.date).push(e); });
  let i = 1;
  const groups = [...byDate].map(([date, items]) => `
    <div class="day rise" style="--i:${i++}">
      <div class="day-head"><span><b>${dayLabel(trip, date)}</b>${md(date)}（${wd(date)}）</span><span class="num">${ntd(sum(items, e => e.twd))}</span></div>
      <div class="items">${items.map(itemHtml).join('')}</div>
    </div>`).join('');
  const filtered = ui.filterCat || q;
  return `
    <label class="search">${ICON.search}<input id="q" type="search" placeholder="搜尋備註、類別、金額" value="${esc(ui.search)}" autocomplete="off"></label>
    <div class="filters">
      <button class="chip ${!ui.filterCat ? 'on' : ''}" data-act="filter" data-cat="">全部</button>
      ${cats.map(c => `<button class="chip ${ui.filterCat === c.name ? 'on' : ''}" style="--c:${c.color}" data-act="filter" data-cat="${esc(c.name)}"><i></i>${esc(c.name)}</button>`).join('')}
    </div>
    ${filtered ? `<div class="muted" style="font-size:13px;padding:0 6px">符合 ${list.length} 筆，共 <b class="num">${ntd(sum(list, e => e.twd))}</b></div>` : ''}
    ${groups || '<div class="empty"><div class="em">🔍</div><h3>沒有符合的支出</h3></div>'}`;
}

function itemHtml(e) {
  const tags = [];
  tags.push(`<span>${esc(e.category)}</span>`);
  if (e.payMethod) tags.push(`<span>· ${esc(e.payMethod)}</span>`);
  if (e.payer) tags.push(`<span class="badge payer">${esc(e.payer)}付</span>`);
  if (e.split) tags.push(`<span class="badge split">分攤</span>`);
  return `<button class="item" data-act="edit-exp" data-id="${esc(e.id)}">
    <span class="cat-ico" style="--c:${catColor(e.category)}">${esc([...e.category][0] || '?')}</span>
    <span class="mid"><span class="title" style="display:block">${esc(e.note || e.category)}</span><span class="sub">${tags.join('')}</span></span>
    <span class="right num">${e.currency === 'TWD'
      ? `<span class="a" style="display:block">${ntd(e.twd)}</span>`
      : `<span class="a" style="display:block">${fmtCur(e.amount, e.currency)}</span><span class="t">${ntd(e.twd)}</span>`}</span>
  </button>`;
}

/* ---------- 統計 ---------- */
function panelStats(trip, t) {
  if (!t.count) return `<div class="empty rise"><div class="em">📊</div><h3>還沒有資料可以統計</h3></div>`;
  const total = t.total || 1;
  const byCat = {};
  t.list.forEach(e => { byCat[e.category] = (byCat[e.category] || 0) + (e.twd || 0); });
  const catRows = Object.entries(byCat).sort((a, b) => b[1] - a[1]);

  // 甜甜圈圖
  const R = 60, C = 2 * Math.PI * R;
  let off = 0;
  const arcs = catRows.map(([name, v], k) => {
    const len = (v / total) * C;
    const s = `<circle class="seg-arc" cx="75" cy="75" r="${R}" stroke="${catColor(name)}" stroke-dasharray="${Math.max(len - 1.5, 0.01)} ${C}" stroke-dashoffset="${-off}" style="animation-delay:${k * 60}ms"/>`;
    off += len;
    return s;
  }).join('');
  const legend = catRows.slice(0, 8).map(([name, v]) => `<div><i style="background:${catColor(name)}"></i><span>${esc(name)}</span><b class="num">${Math.round((v / total) * 100)}%</b></div>`).join('');

  // 每日
  const byDay = {};
  t.list.forEach(e => {
    const key = trip.start && e.date < trip.start ? '行前' : e.date;
    byDay[key] = (byDay[key] || 0) + (e.twd || 0);
  });
  const dayKeys = Object.keys(byDay).sort((a, b) => (a === '行前' ? -1 : b === '行前' ? 1 : a.localeCompare(b)));
  const maxDay = Math.max(...Object.values(byDay));
  const bars = dayKeys.map((k, i) => `<div class="b" title="${esc(k)} ${ntd(byDay[k])}">
      <span class="num" style="font-size:10px">${byDay[k] >= 1000 ? (byDay[k] / 1000).toFixed(1) + 'k' : Math.round(byDay[k])}</span>
      <i class="${byDay[k] === maxDay ? 'peak' : ''}" style="height:${Math.max(3, (byDay[k] / maxDay) * 100)}%;animation-delay:${i * 40}ms"></i>
      <span>${k === '行前' ? '行前' : md(k)}</span></div>`).join('');

  // 付款方式 / 幣別
  const rank = (obj) => {
    const rows = Object.entries(obj).sort((a, b) => b[1] - a[1]);
    const mx = rows[0]?.[1] || 1;
    return rows.map(([k, v], i) => `<div><div class="r-top"><span>${esc(k)}</span><b class="num">${ntd(v)}</b></div>
      <div class="r-bar"><i style="width:${(v / mx) * 100}%;background:${AVATAR_COLORS[i % AVATAR_COLORS.length]};animation-delay:${i * 60}ms"></i></div></div>`).join('');
  };
  const byPay = {};
  t.list.forEach(e => { const k = e.payMethod || '未填'; byPay[k] = (byPay[k] || 0) + (e.twd || 0); });
  const byCur = {};
  t.list.filter(e => e.currency !== 'TWD').forEach(e => { byCur[e.currency] = (byCur[e.currency] || 0) + (e.amount || 0); });
  const top = [...t.list].sort((a, b) => (b.twd || 0) - (a.twd || 0)).slice(0, 5);
  const days = tripDays(trip) || dayKeys.length;
  const inTrip = t.list.filter(e => !trip.start || (e.date >= trip.start && e.date <= trip.end));

  return `
    <div class="kpis rise" style="--i:1">
      <div class="kpi"><small>旅途中日均</small><b class="num">${ntd(sum(inTrip, e => e.twd) / (days || 1))}</b></div>
      <div class="kpi"><small>最高單日</small><b class="num">${ntd(maxDay)}</b></div>
      <div class="kpi"><small>平均每筆</small><b class="num">${ntd(t.total / t.count)}</b></div>
    </div>
    <div class="section-title"><span>類別分布</span></div>
    <div class="card rise" style="--i:2">
      <div class="donut-wrap">
        <div class="donut"><svg viewBox="0 0 150 150"><circle cx="75" cy="75" r="${R}" stroke="var(--surface-2)"/>${arcs}</svg>
          <div class="center"><small>總支出</small><b class="num">${ntd(t.total)}</b></div></div>
        <div class="legend">${legend}</div>
      </div>
      <div class="rank" style="margin-top:18px">${catRows.map(([name, v], i) => `<div><div class="r-top"><span>${esc(name)}</span><b class="num">${ntd(v)}</b></div>
        <div class="r-bar"><i style="width:${(v / catRows[0][1]) * 100}%;background:${catColor(name)};animation-delay:${i * 50}ms"></i></div></div>`).join('')}</div>
    </div>
    <div class="section-title"><span>每日支出</span></div>
    <div class="card rise" style="--i:3"><div class="bars">${bars}</div></div>
    <div class="section-title"><span>付款方式</span></div>
    <div class="card rise rank" style="--i:4">${rank(byPay)}</div>
    ${Object.keys(byCur).length ? `<div class="section-title"><span>外幣花費</span></div>
      <div class="card rise" style="--i:5">${Object.entries(byCur).map(([c, v]) => `<div class="r-top" style="display:flex;justify-content:space-between;padding:4px 0"><span>${c}</span><b class="num">${fmtCur(v, c)}</b></div>`).join('')}</div>` : ''}
    <div class="section-title"><span>最大筆支出</span></div>
    <div class="items rise" style="--i:6">${top.map(itemHtml).join('')}</div>`;
}

/* ---------- 分帳 ---------- */
function panelSplit(trip, t) {
  const hasOthers = (trip.members?.length || 0) > 0 || t.list.some(e => e.payer);
  if (!hasOthers) {
    return `<div class="empty rise"><div class="em">👥</div><h3>這趟沒有旅伴</h3><p>在旅程設定加入旅伴，就能記錄誰付錢、怎麼分</p>
      <button class="btn sm" data-act="edit-trip" data-id="${esc(trip.id)}" style="margin-top:12px">加入旅伴</button></div>`;
  }
  const r = computeSplit(trip, t.list);
  const ppl = r.people.map((p, i) => {
    const b = r.balance[p];
    const cls = b > 0.5 ? 'pos' : b < -0.5 ? 'neg' : 'muted';
    const lbl = b > 0.5 ? '應收' : b < -0.5 ? '應付' : '已結清';
    return `<div class="card person rise" style="--i:${i + 1};padding:14px">
      ${avatar(p)}
      <div class="info"><b>${esc(p)}</b>已付 <span class="num">${ntd(r.paid[p])}</span> · 應負擔 <span class="num">${ntd(r.owe[p])}</span></div>
      <div class="bal num ${cls}">${ntd(Math.abs(b))}<small>${lbl}</small></div>
    </div>`;
  }).join('');
  const tr = r.transfers.length
    ? r.transfers.map(x => `<div class="transfer">${avatar(x.from)}<span style="font-weight:650">${esc(x.from)}</span><span class="arrow"></span>${avatar(x.to)}<span style="font-weight:650">${esc(x.to)}</span><span class="amt num">${ntd(x.amount)}</span></div>`).join('')
    : '<div class="muted" style="text-align:center;padding:8px">目前帳是平的 🎉</div>';
  return `
    <div class="section-title" style="margin-top:6px"><span>每個人的帳</span></div>
    <div class="people">${ppl}</div>
    <div class="section-title"><span>建議結算</span><span>最少轉帳次數</span></div>
    <div class="card rise" style="--i:${r.people.length + 1};padding:6px 16px">${tr}</div>
    <p class="muted" style="font-size:12.5px;line-height:1.6;padding:12px 6px">
      規則：沒開「分攤」的支出算你自己的（旅伴付的就是幫你代墊）。開了「分攤」且沒選參與者，就是全部人平分；也可以只選部分人，或替每個人填自訂金額。</p>`;
}

/* ---------- 換匯 ---------- */
function panelCash(trip) {
  const xs = tripExchanges(trip.id).sort((a, b) => b.date.localeCompare(a.date));
  if (!xs.length) {
    return `<div class="empty rise"><div class="em">💴</div><h3>還沒有換匯紀錄</h3><p>記下換了多少外幣，就能算出平均匯率和手上還剩多少現金</p></div>`;
  }
  const curs = [...new Set(xs.map(x => x.currency))];
  const exps = tripExpenses(trip.id);
  const cards = curs.map((c, i) => {
    const mine = xs.filter(x => x.currency === c);
    const got = sum(mine, x => x.foreign), cost = sum(mine, x => x.twd);
    const cashSpent = sum(exps.filter(e => e.currency === c && /現金/.test(e.payMethod || '')), e => e.amount);
    const left = got - cashSpent;
    const pct = got > 0 ? Math.max(0, Math.min(100, (left / got) * 100)) : 0;
    return `<div class="card rise" style="--i:${i + 1}">
      <div class="label muted" style="font-size:13px;font-weight:650">${c} 現金估計剩餘</div>
      <div class="total num" style="font-size:30px;font-weight:780">${fmtCur(left, c)}</div>
      <div class="budget"><div class="bar"><i class="${left < 0 ? 'over' : ''}" style="width:${pct}%"></i></div>
        <div class="cap"><span>換得 ${fmtCur(got, c)}</span><span>現金花掉 ${fmtCur(cashSpent, c)}</span></div></div>
      <div class="row muted" style="font-size:13px;margin-top:10px;display:flex;gap:16px;flex-wrap:wrap">
        <span>花費台幣 <b class="num" style="color:var(--text)">${ntd(cost)}</b></span>
        <span>平均匯率 <b class="num" style="color:var(--text)">${got ? (cost / got).toFixed(4) : '-'}</b></span></div>
    </div>`;
  }).join('<div style="height:12px"></div>');
  const list = xs.map(x => `<button class="item" data-act="edit-exchange" data-id="${esc(x.id)}">
      <span class="cat-ico" style="--c:#2E6FA7">換</span>
      <span class="mid"><span class="title" style="display:block">${fmtCur(x.foreign, x.currency)}</span>
        <span class="sub">${md(x.date)}（${wd(x.date)}）${x.note ? ' · ' + esc(x.note) : ''} · 匯率 ${x.foreign ? (x.twd / x.foreign).toFixed(4) : '-'}</span></span>
      <span class="right num"><span class="a">${ntd(x.twd)}</span></span></button>`).join('');
  return `${cards}
    <p class="muted" style="font-size:12.5px;padding:8px 6px 0">「現金花掉」= 付款方式填「現金」的同幣別支出。</p>
    <div class="section-title"><span>換匯紀錄</span><span>${xs.length} 筆</span></div>
    <div class="items rise" style="--i:${curs.length + 1}">${list}</div>`;
}

/* ---------- 設定 ---------- */
function viewSettings() {
  const st = S.status;
  const user = st.user || {};
  const cats = categories();
  const theme = prefs.get('theme', 'auto');
  const counts = `${S.all('trips').length} 趟旅程 · ${S.all('expenses').length} 筆支出 · ${S.all('exchanges').length} 筆換匯`;
  return `
  <header class="appbar">
    <a class="icon-btn" href="#/" aria-label="返回">${ICON.back}</a>
    <h1>設定</h1>
    ${syncPill()}
  </header>
  <div class="section-title" style="margin-top:8px"><span>帳號</span></div>
  <div class="list rise" style="--i:0">
    <div class="row-btn">
      ${user.photoURL ? `<img src="${esc(user.photoURL)}" alt="" width="40" height="40" style="border-radius:50%" referrerpolicy="no-referrer">` : `<span class="avatar" style="width:40px;height:40px;margin:0;border:0;background:var(--accent)">${esc((user.displayName || '我').slice(0, 1))}</span>`}
      <span class="grow"><b>${esc(user.displayName || '')}</b><small>${st.mode === 'local' ? '尚未設定 Firebase，資料只存在這個瀏覽器' : esc(user.email || '')}</small></span>
      ${st.mode === 'cloud' ? '<button class="btn sm" data-act="signout">登出</button>' : ''}
    </div>
  </div>

  <div class="section-title"><span>類別</span><button class="link" data-act="new-cat">＋ 新增</button></div>
  <div class="list rise" style="--i:1">
    ${cats.map((c, i) => `<div class="row-btn">
      <span class="cat-ico" style="--c:${c.color}">${esc([...c.name][0])}</span>
      <button class="grow" style="text-align:left" data-act="edit-cat" data-name="${esc(c.name)}"><b>${esc(c.name)}</b><small>${S.all('expenses').filter(e => e.category === c.name).length} 筆</small></button>
      <button class="icon-btn" data-act="cat-move" data-name="${esc(c.name)}" data-dir="-1" ${i === 0 ? 'disabled style="opacity:.25"' : ''} aria-label="上移">${ICON.up}</button>
      <button class="icon-btn" data-act="cat-move" data-name="${esc(c.name)}" data-dir="1" ${i === cats.length - 1 ? 'disabled style="opacity:.25"' : ''} aria-label="下移">${ICON.down}</button>
    </div>`).join('')}
  </div>

  <div class="section-title"><span>資料</span></div>
  <div class="list rise" style="--i:2">
    <button class="row-btn" data-act="import-json"><span class="grow"><b>匯入資料</b><small>舊版試算表資料（legacy-data.json）或本 App 的備份檔</small></span>${ICON.chev}</button>
    <button class="row-btn" data-act="import-csv"><span class="grow"><b>從 CSV 匯入支出</b><small>欄位：日期、金額、幣別、類別、備註、分攤…</small></span>${ICON.chev}</button>
    <button class="row-btn" data-act="export-json"><span class="grow"><b>下載完整備份</b><small>JSON 檔，可再匯入</small></span>${ICON.chev}</button>
    <button class="row-btn" data-act="export-csv"><span class="grow"><b>匯出 CSV</b><small>所有支出，可用 Excel / Google 試算表開啟</small></span>${ICON.chev}</button>
  </div>

  <div class="section-title"><span>外觀</span></div>
  <div class="card rise" style="--i:3;padding:14px">
    <div class="field"><span>顏色</span><div class="chips">${[['auto', '跟隨系統'], ['light', '淺色'], ['dark', '深色']].map(([k, l]) => `<button class="chip ${theme === k ? 'on' : ''}" data-act="theme" data-v="${k}">${l}</button>`).join('')}</div></div>
    <div class="field" style="margin-top:14px"><span>風格</span><div class="chips">${[['glass', '玻璃'], ['classic', '經典']].map(([k, l]) => `<button class="chip ${prefs.get('style', 'glass') === k ? 'on' : ''}" data-act="style" data-v="${k}">${l}</button>`).join('')}</div></div>
  </div>

  <p class="muted" style="text-align:center;font-size:12px;margin-top:28px">旅帳 v${APP_VERSION} · ${counts}</p>
  <input type="file" id="file-json" accept=".json,application/json" class="hidden">`;
}

/* ==================== 渲染 ==================== */
let renderQueued = false;
function scheduleRender() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => { renderQueued = false; render(null, false); });
}

function render(dir, animateIn = false) {
  const app = $('#app');
  if (S.status.mode === 'cloud' && !authed && S.status.user === null && S.status.ready) {
    app.innerHTML = viewLogin();
    return;
  }
  if (!S.status.user) return;
  const r = parseRoute();
  const html = r.name === 'trip' ? viewTrip(r) : r.name === 'settings' ? viewSettings() : viewHome();

  const swap = () => {
    // 保留搜尋框的輸入狀態
    const active = document.activeElement;
    const keep = active && active.id === 'q' ? { pos: active.selectionStart } : null;
    let view = $('#view');
    if (!view) { app.innerHTML = '<main id="view"></main>'; view = $('#view'); }
    view.innerHTML = html;
    view.classList.toggle('animate-in', animateIn);
    const pill = $('.seg .pill', view);
    if (pill && ui.pillFrom != null) {
      requestAnimationFrame(() => requestAnimationFrame(() => { pill.style.transform = `translateX(${pill.dataset.to * 100}%)`; }));
    }
    ui.pillFrom = null;
    if (keep) { const q = $('#q'); q.focus(); try { q.setSelectionRange(keep.pos, keep.pos); } catch { /* ignore */ } }
    if (animateIn) countUp(view);
  };

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (dir && document.startViewTransition && !reduce) {
    document.documentElement.dataset.dir = dir;
    const vt = document.startViewTransition(swap);
    vt.finished.finally(() => { delete document.documentElement.dataset.dir; });
  } else {
    swap();
    if (dir && !reduce) { const v = $('#view'); v.classList.remove('fade-enter'); void v.offsetWidth; v.classList.add('fade-enter'); }
  }
}

function countUp(root) {
  $$('[data-count]', root).forEach(el => {
    const target = +el.dataset.count;
    if (!target) return;
    const t0 = performance.now(), dur = 700;
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      el.textContent = ntd(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

function onNavigate() {
  const next = parseRoute();
  const prev = ui.route;
  const dir = navDir(prev, next);
  const pageChange = !prev || prev.name !== next.name || prev.id !== next.id;
  if (pageChange) { ui.filterCat = ''; ui.search = ''; }
  ui.route = next;
  // 切換分頁時，膠囊先畫在舊位置，畫面換好後再滑過去
  ui.pillFrom = dir?.startsWith('tab') ? TABS.indexOf(prev.tab) : null;
  render(dir, pageChange || dir?.startsWith('tab'));
  if (pageChange) window.scrollTo(0, 0);
  else if (dir?.startsWith('tab')) {
    const seg = $('.seg');
    if (seg) {
      const top = seg.getBoundingClientRect().top + scrollY - 70;
      if (scrollY > top) scrollTo(0, top);
    }
  }
}

/* ==================== 底部面板 ==================== */
let sheetCleanup = null;
function openSheet(html, mount) {
  const root = $('#sheet-root');
  root.innerHTML = `<div class="backdrop" data-act="close-sheet"></div><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`;
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('sheet-root-open')));
  history.pushState({ sheet: true }, '');
  sheetCleanup = mount ? mount($('.sheet', root)) : null;
}
function hideSheet() {
  const root = $('#sheet-root');
  if (!root.classList.contains('sheet-root-open')) return;
  root.classList.remove('sheet-root-open');
  sheetCleanup?.(); sheetCleanup = null;
  setTimeout(() => { if (!root.classList.contains('sheet-root-open')) root.innerHTML = ''; }, 380);
}
function closeSheet() {
  return new Promise(res => {
    if (history.state?.sheet) {
      addEventListener('popstate', () => res(), { once: true });
      history.back();
    } else { hideSheet(); res(); }
  });
}
addEventListener('popstate', () => { if ($('#sheet-root').classList.contains('sheet-root-open')) hideSheet(); });
const sheetHead = (title) => `<h2>${esc(title)}<button type="button" class="icon-btn" data-act="close-sheet" aria-label="關閉">${ICON.close}</button></h2>`;

/* ---------- 記一筆 ---------- */
function evalAmount(str) {
  const s = String(str || '').replace(/,/g, '').replace(/[×x]/g, '*').replace(/÷/g, '/').trim();
  if (!s) return 0;
  if (!/^[\d.+\-*/() ]+$/.test(s)) return NaN;
  try { const v = Function(`"use strict";return (${s})`)(); return Number.isFinite(v) ? round2(v) : NaN; } catch { return NaN; }
}

function openExpense(tripId, id) {
  const trip = S.get('trips', tripId);
  if (!trip) return;
  const e = id ? S.get('expenses', id) : null;
  const today = todayStr();
  const cats = categories();
  const lastCur = prefs.get('cur:' + tripId, trip.currency);
  const st = {
    currency: e?.currency || lastCur || 'TWD',
    rate: e ? e.rate : null,
    rateSource: e?.rateSource || '',
    rateLocked: !!e,
    date: e?.date || (trip.end && today > trip.end ? trip.start : today),
    category: e?.category || cats[0]?.name || '其他',
    payMethod: e?.payMethod ?? prefs.get('pay:' + tripId, ''),
    payer: e?.payer || '',
    split: e ? !!e.split : false,
    parts: parseParticipants(e?.participants),
  };
  st.custom = st.parts.some(p => p.amount !== null);
  const ppl = people(trip);
  st.parts.forEach(p => { if (!ppl.includes(p.name)) ppl.push(p.name); });
  if (st.payer && !ppl.includes(st.payer)) ppl.push(st.payer);
  const selected = new Set(st.parts.length ? st.parts.map(p => p.name) : ppl);
  const customAmt = Object.fromEntries(st.parts.filter(p => p.amount !== null).map(p => [p.name, p.amount]));
  const hasPeople = ppl.length > 1;
  const curOpts = [...new Set([trip.currency, 'TWD', st.currency, ...CURRENCIES])];
  const usedPays = [...new Set(tripExpenses(tripId).map(x => x.payMethod).filter(Boolean))];
  const pays = [...new Set([...PAY_DEFAULTS, ...usedPays, st.payMethod].filter(Boolean))];

  const html = `${sheetHead(e ? '編輯支出' : '記一筆')}
  <form class="form" id="f-exp" autocomplete="off">
    <div>
      <div class="amount-box">
        <input id="amt" inputmode="decimal" placeholder="0" value="${e ? e.amount : ''}" enterkeyhint="done" aria-label="金額">
        <select id="cur" aria-label="幣別">${curOpts.map(c => `<option ${c === st.currency ? 'selected' : ''}>${c}</option>`).join('')}</select>
      </div>
      <div class="conv"><span id="conv"></span><button type="button" class="link" id="rate-btn">調整匯率</button></div>
      <div id="rate-edit" class="hidden" style="margin-top:8px">
        <div class="grid2"><label class="field"><span>1 <span id="rate-cur"></span> = ? 台幣</span><input id="rate" inputmode="decimal"></label>
        <div class="field"><span>快速帶入</span><div class="chips"><button type="button" class="chip" id="rate-market">市場匯率</button><button type="button" class="chip hidden" id="rate-avg">換匯均價</button></div></div></div>
      </div>
    </div>
    <div class="field"><span>類別</span>
      <div class="chips scroll" id="cats">${cats.map(c => `<button type="button" class="chip cat ${c.name === st.category ? 'on' : ''}" style="--c:${c.color}" data-v="${esc(c.name)}"><i></i>${esc(c.name)}</button>`).join('')}</div>
    </div>
    <label class="field"><span>備註</span><input id="note" value="${esc(e?.note || '')}" placeholder="例如：一蘭拉麵" enterkeyhint="done"></label>
    <div class="grid2">
      <label class="field"><span>日期</span><input type="date" id="date" value="${st.date}"></label>
      <div class="field"><span>付款方式</span><select id="pay"><option value="">未填</option>${pays.map(p => `<option ${p === st.payMethod ? 'selected' : ''}>${esc(p)}</option>`).join('')}<option value="__new">＋ 其他…</option></select></div>
    </div>
    ${hasPeople ? `<div class="card" style="padding:14px;display:grid;gap:14px">
      <div class="field"><span>誰付的</span><div class="chips" id="payer">${ppl.map(p => `<button type="button" class="chip ${(st.payer || ME) === p ? 'on' : ''}" data-v="${esc(p)}">${esc(p)}</button>`).join('')}</div></div>
      <label class="switch"><span><b>分攤</b><br><small class="muted">關閉 = 這筆算我自己的</small></span><input type="checkbox" id="split" ${st.split ? 'checked' : ''}></label>
      <div id="parts" class="${st.split ? '' : 'hidden'}" style="display:grid;gap:12px">
        <div class="field"><span>誰要分（預設全部人平分）</span><div class="chips" id="who">${ppl.map(p => `<button type="button" class="chip ${selected.has(p) ? 'on' : ''}" data-v="${esc(p)}">${esc(p)}</button>`).join('')}</div></div>
        <label class="switch"><span>自訂每人金額<br><small class="muted">以原幣填寫</small></span><input type="checkbox" id="custom" ${st.custom ? 'checked' : ''}></label>
        <div id="custom-box" class="${st.custom ? '' : 'hidden'}" style="display:grid;gap:8px"></div>
      </div>
    </div>` : ''}
    <div class="actions">
      ${e ? '<button type="button" class="btn danger" id="del">刪除</button>' : ''}
      <button type="submit" class="btn primary">儲存</button>
    </div>
  </form>`;

  openSheet(html, (sheet) => {
    const f = $('#f-exp', sheet);
    const amtEl = $('#amt', f), curEl = $('#cur', f), dateEl = $('#date', f), rateEl = $('#rate', f);
    let reqId = 0;

    const updateConv = () => {
      const amt = evalAmount(amtEl.value);
      const isExpr = /[+\-*/]/.test(amtEl.value.replace(/^-/, ''));
      const conv = $('#conv', f);
      $('#rate-btn', f).classList.toggle('hidden', st.currency === 'TWD');
      $('#rate-cur', f).textContent = st.currency;
      if (Number.isNaN(amt)) { conv.innerHTML = '<span class="neg">算式看不懂</span>'; return; }
      if (st.currency === 'TWD') { conv.innerHTML = isExpr ? `= <b class="num">${ntd(amt)}</b>` : ''; return; }
      if (st.rate == null) { conv.textContent = '抓取匯率中…'; return; }
      if (!st.rate) { conv.innerHTML = '<span class="neg">抓不到匯率，請手動輸入</span>'; return; }
      conv.innerHTML = `${isExpr ? `= ${fmtCur(amt, st.currency)} · ` : ''}≈ <b class="num">${ntd(amt * st.rate)}</b>&nbsp;· ${st.rate} · ${esc(st.rateSource)}`;
    };

    const loadRate = async (prefer) => {
      if (st.currency === 'TWD') { st.rate = 1; st.rateSource = 'TWD'; updateConv(); return; }
      const avg = exchangeAvg(tripId, st.currency);
      const avgBtn = $('#rate-avg', f);
      avgBtn.classList.toggle('hidden', !avg);
      if (avg) avgBtn.textContent = `換匯均價 ${avg}`;
      if (prefer === 'avg' && avg) { st.rate = avg; st.rateSource = '換匯均價'; }
      else {
        st.rate = null; updateConv();
        const my = ++reqId;
        const r = await fetchRate(st.currency, st.date);
        if (my !== reqId) return;
        if (r) { st.rate = r.rate; st.rateSource = r.source; }
        else { st.rate = 0; st.rateSource = '缺匯率'; $('#rate-edit', f).classList.remove('hidden'); }
      }
      rateEl.value = st.rate || '';
      updateConv();
    };

    const renderCustom = () => {
      const box = $('#custom-box', f);
      if (!box) return;
      const names = ppl.filter(p => selected.has(p));
      box.innerHTML = names.map(p => `<label class="grid2" style="align-items:center;grid-template-columns:auto 1fr">
        <span style="min-width:56px;font-weight:650">${esc(p)}</span>
        <input class="input" inputmode="decimal" data-name="${esc(p)}" value="${customAmt[p] ?? ''}" placeholder="${st.currency}"></label>`).join('')
        + '<div class="muted" id="custom-sum" style="font-size:12.5px"></div>';
      const upd = () => {
        const total = sum(names, n => +customAmt[n] || 0);
        const amt = evalAmount(amtEl.value) || 0;
        $('#custom-sum', box).innerHTML = `合計 ${fmtCur(total, st.currency)} / 總額 ${fmtCur(amt, st.currency)}${Math.abs(total - amt) > 0.01 ? ' <span class="neg">（不相等）</span>' : ' ✓'}`;
      };
      $$('input', box).forEach(inp => inp.addEventListener('input', () => { customAmt[inp.dataset.name] = inp.value; upd(); }));
      upd();
    };

    amtEl.addEventListener('input', () => { updateConv(); if (st.custom) renderCustom(); });
    curEl.addEventListener('change', () => { st.currency = curEl.value; st.rateLocked = false; loadRate(); });
    dateEl.addEventListener('change', () => { st.date = dateEl.value; if (!st.rateLocked && st.currency !== 'TWD') loadRate(); });
    $('#rate-btn', f).addEventListener('click', () => { $('#rate-edit', f).classList.toggle('hidden'); rateEl.value = st.rate || ''; });
    rateEl.addEventListener('input', () => { st.rate = parseFloat(rateEl.value) || 0; st.rateSource = '手動'; st.rateLocked = true; updateConv(); });
    $('#rate-market', f).addEventListener('click', () => { st.rateLocked = true; loadRate('market'); });
    $('#rate-avg', f).addEventListener('click', () => { st.rateLocked = true; loadRate('avg'); });
    $('#cats', f).addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-v]'); if (!b) return;
      st.category = b.dataset.v;
      $$('#cats .chip', f).forEach(c => c.classList.toggle('on', c === b));
    });
    $('#pay', f).addEventListener('change', (ev) => {
      if (ev.target.value === '__new') {
        const v = (prompt('付款方式名稱（例如：Suica、樂天卡）') || '').trim();
        if (v) { const o = new Option(v, v, true, true); ev.target.add(o, ev.target.options.length - 1); }
        else ev.target.value = st.payMethod;
      }
      st.payMethod = ev.target.value === '__new' ? '' : ev.target.value;
    });
    if (hasPeople) {
      $('#payer', f).addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-v]'); if (!b) return;
        st.payer = b.dataset.v === ME ? '' : b.dataset.v;
        $$('#payer .chip', f).forEach(c => c.classList.toggle('on', c === b));
      });
      $('#split', f).addEventListener('change', (ev) => { st.split = ev.target.checked; $('#parts', f).classList.toggle('hidden', !st.split); });
      $('#who', f).addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-v]'); if (!b) return;
        const n = b.dataset.v;
        if (selected.has(n)) { if (selected.size > 1) selected.delete(n); } else selected.add(n);
        $$('#who .chip', f).forEach(c => c.classList.toggle('on', selected.has(c.dataset.v)));
        if (st.custom) renderCustom();
      });
      $('#custom', f).addEventListener('change', (ev) => { st.custom = ev.target.checked; $('#custom-box', f).classList.toggle('hidden', !st.custom); if (st.custom) renderCustom(); });
      if (st.custom) renderCustom();
    }

    $('#del', f)?.addEventListener('click', async () => {
      const backup = { ...e };
      S.remove('expenses', e.id);
      await closeSheet();
      toast('已刪除一筆支出', { action: '復原', onAction: () => S.bulk([{ type: 'put', c: 'expenses', obj: backup, keepTime: true }]) });
    });

    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const amount = evalAmount(amtEl.value);
      if (!(amount > 0)) { toast('請輸入金額'); amtEl.focus(); return; }
      if (st.currency !== 'TWD' && !(st.rate > 0)) { toast('還沒有匯率，請稍候或手動輸入'); $('#rate-edit', f).classList.remove('hidden'); return; }
      let note = $('#note', f).value.trim();
      let split = st.split;
      if (/\(分\)|（分）/.test(note)) { split = true; note = note.replace(/\(分\)|（分）/g, '').trim(); }
      let participants = [];
      if (split && hasPeople) {
        const names = ppl.filter(p => selected.has(p));
        if (st.custom) {
          const total = sum(names, n => +customAmt[n] || 0);
          if (Math.abs(total - amount) > 0.01 && !confirm(`自訂金額合計 ${fmtCur(total, st.currency)} 和總額不同，仍要儲存嗎？`)) return;
          participants = names.map(n => `${n}:${+customAmt[n] || 0}`);
        } else if (names.length !== people(trip).length || names.some(n => !people(trip).includes(n))) {
          participants = names;
        }
      }
      const rate = st.currency === 'TWD' ? 1 : st.rate;
      S.put('expenses', {
        ...(e || {}),
        tripId, date: st.date || today, amount, currency: st.currency, rate,
        twd: round2(amount * rate), category: st.category, note, split,
        rateSource: st.currency === 'TWD' ? 'TWD' : st.rateSource,
        payer: st.payer, payMethod: st.payMethod, participants,
      });
      prefs.set('cur:' + tripId, st.currency);
      prefs.set('pay:' + tripId, st.payMethod);
      await closeSheet();
      toast(e ? '已更新' : `已記下 ${st.currency === 'TWD' ? ntd(amount) : fmtCur(amount, st.currency)}`);
    });

    if (e) updateConv(); else loadRate();
    if (!e) setTimeout(() => amtEl.focus(), 350);
  });
}

/* ---------- 旅程 ---------- */
function openTrip(id) {
  const t = id ? S.get('trips', id) : null;
  const members = [...(t?.members || [])];
  const today = todayStr();
  const curOpts = [...new Set([t?.currency || 'JPY', ...CURRENCIES])];
  const html = `${sheetHead(t ? '編輯旅程' : '新增旅程')}
  <form class="form" id="f-trip" autocomplete="off">
    <label class="field"><span>旅程名稱</span><input id="name" value="${esc(t?.name || '')}" placeholder="例如：2027 名古屋" required></label>
    <div class="grid2">
      <label class="field"><span>開始日</span><input type="date" id="start" value="${t?.start || today}" required></label>
      <label class="field"><span>結束日</span><input type="date" id="end" value="${t?.end || today}" required></label>
    </div>
    <div class="grid2">
      <label class="field"><span>當地幣別</span><select id="currency">${curOpts.map(c => `<option ${c === (t?.currency || 'JPY') ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
      <label class="field"><span>預算（台幣，可空白）</span><input id="budget" inputmode="numeric" value="${t?.budget || ''}" placeholder="不設定"></label>
    </div>
    <div class="field"><span>旅伴（不用加自己）</span>
      <div class="chips" id="members"></div>
      <div style="display:flex;gap:8px"><input class="input" id="member-in" placeholder="輸入名字後按新增" enterkeyhint="done"><button type="button" class="btn sm" id="member-add">新增</button></div>
    </div>
    <label class="field"><span>備註</span><input id="tnote" value="${esc(t?.note || '')}"></label>
    <div class="actions">
      ${t ? '<button type="button" class="btn danger" id="del">刪除旅程</button>' : ''}
      <button type="submit" class="btn primary">${t ? '儲存' : '建立旅程'}</button>
    </div>
    ${t ? '<button type="button" class="btn block sm" id="csv">匯出這趟的 CSV</button>' : ''}
  </form>`;

  openSheet(html, (sheet) => {
    const f = $('#f-trip', sheet);
    const drawMembers = () => {
      $('#members', f).innerHTML = members.length
        ? members.map((m, i) => `<span class="member-chip">${esc(m)}<button type="button" data-i="${i}" aria-label="移除">×</button></span>`).join('')
        : '<span class="muted" style="font-size:13px">只有自己（不需要分帳）</span>';
    };
    const addMember = () => {
      const inp = $('#member-in', f);
      inp.value.split(/[,，、\s]+/).map(s => s.trim()).filter(s => s && s !== ME && !members.includes(s)).forEach(s => members.push(s));
      inp.value = '';
      drawMembers();
    };
    $('#members', f).addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-i]'); if (!b) return;
      members.splice(+b.dataset.i, 1); drawMembers();
    });
    $('#member-add', f).addEventListener('click', addMember);
    $('#member-in', f).addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); addMember(); } });
    drawMembers();

    $('#start', f).addEventListener('change', () => { if ($('#end', f).value < $('#start', f).value) $('#end', f).value = $('#start', f).value; });
    $('#csv', f)?.addEventListener('click', () => exportCsv(S.all('expenses').filter(e => e.tripId === t.id), t.name));
    $('#del', f)?.addEventListener('click', async () => {
      const n = tripExpenses(t.id).length;
      if (!confirm(`確定刪除「${t.name}」？\n裡面的 ${n} 筆支出和換匯紀錄會一起刪除，無法復原。`)) return;
      S.bulk([
        { type: 'del', c: 'trips', id: t.id },
        ...tripExpenses(t.id).map(e => ({ type: 'del', c: 'expenses', id: e.id })),
        ...tripExchanges(t.id).map(x => ({ type: 'del', c: 'exchanges', id: x.id })),
      ]);
      await closeSheet();
      go('#/');
      toast('已刪除旅程');
    });
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if ($('#member-in', f).value.trim()) addMember();
      const name = $('#name', f).value.trim();
      if (!name) return;
      const saved = S.put('trips', {
        ...(t || {}),
        name, start: $('#start', f).value, end: $('#end', f).value,
        currency: $('#currency', f).value, members: [...members],
        budget: parseFloat($('#budget', f).value) || 0, note: $('#tnote', f).value.trim(),
      });
      await closeSheet();
      if (!t) go('#/trip/' + encodeURIComponent(saved.id));
      toast(t ? '已更新旅程' : '旅程建立好了，開始記帳吧！');
    });
  });
}

/* ---------- 換匯 ---------- */
function openExchange(tripId, id) {
  const trip = S.get('trips', tripId);
  const x = id ? S.get('exchanges', id) : null;
  const cur = x?.currency || (trip.currency !== 'TWD' ? trip.currency : 'JPY');
  const html = `${sheetHead(x ? '編輯換匯' : '新增換匯')}
  <form class="form" id="f-x" autocomplete="off">
    <div class="grid2">
      <label class="field"><span>日期</span><input type="date" id="date" value="${x?.date || todayStr()}"></label>
      <label class="field"><span>幣別</span><select id="cur">${[...new Set([cur, ...CURRENCIES.filter(c => c !== 'TWD')])].map(c => `<option ${c === cur ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
    </div>
    <div class="grid2">
      <label class="field"><span>換到的外幣</span><input id="foreign" inputmode="decimal" value="${x?.foreign || ''}" placeholder="例如 50000" required></label>
      <label class="field"><span>花了多少台幣</span><input id="twd" inputmode="decimal" value="${x?.twd || ''}" placeholder="例如 10200" required></label>
    </div>
    <div class="conv" id="xrate"></div>
    <label class="field"><span>備註</span><input id="xnote" value="${esc(x?.note || '')}" placeholder="例如：台銀機場換匯"></label>
    <div class="actions">
      ${x ? '<button type="button" class="btn danger" id="del">刪除</button>' : ''}
      <button type="submit" class="btn primary">儲存</button>
    </div>
  </form>`;
  openSheet(html, (sheet) => {
    const f = $('#f-x', sheet);
    const upd = () => {
      const a = evalAmount($('#foreign', f).value), b = evalAmount($('#twd', f).value);
      $('#xrate', f).innerHTML = a > 0 && b > 0 ? `匯率 <b class="num">${(b / a).toFixed(4)}</b>（1 ${$('#cur', f).value} = ? 台幣）` : '';
    };
    $$('input,select', f).forEach(el => el.addEventListener('input', upd));
    upd();
    $('#del', f)?.addEventListener('click', async () => {
      const backup = { ...x };
      S.remove('exchanges', x.id);
      await closeSheet();
      toast('已刪除換匯紀錄', { action: '復原', onAction: () => S.bulk([{ type: 'put', c: 'exchanges', obj: backup, keepTime: true }]) });
    });
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const foreign = evalAmount($('#foreign', f).value), twd = evalAmount($('#twd', f).value);
      if (!(foreign > 0) || !(twd > 0)) { toast('請填寫外幣和台幣金額'); return; }
      S.put('exchanges', { ...(x || {}), tripId, date: $('#date', f).value, currency: $('#cur', f).value, foreign, twd, note: $('#xnote', f).value.trim() });
      await closeSheet();
      toast('已儲存換匯紀錄');
    });
  });
}

/* ---------- 類別 ---------- */
function ensureCats() {
  if (S.all('categories').length) return;
  S.bulk(DEFAULT_CATS.map(c => ({ type: 'put', c: 'categories', obj: c })));
}
function openCategory(name) {
  const cats = categories();
  const c = name ? cats.find(x => x.name === name) : null;
  let color = c?.color || SWATCHES[cats.length % SWATCHES.length];
  const used = c ? S.all('expenses').filter(e => e.category === c.name) : [];
  const html = `${sheetHead(c ? '編輯類別' : '新增類別')}
  <form class="form" id="f-cat" autocomplete="off">
    <label class="field"><span>名稱</span><input id="cname" value="${esc(c?.name || '')}" required maxlength="12"></label>
    <div class="field"><span>顏色</span><div class="swatches" id="sw">${SWATCHES.map(s => `<button type="button" style="--c:${s}" data-v="${s}" class="${s === color ? 'on' : ''}" aria-label="${s}"></button>`).join('')}
      <input type="color" id="cpick" value="${color}" style="width:34px;height:34px;border:0;padding:0;background:none;border-radius:50%"></div></div>
    <div class="actions">
      ${c ? '<button type="button" class="btn danger" id="del">刪除</button>' : ''}
      <button type="submit" class="btn primary">儲存</button>
    </div>
  </form>`;
  openSheet(html, (sheet) => {
    const f = $('#f-cat', sheet);
    const pick = (v) => { color = v; $$('#sw button', f).forEach(b => b.classList.toggle('on', b.dataset.v === v)); };
    $('#sw', f).addEventListener('click', (ev) => { const b = ev.target.closest('[data-v]'); if (b) pick(b.dataset.v); });
    $('#cpick', f).addEventListener('input', (ev) => pick(ev.target.value));
    $('#del', f)?.addEventListener('click', async () => {
      if (cats.length <= 1) { toast('至少要留一個類別'); return; }
      if (used.length && !confirm(`有 ${used.length} 筆支出使用「${c.name}」，刪除後會改成「其他」。確定嗎？`)) return;
      ensureCats();
      const ops = [{ type: 'del', c: 'categories', id: c.id }];
      if (used.length) {
        if (!cats.find(x => x.name === '其他')) ops.push({ type: 'put', c: 'categories', obj: { id: 'cat_other', name: '其他', color: '#8A8F98', order: 99 } });
        used.forEach(e => ops.push({ type: 'put', c: 'expenses', obj: { ...e, category: '其他' } }));
      }
      S.bulk(ops);
      await closeSheet();
      toast('已刪除類別');
    });
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const nm = $('#cname', f).value.trim();
      if (!nm) return;
      if (cats.some(x => x.name === nm && x !== c)) { toast('已經有這個類別了'); return; }
      ensureCats();
      const ops = [{ type: 'put', c: 'categories', obj: { ...(c || { id: S.newId('cat_'), order: Math.max(0, ...cats.map(x => x.order || 0)) + 1 }), name: nm, color } }];
      if (c && c.name !== nm) used.forEach(e => ops.push({ type: 'put', c: 'expenses', obj: { ...e, category: nm } }));
      S.bulk(ops);
      await closeSheet();
      toast('已儲存類別');
    });
  });
}
function moveCategory(name, dir) {
  ensureCats();
  const cats = categories().map(c => ({ ...c }));
  const i = cats.findIndex(c => c.name === name), j = i + dir;
  if (i < 0 || j < 0 || j >= cats.length) return;
  [cats[i], cats[j]] = [cats[j], cats[i]];
  S.bulk(cats.map((c, k) => ({ type: 'put', c: 'categories', obj: { ...c, order: k + 1 } })));
}

/* ---------- 匯入 / 匯出 ---------- */
function download(name, text, type) {
  const blob = new Blob([text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const stampName = () => todayStr().replace(/-/g, '');
function exportJson() {
  const out = { app: 'travelapp', version: 1, exportedAt: new Date().toISOString() };
  S.COLLS.forEach(c => { out[c] = S.all(c); });
  download(`旅帳備份_${stampName()}.json`, JSON.stringify(out, null, 1), 'application/json');
}
function exportCsv(list, label = '全部') {
  const tripName = (id) => S.get('trips', id)?.name || '';
  const q = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const head = ['旅程', '日期', '金額', '幣別', '匯率', '台幣', '類別', '備註', '分攤', '付款人', '付款方式', '參與者'];
  const rows = [...list].sort((a, b) => a.date.localeCompare(b.date)).map(e => [
    tripName(e.tripId), e.date, e.amount, e.currency, e.rate, e.twd, e.category, e.note, e.split ? '是' : '', e.payer || '', e.payMethod || '', (e.participants || []).join(','),
  ]);
  download(`旅帳_${label}_${stampName()}.csv`, '﻿' + [head, ...rows].map(r => r.map(q).join(',')).join('\r\n'), 'text/csv');
}
function pickFile(accept) {
  return new Promise(res => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = accept;
    inp.onchange = () => res(inp.files[0] || null);
    inp.click();
  });
}
async function importJson() {
  const file = await pickFile('.json,application/json');
  if (!file) return;
  let parsed;
  try { parsed = convertImport(JSON.parse(await file.text())); } catch (e) { toast('讀取失敗：' + e.message); return; }
  const exist = (c, arr) => arr.filter(o => S.get(c, o.id)).length;
  const dup = exist('trips', parsed.trips) + exist('expenses', parsed.expenses);
  openSheet(`${sheetHead('確認匯入')}
    <div class="form">
      <div class="card"><b>${esc(parsed.kind)}</b>：${esc(file.name)}
        <div class="muted" style="margin-top:8px;line-height:1.8">旅程 ${parsed.trips.length} 趟<br>支出 ${parsed.expenses.length} 筆<br>換匯 ${parsed.exchanges.length} 筆<br>類別 ${parsed.categories.length} 個</div></div>
      ${dup ? `<p class="muted" style="margin:0">其中 ${dup} 筆已經存在，會用檔案內容覆蓋（不會重複）。</p>` : ''}
      <button class="btn primary block" id="go">開始匯入</button>
    </div>`, (sheet) => {
    $('#go', sheet).addEventListener('click', async () => {
      const ops = [];
      const nowIso = new Date().toISOString();
      const fix = (o) => ({ ...o, createdAt: o.createdAt || nowIso, updatedAt: o.updatedAt || nowIso });
      parsed.trips.forEach(o => ops.push({ type: 'put', c: 'trips', obj: fix(o), keepTime: true }));
      parsed.expenses.forEach(o => ops.push({ type: 'put', c: 'expenses', obj: fix(o), keepTime: true }));
      parsed.exchanges.forEach(o => ops.push({ type: 'put', c: 'exchanges', obj: fix(o), keepTime: true }));
      const existing = S.all('categories');
      parsed.categories.forEach(o => {
        const same = existing.find(c => c.name === o.name);
        ops.push({ type: 'put', c: 'categories', obj: fix({ ...o, id: same ? same.id : o.id }), keepTime: true });
      });
      S.bulk(ops);
      await closeSheet();
      go('#/');
      toast(`匯入完成：${parsed.trips.length} 趟旅程、${parsed.expenses.length} 筆支出`);
    });
  });
}
async function importCsv() {
  const trips = sortedTrips();
  if (!trips.length) { toast('請先建立旅程'); return; }
  openSheet(`${sheetHead('從 CSV 匯入支出')}
    <div class="form">
      <label class="field"><span>匯入到哪趟旅程</span><select id="ctrip">${trips.map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('')}</select></label>
      <p class="muted" style="margin:0;font-size:13px;line-height:1.7">第一列是標題，至少要有「日期」「金額」。可選：幣別、類別、備註、分攤、匯率、付款人、付款方式、參與者。外幣沒填匯率會自動抓當天的歷史匯率；備註含「(分)」會自動設為分攤。</p>
      <button class="btn primary block" id="pick">選擇 CSV 檔</button>
      <div id="cmsg" class="muted"></div>
    </div>`, (sheet) => {
    $('#pick', sheet).addEventListener('click', async () => {
      const file = await pickFile('.csv,text/csv');
      if (!file) return;
      const msg = $('#cmsg', sheet);
      let res;
      try { res = csvToExpenses(await file.text()); } catch (e) { msg.textContent = e.message; return; }
      const tripId = $('#ctrip', sheet).value;
      msg.textContent = `處理 ${res.rows.length} 筆，抓取匯率中…`;
      const ops = [];
      const catNames = categories().map(c => c.name);
      for (const r of res.rows) {
        let rate = r.rate, rateSource = rate > 0 ? '匯入' : '';
        if (!(rate > 0)) {
          if (r.currency === 'TWD') { rate = 1; rateSource = 'TWD'; }
          else { const fx = await fetchRate(r.currency, r.date); rate = fx?.rate || 0; rateSource = fx?.source || '缺匯率'; if (!fx) res.errors.push(`${r.date} ${r.currency} 抓不到匯率`); }
        }
        if (!catNames.includes(r.category)) {
          catNames.push(r.category);
          ensureCats();
          ops.push({ type: 'put', c: 'categories', obj: { id: S.newId('cat_'), name: r.category, color: SWATCHES[catNames.length % SWATCHES.length], order: catNames.length } });
        }
        ops.push({ type: 'put', c: 'expenses', obj: { ...r, tripId, rate, rateSource, twd: round2(r.amount * rate) } });
      }
      S.bulk(ops);
      await closeSheet();
      go('#/trip/' + encodeURIComponent(tripId));
      toast(`匯入 ${res.rows.length} 筆${res.errors.length ? `，${res.errors.length} 個問題：${res.errors[0]}` : ''}`, { ms: 6000 });
    });
  });
}

/* ==================== 事件 ==================== */
const actions = {
  'signin': async () => { try { await S.signIn(); } catch (e) { toast('登入失敗：' + (e.code || e.message)); } },
  'signout': () => { if (confirm('確定登出？')) S.signOut(); },
  'open-trip': (el) => go('#/trip/' + encodeURIComponent(el.dataset.id)),
  'new-trip': () => openTrip(),
  'edit-trip': (el) => openTrip(el.dataset.id),
  'new-exp': (el) => openExpense(el.dataset.trip),
  'edit-exp': (el) => { const e = S.get('expenses', el.dataset.id); if (e) openExpense(e.tripId, e.id); },
  'new-exchange': (el) => openExchange(el.dataset.trip),
  'edit-exchange': (el) => { const x = S.get('exchanges', el.dataset.id); if (x) openExchange(x.tripId, x.id); },
  'filter': (el) => { ui.filterCat = el.dataset.cat; render(null, false); },
  'close-sheet': () => closeSheet(),
  'new-cat': () => openCategory(),
  'edit-cat': (el) => openCategory(el.dataset.name),
  'cat-move': (el) => moveCategory(el.dataset.name, +el.dataset.dir),
  'theme': (el) => { prefs.set('theme', el.dataset.v); applyTheme(); render(null, false); },
  'style': (el) => { prefs.set('style', el.dataset.v); applyTheme(); render(null, false); },
  'import-json': importJson,
  'import-csv': importCsv,
  'export-json': exportJson,
  'export-csv': () => exportCsv(S.all('expenses')),
};
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = actions[el.dataset.act];
  if (fn) { ev.preventDefault(); fn(el); }
});
let searchTimer;
document.addEventListener('input', (ev) => {
  if (ev.target.id === 'q') {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { ui.search = ev.target.value; render(null, false); }, 160);
  }
});
addEventListener('hashchange', () => {
  if ($('#sheet-root').classList.contains('sheet-root-open')) hideSheet();
  onNavigate();
});

/* ==================== 啟動 ==================== */
applyTheme();
S.onError((e) => { console.error(e); toast('同步出錯：' + (e.code || e.message || e), { ms: 5000 }); });
S.subscribe(scheduleRender);
S.init((user) => {
  authed = !!user;
  ui.route = null;
  onNavigate();
}).catch((e) => {
  console.error(e);
  $('#app').innerHTML = `<div class="login"><div class="brand-mark">旅</div><h1>啟動失敗</h1><p>${esc(e.message || e)}</p>
    <p style="font-size:13px">第一次開啟需要網路；之後就能離線使用。</p><button class="btn primary" onclick="location.reload()">重新整理</button></div>`;
});

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
