// Shared domain types for the Mandi client

export interface User {
  id: string;
  name: string;
  latitude?: number | null;
  longitude?: number | null;
  phone?: string;
  email?: string;
  role?: string;
  village?: string;
  distance?: number;
  avatar?: string;
  verified?: boolean;
  profileComplete?: boolean;
  rating?: number;
  reviewsCount?: number;
  memberSince?: string;
  bio?: string;
}

export interface ApiPublicProfile {
  id: number;
  full_name: string;
  village_name: string;
  bio: string | null;
  profile_picture_url: string | null;
  email_verified: boolean;
  profile_complete: boolean;
  created_at: string;
}

export interface ApiUser extends ApiPublicProfile {
  latitude?: number | null;
  longitude?: number | null;
  email: string | null;
  phone_number: string | null;
}

export interface ApiResponse<T> {
  data: T;
}

export interface ProfileDetails {
  latitude?: number | null;
  longitude?: number | null;
  full_name: string;
  village_name: string;
  bio: string;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  count: number;
}

export interface Village {
  id: string;
  name: string;
  distance: number;
  district: string;
  state: string;
}

export type ListingType = 'sell' | 'buy';

export type ListingStatus = 'active' | 'inactive' | 'sold' | 'expired';

export interface ApiProfileListing {
  id: number;
  title: string;
  listing_type: ListingType;
  price: number | null;
  price_unit: string | null;
  images: string[];
  status: ListingStatus;
  created_at: string;
}

export interface ProfileListing {
  id: string;
  title: string;
  listing_type: ListingType;
  price: number | null;
  price_unit?: string;
  image?: string;
  status: ListingStatus;
  created_at: string;
  detailPath?: string;
}

export interface Listing {
  id: string;
  title: string;
  category: string;
  listing_type: ListingType;
  price: number;
  price_unit?: string;
  price_negotiable: boolean;
  quantity: number | null;
  unit: string;
  village: string;
  distance: number;
  images: string[];
  description: string;
  seller: User;
  views: number;
  comments_count: number;
  status: ListingStatus;
  created_at: string;
  is_featured: boolean;
}

export interface Comment {
  id: string;
  user: Partial<User>;
  text: string;
  created_at: string;
  reply: string | null;
}

export type MessageStatus = 'sent' | 'delivered' | 'seen';

export interface Message {
  id: string;
  senderId: string;
  text: string;
  time: string;
  status: MessageStatus;
}

export interface Conversation {
  id: string;
  participant: User;
  listing: Listing;
  last_message: string;
  last_message_time: string;
  unread: number;
  messages: Message[];
}

export interface GeoLocation {
  latitude: number;
  longitude: number;
}
