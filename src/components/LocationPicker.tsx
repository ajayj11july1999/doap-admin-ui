import { useCallback, useEffect, useRef, useState } from 'react';
import { MapPin, X } from 'lucide-react';
import { api } from '../api/client';
import SearchInput from './SearchInput';
import type { PlaceLocation, PlacePrediction } from '../lib/placeLocation';
import {
  areaLocationKey,
  displayLocationTitle,
  formatAreaLabel,
} from '../lib/placeLocation';

const AREA_SEARCH_TYPE = 'neighborhood';

interface LocationPickerProps {
  values: PlaceLocation[];
  onChange: (locations: PlaceLocation[]) => void;
}

export default function LocationPicker({ values, onChange }: LocationPickerProps) {
  const [query, setQuery] = useState('');
  const [addressInput, setAddressInput] = useState('');
  const [predictions, setPredictions] = useState<PlacePrediction[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const addLocation = useCallback(
    (next: PlaceLocation) => {
      const key = areaLocationKey(next);
      if (values.some((v) => areaLocationKey(v) === key)) return;
      onChange([...values, next]);
    },
    [onChange, values],
  );

  const searchPlaces = useCallback(async (input: string) => {
    if (input.trim().length < 2) {
      setPredictions([]);
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.get('/places/autocomplete', {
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
      const { data } = await api.get('/places/details', {
        params: { placeId: prediction.placeId, mode: 'area' },
      });
      addLocation(data);
      setQuery('');
      setPredictions([]);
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
      const { data } = await api.get('/places/geocode', {
        params: { address: addressInput.trim(), mode: 'area' },
      });
      addLocation(data);
      setAddressInput('');
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  };

  const removeLocation = (placeId: string) => {
    onChange(values.filter((v) => v.placeId !== placeId));
  };

  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm text-[var(--muted)] mb-2">
          Target areas only — e.g. Vadapalani, Anna Nagar, Chennai
        </p>

        {values.length > 0 && (
          <div className="space-y-2 mb-3">
            {values.map((loc) => (
              <div
                key={loc.placeId}
                className="flex items-start gap-2 p-2 rounded-lg border border-[var(--border)] bg-[var(--bg)]"
              >
                <MapPin size={14} className="text-[var(--primary)] mt-1 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">
                    {displayLocationTitle(loc)}
                  </p>
                  {loc.formattedAddress && (
                    <p className="text-xs text-[var(--muted)]">
                      {loc.formattedAddress}
                    </p>
                  )}
                  {formatAreaLabel(loc) && (
                    <p className="text-xs text-[var(--primary)] mt-0.5">
                      Ads match: {formatAreaLabel(loc)}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  className="text-[var(--muted)] hover:text-red-500"
                  onClick={() => removeLocation(loc.placeId)}
                  aria-label="Remove area"
                >
                  <X size={14} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div>
          <SearchInput
            label="Search area"
            placeholder="Vadapalani, Anna Nagar, Chennai"
            value={query}
            onChange={setQuery}
            onFocus={() => predictions.length && setOpen(true)}
            dropdown={
              open && predictions.length > 0 ? (
                <ul className="search-dropdown max-h-48 overflow-auto rounded-lg border border-[var(--border)]">
                  {predictions.map((p) => (
                    <li key={p.placeId}>
                      <button
                        type="button"
                        className="search-dropdown-item"
                        onClick={() => selectPrediction(p)}
                      >
                        <p className="text-sm font-medium">{p.mainText}</p>
                        {p.secondaryText && (
                          <p className="text-xs text-[var(--muted)] mt-0.5">
                            {p.secondaryText}
                          </p>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : undefined
            }
          />
        </div>

        <div className="mt-3">
          <label className="field-label">Or paste address</label>
          <div className="flex gap-2">
          <input
            className="input flex-1"
            placeholder="Full address — area is detected automatically"
            value={addressInput}
            onChange={(e) => setAddressInput(e.target.value)}
          />
          <button
            type="button"
            className="btn-primary shrink-0 px-4"
            disabled={loading || !addressInput.trim()}
            onClick={resolveAddress}
          >
            Find area
          </button>
          </div>
        </div>

        {loading && (
          <p className="text-xs text-[var(--muted)] mt-1">Looking up location...</p>
        )}
      </div>

      {!values.length && (
        <p className="text-xs text-[var(--muted)]">
          Add at least one area. Malls and shops are not used — only the area name.
        </p>
      )}
    </div>
  );
}
