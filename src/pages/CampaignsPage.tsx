import { useRef, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Film, ImageIcon, Pencil, Trash2, Upload } from 'lucide-react';
import { api } from '../api/client';
import { flattenZones } from '../lib/utils';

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

interface CampaignMedia {
  _id: string;
  name: string;
  type: string;
  url: string;
  duration?: number;
}

interface CampaignForm {
  name: string;
  mediaIds: string[];
  targetZoneIds: string[];
  targetPincodeIds: string[];
  priority: number;
}

interface CampaignListItem {
  _id: string;
  name: string;
  status: string;
  priority: number;
  mediaIds?: Array<CampaignMedia | string>;
  targetZoneIds?: Array<{ _id: string; name: string } | string>;
  targetPincodeIds?: Array<
    | { _id: string; name: string; startPincode: string; endPincode: string }
    | string
  >;
}

const emptyForm = (): CampaignForm => ({
  name: '',
  mediaIds: [],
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

function resolveMedia(item: CampaignMedia | string): CampaignMedia | null {
  if (typeof item === 'string') return null;
  return item;
}

export default function CampaignsPage() {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CampaignForm>(emptyForm());
  const [mediaItems, setMediaItems] = useState<CampaignMedia[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const { data: campaigns = [] } = useQuery({
    queryKey: ['campaigns'],
    queryFn: async () => (await api.get('/campaigns')).data as CampaignListItem[],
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

  const resetForm = () => {
    setEditingId(null);
    setForm(emptyForm());
    setMediaItems([]);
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
    const resolvedMedia = (campaign.mediaIds ?? [])
      .map(resolveMedia)
      .filter((m): m is CampaignMedia => m !== null);

    setEditingId(campaign._id);
    setForm({
      name: campaign.name,
      mediaIds: resolvedMedia.map((m) => m._id),
      targetZoneIds: (campaign.targetZoneIds ?? []).map(resolveId),
      targetPincodeIds: (campaign.targetPincodeIds ?? []).map(resolveId),
      priority: campaign.priority,
    });
    setMediaItems(resolvedMedia);
    window.scrollTo({ top: 0, behavior: 'smooth' });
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

  const uploadMediaFile = async (file: File) => {
    setUploading(true);
    setUploadError(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('name', file.name.replace(/\.[^.]+$/, ''));

      const response = editingId
        ? await api.post(`/campaigns/${editingId}/media/upload`, formData)
        : await api.post('/media/upload', formData);

      const media = response.data as CampaignMedia;
      setMediaItems((items) => [...items, media]);
      setForm((f) => ({
        ...f,
        mediaIds: f.mediaIds.includes(media._id)
          ? f.mediaIds
          : [...f.mediaIds, media._id],
      }));
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string | string[] } } })
          ?.response?.data?.message ?? 'Upload failed';
      setUploadError(Array.isArray(message) ? message.join(', ') : message);
    } finally {
      setUploading(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    for (const file of files) {
      await uploadMediaFile(file);
    }
    e.target.value = '';
  };

  const removeMedia = async (mediaId: string) => {
    if (
      !window.confirm('Remove this media from the campaign? The file will be deleted.')
    ) {
      return;
    }

    if (editingId) {
      await api.delete(`/campaigns/${editingId}/media/${mediaId}`);
    } else {
      await api.delete(`/media/${mediaId}`);
    }

    setMediaItems((items) => items.filter((m) => m._id !== mediaId));
    setForm((f) => ({
      ...f,
      mediaIds: f.mediaIds.filter((id) => id !== mediaId),
    }));
  };

  const isSubmitting = publishMutation.isPending || updateMutation.isPending;
  const canSubmit =
    form.mediaIds.length > 0 &&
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
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm text-[var(--muted)]">Campaign Media</p>
                <button
                  type="button"
                  className="btn-secondary text-sm flex items-center gap-1"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={14} />
                  {uploading ? 'Uploading...' : 'Upload'}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  accept="video/mp4,image/jpeg,image/png,image/jpg"
                  multiple
                  onChange={handleFileChange}
                />
              </div>
              {mediaItems.length ? (
                <div className="grid grid-cols-2 gap-3 max-h-56 overflow-auto border border-[var(--border)] rounded-lg p-3">
                  {mediaItems.map((item) => (
                    <div
                      key={item._id}
                      className="relative rounded-lg overflow-hidden border border-[var(--border)] bg-black"
                    >
                      <div className="aspect-video flex items-center justify-center">
                        {item.type === 'video' ? (
                          <video
                            src={item.url}
                            className="w-full h-full object-contain"
                            muted
                          />
                        ) : (
                          <img
                            src={item.url}
                            alt={item.name}
                            className="w-full h-full object-contain"
                          />
                        )}
                      </div>
                      <div className="absolute top-1 left-1 p-1 rounded bg-black/60 text-white">
                        {item.type === 'video' ? (
                          <Film size={12} />
                        ) : (
                          <ImageIcon size={12} />
                        )}
                      </div>
                      <button
                        type="button"
                        className="absolute top-1 right-1 p-1 rounded bg-black/70 text-red-400 hover:bg-red-600 hover:text-white"
                        onClick={() => removeMedia(item._id)}
                        title="Remove media"
                      >
                        <Trash2 size={12} />
                      </button>
                      <p className="text-xs p-2 truncate">{item.name}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="border border-dashed border-[var(--border)] rounded-lg p-6 text-center">
                  <p className="text-xs text-[var(--muted)]">
                    Upload videos or images for this campaign
                  </p>
                </div>
              )}
              {uploadError && (
                <p className="text-xs text-red-500 mt-2">{uploadError}</p>
              )}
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
                Select at least one zone or pincode range. Players receive campaign
                media when their screen pincode matches a selected range.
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
                      Media:{' '}
                      {c.mediaIds?.length
                        ? `${c.mediaIds.length} file(s)`
                        : '-'}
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
