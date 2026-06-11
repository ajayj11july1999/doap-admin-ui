export interface PlaylistItem {
  campaignId: string;
  campaignName: string;
  mediaId: string;
  type: 'video' | 'image';
  url: string;
  name: string;
  duration: number;
}

export interface PlaylistCache {
  cacheVersion: string;
  items: PlaylistItem[];
  savedAt: string;
}

const CACHE_KEY = 'doap_playlist_cache';

export function loadPlaylistCache(): PlaylistCache | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PlaylistCache;
    if (!parsed.items?.length || !parsed.cacheVersion) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function savePlaylistCache(
  cacheVersion: string,
  items: PlaylistItem[],
): void {
  const payload: PlaylistCache = {
    cacheVersion,
    items,
    savedAt: new Date().toISOString(),
  };
  localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
}

export function clearPlaylistCache(): void {
  localStorage.removeItem(CACHE_KEY);
}
