// 匯入：支援 (1) 舊版 GAS 試算表的列資料 JSON（legacy-data.json），(2) 本 App 匯出的備份 JSON。
const splitList = (s) => String(s || '').replace(/：/g, ':').split(/[,，、;；]/).map(x => x.trim()).filter(Boolean);
const bool = (v) => v === true || String(v).toUpperCase() === 'TRUE';
const num = (v) => { const n = parseFloat(String(v ?? '').replace(/,/g, '')); return Number.isFinite(n) ? n : 0; };
const iso = (s) => {
  if (!s) return undefined;
  const t = String(s).trim().replace(' ', 'T').replace(/T(\d):/, 'T0$1:');
  const d = new Date(t);
  return Number.isNaN(+d) ? String(s) : d.toISOString();
};

function rowsToObjects(rows) {
  if (!Array.isArray(rows) || rows.length < 1) return [];
  const [head, ...body] = rows;
  return body.filter(r => r && r.some(v => String(v ?? '').trim() !== ''))
    .map(r => Object.fromEntries(head.map((h, i) => [String(h).trim(), r[i] ?? ''])));
}

function fromLegacy(j) {
  const trips = rowsToObjects(j.Trips).map(r => ({
    id: r['ID'], name: r['旅程名稱'], currency: (r['當地幣別'] || 'TWD').toUpperCase(),
    start: r['開始日'], end: r['結束日'], note: r['備註'] || '',
    members: splitList(r['旅伴']).filter(n => n !== '我'),
    createdAt: iso(r['建立時間']), updatedAt: iso(r['更新時間']),
  }));
  const expenses = rowsToObjects(j.Expenses).map(r => {
    const amount = num(r['金額']);
    const rate = num(r['匯率']) || 1;
    const payer = String(r['付款人'] || '').trim();
    return {
      id: r['ID'], tripId: r['旅程ID'], date: r['日期'], amount,
      currency: (r['幣別'] || 'TWD').toUpperCase(), rate,
      twd: r['台幣'] !== '' ? num(r['台幣']) : Math.round(amount * rate * 100) / 100,
      category: r['類別'] || '其他', note: r['備註'] || '',
      split: bool(r['分攤']), rateSource: r['匯率來源'] || '',
      payer: payer === '我' ? '' : payer,
      payMethod: r['付款方式'] || '',
      participants: splitList(r['參與者']),
      createdAt: iso(r['建立時間']), updatedAt: iso(r['更新時間']),
    };
  });
  const exchanges = rowsToObjects(j.Exchanges).map(r => ({
    id: r['ID'], tripId: r['旅程ID'], date: r['日期'],
    foreign: num(r['換到的外幣']), currency: (r['幣別'] || '').toUpperCase(),
    twd: num(r['花費台幣']), note: r['備註'] || '',
    createdAt: iso(r['建立時間']), updatedAt: iso(r['更新時間']),
  }));
  const categories = rowsToObjects(j.Categories).map((r, i) => ({
    id: 'cat_' + (i + 1), name: r['類別'], color: r['顏色'] || '#8A8F98', order: num(r['排序']) || i + 1,
  }));
  return { trips, expenses, exchanges, categories };
}

// ---------- CSV（沿用舊版欄位規則） ----------
export function parseCsv(text) {
  const s = String(text).replace(/^﻿/, '');
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) {
      if (ch === '"' && s[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

const normDate = (v) => {
  const m = String(v || '').trim().replace(/[./]/g, '-').match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : '';
};

/** 回傳 { rows: [支出草稿，rate 為 0 代表要另外抓匯率], errors } */
export function csvToExpenses(text) {
  const rows = parseCsv(text);
  if (rows.length < 2) throw new Error('CSV 沒有資料');
  const head = rows[0].map(h => String(h).trim());
  const col = (names) => { for (const n of names) { const k = head.indexOf(n); if (k >= 0) return k; } return -1; };
  const c = {
    date: col(['日期', 'date']), amount: col(['金額', '原始金額', 'amount']), currency: col(['幣別', 'currency']),
    category: col(['類別', '分類', 'category']), note: col(['備註', 'note', 'description']), split: col(['分攤', 'split']),
    rate: col(['匯率', 'rate']), payer: col(['付款人', 'payer']), pay: col(['付款方式', 'pay', 'payMethod']),
    parts: col(['參與者', 'participants']),
  };
  if (c.date < 0 || c.amount < 0) throw new Error('CSV 至少要有「日期」和「金額」欄');
  const out = [], errors = [];
  rows.slice(1).forEach((r, k) => {
    if (!r.join('').trim()) return;
    const line = k + 2;
    const date = normDate(r[c.date]);
    const amount = num(r[c.amount]);
    if (!date || !(amount > 0)) { errors.push(`第 ${line} 列格式不對，已略過`); return; }
    let note = c.note >= 0 ? String(r[c.note] || '').trim() : '';
    let split = c.split >= 0 ? /^(true|1|是|y|yes|v|✓)$/i.test(String(r[c.split]).trim()) : false;
    if (/\(分\)|（分）/.test(note)) { split = true; note = note.replace(/\(分\)|（分）/g, '').trim(); }
    const payRaw = c.pay >= 0 ? String(r[c.pay] || '').trim() : '';
    out.push({
      date, amount, note, split,
      currency: (c.currency >= 0 && r[c.currency] ? String(r[c.currency]) : 'TWD').trim().toUpperCase(),
      category: c.category >= 0 && r[c.category] ? String(r[c.category]).trim() : '其他',
      rate: c.rate >= 0 ? num(r[c.rate]) : 0,
      payer: c.payer >= 0 ? String(r[c.payer] || '').trim().replace(/^我$/, '') : '',
      payMethod: /卡/.test(payRaw) ? '刷卡' : /現/.test(payRaw) ? '現金' : payRaw,
      participants: c.parts >= 0 ? splitList(r[c.parts]) : [],
    });
  });
  return { rows: out, errors };
}

export function convertImport(json) {
  if (json && json.Trips && json.Expenses) return { kind: '舊版試算表', ...fromLegacy(json) };
  if (json && json.app === 'travelapp' && json.trips) {
    return {
      kind: '備份檔',
      trips: json.trips || [], expenses: json.expenses || [],
      exchanges: json.exchanges || [], categories: json.categories || [],
    };
  }
  throw new Error('看不懂這個檔案的格式');
}
