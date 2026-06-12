import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, ChevronRight, MapPin } from 'lucide-react';
import { api } from '../api/client';
import SearchInput from '../components/SearchInput';
import type { PlaceLocation, PlacePrediction } from '../lib/placeLocation';
import { formatAreaLabel } from '../lib/placeLocation';

interface ZoneNode {
  _id: string;
  name: string;
  level: number;
  location?: PlaceLocation;
  children: ZoneNode[];
}

const AREA_SEARCH_TYPE = 'neighborhood';

function ZoneTreeItem({
  node,
  onDelete,
}: {
  node: ZoneNode;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="ml-4">
      <div className="flex items-start gap-2 py-2 group">
        {node.children?.length > 0 && (
          <ChevronRight size={14} className="text-[var(--muted)] mt-1" />
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium">{node.name}</span>
            <span className="text-xs text-[var(--muted)]">L{node.level}</span>
          </div>
          {node.location?.formattedAddress && (
            <p className="text-xs text-[var(--muted)] mt-0.5 truncate">
              {node.location.formattedAddress}
            </p>
          )}
        </div>
        <button
          className="opacity-0 group-hover:opacity-100 text-red-500 shrink-0"
          onClick={() => onDelete(node._id)}
        >
          <Trash2 size={14} />
        </button>
      </div>
      {node.children?.map((child) => (
        <ZoneTreeItem key={child._id} node={child} onDelete={onDelete} />
      ))}
    </div>
  );
}

export default function ZonesPage() {
  const [parentId, setParentId] = useState('');
  const [query, setQuery] = useState('');
  const [addressInput, setAddressInput] = useState('');
  const [pendingLocation, setPendingLocation] = useState<PlaceLocation | null>(
    null,
  );
  const [predictions, setPredictions] = useState<PlacePrediction[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const queryClient = useQueryClient();

  const { data: tree = [] } = useQuery<ZoneNode[]>({
    queryKey: ['zones-tree'],
    queryFn: async () => (await api.get('/zones/tree')).data,
  });

  const { data: flatZones = [] } = useQuery({
    queryKey: ['zones-flat'],
    queryFn: async () => (await api.get('/zones')).data,
  });

  const resetSearch = () => {
    setQuery('');
    setAddressInput('');
    setPendingLocation(null);
    setPredictions([]);
    setOpen(false);
  };

  const createMutation = useMutation({
    mutationFn: (body: {
      location: PlaceLocation;
      name?: string;
      parentId?: string;
    }) => api.post('/zones', body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['zones-tree'] });
      queryClient.invalidateQueries({ queryKey: ['zones-flat'] });
      setParentId('');
      resetSearch();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/zones/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['zones-tree'] });
      queryClient.invalidateQueries({ queryKey: ['zones-flat'] });
    },
  });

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
      setPendingLocation(data);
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
      setPendingLocation(data);
      setAddressInput('');
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingLocation) return;
    createMutation.mutate({
      location: pendingLocation,
      name: pendingLocation.areaName || pendingLocation.name || undefined,
      parentId: parentId || undefined,
    });
  };

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Zone Management</h1>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card">
          <h2 className="font-semibold mb-4">Add Zone from Google Maps</h2>
          <form className="space-y-4" onSubmit={handleCreate}>
            <div>
              <p className="text-sm text-[var(--muted)] mb-2">
                Search an area — e.g. Vadapalani, Anna Nagar, Chennai
              </p>

              {pendingLocation && (
                <div className="flex items-start gap-2 p-3 mb-3 rounded-lg border border-[var(--border)] bg-[var(--bg)]">
                  <MapPin
                    size={14}
                    className="text-[var(--primary)] mt-1 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">
                      {pendingLocation.areaName || pendingLocation.name}
                    </p>
                    {pendingLocation.formattedAddress && (
                      <p className="text-xs text-[var(--muted)]">
                        {pendingLocation.formattedAddress}
                      </p>
                    )}
                    {formatAreaLabel(pendingLocation) && (
                      <p className="text-xs text-[var(--primary)] mt-0.5">
                        Zone: {formatAreaLabel(pendingLocation)}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    className="text-xs text-[var(--muted)] hover:text-white"
                    onClick={() => setPendingLocation(null)}
                  >
                    Clear
                  </button>
                </div>
              )}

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
                <p className="text-xs text-[var(--muted)] mt-1">
                  Looking up location...
                </p>
              )}
            </div>

            <select
              className="input"
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
            >
              <option value="">No parent (root zone)</option>
              {flatZones.map((z: { _id: string; name: string }) => (
                <option key={z._id} value={z._id}>
                  {z.name}
                </option>
              ))}
            </select>

            <button
              className="btn-primary flex items-center gap-2"
              disabled={!pendingLocation || createMutation.isPending}
            >
              <Plus size={16} /> Add Zone
            </button>
          </form>
        </div>

        <div className="card">
          <h2 className="font-semibold mb-4">Zone Hierarchy</h2>
          <div className="max-h-96 overflow-auto">
            {tree.map((node) => (
              <ZoneTreeItem
                key={node._id}
                node={node}
                onDelete={(id) => deleteMutation.mutate(id)}
              />
            ))}
            {!tree.length && (
              <p className="text-[var(--muted)] text-sm text-center py-6">
                No zones yet. Add one using Google Maps search.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
