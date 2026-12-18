import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { currencyApi } from '../api/extra';

const CurrencyContext = createContext(null);

const FALLBACK = {
  USD: { symbol: '$', label: 'US Dollar', rate: 1 },
};

export function CurrencyProvider({ children }) {
  const [currencies, setCurrencies] = useState(FALLBACK);
  const [code, setCode] = useState(() => localStorage.getItem('rw_currency') || 'USD');

  useEffect(() => {
    currencyApi.list()
      .then(({ currencies }) => setCurrencies(currencies))
      .catch(() => {});
  }, []);

  const setCurrency = useCallback((c) => {
    setCode(c);
    localStorage.setItem('rw_currency', c);
  }, []);

  const cur = currencies[code] || FALLBACK.USD;

  // Convert a USD amount and format it in the active currency.
  const format = useCallback((usd) => {
    const val = Number(usd) * (cur.rate || 1);
    const noDecimals = ['BDT', 'PKR', 'THB'].includes(code);
    const num = noDecimals
      ? Math.round(val).toLocaleString()
      : val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return `${cur.symbol} ${num}`;
  }, [cur, code]);

  return (
    <CurrencyContext.Provider value={{ code, setCurrency, currencies, symbol: cur.symbol, rate: cur.rate, format }}>
      {children}
    </CurrencyContext.Provider>
  );
}

export const useCurrency = () => useContext(CurrencyContext);
