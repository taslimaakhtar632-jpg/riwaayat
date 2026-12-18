// DATE values arrive as 'YYYY-MM-DD'. Parse them as local dates so they are
// never shown a day early/late because of the browser's time zone.
export function formatDay(value, options = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!value) return '';
  const m = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, options);
}

export function formatDateTime(value) {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export const PRE_ORDER_STEPS = [
  ['reserved', 'Reserved'],
  ['in-production', 'In production'],
  ['ready', 'Ready to ship'],
  ['converted', 'Shipped'],
];
