import api, { resolveImageUrl } from './api';
import { userService } from './userService';
import type { ApiProfileListing, ApiResponse, Listing, User } from '../types';

interface ApiListing extends ApiProfileListing {
  latitude: number | null;
  longitude: number | null;
  category: string;
  village_name: string;
  quantity: string | null;
  unit: string | null;
  description: string | null;
  views: number;
  price_negotiable: boolean;
  seller: {
    id: number;
    full_name: string;
    village_name: string;
    profile_picture_url: string | null;
    phone_number: string | null;
    bio: string | null;
  } | null;
}

export type DetailListing = Omit<Listing, 'price' | 'quantity' | 'distance'> & {
  price: number | null;
  quantity: string | number | null;
  distance?: number;
  latitude?: number | null;
  longitude?: number | null;
};

function mapListing(data: ApiListing): DetailListing {
  const owner = data.seller;
  const seller: User = {
    id: owner ? String(owner.id) : '',
    name: owner?.full_name || 'Seller',
    village: owner?.village_name,
    avatar: resolveImageUrl(owner?.profile_picture_url),
    phone: owner?.phone_number ?? undefined,
    bio: owner?.bio ?? undefined,
  };
  return {
    ...data,
    id: String(data.id),
    village: data.village_name,
    unit: data.unit ?? '',
    price_unit: data.price_unit ?? undefined,
    description: data.description ?? '',
    images: data.images.map(url => resolveImageUrl(url) ?? url),
    seller,
    comments_count: 0,
    is_featured: false,
  };
}

export interface ListingPage {
  listings: DetailListing[];
  total: number;
  page: number;
  limit: number;
}

export interface ListingChanges {
  title?: string;
  description?: string;
  quantity?: string | null;
  price?: number | null;
  price_negotiable?: boolean;
  status?: 'active' | 'inactive' | 'sold';
}

const changes = new EventTarget();

function invalidate(ownerId: string) {
  userService.invalidateUser(ownerId);
  changes.dispatchEvent(new Event('change'));
}

export const listingService = {
  subscribe(listener: () => void) {
    changes.addEventListener('change', listener);
    return () => changes.removeEventListener('change', listener);
  },

  async page(page: number, signal: AbortSignal): Promise<ListingPage> {
    const response = await api.get<ApiResponse<Omit<ListingPage, 'listings'> & { listings: ApiListing[] }>>(
      '/listings', { params: { page, limit: 12 }, signal },
    );
    const data = response.data.data;
    return { ...data, listings: data.listings.map(mapListing) };
  },

  async get(id: string, signal: AbortSignal) {
    const response = await api.get<ApiResponse<{ listing: ApiListing }>>('/listings/' + id, { signal });
    return mapListing(response.data.data.listing);
  },

  async create(ownerId: string, body: FormData) {
    const response = await api.post<ApiResponse<{ listing: ApiListing }>>('/listings', body, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    invalidate(ownerId);
    return String(response.data.data.listing.id);
  },

  async update(ownerId: string, id: string, fields: ListingChanges) {
    await api.put('/listings/' + id, fields);
    invalidate(ownerId);
  },

  async remove(ownerId: string, id: string) {
    await api.delete('/listings/' + id);
    invalidate(ownerId);
  },
};
