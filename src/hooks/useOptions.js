import { useState, useCallback, useEffect, useRef } from 'react';
import { calculateOption } from '../utils/blackScholes';
import { parseOptionInputs } from '../utils/optionsInputs';

export function useOptions() {
  const [inputs, setInputs] = useState({
    symbol: '',
    stockPrice: '',
    strikePrice: '',
    daysToExpiry: '',
    expiryDate: '',
    impliedVol: '',
    riskFreeRate: '4.25',
    optionType: 'call',
  });
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const debounceRef = useRef(null);
  // A live default (the 3-month Treasury yield) must never overwrite a rate the user has typed.
  const rateTouched = useRef(false);

  const setField = useCallback((field, value) => {
    if (field === 'riskFreeRate') rateTouched.current = true;
    setInputs(prev => {
      const next = { ...prev, [field]: value };

      // Sync DTE and expiry date
      if (field === 'expiryDate' && value) {
        const expiry = new Date(value + 'T00:00:00');
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const diff = Math.max(1, Math.round((expiry - today) / 86400000));
        next.daysToExpiry = String(diff);
      } else if (field === 'daysToExpiry' && value) {
        const d = new Date();
        d.setDate(d.getDate() + parseInt(value));
        next.expiryDate = d.toISOString().split('T')[0];
      }

      return next;
    });
  }, []);

  // Sets the risk-free rate unless the user has already chosen one.
  const setDefaultRiskFree = useCallback((value) => {
    if (!rateTouched.current && value != null) setInputs(prev => ({ ...prev, riskFreeRate: String(value) }));
  }, []);

  // `explain` is true for the Calculate button (say what is wrong) and false for the silent auto-calculate.
  const calculate = useCallback((explain = true) => {
    const { values, error: problem } = parseOptionInputs(inputs);
    if (!values) {
      if (explain) setError(problem);
      return;
    }
    setError(null);
    const { S, K, T, r, sigma, dte } = values;
    const call = calculateOption(S, K, T, r, sigma, 'call');
    const put = calculateOption(S, K, T, r, sigma, 'put');
    setResult({ call, put, S, K, T, r, sigma, dte });
  }, [inputs]);

  // Auto-initialize IV to 30% when stockPrice is first set and IV is empty
  useEffect(() => {
    if (inputs.stockPrice && !inputs.impliedVol) {
      setInputs(prev => ({ ...prev, impliedVol: '30' }));
    }
  }, [inputs.stockPrice, inputs.impliedVol]);

  // Auto-calculate whenever all required inputs are present and valid
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      if (parseOptionInputs(inputs).values) calculate(false);
      else setError(null);
    }, 50);
    return () => clearTimeout(debounceRef.current);
  }, [inputs.stockPrice, inputs.strikePrice, inputs.daysToExpiry, inputs.impliedVol, inputs.riskFreeRate, inputs.optionType]); // eslint-disable-line react-hooks/exhaustive-deps

  return { inputs, setField, setDefaultRiskFree, calculate, result, error };
}
