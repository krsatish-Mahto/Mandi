import api, { resolveImageUrl } from './api';
import type { ApiProfileListing, ApiPublicProfile, ApiResponse, ApiUser, ProfileDetails, ProfileListing, User } from '../types';

interface PublicUserData {
  profile: User;
  listings: ProfileListing[];
}

export type UserSnapshot =
  | { status: 'idle' | 'loading' }
  | { status: 'ready'; data: PublicUserData }
  | { status: 'error'; error: unknown };

interface CacheEntry {
  snapshot: UserSnapshot;
  fetchedAt: number;
  listeners: Set<() => void>;
  controller?: AbortController;
  pending?: Promise<void>;
}

const CACHE_TTL_MS = 60_000;
const IDLE: UserSnapshot = { status: 'idle' };
const LOADING: UserSnapshot = { status: 'loading' };
const cache = new Map<string, CacheEntry>();

function cacheEntry(id: string): CacheEntry {
  const existing = cache.get(id);
  if (existing) return existing;

  // Discard expired, unused entries when new profiles are visited.
  const now = Date.now();
  for (const [key, entry] of cache) {
    if (!entry.listeners.size && !entry.pending && now - entry.fetchedAt >= CACHE_TTL_MS) cache.delete(key);
  }
  const entry: CacheEntry = { snapshot: LOADING, fetchedAt: 0, listeners: new Set() };
  cache.set(id, entry);
  return entry;
}

function publish(entry: CacheEntry, snapshot: UserSnapshot): void {
  entry.snapshot = snapshot;
  for (const listener of entry.listeners) listener();
}

function loadUser(id: string, force = false): Promise<void> {
  const entry = cacheEntry(id);
  if (!force && entry.pending) return entry.pending;
  if (!force && entry.snapshot.status === 'ready' && Date.now() - entry.fetchedAt < CACHE_TTL_MS) {
    return Promise.resolve();
  }

  entry.controller?.abort();
  const request = new AbortController();
  entry.controller = request;
  const pending = Promise.all([
    userService.getProfile(id, request.signal),
    userService.getListings(id, request.signal),
  ]).then(([profile, listings]) => {
    if (entry.controller !== request || request.signal.aborted) return;
    entry.fetchedAt = Date.now();
    publish(entry, { status: 'ready', data: { profile, listings } });
  }).catch((error: unknown) => {
    if (entry.controller !== request || request.signal.aborted) return;
    request.abort();
    publish(entry, { status: 'error', error });
  }).finally(() => {
    if (entry.controller === request) {
      entry.controller = undefined;
      entry.pending = undefined;
    }
  });
  entry.pending = pending;
  publish(entry, LOADING);
  return pending;
}

function invalidateUser(id: string): void {
  const entry = cache.get(id);
  if (!entry) return;
  entry.controller?.abort();
  entry.controller = undefined;
  entry.pending = undefined;
  entry.fetchedAt = 0;
  if (entry.listeners.size) {
    void loadUser(id, true);
  } else {
    cache.delete(id);
  }
}

function mapPublicProfile(user: ApiPublicProfile): User {
  return {
    id: String(user.id),
    name: user.full_name,
    village: user.village_name || undefined,
    bio: user.bio ?? undefined,
    avatar: resolveImageUrl(user.profile_picture_url),
    verified: user.email_verified,
    profileComplete: user.profile_complete,
    memberSince: user.created_at,
  };
}

export function mapUser(user: ApiUser): User {
  return { ...mapPublicProfile(user), latitude: user.latitude, longitude: user.longitude, email: user.email ?? undefined, phone: user.phone_number ?? undefined };
}

export const userService = {
  getSnapshot(id?: string): UserSnapshot {
    return id ? cache.get(id)?.snapshot ?? LOADING : IDLE;
  },

  subscribe(id: string, listener: () => void): () => void {
    const entry = cacheEntry(id);
    entry.listeners.add(listener);
    return () => { entry.listeners.delete(listener); };
  },

  loadUser,
  invalidateUser,

  async getCurrentProfile(signal?: AbortSignal): Promise<User> {
    const response = await api.get<ApiResponse<ApiUser>>('/auth/me', { signal });
    const profile = mapPublicProfile(response.data.data);
    const entry = cache.get(profile.id);
    // If the account changed on another device, refresh its public cache from
    // the public endpoints. Private account information never enters the cache.
    if (entry?.pending || (entry?.snapshot.status === 'ready' &&
        JSON.stringify(entry.snapshot.data.profile) !== JSON.stringify(profile))) {
      invalidateUser(profile.id);
    }
    return mapUser(response.data.data);
  },

  async getProfile(id: string, signal?: AbortSignal): Promise<User> {
    const response = await api.get<ApiResponse<ApiPublicProfile>>(`/users/${encodeURIComponent(id)}`, { signal });
    return mapPublicProfile(response.data.data);
  },

  async getListings(id: string, signal?: AbortSignal): Promise<ProfileListing[]> {
    const response = await api.get<ApiResponse<ApiProfileListing[]>>(`/users/${encodeURIComponent(id)}/listings`, { signal });
    return response.data.data.map((listing) => ({
      id: String(listing.id),
      detailPath: '/listings/' + listing.id,
      title: listing.title,
      listing_type: listing.listing_type,
      price: listing.price,
      price_unit: listing.price_unit ?? undefined,
      image: resolveImageUrl(listing.images[0]),
      status: listing.status,
      created_at: listing.created_at,
    }));
  },
  async updateProfile(id: string, details: ProfileDetails): Promise<User> {
    const response = await api.put<ApiResponse<ApiUser>>(`/users/${encodeURIComponent(id)}`, details);
    invalidateUser(id);
    return mapUser(response.data.data);
  },

  async uploadProfilePicture(id: string, file: File): Promise<User> {
    const form = new FormData();
    form.append('image', file);
    const response = await api.post<ApiResponse<ApiUser>>(`/users/${encodeURIComponent(id)}/profile-picture`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    invalidateUser(id);
    return mapUser(response.data.data);
  },
};
