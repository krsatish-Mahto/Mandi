import { db } from '../config/db.js';
import { z } from 'zod';

export interface User {
  id: number;
  phone_number: string | null;
  email: string | null;
  password_hash: string | null;
  full_name: string;
  village_name: string;
  latitude: number | null;
  longitude: number | null;
  bio: string | null;
  profile_picture_url: string | null;
  phone_verified: number;
  email_verified: number;
  profile_complete: number;
  is_active: number;
  created_at: string;
  updated_at: string;
  last_login: string | null;
}

const profileFieldsSchema = z.object({
  full_name: z.string().trim().min(2).max(255).optional(),
  village_name: z.string().trim().min(2).max(255).optional(),
  bio: z.string().trim().max(500).nullable().optional(),
  profile_picture_url: z.string().trim().min(1).max(2048).nullable().optional(),
  latitude: z.number().finite().min(-90).max(90).nullable().optional(),
  longitude: z.number().finite().min(-180).max(180).nullable().optional(),
}).strict();

export const profileEditSchema = profileFieldsSchema.omit({ profile_picture_url: true });
const profileUpdateSchema = profileFieldsSchema.refine((data) => Object.values(data).some((value) => value !== undefined), 'Provide at least one profile field');

type ProfileFields = Pick<User, 'full_name' | 'village_name' | 'bio' | 'profile_picture_url'>;

export function getUser(id: number): User | undefined {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id) as User | undefined;
}

export function getUserByPhone(phone: string): User | undefined {
  return db.prepare('SELECT * FROM users WHERE phone_number = ?').get(phone.trim()) as User | undefined;
}

export function getUserByEmail(email: string): User | undefined {
  const address = email.trim();
  return db.prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE ORDER BY email = ? DESC LIMIT 1')
    .get(address, address) as User | undefined;
}

export function hasCompleteProfile(user: ProfileFields): boolean {
  return user.full_name.trim().length >= 2 && user.village_name.trim().length >= 2 &&
    !!user.bio?.trim() && !!user.profile_picture_url?.trim();
}

export function isProfileComplete(id: number): boolean {
  const user = getUser(id);
  return !!user && hasCompleteProfile(user);
}

export function serializeOwnUser(user: User) {
  return {
    id: user.id,
    email: user.email,
    phone_number: user.phone_number,
    full_name: user.full_name,
    village_name: user.village_name,
    latitude: user.latitude,
    longitude: user.longitude,
    bio: user.bio,
    profile_picture_url: user.profile_picture_url,
    phone_verified: !!user.phone_verified,
    email_verified: !!user.email_verified,
    profile_complete: hasCompleteProfile(user),
    created_at: user.created_at,
  };
}

export function updateUser(id: number, input: unknown): User | undefined {
  const changes = profileUpdateSchema.parse(input);

  // Read and update within one write transaction so simultaneous partial edits
  // cannot overwrite each other's fields or calculate a stale completion flag.
  db.exec('BEGIN IMMEDIATE');
  try {
    const current = getUser(id);
    if (!current) {
      db.exec('COMMIT');
      return undefined;
    }
    const profile = {
      full_name: changes.full_name ?? current.full_name,
      village_name: changes.village_name ?? current.village_name,
      bio: changes.bio === undefined ? current.bio : changes.bio,
      profile_picture_url: changes.profile_picture_url === undefined ? current.profile_picture_url : changes.profile_picture_url,
      latitude: changes.latitude === undefined ? current.latitude : changes.latitude,
      longitude: changes.longitude === undefined ? current.longitude : changes.longitude,
    };
    const updated = db.prepare(`
      UPDATE users SET full_name = ?, village_name = ?, bio = ?, profile_picture_url = ?,
        latitude = ?, longitude = ?, profile_complete = ?, updated_at = ?
      WHERE id = ?
      RETURNING *
    `).get(profile.full_name, profile.village_name, profile.bio, profile.profile_picture_url,
      profile.latitude, profile.longitude, Number(hasCompleteProfile(profile)), new Date().toISOString(), id) as User | undefined;
    db.exec('COMMIT');
    return updated;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
