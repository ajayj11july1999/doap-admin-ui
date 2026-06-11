import { useState, useEffect, useCallback, useRef } from 'react';
import { playerApi } from '../api/client';
import { flattenZones } from '../lib/utils';
import {
  loadPlaylistCache,
  savePlaylistCache,
  type PlaylistItem,
} from '../lib/playlistCache';

const PLAYLIST_POLL_MS = 30 * 1000;
const HEARTBEAT_INTERVAL_MS = 5 * 60 * 1000;

interface Zone {
  _id: string;
  name: string;
  children?: Zone[];
}

function RegistrationForm({ onRegistered }: { onRegistered: () => void }) {
  const [zones, setZones] = useState<Array<{ _id: string; label: string }>>([]);
  const [form, setForm] = useState({
    name: '',
    businessName: '',
    city: 'Chennai',
    zoneId: '',
    building: '',
    floor: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/zones/tree')
      .then((r) => r.json())
      .then((tree: Zone[]) => setZones(flattenZones(tree)))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const { data } = await playerApi.post('/screens/register', form);
      localStorage.setItem('doap_screen_token', data.token);
      localStorage.setItem('doap_screen_id', data.screen._id);
      localStorage.setItem('doap_screen_zone', data.screen.zoneId);
      onRegistered();
    } catch {
      setError('Registration failed. Please check your details.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-black flex items-center justify-center p-6">
      <div className="w-full max-w-lg bg-zinc-900 border border-zinc-800 rounded-2xl p-8 text-white">
        <h1 className="text-2xl font-bold mb-2">Screen Registration</h1>
        <p className="text-zinc-400 mb-6">
          Register this display to start receiving zone-targeted ads
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {[
            ['Screen Name', 'name'],
            ['Business Name', 'businessName'],
            ['City', 'city'],
            ['Building', 'building'],
            ['Floor', 'floor'],
          ].map(([label, key]) => (
            <div key={key}>
              <label className="text-sm text-zinc-400">{label}</label>
              <input
                className="w-full mt-1 bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-white"
                value={form[key as keyof typeof form]}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                required
              />
            </div>
          ))}

          <div>
            <label className="text-sm text-zinc-400">Zone</label>
            <select
              className="w-full mt-1 bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-white"
              value={form.zoneId}
              onChange={(e) => setForm({ ...form, zoneId: e.target.value })}
              required
            >
              <option value="">Select zone</option>
              {zones.map((z) => (
                <option key={z._id} value={z._id}>
                  {z.label}
                </option>
              ))}
            </select>
          </div>

          {error && <p className="text-red-400 text-sm">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-3 rounded-lg"
          >
            {loading ? 'Registering...' : 'Register Screen'}
          </button>
        </form>
      </div>
    </div>
  );
}

function PlayerDisplay() {
  const [items, setItems] = useState<PlaylistItem[]>([]);
  const [index, setIndex] = useState(0);
  const cacheVersionRef = useRef('');
  const itemsRef = useRef(items);
  const videoRef = useRef<HTMLVideoElement>(null);
  itemsRef.current = items;

  const current = items[index];
  const currentRef = useRef(current);
  currentRef.current = current;

  const applyPlaylist = useCallback(
    (nextItems: PlaylistItem[], cacheVersion: string) => {
      const changed = cacheVersion !== cacheVersionRef.current;
      cacheVersionRef.current = cacheVersion;
      setItems(nextItems);
      if (changed) {
        setIndex(0);
      }
    },
    [],
  );

  const loadPlaylist = useCallback(async () => {
    try {
      const { data } = await playerApi.get('/playlist');
      const version = data.cacheVersion ?? '';
      const nextItems = (data.items ?? []) as PlaylistItem[];

      if (nextItems.length) {
        savePlaylistCache(version, nextItems);
        applyPlaylist(nextItems, version);
      }
    } catch {
      const cached = loadPlaylistCache();
      if (cached?.items.length) {
        applyPlaylist(cached.items, cached.cacheVersion);
      }
    }
  }, [applyPlaylist]);

  const sendHeartbeat = useCallback(async () => {
    const item = currentRef.current;
    try {
      await playerApi.post('/screens/heartbeat', {
        currentAd: item?.name ?? '',
        currentCampaignId: item?.campaignId,
        browserVersion: navigator.userAgent.slice(0, 100),
        resolution: `${window.screen.width}x${window.screen.height}`,
      });
    } catch {
      /* ignore */
    }
  }, []);

  const recordPlay = useCallback(async (item: PlaylistItem) => {
    try {
      await playerApi.post('/playlist/play', {
        campaignId: item.campaignId,
        mediaId: item.mediaId,
      });
    } catch {
      /* ignore */
    }
  }, []);

  const nextItem = useCallback(() => {
    setIndex((i) => {
      const len = itemsRef.current.length;
      return len ? (i + 1) % len : 0;
    });
  }, []);

  useEffect(() => {
    const cached = loadPlaylistCache();
    if (cached?.items.length) {
      applyPlaylist(cached.items, cached.cacheVersion);
    }

    loadPlaylist();
    const playlistInterval = setInterval(loadPlaylist, PLAYLIST_POLL_MS);
    const heartbeatInterval = setInterval(sendHeartbeat, HEARTBEAT_INTERVAL_MS);

    return () => {
      clearInterval(playlistInterval);
      clearInterval(heartbeatInterval);
    };
  }, [applyPlaylist, loadPlaylist, sendHeartbeat]);

  useEffect(() => {
    if (!current) return;
    recordPlay(current);

    if (current.type === 'image') {
      const timer = setTimeout(nextItem, (current.duration || 10) * 1000);
      return () => clearTimeout(timer);
    }
  }, [current, nextItem, recordPlay]);

  useEffect(() => {
    if (current?.type !== 'video') return;
    const video = videoRef.current;
    if (!video) return;
    void video.play().catch(() => {});
  }, [current?.mediaId, current?.type]);

  useEffect(() => {
    document.documentElement.requestFullscreen?.().catch(() => {});
  }, []);

  if (!items.length) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center text-zinc-500">
        Waiting for campaigns...
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black overflow-hidden">
      {current?.type === 'video' ? (
        <video
          ref={videoRef}
          key={current.mediaId}
          src={current.url}
          className="w-full h-full object-contain"
          autoPlay
          muted
          playsInline
          onEnded={nextItem}
          onError={nextItem}
        />
      ) : (
        <img
          key={current?.mediaId}
          src={current?.url}
          alt={current?.name}
          className="w-full h-full object-contain"
        />
      )}
    </div>
  );
}

export default function PlayerApp() {
  const [registered, setRegistered] = useState(
    !!localStorage.getItem('doap_screen_token'),
  );

  if (!registered) {
    return <RegistrationForm onRegistered={() => setRegistered(true)} />;
  }

  return <PlayerDisplay />;
}
