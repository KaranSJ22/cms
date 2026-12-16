import { useState, useCallback, useEffect, useRef } from 'react';

export function useIdentity() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const executeRequest = useCallback(async (requestFn, ...args) => {
    setLoading(true);
    setError(null);
    try {
      const data = await requestFn(...args);
      setLoading(false);
      return { success: true, data };
    } catch (err) {
      setLoading(false);
      const errMsg = err.response?.data?.MESSAGE || err.response?.data?.message || err.message || 'An error occurred';
      setError(errMsg);
      return { success: false, error: errMsg };
    }
  }, []);

  return { loading, error, setError, executeRequest };
}

export function useFetchData(fetchFn) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const lastRequest = useRef(null);
  const fetchData = useCallback(async () => {
    const request = {};
    lastRequest.current = request;
    setLoading(true);
    setError(null);
    try {
      const result = await fetchFn();
      if (request === lastRequest.current) setData(result.data || result);
    } catch (err) {
      if (request === lastRequest.current) {
        setError(err.response?.data?.MESSAGE || err.message || 'Error fetching data');
      }
    } finally {
      if (request === lastRequest.current) setLoading(false);
    }
  }, [fetchFn]);

  useEffect(() => {
    fetchData();
    return () => { lastRequest.current = null; };
  }, [fetchData]);

  return { data, loading, error, refetch: fetchData };
}
