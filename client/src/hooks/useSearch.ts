import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from './useAuth';

export function useSearch() {
  const [params, setParams] = useSearchParams();
  const { user } = useAuth();
  const hasDistance = user?.latitude != null && user.longitude != null;
  const text = params.get('q') ?? '';
  const [debounced, setDebounced] = useState(text);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(text), 300);
    return () => window.clearTimeout(timer);
  }, [text]);

  const filters = new URLSearchParams(params);
  filters.delete('filter');
  if (!text.trim()) filters.delete('q');
  else filters.set('q', text.trim());
  if (filters.get('category') === 'grains') filters.set('category', 'produce');
  if (!hasDistance) {
    filters.delete('distance');
    if (filters.get('sort') === 'nearest') filters.delete('sort');
  }
  const requested = Number(filters.get('page'));
  const page = Number.isSafeInteger(requested) && requested > 0 ? requested : 1;
  filters.set('page', String(page));
  const min = filters.get('price_min');
  const max = filters.get('price_max');
  const priceError = Number(min) < 0 || Number(max) < 0 ? 'Prices must be zero or greater.'
    : min && max && Number(min) > Number(max) ? 'Minimum price cannot exceed maximum price.' : '';
  const query = filters.toString();
  const pendingFilters = useRef(filters);
  useLayoutEffect(() => {
    pendingFilters.current = new URLSearchParams(query);
  }, [query]);

  function update(name: string, value: string) {
    const next = new URLSearchParams(pendingFilters.current);
    next.delete('page');
    if (value) next.set(name, value);
    else next.delete(name);
    pendingFilters.current = next;
    setParams(next, { replace: true });
  }

  function pageUrl(target: number) {
    const next = new URLSearchParams(filters);
    next.set('page', String(target));
    return '/feed?' + next;
  }

  return {
    filters, text, page, hasDistance, priceError, update, pageUrl,
    query, waiting: text !== debounced,
    reset: () => {
      pendingFilters.current = new URLSearchParams();
      setParams({}, { replace: true });
    },
  };
}
