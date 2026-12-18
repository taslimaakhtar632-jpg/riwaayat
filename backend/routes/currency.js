/**
 * Currency endpoint — exposes supported currencies + USD conversion rates.
 * Rates are static reference values (1 USD -> X). In production these could be
 * refreshed from an FX API; kept fixed here for predictable demo behaviour.
 */
const router = require('express').Router();

const CURRENCIES = {
  USD: { symbol: '$',   label: 'US Dollar',          rate: 1 },
  AED: { symbol: 'AED', label: 'UAE Dirham',         rate: 3.67 },
  SAR: { symbol: 'SAR', label: 'Saudi Riyal',        rate: 3.75 },
  QAR: { symbol: 'QAR', label: 'Qatari Riyal',       rate: 3.64 },
  OMR: { symbol: 'OMR', label: 'Omani Rial',         rate: 0.385 },
  MYR: { symbol: 'RM',  label: 'Malaysian Ringgit',  rate: 4.45 },
  SGD: { symbol: 'S$',  label: 'Singapore Dollar',   rate: 1.34 },
  THB: { symbol: '฿',   label: 'Thai Baht',          rate: 36.2 },
  BDT: { symbol: '৳',   label: 'Bangladeshi Taka',   rate: 119.5 },
  PKR: { symbol: '₨',   label: 'Pakistani Rupee',    rate: 278.5 },
};

router.get('/', (_req, res) => {
  res.json({ base: 'USD', currencies: CURRENCIES });
});

module.exports = router;
module.exports.CURRENCIES = CURRENCIES;
