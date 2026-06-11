import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { api } from '../api/client';
import { flattenZones } from '../lib/utils';

interface Inventory {
  _id: string;
  name: string;
  description?: string;
}

export default function CampaignsPage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    name: '',
    inventoryIds: [] as string[],
    targetZoneIds: [] as string[],
    priority: 5,
  });

  const { data: campaigns = [] } = useQuery({
    queryKey: ['campaigns'],
    queryFn: async () => (await api.get('/campaigns')).data,
  });

  const { data: inventories = [] } = useQuery<Inventory[]>({
    queryKey: ['media-inventories'],
    queryFn: async () => (await api.get('/media-inventories')).data,
  });

  const { data: grouped } = useQuery({
    queryKey: ['media-grouped'],
    queryFn: async () => (await api.get('/media/grouped')).data,
  });

  const { data: zoneTree = [] } = useQuery({
    queryKey: ['zones-tree'],
    queryFn: async () => (await api.get('/zones/tree')).data,
  });

  const zoneOptions = flattenZones(zoneTree);

  const inventoryCounts = new Map<string, number>();
  grouped?.sections?.forEach(
    (s: { inventory: Inventory; items: unknown[] }) => {
      inventoryCounts.set(s.inventory._id, s.items.length);
    },
  );

  const publishMutation = useMutation({
    mutationFn: (body: typeof form) =>
      api.post('/campaigns', { ...body, status: 'active' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      setForm({ name: '', inventoryIds: [], targetZoneIds: [], priority: 5 });
    },
  });

  const republishMutation = useMutation({
    mutationFn: (id: string) => api.post(`/campaigns/${id}/publish`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['campaigns'] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/campaigns/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['campaigns'] }),
  });

  const handleDeleteCampaign = (id: string, name: string) => {
    if (window.confirm(`Delete campaign "${name}"? This cannot be undone.`)) {
      deleteMutation.mutate(id);
    }
  };

  const toggleInventory = (id: string) => {
    setForm((f) => ({
      ...f,
      inventoryIds: f.inventoryIds.includes(id)
        ? f.inventoryIds.filter((i) => i !== id)
        : [...f.inventoryIds, id],
    }));
  };

  const toggleZone = (id: string) => {
    setForm((f) => ({
      ...f,
      targetZoneIds: f.targetZoneIds.includes(id)
        ? f.targetZoneIds.filter((z) => z !== id)
        : [...f.targetZoneIds, id],
    }));
  };

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Campaign Management</h1>

      <div className="grid xl:grid-cols-2 gap-6">
        <div className="card">
          <h2 className="font-semibold mb-4">Publish Campaign</h2>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              publishMutation.mutate(form);
            }}
          >
            <input
              className="input"
              placeholder="Campaign name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />

            <div>
              <p className="text-sm text-[var(--muted)] mb-2">Select Inventory</p>
              <div className="space-y-2 max-h-40 overflow-auto border border-[var(--border)] rounded-lg p-3">
                {inventories.map((inv) => (
                  <label
                    key={inv._id}
                    className="flex items-center gap-2 text-sm cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={form.inventoryIds.includes(inv._id)}
                      onChange={() => toggleInventory(inv._id)}
                    />
                    <span className="font-medium">{inv.name}</span>
                    <span className="text-[var(--muted)] text-xs">
                      ({inventoryCounts.get(inv._id) ?? 0} media)
                    </span>
                  </label>
                ))}
                {!inventories.length && (
                  <p className="text-xs text-[var(--muted)]">
                    Create inventories in Media Library first
                  </p>
                )}
              </div>
            </div>

            <div>
              <p className="text-sm text-[var(--muted)] mb-2">Select Places (Zones)</p>
              <div className="max-h-40 overflow-auto space-y-1 border border-[var(--border)] rounded-lg p-3">
                {zoneOptions.map((z) => (
                  <label
                    key={z._id}
                    className="flex items-center gap-2 text-sm cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={form.targetZoneIds.includes(z._id)}
                      onChange={() => toggleZone(z._id)}
                    />
                    {z.label}
                  </label>
                ))}
              </div>
            </div>

            <input
              className="input"
              type="number"
              min={1}
              max={10}
              value={form.priority}
              onChange={(e) =>
                setForm({ ...form, priority: Number(e.target.value) })
              }
              placeholder="Priority (1-10)"
            />

            <button
              className="btn-primary w-full"
              disabled={
                publishMutation.isPending ||
                !form.inventoryIds.length ||
                !form.targetZoneIds.length
              }
            >
              {publishMutation.isPending ? 'Publishing...' : 'Publish Campaign'}
            </button>
          </form>
        </div>

        <div className="card">
          <h2 className="font-semibold mb-4">Published Campaigns</h2>
          <div className="space-y-3">
            {campaigns.map(
              (c: {
                _id: string;
                name: string;
                status: string;
                priority: number;
                inventoryIds?: Array<{ name: string }>;
                targetZoneIds?: Array<{ name: string }>;
              }) => (
                <div
                  key={c._id}
                  className="p-3 rounded-lg border border-[var(--border)]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium">{c.name}</p>
                      <p className="text-xs text-[var(--muted)] mt-1">
                        {c.status} · Priority {c.priority}
                      </p>
                      <p className="text-xs text-[var(--muted)] mt-1">
                        Inventory:{' '}
                        {c.inventoryIds?.map((i) => i.name).join(', ') || '-'}
                      </p>
                      <p className="text-xs text-[var(--muted)]">
                        Places:{' '}
                        {c.targetZoneIds?.map((z) => z.name).join(', ') || '-'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {c.status !== 'active' && (
                        <button
                          className="btn-primary text-sm"
                          onClick={() => republishMutation.mutate(c._id)}
                        >
                          Publish
                        </button>
                      )}
                      <button
                        type="button"
                        className="p-2 rounded-lg text-red-500 hover:bg-red-500/10 transition-colors"
                        title="Delete campaign"
                        disabled={deleteMutation.isPending}
                        onClick={() => handleDeleteCampaign(c._id, c.name)}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              ),
            )}
            {!campaigns.length && (
              <p className="text-[var(--muted)] text-center py-4">
                No campaigns published yet
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
