import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Upload,
  Search,
  Trash2,
  Film,
  ImageIcon,
  FolderPlus,
  Pencil,
  X,
  FolderOpen,
} from 'lucide-react';
import { api } from '../api/client';

interface MediaInventory {
  _id: string;
  name: string;
  description?: string;
}

interface MediaItem {
  _id: string;
  name: string;
  type: string;
  url: string;
  duration?: number;
  inventoryId?: MediaInventory | string | null;
  categoryId?: MediaInventory | string | null;
}

interface MediaSection {
  inventory: MediaInventory;
  category?: MediaInventory;
  items: MediaItem[];
}

function MediaCard({
  item,
  onEdit,
  onDelete,
}: {
  item: MediaItem;
  onEdit: (item: MediaItem) => void;
  onDelete: (id: string, name: string) => void;
}) {
  return (
    <div className="card p-0 overflow-hidden">
      <div className="aspect-video bg-black flex items-center justify-center relative group">
        {item.type === 'video' ? (
          <video
            src={item.url}
            className="w-full h-full object-contain"
            muted
            onMouseEnter={(e) => e.currentTarget.play()}
            onMouseLeave={(e) => {
              e.currentTarget.pause();
              e.currentTarget.currentTime = 0;
            }}
          />
        ) : (
          <img src={item.url} alt={item.name} className="w-full h-full object-contain" />
        )}
        <div className="absolute top-2 left-2 p-1 rounded bg-black/60 text-white">
          {item.type === 'video' ? <Film size={14} /> : <ImageIcon size={14} />}
        </div>
        <div className="absolute top-2 right-2 flex gap-1">
          <button
            type="button"
            className="p-1.5 rounded bg-black/70 text-white hover:bg-[var(--primary)]"
            onClick={() => onEdit(item)}
            title="Edit"
          >
            <Pencil size={14} />
          </button>
          <button
            type="button"
            className="p-1.5 rounded bg-black/70 text-red-400 hover:bg-red-600 hover:text-white"
            onClick={() => onDelete(item._id, item.name)}
            title="Delete"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>
      <div className="p-3">
        <p className="text-sm font-medium truncate">{item.name}</p>
        <span className="text-xs text-[var(--muted)] capitalize">{item.type}</span>
      </div>
    </div>
  );
}

function resolveInventoryId(item: MediaItem): string {
  const ref = item.inventoryId ?? item.categoryId;
  if (!ref) return '';
  if (typeof ref === 'object' && ref !== null && '_id' in ref) return ref._id;
  return String(ref);
}

export default function MediaPage() {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [inventoryFilter, setInventoryFilter] = useState('');
  const [showUpload, setShowUpload] = useState(false);
  const [showInventoryForm, setShowInventoryForm] = useState(false);
  const [editingInventory, setEditingInventory] = useState<MediaInventory | null>(null);
  const [editingMedia, setEditingMedia] = useState<MediaItem | null>(null);
  const [uploadForm, setUploadForm] = useState({
    name: '',
    inventoryId: '',
    file: null as File | null,
  });
  const [inventoryForm, setInventoryForm] = useState({ name: '', description: '' });
  const [editForm, setEditForm] = useState({ name: '', inventoryId: '', duration: 10 });
  const queryClient = useQueryClient();

  const listParams = {
    ...(inventoryFilter ? { inventoryId: inventoryFilter } : {}),
    ...(typeFilter ? { type: typeFilter } : {}),
    ...(search ? { search } : {}),
  };

  const { data: inventories = [] } = useQuery<MediaInventory[]>({
    queryKey: ['media-inventories'],
    queryFn: async () => (await api.get('/media-inventories')).data,
  });

  const { data: filteredMedia = [], isLoading: loadingFiltered } = useQuery<MediaItem[]>({
    queryKey: ['media', inventoryFilter, typeFilter, search],
    queryFn: async () => (await api.get('/media', { params: listParams })).data,
    enabled: !!inventoryFilter,
  });

  const { data: grouped, isLoading: loadingGrouped } = useQuery<{
    sections: MediaSection[];
    uncategorized: MediaItem[];
  }>({
    queryKey: ['media-grouped', typeFilter, search],
    queryFn: async () =>
      (
        await api.get('/media/grouped', {
          params: {
            ...(typeFilter ? { type: typeFilter } : {}),
            ...(search ? { search } : {}),
          },
        })
      ).data,
    enabled: !inventoryFilter,
  });

  const isLoading = inventoryFilter ? loadingFiltered : loadingGrouped;

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['media-grouped'] });
    queryClient.invalidateQueries({ queryKey: ['media'] });
    queryClient.invalidateQueries({ queryKey: ['media-inventories'] });
  };

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!uploadForm.file) throw new Error('No file');
      const formData = new FormData();
      formData.append('file', uploadForm.file);
      formData.append('name', uploadForm.name || uploadForm.file.name);
      if (uploadForm.inventoryId) formData.append('inventoryId', uploadForm.inventoryId);
      return api.post('/media/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    },
    onSuccess: () => {
      invalidate();
      setShowUpload(false);
      setUploadForm({ name: '', inventoryId: '', file: null });
    },
  });

  const updateMediaMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: typeof editForm }) =>
      api.put(`/media/${id}`, body),
    onSuccess: () => {
      invalidate();
      setEditingMedia(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/media/${id}`),
    onSuccess: invalidate,
  });

  const saveInventoryMutation = useMutation({
    mutationFn: async () => {
      if (editingInventory) {
        return api.put(`/media-inventories/${editingInventory._id}`, inventoryForm);
      }
      return api.post('/media-inventories', inventoryForm);
    },
    onSuccess: () => {
      invalidate();
      setShowInventoryForm(false);
      setEditingInventory(null);
      setInventoryForm({ name: '', description: '' });
    },
  });

  const deleteInventoryMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/media-inventories/${id}`),
    onSuccess: invalidate,
  });

  const openEditMedia = (item: MediaItem) => {
    setEditingMedia(item);
    setEditForm({
      name: item.name,
      inventoryId: resolveInventoryId(item),
      duration: item.duration ?? 10,
    });
  };

  const openEditInventory = (inv: MediaInventory) => {
    setEditingInventory(inv);
    setInventoryForm({ name: inv.name, description: inv.description ?? '' });
    setShowInventoryForm(true);
  };

  const handleDeleteMedia = (id: string, name: string) => {
    if (window.confirm(`Delete "${name}"? This cannot be undone.`)) {
      deleteMutation.mutate(id);
    }
  };

  const renderGrid = (items: MediaItem[]) => (
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
      {items.map((m) => (
        <MediaCard
          key={m._id}
          item={m}
          onEdit={openEditMedia}
          onDelete={handleDeleteMedia}
        />
      ))}
    </div>
  );

  const sections = grouped?.sections ?? [];
  const uncategorized = grouped?.uncategorized ?? [];
  const activeInventory = inventories.find((i) => i._id === inventoryFilter);

  const inventoryCounts = new Map<string, number>();
  sections.forEach((s) => {
    const id = (s.inventory ?? s.category)?._id;
    if (id) inventoryCounts.set(id, s.items.length);
  });

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="text-2xl font-bold">Media Library</h1>
        <div className="flex gap-2">
          <button
            type="button"
            className="btn-secondary flex items-center gap-2"
            onClick={() => {
              setEditingInventory(null);
              setInventoryForm({ name: '', description: '' });
              setShowInventoryForm(true);
            }}
          >
            <FolderPlus size={16} /> New Inventory
          </button>
          <button
            type="button"
            className="btn-primary flex items-center gap-2"
            onClick={() => setShowUpload(true)}
          >
            <Upload size={16} /> Upload Media
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-4 gap-6">
        <aside className="card lg:col-span-1 h-fit">
          <h2 className="font-semibold mb-3 flex items-center gap-2">
            <FolderOpen size={18} /> Inventory
          </h2>
          <div className="space-y-1">
            <button
              type="button"
              className={`w-full text-left px-3 py-2 rounded-lg text-sm ${
                !inventoryFilter
                  ? 'bg-indigo-500/10 text-[var(--primary)]'
                  : 'hover:bg-[var(--border)]'
              }`}
              onClick={() => setInventoryFilter('')}
            >
              All Media
            </button>
            {inventories.map((inv) => (
              <div key={inv._id} className="flex items-center group">
                <button
                  type="button"
                  className={`flex-1 text-left px-3 py-2 rounded-lg text-sm ${
                    inventoryFilter === inv._id
                      ? 'bg-indigo-500/10 text-[var(--primary)]'
                      : 'hover:bg-[var(--border)]'
                  }`}
                  onClick={() => setInventoryFilter(inv._id)}
                >
                  {inv.name}
                  <span className="text-[var(--muted)] ml-1">
                    ({inventoryCounts.get(inv._id) ?? 0})
                  </span>
                </button>
                <button
                  type="button"
                  className="p-1 opacity-0 group-hover:opacity-100 text-[var(--muted)]"
                  onClick={() => openEditInventory(inv)}
                >
                  <Pencil size={12} />
                </button>
              </div>
            ))}
          </div>
        </aside>

        <div className="lg:col-span-3">
          <div className="flex flex-wrap gap-3 mb-6">
            <div className="relative flex-1 min-w-[200px]">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]"
              />
              <input
                className="input pl-9"
                placeholder="Search media..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              className="input w-auto"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="">All types</option>
              <option value="video">Videos</option>
              <option value="image">Images</option>
            </select>
          </div>

          {isLoading ? (
            <p className="text-[var(--muted)]">Loading...</p>
          ) : inventoryFilter ? (
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-lg">
                  {activeInventory?.name ?? 'Inventory'}
                </h3>
                <span className="text-xs text-[var(--muted)]">
                  {filteredMedia.length} file(s)
                </span>
              </div>
              {activeInventory?.description && (
                <p className="text-sm text-[var(--muted)] mb-4">
                  {activeInventory.description}
                </p>
              )}
              {filteredMedia.length ? (
                renderGrid(filteredMedia)
              ) : (
                <p className="text-center text-[var(--muted)] py-12">
                  No media in this inventory yet
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-8">
              {sections.map((section) => {
                const inv = section.inventory ?? section.category;
                return (
                  section.items.length > 0 &&
                  inv && (
                    <section key={inv._id}>
                      <div className="flex items-center justify-between mb-3">
                        <h3 className="font-semibold text-lg">{inv.name}</h3>
                        <span className="text-xs text-[var(--muted)]">
                          {section.items.length} file(s)
                        </span>
                      </div>
                      {inv.description && (
                        <p className="text-sm text-[var(--muted)] mb-3">{inv.description}</p>
                      )}
                      {renderGrid(section.items)}
                    </section>
                  )
                );
              })}

              {uncategorized.length > 0 && (
                <section>
                  <h3 className="font-semibold text-lg mb-3">No Inventory</h3>
                  {renderGrid(uncategorized)}
                </section>
              )}

              {!sections.some((s) => s.items.length) && !uncategorized.length && (
                <p className="text-center text-[var(--muted)] py-12">
                  Upload media and assign it to an inventory to get started
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {showUpload && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="card w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-lg">Upload Media</h2>
              <button type="button" onClick={() => setShowUpload(false)}>
                <X size={18} />
              </button>
            </div>
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                uploadMutation.mutate();
              }}
            >
              <div>
                <label className="text-sm text-[var(--muted)]">Display Name</label>
                <input
                  className="input mt-1"
                  placeholder="e.g. Summer Sale Banner"
                  value={uploadForm.name}
                  onChange={(e) => setUploadForm({ ...uploadForm, name: e.target.value })}
                />
              </div>
              <div>
                <label className="text-sm text-[var(--muted)]">Inventory</label>
                <select
                  className="input mt-1"
                  value={uploadForm.inventoryId}
                  onChange={(e) =>
                    setUploadForm({ ...uploadForm, inventoryId: e.target.value })
                  }
                >
                  <option value="">No inventory</option>
                  {inventories.map((inv) => (
                    <option key={inv._id} value={inv._id}>
                      {inv.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-sm text-[var(--muted)]">File (MP4, JPG, PNG)</label>
                <input
                  className="input mt-1"
                  type="file"
                  accept="video/mp4,image/jpeg,image/png,image/jpg"
                  required
                  onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;
                    setUploadForm((f) => ({
                      ...f,
                      file,
                      name: f.name || file?.name.replace(/\.[^.]+$/, '') || '',
                      inventoryId: f.inventoryId || inventoryFilter || f.inventoryId,
                    }));
                  }}
                />
              </div>
              <button
                type="submit"
                className="btn-primary w-full"
                disabled={!uploadForm.file || uploadMutation.isPending}
              >
                {uploadMutation.isPending ? 'Uploading...' : 'Upload'}
              </button>
            </form>
          </div>
        </div>
      )}

      {showInventoryForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="card w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-lg">
                {editingInventory ? 'Edit Inventory' : 'New Inventory'}
              </h2>
              <button type="button" onClick={() => setShowInventoryForm(false)}>
                <X size={18} />
              </button>
            </div>
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                saveInventoryMutation.mutate();
              }}
            >
              <div>
                <label className="text-sm text-[var(--muted)]">Inventory Name</label>
                <input
                  className="input mt-1"
                  placeholder="e.g. Promotions"
                  value={inventoryForm.name}
                  onChange={(e) =>
                    setInventoryForm({ ...inventoryForm, name: e.target.value })
                  }
                  required
                />
              </div>
              <div>
                <label className="text-sm text-[var(--muted)]">Description</label>
                <input
                  className="input mt-1"
                  placeholder="Optional description"
                  value={inventoryForm.description}
                  onChange={(e) =>
                    setInventoryForm({ ...inventoryForm, description: e.target.value })
                  }
                />
              </div>
              <div className="flex gap-2">
                <button type="submit" className="btn-primary flex-1">
                  Save
                </button>
                {editingInventory && (
                  <button
                    type="button"
                    className="btn-secondary text-red-500"
                    onClick={() => deleteInventoryMutation.mutate(editingInventory._id)}
                  >
                    Delete
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {editingMedia && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="card w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-lg">Edit Media</h2>
              <button type="button" onClick={() => setEditingMedia(null)}>
                <X size={18} />
              </button>
            </div>
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                updateMediaMutation.mutate({
                  id: editingMedia._id,
                  body: editForm,
                });
              }}
            >
              <div>
                <label className="text-sm text-[var(--muted)]">Display Name</label>
                <input
                  className="input mt-1"
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="text-sm text-[var(--muted)]">Inventory</label>
                <select
                  className="input mt-1"
                  value={editForm.inventoryId}
                  onChange={(e) =>
                    setEditForm({ ...editForm, inventoryId: e.target.value })
                  }
                >
                  <option value="">No inventory</option>
                  {inventories.map((inv) => (
                    <option key={inv._id} value={inv._id}>
                      {inv.name}
                    </option>
                  ))}
                </select>
              </div>
              {editingMedia.type === 'image' && (
                <div>
                  <label className="text-sm text-[var(--muted)]">
                    Display Duration (seconds)
                  </label>
                  <input
                    className="input mt-1"
                    type="number"
                    min={1}
                    value={editForm.duration}
                    onChange={(e) =>
                      setEditForm({ ...editForm, duration: Number(e.target.value) })
                    }
                  />
                </div>
              )}
              <button type="submit" className="btn-primary w-full">
                Save Changes
              </button>
              <button
                type="button"
                className="btn-secondary w-full text-red-500 mt-2"
                onClick={() => {
                  if (
                    window.confirm(
                      `Delete "${editingMedia.name}"? This cannot be undone.`,
                    )
                  ) {
                    deleteMutation.mutate(editingMedia._id, {
                      onSuccess: () => setEditingMedia(null),
                    });
                  }
                }}
              >
                Delete Media
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
