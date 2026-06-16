import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Pencil, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import { flattenZones } from '../lib/utils';

interface Inventory {
  _id: string;
  name: string;
  description?: string;
}

interface ZoneOption {
  _id: string;
  label: string;
}

interface PincodeRange {
  _id: string;
  name: string;
  startPincode: string;
  endPincode: string;
}

interface CampaignForm {
  name: string;
  inventoryIds: string[];
  targetZoneIds: string[];
  targetPincodeIds: string[];
  priority: number;
}

interface CampaignListItem {
  _id: string;
  name: string;
  status: string;
  priority: number;
  inventoryIds?: Array<{ _id: string; name: string } | string>;
  targetZoneIds?: Array<{ _id: string; name: string } | string>;
  targetPincodeIds?: Array<
    | { _id: string; name: string; startPincode: string; endPincode: string }
    | string
  >;
}

const emptyForm = (): CampaignForm => ({
  name: '',
  inventoryIds: [],
  targetZoneIds: [],
  targetPincodeIds: [],
  priority: 5,
});

function resolveId(item: { _id: string; name: string } | string): string {
  return typeof item === 'string' ? item : item._id;
}

function formatPincodeLabel(
  range: { name: string; startPincode: string; endPincode: string } | string,
): string {
  if (typeof range === 'string') return range;
  const span =
    range.startPincode === range.endPincode
      ? range.startPincode
      : `${range.startPincode}–${range.endPincode}`;
  return `${range.name} (${span})`;
}

export default function CampaignsPage() {
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CampaignForm>(emptyForm());

  const { data: campaigns = [] } = useQuery({
    queryKey: ['campaigns'],
    queryFn: async () => (await api.get('/campaigns')).data as CampaignListItem[],
  });

  const { data: inventories = [] } = useQuery<Inventory[]>({
    queryKey: ['media-inventories'],
    queryFn: async () => (await api.get('/media-inventories')).data,
  });

  const { data: zoneTree = [] } = useQuery({
    queryKey: ['zones-tree'],
    queryFn: async () => (await api.get('/zones/tree')).data,
  });

  const { data: pincodeRanges = [] } = useQuery<PincodeRange[]>({
    queryKey: ['pincodes'],
    queryFn: async () => (await api.get('/pincodes')).data,
  });

  const zoneOptions: ZoneOption[] = flattenZones(zoneTree);

  const { data: grouped } = useQuery({
    queryKey: ['media-grouped'],
    queryFn: async () => (await api.get('/media/grouped')).data,
  });

  const inventoryCounts = new Map<string, number>();
  grouped?.sections?.forEach(
    (s: { inventory: Inventory; items: unknown[] }) => {
      inventoryCounts.set(s.inventory._id, s.items.length);
    },
  );

  const resetForm = () => {
    setEditingId(null);
    setForm(emptyForm());
  };

  const publishMutation = useMutation({
    mutationFn: (body: CampaignForm) =>
      api.post('/campaigns', { ...body, status: 'active' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      resetForm();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: CampaignForm }) =>
      api.put(`/campaigns/${id}`, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      resetForm();
    },
  });

  const republishMutation = useMutation({
    mutationFn: (id: string) => api.post(`/campaigns/${id}/publish`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['campaigns'] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/campaigns/${id}`),
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      if (editingId === id) resetForm();
    },
  });

  const handleDeleteCampaign = (id: string, name: string) => {
    if (window.confirm(`Delete campaign "${name}"? This cannot be undone.`)) {
      deleteMutation.mutate(id);
    }
  };

  const openEdit = (campaign: CampaignListItem) => {
    setEditingId(campaign._id);
    setForm({
      name: campaign.name,
      inventoryIds: (campaign.inventoryIds ?? []).map(resolveId),
      targetZoneIds: (campaign.targetZoneIds ?? []).map(resolveId),
      targetPincodeIds: (campaign.targetPincodeIds ?? []).map(resolveId),
      priority: campaign.priority,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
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

  const togglePincode = (id: string) => {
    setForm((f) => ({
      ...f,
      targetPincodeIds: f.targetPincodeIds.includes(id)
        ? f.targetPincodeIds.filter((p) => p !== id)
        : [...f.targetPincodeIds, id],
    }));
  };

  const isSubmitting = publishMutation.isPending || updateMutation.isPending;
  const canSubmit =
    form.inventoryIds.length > 0 &&
    (form.targetZoneIds.length > 0 || form.targetPincodeIds.length > 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingId) {
      updateMutation.mutate({ id: editingId, body: form });
    } else {
      publishMutation.mutate(form);
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Campaign Management</h1>

      <div className="grid xl:grid-cols-2 gap-6">
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold">
              {editingId ? 'Edit Campaign' : 'Publish Campaign'}
            </h2>
            {editingId && (
              <button
                type="button"
                className="text-sm text-[var(--muted)] hover:text-white"
                onClick={resetForm}
              >
                Cancel
              </button>
            )}
          </div>

          <form className="space-y-4" onSubmit={handleSubmit}>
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
              <p className="text-sm text-[var(--muted)] mb-2">Select Zones</p>
              <div className="space-y-2 max-h-40 overflow-auto border border-[var(--border)] rounded-lg p-3">
                {zoneOptions.map((zone) => (
                  <label
                    key={zone._id}
                    className="flex items-center gap-2 text-sm cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={form.targetZoneIds.includes(zone._id)}
                      onChange={() => toggleZone(zone._id)}
                    />
                    <span>{zone.label}</span>
                  </label>
                ))}
                {!zoneOptions.length && (
                  <p className="text-xs text-[var(--muted)]">
                    Add zones in Zone Management first (via Google Maps search)
                  </p>
                )}
              </div>
            </div>

            <div>
              <p className="text-sm text-[var(--muted)] mb-2">
                Select Pincode Ranges
              </p>
              <div className="space-y-2 max-h-40 overflow-auto border border-[var(--border)] rounded-lg p-3">
                {pincodeRanges.map((range) => (
                  <label
                    key={range._id}
                    className="flex items-center gap-2 text-sm cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={form.targetPincodeIds.includes(range._id)}
                      onChange={() => togglePincode(range._id)}
                    />
                    <span>{formatPincodeLabel(range)}</span>
                  </label>
                ))}
                {!pincodeRanges.length && (
                  <p className="text-xs text-[var(--muted)]">
                    Add pincode ranges in Pincode Management first (e.g. 629001 to
                    629050)
                  </p>
                )}
              </div>
              <p className="text-xs text-[var(--muted)] mt-2">
                Select at least one zone or pincode range. Players receive
                inventory when their screen pincode matches a selected range.
              </p>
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
              disabled={isSubmitting || !canSubmit}
            >
              {isSubmitting
                ? 'Saving...'
                : editingId
                  ? 'Save Changes'
                  : 'Publish Campaign'}
            </button>
          </form>
        </div>

        <div className="card">
          <h2 className="font-semibold mb-4">Campaigns</h2>
          <div className="space-y-3">
            {campaigns.map((c) => (
              <div
                key={c._id}
                className={`p-3 rounded-lg border ${
                  editingId === c._id
                    ? 'border-[var(--primary)] bg-[var(--primary)]/5'
                    : 'border-[var(--border)]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">{c.name}</p>
                    <p className="text-xs text-[var(--muted)] mt-1">
                      {c.status} · Priority {c.priority}
                    </p>
                    <p className="text-xs text-[var(--muted)] mt-1">
                      Inventory:{' '}
                      {c.inventoryIds
                        ?.map((i) => (typeof i === 'string' ? i : i.name))
                        .join(', ') || '-'}
                    </p>
                    <p className="text-xs text-[var(--muted)]">
                      Zones:{' '}
                      {c.targetZoneIds
                        ?.map((z) => (typeof z === 'string' ? z : z.name))
                        .join(' · ') || '-'}
                    </p>
                    <p className="text-xs text-[var(--muted)]">
                      Pincodes:{' '}
                      {c.targetPincodeIds
                        ?.map((p) => formatPincodeLabel(p))
                        .join(' · ') || '-'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      className="p-2 rounded-lg text-[var(--primary)] hover:bg-[var(--primary)]/10 transition-colors"
                      title="Edit campaign"
                      onClick={() => openEdit(c)}
                    >
                      <Pencil size={16} />
                    </button>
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
            ))}
            {!campaigns.length && (
              <p className="text-[var(--muted)] text-center py-4">
                No campaigns yet
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
