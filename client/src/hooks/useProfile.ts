import { useCallback } from 'react';
import type { ProfileDetails, User } from '../types';
import { userService } from '../services/userService';
import { useAuth } from './useAuth';

export function useProfile() {
  const { user, loading, error, updateUser } = useAuth();
  const userId = user?.id;

  const refreshProfile = useCallback(async (signal?: AbortSignal): Promise<User | undefined> => {
    if (!userId) return undefined;
    const profile = await userService.getCurrentProfile(signal);
    return !signal?.aborted && updateUser(profile) ? profile : undefined;
  }, [userId, updateUser]);

  const updateProfile = useCallback(async (details: ProfileDetails): Promise<User | undefined> => {
    if (!userId) return undefined;
    const profile = await userService.updateProfile(userId, details);
    return updateUser(profile) ? profile : undefined;
  }, [userId, updateUser]);

  const uploadProfilePicture = useCallback(async (file: File): Promise<User | undefined> => {
    if (!userId) return undefined;
    const profile = await userService.uploadProfilePicture(userId, file);
    return updateUser(profile) ? profile : undefined;
  }, [userId, updateUser]);

  return { profile: user, loading, error, refreshProfile, updateProfile, uploadProfilePicture };
}
