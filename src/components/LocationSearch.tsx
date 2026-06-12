import { useCallback, useEffect, useRef, useState } from 'react';
import { MapPin, X } from 'lucide-react';
import { playerApi } from '../api/client';
import type { PlaceLocation, PlacePrediction } from '../lib/placeLocation';
import { formatAreaLabel } from '../lib/placeLocation';

const AREA_SEARCH_TYPE = 'neighborhood';

interface LocationSearchProps {
  value: PlaceLocation | null;
  onChange: (location: PlaceLocation | null) => void;
}

export default function LocationSearch({ value, onChange }: LocationSearchProps) {
  const [query, setQuery] = useState('');
  const [addressInput, setAddressInput] = useState('');
  const [predictions, setPredictions] = useState<PlacePrediction[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [gpsError, setGpsError] = useState('');
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const applyLocation = useCallback(
    (loc: PlaceLocation) => {
      onChange(loc);
      setQuery('');
      setAddressInput('');
      setPredictions([]);
      setGpsError('');
    },
    [onChange],
  );

  const searchPlaces = useCallback(async (input: string) => {
    if (input.trim().length < 2) {
      setPredictions([]);
      return;
    }
    setLoading(true);
    try {
      const { data } = await playerApi.get('/places/autocomplete', {
        params: { input, type: AREA_SEARCH_TYPE },
      });
      setPredictions(data.predictions ?? []);
      setOpen(true);
    } catch {
      setPredictions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      searchPlaces(query);
    }, 350);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, searchPlaces]);

  const selectPrediction = async (prediction: PlacePrediction) => {
    setLoading(true);
    setOpen(false);
    try {
      const { data } = await playerApi.get('/places/details', {
        params: { placeId: prediction.placeId, mode: 'venue' },
      });
      applyLocation(data);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  };

  const resolveAddress = async () => {
    if (!addressInput.trim()) return;
    setLoading(true);
    try {
      const { data } = await playerApi.get('/places/geocode', {
        params: { address: addressInput.trim(), mode: 'venue' },
      });
      applyLocation(data);
    } catch {
      setGpsError('Could not find that address.');
    } finally {
      setLoading(false);
    }
  };

  const useMyLocation = () => {
    setGpsError('');
    if (!navigator.geolocation) {
      setGpsError('Geolocation not supported.');
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { data } = await playerApi.get('/places/reverse', {
            params: {
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              mode: 'venue',
            },
          });
          applyLocation(data);
        } catch {
          setGpsError('Could not resolve location.');
        } finally {
          setLoading(false);
        }
      },
      () => {
        setGpsError('Location permission denied.');
        setLoading(false);
      },
    );
  };

  return (
    <div className="space-y-3">
      <div>
        <label className="block text-sm text-zinc-400 mb-1.5">
          Search by name or address
        </label>
        <div className="relative">
          <input
            className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-white"
            placeholder="Your business name or street address"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => predictions.length && setOpen(true)}
          />
          {open && predictions.length > 0 && (
            <ul className="search-dropdown max-h-56 overflow-auto rounded-lg border border-zinc-700 bg-zinc-900">
              {predictions.map((p) => (
                <li key={p.placeId}>
                  <button
                    type="button"
                    className="w-full text-left px-3 py-2 hover:bg-zinc-800"
                    onClick={() => selectPrediction(p)}
                  >
                    <p className="text-sm">{p.mainText}</p>
                    {p.secondaryText && (
                      <p className="text-xs text-zinc-500">{p.secondaryText}</p>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div>
        <label className="block text-sm text-zinc-400 mb-1.5">Or type address</label>
        <div className="flex gap-2">
          <input
            className="flex-1 bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-white"
            placeholder="Street, area, city"
            value={addressInput}
            onChange={(e) => setAddressInput(e.target.value)}
          />
          <button
            type="button"
            className="px-3 py-2 rounded-lg bg-zinc-700 text-white text-sm shrink-0"
            disabled={loading || !addressInput.trim()}
            onClick={resolveAddress}
          >
            Find
          </button>
        </div>
      </div>

      <button
        type="button"
        className="w-full py-2 rounded-lg border border-indigo-700 text-indigo-300 text-sm"
        disabled={loading}
        onClick={useMyLocation}
      >
        Use my current location
      </button>

      {loading && <p className="text-xs text-zinc-500">Looking up...</p>}
      {gpsError && <p className="text-xs text-red-400">{gpsError}</p>}

      {value && (
        <div className="flex items-start gap-2 rounded-lg border border-zinc-700 bg-zinc-800/50 p-3">
          <MapPin size={16} className="text-indigo-400 mt-0.5 shrink-0" />
          <div className="flex-1 min-w-0">
            {value.venueName && (
              <p className="text-sm font-medium">{value.venueName}</p>
            )}
            {!value.venueName && (
              <p className="text-sm font-medium">{value.name}</p>
            )}
            <p className="text-xs text-zinc-400">{value.formattedAddress}</p>
            {formatAreaLabel(value) && (
              <p className="text-xs text-indigo-300 mt-0.5">
                Area: {formatAreaLabel(value)}
              </p>
            )}
          </div>
          <button type="button" onClick={() => onChange(null)}>
            <X size={16} className="text-zinc-500" />
          </button>
        </div>
      )}
    </div>
  );
}
