import api from './api';
import { mapListing, type ApiListing, type ListingPage } from './listingService';
import type { ApiResponse } from '../types';

export const searchService = {
  async fetch(query: string, signal: AbortSignal): Promise<ListingPage> {
    const params = new URLSearchParams(query);
    params.set('limit', '12');
    const endpoint = params.has('q') ? '/listings/search' : '/listings';
    const response = await api.get<ApiResponse<Omit<ListingPage, 'listings'> & { listings: ApiListing[] }>>(
      endpoint, { params, signal },
    );
    const data = response.data.data;
    return { ...data, listings: data.listings.map(mapListing) };
  },
};
