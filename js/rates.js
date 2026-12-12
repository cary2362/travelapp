// 匯率：免費、免金鑰的 fawazahmed0 currency-api（支援台幣與歷史匯率），結果快取在本機，離線時用最後一次的匯率。
const CACHE_KEY = 'travelapp:rates';

const readCache = () => { try { return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}'); } catch { return {}; } };

export function todayStr() {
  const d = new Date();
  return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
}

/** 回傳 1 單位外幣 = ? 台幣 */
export async function fetchRate(currency, date) {
  const cur = (currency || '').toUpperCase();
  if (!cur || cur === 'TWD') return { rate: 1, source: 'TWD' };
  const tag = !date || date >= todayStr() ? 'latest' : date;
  const label = tag === 'latest' ? '即時匯率' : '歷史匯率';
  const cache = readCache();
  const key = `${cur}@${tag}`;
  const hit = cache[key];
  if (hit && (tag !== 'latest' || Date.now() - hit.t < 6 * 3600e3)) return { rate: hit.r, source: label };

  const lc = cur.toLowerCase();
  const urls = [
    `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${tag}/v1/currencies/${lc}.min.json`,
    `https://${tag}.currency-api.pages.dev/v1/currencies/${lc}.min.json`,
  ];
  for (const u of urls) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 6000);
      const res = await fetch(u, { signal: ctrl.signal });
      clearTimeout(timer);
      if (!res.ok) continue;
      const j = await res.json();
      const r = j?.[lc]?.twd;
      if (r) {
        const rate = +r.toFixed(6);
        cache[key] = { r: rate, t: Date.now() };
        cache[`last:${cur}`] = { r: rate, t: Date.now() };
        localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
        return { rate, source: label };
      }
    } catch { /* 換下一個來源 */ }
  }
  if (cache[`last:${cur}`]) return { rate: cache[`last:${cur}`].r, source: '離線匯率' };
  return null;
}
