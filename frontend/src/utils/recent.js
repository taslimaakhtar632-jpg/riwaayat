// Recently viewed products, kept in this browser. Sent to the recommender so
// shoppers get personal picks even before they sign in.
const KEY = 'rw_recent_views';

export function getRecent() {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]').filter(Number.isFinite).slice(0, 12); }
  catch { return []; }
}

export function pushRecent(id) {
  const pid = Number(id);
  if (!Number.isFinite(pid)) return;
  try { localStorage.setItem(KEY, JSON.stringify([pid, ...getRecent().filter(x => x !== pid)].slice(0, 12))); }
  catch { /* storage unavailable */ }
}
