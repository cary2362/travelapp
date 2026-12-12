// 分帳計算（全部以台幣計），沿用舊版規則：
//  - 付款人空白 = 我
//  - 「分攤」關閉：這筆算我自己的（若是旅伴付的，就是他幫我代墊）
//  - 「分攤」開啟：參與者空白 = 我 + 全部旅伴平分；「我,小明」= 這幾人平分；
//    「我:700,小明:300」= 自訂金額（原幣）
export const ME = '我';

export function people(trip) {
  return [ME, ...(trip?.members || []).filter(n => n && n !== ME)];
}

export function parseParticipants(list) {
  return (list || []).map(s => {
    const [n, a] = String(s).replace(/：/g, ':').split(':');
    const amt = a !== undefined && a.trim() !== '' ? parseFloat(a) : null;
    return { name: (n || '').trim(), amount: Number.isFinite(amt) ? amt : null };
  }).filter(p => p.name);
}

/** 回傳 { 人名: 應負擔台幣 } */
export function shareMap(exp, trip) {
  const twd = exp.twd || 0;
  if (!exp.split) return { [ME]: twd };
  const parts = parseParticipants(exp.participants);
  if (!parts.length) {
    const ppl = people(trip);
    return Object.fromEntries(ppl.map(p => [p, twd / ppl.length]));
  }
  if (parts.some(p => p.amount !== null)) {
    const rate = exp.rate || (exp.amount ? twd / exp.amount : 1);
    return Object.fromEntries(parts.map(p => [p.name, (p.amount || 0) * rate]));
  }
  return Object.fromEntries(parts.map(p => [p.name, twd / parts.length]));
}

export const myShare = (exp, trip) => shareMap(exp, trip)[ME] || 0;

export function computeSplit(trip, expenses) {
  const ppl = people(trip);
  const add = (n) => { if (n && !ppl.includes(n)) ppl.push(n); };
  const paid = {}, owe = {};
  for (const e of expenses) {
    const payer = e.payer || ME;
    add(payer);
    paid[payer] = (paid[payer] || 0) + (e.twd || 0);
    for (const [n, v] of Object.entries(shareMap(e, trip))) {
      add(n);
      owe[n] = (owe[n] || 0) + v;
    }
  }
  ppl.forEach(p => { paid[p] = paid[p] || 0; owe[p] = owe[p] || 0; });
  const balance = Object.fromEntries(ppl.map(p => [p, paid[p] - owe[p]]));

  // 最少轉帳次數（貪婪法）
  const debtors = ppl.filter(p => balance[p] < -0.5).map(p => ({ p, v: -balance[p] })).sort((a, b) => b.v - a.v);
  const creditors = ppl.filter(p => balance[p] > 0.5).map(p => ({ p, v: balance[p] })).sort((a, b) => b.v - a.v);
  const transfers = [];
  let i = 0, j = 0;
  while (i < debtors.length && j < creditors.length) {
    const amt = Math.min(debtors[i].v, creditors[j].v);
    if (amt >= 0.5) transfers.push({ from: debtors[i].p, to: creditors[j].p, amount: amt });
    debtors[i].v -= amt; creditors[j].v -= amt;
    if (debtors[i].v < 0.5) i++;
    if (creditors[j].v < 0.5) j++;
  }
  return { people: ppl, paid, owe, balance, transfers };
}
