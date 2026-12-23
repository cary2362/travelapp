import * as S from './store.js';
import { fetchRate, todayStr } from './rates.js';
import { computeSplit, people, myShare, parseParticipants, ME } from './split.js';
import { convertImport, csvToExpenses } from './legacy.js';
import { placeArt } from './places.js';

const APP_VERSION = '2.4.1';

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
const tripColors = (name) => GRADIENTS[hash(name) % GRADIENTS.length];
const gradient = (name) => `linear-gradient(135deg, ${tripColors(name).join(', ')})`;
const thumbChar = (name) => [...name.replace(/^[\d\s./-]+/, '')][0] || '旅';   // 「2026 名古屋」取「名」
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

const lineIcon = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const TAB_ICON = {
  list: lineIcon('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>'),
  stats: lineIcon('<path d="M5 20v-9M12 20V4M19 20v-6"/>'),
  split: lineIcon('<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20c0-3.600 2.900-6 6.500-6s6.500 2.400 6.500 6M16 4.800a3.500 3.500 0 0 1 0 6.400M18 14.500c2.200.8 3.500 2.800 3.500 5.500"/>'),
  cash: lineIcon('<path d="M4 9h15l-3.500-4M20 15H5l3.500 4"/>'),
};
// 依類別名稱挑圖示（由上往下比對）；自訂類別對不到時顯示第一個字
const CAT_ICON = [
  [/餐|食|吃|飲|咖啡/, '<path d="M7 3v7a2.500 2.500 0 0 0 5 0V3M9.500 3v18M17 21v-7h-2.500c0-6 1-9.500 2.500-11z"/>'],
  [/交通|車|機票|地鐵|捷運/, '<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M12 3v8M8.500 14h.01M15.500 14h.01M8 17l-2 4M16 17l2 4"/>'],
  [/住宿|飯店|旅館|民宿/, '<path d="M3 19V6M3 16h18v3M21 16v-3a3 3 0 0 0-3-3h-7v6"/><circle cx="7" cy="11.500" r="1.800"/>'],
  [/購物|衣|服飾/, '<path d="M5 8h14l1 13H4zM8.500 10.500V7a3.500 3.500 0 0 1 7 0v3.500"/>'],
  [/門票|景點|票/, '<path d="M3 8a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v2a2 2 0 0 0 0 4v2a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-2a2 2 0 0 0 0-4zM14 7v2M14 11v2M14 15v2"/>'],
  [/藥|妝/, '<rect x="3" y="8.500" width="18" height="7" rx="3.500" transform="rotate(-45 12 12)"/><path d="M9.500 9.500l5 5"/>'],
  [/伴手|禮/, '<path d="M4 12h16v9H4zM3 8h18v4H3zM12 8v13M12 8S10.500 3 8 3.500 8 8 12 8zM12 8s1.500-5 4-4.500S16 8 12 8z"/>'],
  [/^其他$/, '<circle cx="6" cy="12" r="1.300"/><circle cx="12" cy="12" r="1.300"/><circle cx="18" cy="12" r="1.300"/>'],
].map(([re, d]) => [re, lineIcon(d)]);
const catGlyph = (name) => CAT_ICON.find(([re]) => re.test(name))?.[1] || esc([...name][0] || '?');
const catIco = (name, color = catColor(name)) => `<span class="cat-ico" style="--c:${color}">${catGlyph(name)}</span>`;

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
const budgetLeft = (trip, total) => `${total > trip.budget ? '超支' : '預算剩'} <b class="num">${ntd(Math.abs(trip.budget - total))}</b>`;

/* ==================== 主題 ==================== */
const THEMES = { auto: '跟隨系統', light: '淺色', dark: '深色' };
const THEME_ICON = {
  auto: lineIcon('<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor"/>'),
  light: lineIcon('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M2.5 12h2M19.5 12h2M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>'),
  dark: lineIcon('<path d="M20.5 13.2A8.5 8.5 0 1 1 10.8 3.5a6.6 6.6 0 0 0 9.7 9.7z"/>'),
};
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
const TOAST_ICON = {
  ok: lineIcon('<path d="M5.5 12.5l4.2 4.2L18.5 8"/>'),
  warn: lineIcon('<path d="M12 6v7.5M12 17.5h.01"/>'),
  del: lineIcon('<path d="M5 7.5h14M9.5 7.5V5h5v2.5M7 7.5l.8 11.5h8.4L17 7.5"/>'),
};
/** 頂部膠囊：從螢幕上緣落下、展開；點一下可以提早收起。kind：ok／warn／del */
function toast(msg, { kind = 'ok', action, onAction, ms = 3200 } = {}) {
  const root = $('#toast-root');
  const showing = $('.toast:not(.out)', root);      // 前一則還在時直接換內容，不重新落下
  root.innerHTML = '';
  const el = document.createElement('div');
  el.className = `toast ${kind}${showing ? ' again' : ''}`;
  el.innerHTML = `<div class="island"><i>${TOAST_ICON[kind]}</i><span>${esc(msg)}</span>${action ? `<button>${esc(action)}</button>` : ''}</div>`;
  root.appendChild(el);
  el.addEventListener('click', (ev) => { if (!ev.target.closest('button')) hide(); });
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
// day：統計頁點選的日期（'other' = 旅行日期以外）；unit：統計頁顯示的幣別
const ui = { filterCat: '', search: '', searchOpen: false, day: null, unit: 'TWD', route: null, scroll: {}, tapped: null, seen: false };
let authed = false;

// 內容由 updateSync() 填入，狀態改變時不必重畫整頁
const syncPill = () => '<span class="sync" data-sync><i></i><span></span></span>';

// 往下滑時只剩「＋」（由 <html data-fab="mini"> 控制，重畫畫面時狀態不會跑掉）
const fabHtml = (act, label, trip = '') => `<button class="fab" data-act="${act}" ${trip ? `data-trip="${esc(trip)}"` : ''} aria-label="${label}">${ICON.plus}<span>${label}</span></button>`;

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
  const theme = prefs.get('theme', 'auto');
  const trips = sortedTrips();
  const today = todayStr();
  const active = trips.find(t => t.start <= today && today <= t.end)
    || trips.filter(t => t.start > today).sort((a, b) => a.start.localeCompare(b.start))[0];
  let hero = '';
  if (active) {
    const t = tripTotals(active);
    const inTrip = active.start <= today;
    const tag = inTrip ? `旅行中 · Day ${dayDiff(active.start, today) + 1}` : `倒數 ${dayDiff(today, active.start)} 天`;
    hero = `<a class="hero rise" style="--i:0;--g:${gradient(active.name)};display:block;text-decoration:none" href="#/trip/${encodeURIComponent(active.id)}" data-id="${esc(active.id)}">
      ${placeArt(active.name, active.currency)}
      <span class="tag">${tag}</span>
      <h2>${esc(active.name)}</h2>
      <div class="sub">${md(active.start)} – ${md(active.end)} · ${tripDays(active)} 天${active.members?.length ? ` · ${active.members.length + 1} 人` : ''} · ${t.count} 筆</div>
      <div class="big num" data-count="${Math.round(t.total)}">${ntd(t.total)}</div>
      ${active.budget > 0 ? `<div class="hbar"><i style="width:${Math.min(100, (t.total / active.budget) * 100)}%"></i></div>` : ''}
      <div class="stats">${inTrip ? `<span>今天 <b class="num">${ntd(sum(t.list.filter(e => e.date === today), e => e.twd))}</b></span>` : ''}${active.members?.length ? `<span>我的負擔 <b class="num">${ntd(t.mine)}</b></span>` : ''}${active.budget > 0 ? `<span>${budgetLeft(active, t.total)}</span>` : ''}</div>
    </a>`;
  }
  const rest = trips.filter(t => t !== active);      // 主卡已經有的就不再列一次
  const list = rest.map((trip, i) => {
    const t = tripTotals(trip);
    return `<button class="trip-card rise" style="--i:${i + 1}" data-act="open-trip" data-id="${esc(trip.id)}">
      <span class="trip-thumb" style="--g:${gradient(trip.name)}">${esc(thumbChar(trip.name))}</span>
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
    <button class="icon-btn theme-btn" data-act="next-theme" aria-label="外觀：${THEMES[theme]}（點一下切換）">${THEME_ICON[theme]}</button>
    <a class="icon-btn" href="#/settings" aria-label="設定">${ICON.gear}</a>
  </header>
  ${hero}
  ${rest.length ? `<div class="section-title"><span>${active ? '其他旅程' : '所有旅程'}</span><span>${rest.length} 趟</span></div><div class="trip-list">${list}</div>` : ''}
  ${trips.length ? '' : `
    <div class="empty rise"><div class="em">🧳</div><h3>還沒有旅程</h3><p>新增第一趟旅程，或到「設定」匯入舊版資料</p>
    <a class="btn sm" href="#/settings" style="margin-top:12px;text-decoration:none">前往匯入</a></div>`}
  ${fabHtml('new-trip', '新增旅程')}`;
}

function viewTrip(r) {
  const trip = S.get('trips', r.id);
  if (!trip) {
    return `<header class="appbar"><a class="icon-btn" href="#/">${ICON.back}</a><h1>找不到旅程</h1></header>
      <div class="empty"><div class="em">🔍</div><h3>${S.status.ready ? '這趟旅程不存在或已刪除' : '載入中…'}</h3></div>`;
  }
  const t = tripTotals(trip);
  const pct = trip.budget > 0 ? Math.round((t.total / trip.budget) * 100) : 0;
  const ring = trip.budget > 0 ? `<div class="ring ${pct > 100 ? 'over' : ''}" role="img" aria-label="已用預算 ${pct}%"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="27"/>${pct > 0 ? `<circle class="v" cx="32" cy="32" r="27" pathLength="100" stroke-dasharray="${Math.min(100, pct)} 100"/>` : ''}</svg><b class="num">${pct}%</b></div>` : '';
  const panel = { list: panelList, stats: panelStats, split: panelSplit, cash: panelCash }[r.tab](trip, t);
  return `
  <header class="appbar">
    <a class="icon-btn" href="#/" aria-label="返回">${ICON.back}</a>
    <h1><span class="eyebrow">${trip.start ? `${trip.start.replace(/-/g, '/')} – ${md(trip.end)}` : ''}</span>${esc(trip.name)}</h1>
    ${syncPill()}
    <button class="icon-btn" data-act="edit-trip" data-id="${esc(trip.id)}" aria-label="編輯旅程">${ICON.edit}</button>
  </header>
  <section class="summary rise" style="--i:0;--g:${gradient(trip.name)}">
    <div class="grow">
      <div class="label">總支出</div>
      <div class="total num" style="--len:${ntd(t.total).length}" data-count="${Math.round(t.total)}">${ntd(t.total)}</div>
      <div class="row"><span>${trip.members?.length ? `我的負擔 <b class="num">${ntd(t.mine)}</b>` : `<b class="num">${t.count}</b> 筆`}</span>${trip.budget > 0 ? `<span>${budgetLeft(trip, t.total)}</span>` : ''}</div>
    </div>
    ${placeArt(trip.name, trip.currency)}
    ${ring}
  </section>
  <div class="tab-panel">${panel}</div>
  <nav class="dock" aria-label="旅程分頁">
    <span class="pill" style="transform:translateX(${TABS.indexOf(r.tab) * 100}%)"></span>
    ${TABS.map(k => `<a href="#/trip/${encodeURIComponent(trip.id)}/${k}" ${k === r.tab ? 'class="on" aria-current="page"' : ''}>${TAB_ICON[k]}<span>${TAB_LABEL[k]}</span></a>`).join('')}
  </nav>
  ${r.tab === 'cash' ? fabHtml('new-exchange', '新增換匯', trip.id) : fabHtml('new-exp', '記一筆', trip.id)}`;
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
    ${ui.searchOpen ? `<label class="search">${ICON.search}<input id="q" type="search" placeholder="搜尋備註、類別、金額" value="${esc(ui.search)}" autocomplete="off"></label>` : ''}
    <div class="filters">
      <button class="chip ico ${ui.searchOpen ? 'on' : ''}" data-act="toggle-search" aria-label="搜尋" aria-expanded="${ui.searchOpen}">${ICON.search}</button>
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
    ${catIco(e.category)}
    <span class="mid"><span class="title" style="display:block">${esc(e.note || e.category)}</span><span class="sub">${tags.join('')}</span></span>
    <span class="right num">${e.currency === 'TWD'
      ? `<span class="a" style="display:block">${ntd(e.twd)}</span>`
      : `<span class="a" style="display:block">${fmtCur(e.amount, e.currency)}</span><span class="t">${ntd(e.twd)}</span>`}</span>
  </button>`;
}

/* ---------- 統計 ---------- */
/** 每日圖要畫哪些天：整趟旅程；沒填日期或區間太長時，只畫有花費的日子 */
function chartDays(trip, dates) {
  const n = tripDays(trip);
  if (n < 1 || n > 60) return [...new Set(dates)].sort();
  const [y, m, d] = trip.start.split('-').map(Number);
  return Array.from({ length: n }, (_, i) => new Date(Date.UTC(y, m - 1, d + i)).toISOString().slice(0, 10));
}
const shortNum = (v) => (v >= 1000 ? (v / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : String(Math.round(v)));

function panelStats(trip, t) {
  if (!t.count) return `<div class="empty rise"><div class="em">📊</div><h3>還沒有資料可以統計</h3></div>`;
  // 顯示單位：全部換算台幣，或只看某個外幣的消費
  const foreign = [...new Set(t.list.map(e => e.currency))].filter(c => c !== 'TWD');
  const unit = foreign.includes(ui.unit) ? ui.unit : 'TWD';
  const twd = unit === 'TWD';
  const list = twd ? t.list : t.list.filter(e => e.currency === unit);
  const val = (e) => (twd ? e.twd : e.amount) || 0;
  const fmt = (v) => (twd ? ntd(v) : fmtCur(v, unit));
  const total = sum(list, val);
  const groupBy = (key) => {
    const m = new Map();
    list.forEach(e => { const g = m.get(key(e)) || { v: 0, n: 0 }; g.v += val(e); g.n++; m.set(key(e), g); });
    return [...m].map(([name, g]) => ({ name, ...g, pct: total ? (g.v / total) * 100 : 0 })).sort((a, b) => b.v - a.v);
  };
  const cats = groupBy(e => e.category), pays = groupBy(e => e.payMethod || '未填');

  // 每日：只畫旅途中的日子；機票、訂金這類日期以外的花費另外一列，才不會把其他天壓扁
  const dated = !!(trip.start && trip.end);
  const inTrip = dated ? list.filter(e => e.date >= trip.start && e.date <= trip.end) : list;
  const others = dated ? list.filter(e => e.date < trip.start || e.date > trip.end) : [];
  const othersSum = sum(others, val);
  const othersName = others.every(e => e.date < trip.start) ? '出發前' : others.every(e => e.date > trip.end) ? '回國後' : '出發前和回國後';
  const days = chartDays(trip, inTrip.map(e => e.date));
  const perDay = days.map(d => sum(inTrip.filter(e => e.date === d), val));
  const max = Math.max(...perDay, 0) || 1;
  // 日均只除以已經過的天數（預先記了之後的花費時，算到那一天）
  const upTo = inTrip.reduce((m, e) => (e.date > m ? e.date : m), todayStr());
  const avg = sum(inTrip, val) / (days.filter(d => d <= upTo).length || 1);
  const sel = ui.day === 'other' ? (othersSum ? 'other' : null) : days.includes(ui.day) ? ui.day : null;
  const bars = days.map((d, i) => `<button class="db ${sel === d ? 'on' : ''}" data-act="pick-day" data-day="${d}" aria-expanded="${sel === d}" aria-label="${md(d)} ${fmt(perDay[i])}">
      <em class="num">${perDay[i] && (perDay[i] === max || sel === d) ? shortNum(perDay[i]) : ''}</em>
      <span class="col"><i style="height:${perDay[i] ? Math.max(4, (perDay[i] / max) * 100) : 0}%;animation-delay:${Math.min(i, 14) * 40}ms"></i></span>
      <small>${md(d)}</small></button>`).join('');
  const picked = sel && (sel === 'other' ? others : inTrip.filter(e => e.date === sel)).sort((a, b) => val(b) - val(a));
  const detail = picked ? `<div class="day-detail">
      <div class="day-head"><span><b>${sel === 'other' ? othersName : dayLabel(trip, sel)}</b>${sel === 'other' ? '' : `${md(sel)}（${wd(sel)}）`}</span><span class="num">${fmt(sum(picked, val))}</span></div>
      ${picked.map(itemHtml).join('') || '<div class="hint">這天沒有支出</div>'}</div>` : '<div class="hint">點上面的長條，可以看那天買了什麼</div>';
  const unitBtn = (c, label) => `<button class="${c === unit ? 'on' : ''}" data-act="unit" data-v="${esc(c)}" aria-pressed="${c === unit}">${label}</button>`;

  return `
    ${foreign.length ? `<div class="unit rise" style="--i:1">${unitBtn('TWD', foreign.length > 1 ? '全部台幣' : '全部（換算台幣）')}${foreign.map(c => unitBtn(c, foreign.length > 1 ? esc(c) : `只看 ${esc(c)} 消費`)).join('')}</div>` : ''}
    <div class="section-title"><span>每日支出</span><span>日均 <span class="num">${fmt(avg)}</span></span></div>
    <div class="card daily rise" style="--i:2">
      <div class="dbars-scroll"><div class="dbars" style="--n:${days.length}"><span class="avg" style="--avg:${Math.min(1, avg / max)}"></span>${bars}</div></div>
      ${othersSum ? `<button class="others ${sel === 'other' ? 'on' : ''}" data-act="pick-day" data-day="other" aria-expanded="${sel === 'other'}"><span>${othersName}花的（機票、訂金等）</span><b class="num">${fmt(othersSum)}</b>${ICON.chev}</button>` : ''}
      ${detail}
    </div>
    <div class="section-title"><span>類別</span><span class="num">${fmt(total)}</span></div>
    <div class="card rise" style="--i:3">
      <div class="stack" aria-hidden="true">${cats.filter(c => c.v > 0).map(c => `<i style="flex-grow:${c.pct};background:${catColor(c.name)}"></i>`).join('')}</div>
      <div class="cat-rows">${cats.map(c => `<div>${catIco(c.name)}<span class="grow"><b>${esc(c.name)}</b><small>${c.n} 筆</small></span><span class="right num"><b>${fmt(c.v)}</b><small>${Math.round(c.pct)}%</small></span></div>`).join('')}</div>
    </div>
    <div class="section-title"><span>付款方式</span></div>
    <div class="card rise rank" style="--i:4">${pays.map((p, i) => `<div><div class="r-top"><span>${esc(p.name)}</span><b class="num">${fmt(p.v)}</b></div>
      <div class="r-bar"><i style="width:${pays[0].v ? (p.v / pays[0].v) * 100 : 0}%;animation-delay:${i * 60}ms"></i></div></div>`).join('')}</div>
    <div class="section-title"><span>最大筆支出</span></div>
    <div class="items rise" style="--i:5">${[...list].sort((a, b) => val(b) - val(a)).slice(0, 5).map(itemHtml).join('')}</div>`;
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
      <span class="cat-ico" style="--c:#2E6FA7">${TAB_ICON.cash}</span>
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
      ${catIco(c.name, c.color)}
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
    <div class="field"><span>顏色</span><div class="chips">${Object.entries(THEMES).map(([k, l]) => `<button class="chip ${theme === k ? 'on' : ''}" data-act="theme" data-v="${k}">${l}</button>`).join('')}</div></div>
    <div class="field" style="margin-top:14px"><span>風格</span><div class="chips">${[['glass', '玻璃'], ['classic', '經典']].map(([k, l]) => `<button class="chip ${prefs.get('style', 'glass') === k ? 'on' : ''}" data-act="style" data-v="${k}">${l}</button>`).join('')}</div></div>
  </div>

  <p class="muted" style="text-align:center;font-size:12px;margin-top:28px">旅帳 v${APP_VERSION} · ${counts}</p>
  <input type="file" id="file-json" accept=".json,application/json" class="hidden">`;
}

/* ==================== 渲染 ==================== */
const root = document.documentElement;
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let renderQueued = false;
let activeVT = null;      // 進行中的頁面切換
let lastHtml = '';
function scheduleRender() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => {
    renderQueued = false;
    // 切換動畫播放中先不重畫，播完再補，避免動畫被打斷
    if (activeVT) activeVT.finished.finally(scheduleRender); else render();
  });
}

/** 玻璃風格的背景光暈跟著旅程換色；不在旅程頁時用預設顏色 */
function applyTint() {
  const r = parseRoute();
  const trip = r.name === 'trip' && S.get('trips', r.id);
  ['--tint-a', '--tint-b'].forEach((k, i) => (trip ? root.style.setProperty(k, tripColors(trip.name)[i]) : root.style.removeProperty(k)));
  root.toggleAttribute('data-tint', !!trip);
}

/** 上傳狀態只改標籤本身，不重畫整頁 */
function updateSync() {
  const st = S.status;
  const [cls, label] = st.mode === 'local' ? ['offline', '本機'] : !st.online ? ['offline', '離線'] : st.pending ? ['pending', '上傳中'] : ['', '已同步'];
  $$('[data-sync]').forEach(el => {
    el.className = `sync ${cls}`;
    if (el.lastElementChild.textContent !== label) el.lastElementChild.textContent = label;
  });
}

/**
 * dir：切換方向（forward/back/tab-next/tab-prev/fade），null = 直接更新
 * enter：剛進入這個畫面（播放圖表與數字動畫）；scroll：換好後的捲動位置（數字或函式）
 * morph：{ from, to } 卡片變形用的元素選擇器；before：換畫面前要做的事（例如換主題）
 */
function render({ dir = null, enter = false, page = false, scroll = null, morph = null, pillFrom = null, before = null } = {}) {
  const app = $('#app');
  if (S.status.mode === 'cloud' && !authed && S.status.user === null && S.status.ready) {
    app.innerHTML = viewLogin();
    lastHtml = '';
    return;
  }
  if (!S.status.user) return;
  if (S.status.ready && !ui.seen) { ui.seen = true; enter = page = true; }   // 資料第一次到齊
  const animated = dir && document.startViewTransition && !reduceMotion();
  const build = () => { const r = parseRoute(); return r.name === 'trip' ? viewTrip(r) : r.name === 'settings' ? viewSettings() : viewHome(); };

  const swap = () => {
    before?.();
    const html = build();
    let view = $('#view');
    // 內容沒變就不重畫（例如只有同步狀態改變），省電也不會打斷動畫
    if (view && !dir && !enter && html === lastHtml) { updateSync(); return; }
    // 保留搜尋框的輸入狀態與類別列的捲動位置
    const active = document.activeElement;
    const keep = active && active.id === 'q' ? { pos: active.selectionStart } : null;
    const keepX = page ? [] : ['.filters', '.dbars-scroll', '.unit'].map(q => [q, $(q)?.scrollLeft || 0]);
    // 同一個畫面更新時，記住剛剛顯示的總額和還在跑的光邊
    const stay = !dir && !page;
    const oldCount = stay ? $('[data-count]') : null;
    const oldValue = oldCount && (oldCount.rollFrom ?? +oldCount.dataset.count);
    const light = stay ? $('.beam') : null;
    if (!view) { app.innerHTML = '<main id="view"></main>'; view = $('#view'); }
    view.innerHTML = lastHtml = html;
    if (light) $('.summary', view)?.prepend(light);
    updateSync();
    applyTint();
    view.classList.toggle('animate-in', enter && !animated);
    view.classList.toggle('play', enter);
    keepX.forEach(([q, x]) => { const el = x && $(q); if (el) el.scrollLeft = x; });
    // 旅程較長、每日圖要左右滑時，一打開先看到今天
    const now = enter && $(`.db[data-day="${todayStr()}"]`);
    if (now) { const box = now.closest('.dbars-scroll'); box.scrollLeft = now.offsetLeft - box.clientWidth / 2; }
    const pill = $('.dock .pill', view);
    if (pill && pillFrom != null) {
      // 膠囊先畫在舊位置，畫面換好後再滑過去
      const to = pill.style.transform;
      pill.style.transform = `translateX(${pillFrom * 100}%)`;
      requestAnimationFrame(() => requestAnimationFrame(() => { pill.style.transform = to; }));
    }
    if (keep) { const q = $('#q'); q?.focus(); try { q?.setSelectionRange(keep.pos, keep.pos); } catch { /* ignore */ } }
    if (scroll != null) scrollTo(0, typeof scroll === 'function' ? scroll() : scroll);
    const count = $('[data-count]', view);
    if (count && enter && page) rollNumber(count, 0);
    else if (count && oldValue != null && oldValue !== +count.dataset.count) rollNumber(count, oldValue, true);
  };

  if (!animated) {
    swap();
    if (dir && !reduceMotion()) { const v = $('#view'); v.classList.remove('fade-enter'); void v.offsetWidth; v.classList.add('fade-enter'); }
    return;
  }

  const target = dir.startsWith('tab') ? '.tab-panel' : '#view';
  const top = () => $(target)?.getBoundingClientRect().top ?? 0;
  const inView = (el) => { const b = el?.getBoundingClientRect(); return b && b.bottom > 60 && b.top < innerHeight ? el : null; };
  root.dataset.dir = dir;
  let to = null;
  const from = morph && inView($(morph.from));
  if (from) from.style.viewTransitionName = 'trip';
  const vt = document.startViewTransition(() => {
    const oldTop = top();
    if (from) from.style.viewTransitionName = '';
    swap();
    // 新舊畫面捲動位置不同時，讓舊畫面停在原位淡出，而不是先跳一下
    const newTop = top();
    root.style.setProperty('--vt-dy', `${oldTop - newTop}px`);
    root.style.setProperty('--vt-clip', `${Math.max(0, newTop - oldTop - 12)}px`);
    to = from && inView($(morph.to));
    if (to) to.style.viewTransitionName = 'trip';
  });
  activeVT = vt;
  vt.ready.catch(() => { /* 使用者很快又切換時會略過動畫，屬正常情況 */ });
  vt.finished.catch(() => {}).finally(() => {
    if (to) to.style.viewTransitionName = '';
    if (activeVT === vt) { activeVT = null; delete root.dataset.dir; }
  });
}

/** 等底部面板收好、看得到卡片了再執行 */
const afterSheet = (fn) => setTimeout(() => (sheetOpen() ? afterSheet(fn) : fn()), sheetOpen() ? 50 : 200);

/**
 * 總額滾動：每一位數字像里程表一樣轉到新的值。只是畫面效果，轉完就換回一般文字。
 * wait：先停在舊的數字，等面板收好再開始轉
 */
function rollNumber(el, from, wait = false) {
  const to = +el.dataset.count;
  if (reduceMotion() || !el.animate) return;
  const text = ntd(to);
  const old = ntd(from).replace(/\D/g, '');
  const h = parseFloat(getComputedStyle(el).lineHeight);
  const up = to >= from;
  let k = text.replace(/\D/g, '').length;      // 從右邊數第幾位
  const steps = [];
  el.innerHTML = `<span class="roll" style="--h:${h}px">${[...text].map(c => {
    if (!/\d/.test(c)) return `<span>${c}</span>`;
    const a = +(old[old.length - k--] || 0), b = +c;
    const n = up ? (b - a + 10) % 10 : (a - b + 10) % 10;
    steps.push(n);
    return `<span class="rd"><span class="rc">${Array.from({ length: n + 1 }, (_, x) => `<i>${(a + (up ? x : -x) + 10) % 10}</i>`).join('')}</span></span>`;
  }).join('')}</span>`;
  el.rollFrom = from;
  const start = () => {
    if (!el.isConnected) return;
    delete el.rollFrom;
    const runs = $$('.rc', el).map((col, x) => col.animate(
      [{ transform: 'none' }, { transform: `translateY(${-steps[x] * h}px)` }],
      { duration: 620 + 50 * x, delay: 30 * x, easing: 'cubic-bezier(.22, .9, .24, 1)', fill: 'both' }).finished);
    Promise.all(runs).then(() => { el.textContent = text; }).catch(() => { /* 換畫面時中斷，屬正常情況 */ });
  };
  if (wait) afterSheet(start); else start();
}

/** 記好一筆後，一道光沿著總支出卡的邊框繞一圈 */
function beam() {
  const card = $('.summary');
  if (!card || reduceMotion()) return;
  $('.beam', card)?.remove();
  const el = document.createElement('span');
  el.className = 'beam';
  el.addEventListener('animationend', () => el.remove());
  card.prepend(el);
}

// 往下滑看明細時把「記一筆」縮成小圓鈕，往回滑或到頂端時展開
const setFab = (mini) => { if (mini) root.dataset.fab = 'mini'; else delete root.dataset.fab; };
let fabY = 0;
addEventListener('scroll', () => {
  const dy = scrollY - fabY;
  if (scrollY < 40) setFab(false);
  else if (Math.abs(dy) < 8) return;       // 手指微微晃動不算
  else setFab(dy > 0);
  fabY = scrollY;
}, { passive: true });

// 自己記住每一頁的捲動位置，返回時回到原處
history.scrollRestoration = 'manual';
const pageKey = (r) => `${r.name}/${r.id || ''}`;
function onNavigate() {
  const next = parseRoute();
  const prev = ui.route;
  const dir = navDir(prev, next);
  const page = !prev || pageKey(prev) !== pageKey(next);
  if (page) Object.assign(ui, { filterCat: '', search: '', searchOpen: false, day: null, unit: 'TWD' });
  setFab(false);
  ui.route = next;
  if (!page) {
    if (!dir) return;
    render({
      dir, enter: true, pillFrom: TABS.indexOf(prev.tab),
      // 已經捲到下面時，換分頁後從新內容的開頭看起
      scroll: () => Math.min(scrollY, Math.max(0, ($('.tab-panel')?.offsetTop || 0) - ($('.appbar')?.offsetHeight || 0) - 8)),
    });
    return;
  }
  if (prev) ui.scroll[pageKey(prev)] = scrollY;
  let morph = null;
  if (dir === 'forward' && next.name === 'trip' && ui.tapped?.id === next.id) morph = { from: ui.tapped.sel, to: '.summary' };
  if (dir === 'back' && prev.name === 'trip') {
    const sel = ui.tapped?.id === prev.id ? ui.tapped.sel : `:is(.hero, .trip-card)[data-id="${CSS.escape(prev.id)}"]`;
    morph = { from: '.summary', to: sel };
  }
  render({ dir, enter: true, page: true, morph, scroll: dir === 'back' ? ui.scroll[pageKey(next)] || 0 : 0 });
}

/* ==================== 底部面板 ==================== */
const sheetRoot = $('#sheet-root');
const sheetOpen = () => sheetRoot.classList.contains('sheet-root-open');
let sheetCleanup = null, sheetTimer = 0, sheetClosing = null, sheetReturn = null;
function openSheet(html, mount) {
  clearTimeout(sheetTimer);
  // 只有鍵盤操作才把焦點還給原按鈕，手機上不會冒出焦點框
  sheetReturn = document.activeElement?.matches(':focus-visible') ? document.activeElement : null;
  sheetRoot.innerHTML = `<div class="backdrop" data-act="close-sheet"></div><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`;
  const sheet = $('.sheet', sheetRoot);
  void sheet.offsetHeight;              // 先算好起始位置，動畫才會從底部開始
  sheetRoot.classList.add('sheet-root-open');
  $('#app').inert = true;
  if (!history.state?.sheet) history.pushState({ sheet: true }, '');
  const block = (ev) => { if (sheet.inert) { ev.preventDefault(); ev.stopImmediatePropagation(); } };
  sheet.addEventListener('click', block, true);
  sheet.addEventListener('submit', block, true);
  enableSheetDrag(sheet, $('.backdrop', sheetRoot));
  sheetCleanup = mount ? mount(sheet) : null;
}
function hideSheet() {
  if (!sheetOpen()) return;
  const sheet = $('.sheet', sheetRoot), back = $('.backdrop', sheetRoot);
  sheet.inert = true;
  [sheet, back].forEach(el => { el.classList.remove('dragging'); el.style.transform = el.style.opacity = ''; });
  sheetRoot.classList.remove('sheet-root-open');
  $('#app').inert = false;
  if (sheetReturn?.isConnected) sheetReturn.focus({ preventScroll: true });
  sheetCleanup?.(); sheetCleanup = null;
  clearTimeout(sheetTimer);
  sheetTimer = setTimeout(() => { sheetRoot.innerHTML = ''; }, 320);
}
function closeSheet() {
  if (sheetClosing) return sheetClosing;      // 連點時只處理一次
  const sheet = $('.sheet', sheetRoot);
  if (sheet) sheet.inert = true;              // 關閉途中不能再按儲存，避免重複記帳
  if (!history.state?.sheet) { hideSheet(); return Promise.resolve(); }
  sheetClosing = new Promise(res => addEventListener('popstate', () => { sheetClosing = null; res(); }, { once: true }));
  history.back();
  return sheetClosing;
}
addEventListener('popstate', hideSheet);
addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && sheetOpen() && !$('dialog[open]')) closeSheet(); });
const sheetHead = (title) => `<h2>${esc(title)}<button type="button" class="icon-btn" data-act="close-sheet" aria-label="關閉">${ICON.close}</button></h2>`;

/** 按住把手或標題往下拖即可關閉；拖不夠遠會彈回 */
function enableSheetDrag(sheet, back) {
  let drag = null;
  sheet.addEventListener('pointerdown', (ev) => {
    if (!ev.target.closest('.grab, h2') || ev.target.closest('button') || ev.button) return;
    drag = { y: ev.clientY, dy: 0, lastY: ev.clientY, lastT: ev.timeStamp, v: 0, h: sheet.offsetHeight };
    sheet.setPointerCapture(ev.pointerId);
  });
  sheet.addEventListener('pointermove', (ev) => {
    if (!drag) return;
    const dt = ev.timeStamp - drag.lastT;
    if (dt > 0) drag.v = (ev.clientY - drag.lastY) / dt;
    drag.lastY = ev.clientY; drag.lastT = ev.timeStamp;
    drag.dy = Math.max(0, ev.clientY - drag.y);
    sheet.classList.add('dragging'); back.classList.add('dragging');
    sheet.style.transform = `translateY(${drag.dy}px)`;
    back.style.opacity = String(1 - Math.min(1, drag.dy / drag.h) * .9);
  });
  const end = (ev) => {
    if (!drag) return;
    const { dy, v, h } = drag;
    const idle = ev.timeStamp - drag.lastT > 80;    // 停住再放開不算甩動
    drag = null;
    if (ev.type === 'pointerup' && (dy > h * .35 || (dy > 24 && v > .5 && !idle))) { closeSheet(); return; }
    [sheet, back].forEach(el => { el.classList.remove('dragging'); el.style.transform = el.style.opacity = ''; });
  };
  sheet.addEventListener('pointerup', end);
  sheet.addEventListener('pointercancel', end);
}

/** 表單裡的區塊展開 / 收合 */
const isShut = (el) => el.classList.contains('hidden') || 'closing' in el.dataset;
function reveal(el, show) {
  el.getAnimations().forEach(a => a.cancel());
  delete el.dataset.closing;
  if (show === !el.classList.contains('hidden')) return;
  if (reduceMotion()) { el.classList.toggle('hidden', !show); return; }
  el.classList.remove('hidden');
  const gap = parseFloat(getComputedStyle(el.parentElement).rowGap) || 0;
  const shut = { height: '0px', marginTop: `${-gap}px`, opacity: 0, overflow: 'clip' };
  const open = { height: `${el.offsetHeight}px`, marginTop: getComputedStyle(el).marginTop, opacity: 1, overflow: 'clip' };
  const a = el.animate(show ? [shut, open] : [open, shut], { duration: show ? 300 : 200, easing: 'cubic-bezier(.32, .72, 0, 1)' });
  if (!show) { el.dataset.closing = ''; a.onfinish = () => { el.classList.add('hidden'); delete el.dataset.closing; }; }
}

/* ==================== 對話框 ==================== */
/** 取代 confirm / prompt。一般：回傳 true / false；有 input：回傳文字或 null；有 select（選項陣列）：回傳選到的項目或 null */
function ask({ title, message = '', ok = '確定', danger = false, input = null, select = null }) {
  return new Promise((res) => {
    const d = document.createElement('dialog');
    d.className = 'alert';
    d.setAttribute('aria-label', title);
    d.innerHTML = `<form><h3>${esc(title)}</h3>${message ? `<p>${esc(message)}</p>` : ''}
      ${input ? `<input class="input" placeholder="${esc(input)}" autocomplete="off" maxlength="20" enterkeyhint="done">` : ''}
      ${select ? `<select class="input" aria-label="${esc(message || title)}">${select.map(o => `<option>${esc(o)}</option>`).join('')}</select>` : ''}
      <div class="alert-btns"><button type="button" class="btn" ${input ? '' : 'autofocus'}>取消</button><button type="submit" class="btn ${danger ? 'danger' : 'primary'}">${esc(ok)}</button></div></form>`;
    let done = false;
    const finish = (yes) => {
      if (done) return;
      done = true;
      const val = input ? (yes && $('input', d).value.trim()) || null : select ? (yes ? $('select', d).value : null) : yes;
      const remove = () => { d.close(); d.remove(); res(val); };
      if (reduceMotion() || !d.open) { remove(); return; }
      d.classList.add('out');
      setTimeout(remove, 150);
    };
    $('form', d).addEventListener('submit', (ev) => { ev.preventDefault(); finish(true); });
    $('button[type="button"]', d).addEventListener('click', () => finish(false));
    d.addEventListener('click', (ev) => { if (ev.target === d) finish(false); });
    d.addEventListener('cancel', (ev) => { ev.preventDefault(); finish(false); });
    d.addEventListener('close', () => finish(false));
    document.body.appendChild(d);
    d.showModal();
  });
}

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
      <div class="cat-grid" id="cats">${cats.map(c => `<button type="button" class="cat-btn ${c.name === st.category ? 'on' : ''}" style="--c:${c.color}" data-v="${esc(c.name)}" aria-pressed="${c.name === st.category}">${catIco(c.name, c.color)}<span>${esc(c.name)}</span></button>`).join('')}</div>
    </div>
    <div class="field"><span>付款方式</span><div class="chips scroll" id="pay"></div></div>
    <div class="note-date">
      <label class="field"><span>備註</span><input id="note" value="${esc(e?.note || '')}" placeholder="例如：一蘭拉麵" enterkeyhint="done"></label>
      <label class="field"><span>日期</span><input type="date" id="date" value="${st.date}"></label>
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
        else { st.rate = 0; st.rateSource = '缺匯率'; reveal($('#rate-edit', f), true); }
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
    $('#rate-btn', f).addEventListener('click', () => { const box = $('#rate-edit', f); rateEl.value = st.rate || ''; reveal(box, isShut(box)); });
    rateEl.addEventListener('input', () => { st.rate = parseFloat(rateEl.value) || 0; st.rateSource = '手動'; st.rateLocked = true; updateConv(); });
    $('#rate-market', f).addEventListener('click', () => { st.rateLocked = true; loadRate('market'); });
    $('#rate-avg', f).addEventListener('click', () => { st.rateLocked = true; loadRate('avg'); });
    $('#cats', f).addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-v]'); if (!b) return;
      st.category = b.dataset.v;
      $$('#cats .cat-btn', f).forEach(c => { c.classList.toggle('on', c === b); c.setAttribute('aria-pressed', c === b); });
    });
    const drawPays = () => {
      $('#pay', f).innerHTML = pays.map(p => `<button type="button" class="chip ${p === st.payMethod ? 'on' : ''}" data-v="${esc(p)}" aria-pressed="${p === st.payMethod}">${esc(p)}</button>`).join('')
        + '<button type="button" class="chip" data-new>＋ 其他</button>';
    };
    const showPay = () => { const on = $('#pay .on', f), box = $('#pay', f); if (on) box.scrollLeft = on.offsetLeft - box.offsetLeft - 20; };
    drawPays();
    showPay();
    $('#pay', f).addEventListener('click', async (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      if ('new' in b.dataset) {
        const v = await ask({ title: '新增付款方式', input: '例如：Suica、樂天卡', ok: '新增' });
        if (!v) return;
        if (!pays.includes(v)) pays.push(v);
        st.payMethod = v;
        drawPays();
        showPay();
        return;
      }
      st.payMethod = b.dataset.v === st.payMethod ? '' : b.dataset.v;      // 再點一次 = 不填
      $$('#pay [data-v]', f).forEach(c => { const on = c.dataset.v === st.payMethod; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); });
    });
    if (hasPeople) {
      $('#payer', f).addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-v]'); if (!b) return;
        st.payer = b.dataset.v === ME ? '' : b.dataset.v;
        $$('#payer .chip', f).forEach(c => c.classList.toggle('on', c === b));
      });
      $('#split', f).addEventListener('change', (ev) => { st.split = ev.target.checked; reveal($('#parts', f), st.split); });
      $('#who', f).addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-v]'); if (!b) return;
        const n = b.dataset.v;
        if (selected.has(n)) { if (selected.size > 1) selected.delete(n); } else selected.add(n);
        $$('#who .chip', f).forEach(c => c.classList.toggle('on', selected.has(c.dataset.v)));
        if (st.custom) renderCustom();
      });
      $('#custom', f).addEventListener('change', (ev) => { st.custom = ev.target.checked; if (st.custom) renderCustom(); reveal($('#custom-box', f), st.custom); });
      if (st.custom) renderCustom();
    }

    $('#del', f)?.addEventListener('click', async () => {
      const backup = { ...e };
      S.remove('expenses', e.id);
      await closeSheet();
      toast('已刪除一筆支出', { kind: 'del', action: '復原', onAction: () => S.bulk([{ type: 'put', c: 'expenses', obj: backup, keepTime: true }]) });
    });

    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const amount = evalAmount(amtEl.value);
      if (!(amount > 0)) { toast('請輸入金額', { kind: 'warn' }); amtEl.focus(); return; }
      if (st.currency !== 'TWD' && !(st.rate > 0)) { toast('還沒有匯率，請稍候或手動輸入', { kind: 'warn' }); reveal($('#rate-edit', f), true); return; }
      let note = $('#note', f).value.trim();
      let split = st.split;
      if (/\(分\)|（分）/.test(note)) { split = true; note = note.replace(/\(分\)|（分）/g, '').trim(); }
      let participants = [];
      if (split && hasPeople) {
        const names = ppl.filter(p => selected.has(p));
        if (st.custom) {
          const total = sum(names, n => +customAmt[n] || 0);
          if (Math.abs(total - amount) > 0.01 && !await ask({ title: '金額不相等', message: `自訂金額合計 ${fmtCur(total, st.currency)}，總額是 ${fmtCur(amount, st.currency)}。仍要儲存嗎？`, ok: '仍要儲存' })) return;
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
      afterSheet(beam);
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
      if (!await ask({ title: `刪除「${t.name}」？`, message: `裡面的 ${n} 筆支出和換匯紀錄會一起刪除，無法復原。`, ok: '刪除', danger: true })) return;
      S.bulk([
        { type: 'del', c: 'trips', id: t.id },
        ...tripExpenses(t.id).map(e => ({ type: 'del', c: 'expenses', id: e.id })),
        ...tripExchanges(t.id).map(x => ({ type: 'del', c: 'exchanges', id: x.id })),
      ]);
      await closeSheet();
      go('#/');
      toast('已刪除旅程', { kind: 'del' });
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
      toast('已刪除換匯紀錄', { kind: 'del', action: '復原', onAction: () => S.bulk([{ type: 'put', c: 'exchanges', obj: backup, keepTime: true }]) });
    });
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const foreign = evalAmount($('#foreign', f).value), twd = evalAmount($('#twd', f).value);
      if (!(foreign > 0) || !(twd > 0)) { toast('請填寫外幣和台幣金額', { kind: 'warn' }); return; }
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
      if (cats.length <= 1) { toast('至少要留一個類別', { kind: 'warn' }); return; }
      let target = '其他';
      if (used.length && c.name === '其他') {
        // 「其他」是別的類別刪除後的去處，刪它自己時要另外選一個
        target = await ask({ title: '刪除「其他」？', message: `裡面有 ${used.length} 筆支出，要移到哪個類別？`, select: cats.filter(x => x !== c).map(x => x.name), ok: '移動並刪除', danger: true });
        if (!target) return;
      } else if (used.length && !await ask({ title: `刪除「${c.name}」？`, message: `有 ${used.length} 筆支出使用這個類別，刪除後會改成「其他」。`, ok: '刪除', danger: true })) return;
      ensureCats();
      const ops = [{ type: 'del', c: 'categories', id: c.id }];
      if (used.length) {
        if (!cats.find(x => x.name === target)) ops.push({ type: 'put', c: 'categories', obj: { id: 'cat_other', name: '其他', color: '#8A8F98', order: 99 } });
        used.forEach(e => ops.push({ type: 'put', c: 'expenses', obj: { ...e, category: target } }));
      }
      S.bulk(ops);
      await closeSheet();
      toast(used.length ? `已刪除類別，${used.length} 筆支出移到「${target}」` : '已刪除類別', { kind: 'del' });
    });
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const nm = $('#cname', f).value.trim();
      if (!nm) return;
      if (cats.some(x => x.name === nm && x !== c)) { toast('已經有這個類別了', { kind: 'warn' }); return; }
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
  try { parsed = convertImport(JSON.parse(await file.text())); } catch (e) { toast('讀取失敗：' + e.message, { kind: 'warn' }); return; }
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
/** CSV 有沒匯入的列時，列出是哪些 */
function importResultHtml(count, noRate, errors) {
  const block = (title, rows) => rows.length ? `<div class="card"><b>${title}</b>
        <div class="muted" style="margin-top:8px;line-height:1.8;overflow-wrap:anywhere">${rows.map(esc).join('<br>')}</div></div>` : '';
  const tip = count
    ? '請到旅程裡手動補記。不要重新匯入同一份 CSV，已經匯入的會變成兩筆。'
    : '修正後可以再匯入一次；缺匯率的可以連上網路再試，或在 CSV 加上「匯率」欄。';
  return `${sheetHead('匯入結果')}
    <div class="form">
      <div>${count ? `已匯入 <b class="num">${count}</b> 筆支出` : '沒有匯入任何支出'}</div>
      ${block(`抓不到匯率，沒有匯入（${noRate.length} 筆）`, noRate.map(r => `${r.date}　${fmtCur(r.amount, r.currency)}　${r.note || r.category}`))}
      ${block(`格式不對，沒有匯入（${errors.length} 列）`, errors)}
      <p class="muted" style="margin:0;font-size:13px;line-height:1.7">${tip}</p>
      <button type="button" class="btn primary block" id="done">${count ? '前往旅程' : '關閉'}</button>
    </div>`;
}
async function importCsv() {
  const trips = sortedTrips();
  if (!trips.length) { toast('請先建立旅程', { kind: 'warn' }); return; }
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
      const noRate = [];
      for (const r of res.rows) {
        let rate = r.rate, rateSource = rate > 0 ? '匯入' : '';
        if (!(rate > 0)) {
          if (r.currency === 'TWD') { rate = 1; rateSource = 'TWD'; }
          else {
            const fx = await fetchRate(r.currency, r.date);
            if (!fx) { noRate.push(r); continue; }     // 沒有匯率就不存，避免以 NT$0 算進總額
            rate = fx.rate; rateSource = fx.source;
          }
        }
        if (!catNames.includes(r.category)) {
          catNames.push(r.category);
          ensureCats();
          ops.push({ type: 'put', c: 'categories', obj: { id: S.newId('cat_'), name: r.category, color: SWATCHES[catNames.length % SWATCHES.length], order: catNames.length } });
        }
        ops.push({ type: 'put', c: 'expenses', obj: { ...r, tripId, rate, rateSource, twd: round2(r.amount * rate) } });
      }
      S.bulk(ops);
      const count = res.rows.length - noRate.length;
      const finish = async () => { await closeSheet(); if (count) go('#/trip/' + encodeURIComponent(tripId)); };
      if (!noRate.length && !res.errors.length) { await finish(); toast(`匯入 ${count} 筆`); return; }
      const showResult = () => openSheet(importResultHtml(count, noRate, res.errors), (s) => { $('#done', s).addEventListener('click', finish); });
      // 處理途中面板已經被關掉時，不要蓋掉使用者正在看的畫面
      if (sheet.isConnected && !sheet.inert) showResult();
      else toast(`匯入 ${count} 筆，${noRate.length + res.errors.length} 筆沒有匯入`, { kind: 'warn', action: '查看', onAction: showResult, ms: 8000 });
    });
  });
}

/* ==================== 事件 ==================== */
const actions = {
  'signin': async () => { try { await S.signIn(); } catch (e) { toast('登入失敗：' + (e.code || e.message), { kind: 'warn' }); } },
  'signout': async () => { if (await ask({ title: '要登出嗎？', message: S.status.pending ? '還有資料沒上傳完，建議等右上角顯示「已同步」再登出。' : '資料會保留在雲端，下次登入就看得到。', ok: '登出', danger: S.status.pending })) S.signOut(); },
  'open-trip': (el) => go('#/trip/' + encodeURIComponent(el.dataset.id)),
  'new-trip': () => openTrip(),
  'edit-trip': (el) => openTrip(el.dataset.id),
  'new-exp': (el) => openExpense(el.dataset.trip),
  'edit-exp': (el) => { const e = S.get('expenses', el.dataset.id); if (e) openExpense(e.tripId, e.id); },
  'new-exchange': (el) => openExchange(el.dataset.trip),
  'edit-exchange': (el) => { const x = S.get('exchanges', el.dataset.id); if (x) openExchange(x.tripId, x.id); },
  'filter': (el) => { ui.filterCat = el.dataset.cat; render(); },
  'toggle-search': () => { ui.searchOpen = !ui.searchOpen; if (!ui.searchOpen) ui.search = ''; render(); $('#q')?.focus(); },
  'pick-day': (el) => { ui.day = ui.day === el.dataset.day ? null : el.dataset.day; render(); },
  'unit': (el) => { ui.unit = el.dataset.v; render(); },
  'close-sheet': () => closeSheet(),
  'new-cat': () => openCategory(),
  'edit-cat': (el) => openCategory(el.dataset.name),
  'cat-move': (el) => moveCategory(el.dataset.name, +el.dataset.dir),
  // 首頁的外觀鈕：跟隨系統 → 淺色 → 深色 輪流切換
  'next-theme': () => {
    const order = Object.keys(THEMES);
    const next = order[(order.indexOf(prefs.get('theme', 'auto')) + 1) % order.length];
    prefs.set('theme', next);
    render({ dir: 'fade', before: applyTheme });
    toast(`外觀：${THEMES[next]}${next === 'auto' ? `（目前${matchMedia('(prefers-color-scheme: dark)').matches ? '深色' : '淺色'}）` : ''}`, { ms: 1800 });
  },
  'theme': (el) => { prefs.set('theme', el.dataset.v); render({ dir: 'fade', before: applyTheme }); },
  'style': (el) => { prefs.set('style', el.dataset.v); render({ dir: 'fade', before: applyTheme }); },
  'import-json': importJson,
  'import-csv': importCsv,
  'export-json': exportJson,
  'export-csv': () => exportCsv(S.all('expenses')),
};
document.addEventListener('click', (ev) => {
  // 記住點的是哪張卡片，換頁時讓它變形成摘要卡
  const card = ev.target.closest('.trip-card, .hero');
  if (card) ui.tapped = { id: card.dataset.id, sel: card.matches('.hero') ? '.hero' : `.trip-card[data-id="${CSS.escape(card.dataset.id)}"]` };
  const el = ev.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = actions[el.dataset.act];
  if (fn) { ev.preventDefault(); fn(el); }
});
let searchTimer;
document.addEventListener('input', (ev) => {
  if (ev.target.id === 'q') {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { ui.search = ev.target.value; render(); }, 160);
  }
});
addEventListener('hashchange', () => {
  hideSheet();
  onNavigate();
});

/* ==================== 啟動 ==================== */
applyTheme();
S.onError((e) => { console.error(e); toast('同步出錯：' + (e.code || e.message || e), { kind: 'warn', ms: 5000 }); });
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
