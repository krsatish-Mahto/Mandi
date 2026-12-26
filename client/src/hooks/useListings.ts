import { useEffect, useState } from 'react';
import { listingService, type DetailListing, type ListingPage } from '../services/listingService';
import { searchService } from '../services/searchService';
import { calculateDistance } from '../utils/helpers';
import { useAuth } from './useAuth';
import { useUser } from './useUser';

const pages = new Map<string, { data: ListingPage; fetchedAt: number }>();
listingService.subscribe(() => pages.clear());

export function useFilteredListings(query?: string) {
  const { user } = useAuth();
  const key = JSON.stringify([user?.id, user?.latitude, user?.longitude, query]);
  const [result, setResult] = useState<{ key: string; data?: ListingPage; error?: unknown }>();
  useEffect(() => {
    if (!query) return;
    const controller = new AbortController();
    const load = async () => {
      const cached = pages.get(key);
      if (cached && Date.now() - cached.fetchedAt < 30_000) return cached.data;
      const data = await searchService.fetch(query, controller.signal);
      if (!controller.signal.aborted) {
        pages.set(key, { data, fetchedAt: Date.now() });
        if (pages.size > 20) pages.delete(pages.keys().next().value!);
      }
      return data;
    };
    load().then(data => {
      if (!controller.signal.aborted) setResult({ key, data });
    }).catch(error => {
      if (!controller.signal.aborted) setResult({ key, error });
    });
    return () => controller.abort();
  }, [key, query]);
  return query && result?.key === key ? result : undefined;
}

export function useListing(id?: string) {
  const [result, setResult] = useState<{ id: string; listing?: DetailListing; error?: unknown }>();
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    listingService.get(id, controller.signal).then(listing => {
      if (!controller.signal.aborted) setResult({ id, listing });
    }).catch(error => {
      if (!controller.signal.aborted) setResult({ id, error });
    });
    return () => controller.abort();
  }, [id]);
  return result?.id === id ? result : undefined;
}

export function useMyListings() {
  const { user } = useAuth();
  return useUser(user?.id);
}

export function useListingDistance() {
  const { user } = useAuth();
  return (listing: DetailListing) => {
    if (user?.latitude == null || user.longitude == null || listing.latitude == null || listing.longitude == null) {
      return listing.distance;
    }
    const km = calculateDistance(user.latitude, user.longitude, listing.latitude, listing.longitude);
    return Math.round(km * 10) / 10;
  };
}
