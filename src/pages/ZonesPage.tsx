import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, ChevronRight } from 'lucide-react';
import { api } from '../api/client';

interface ZoneNode {
  _id: string;
  name: string;
  level: number;
  children: ZoneNode[];
}

function ZoneTreeItem({
  node,
  onDelete,
}: {
  node: ZoneNode;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="ml-4">
      <div className="flex items-center gap-2 py-2 group">
        {node.children?.length > 0 && (
          <ChevronRight size={14} className="text-[var(--muted)]" />
        )}
        <span className="font-medium">{node.name}</span>
        <span className="text-xs text-[var(--muted)]">L{node.level}</span>
        <button
          className="opacity-0 group-hover:opacity-100 text-red-500 ml-auto"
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
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState('');
  const queryClient = useQueryClient();

  const { data: tree = [] } = useQuery<ZoneNode[]>({
    queryKey: ['zones-tree'],
    queryFn: async () => (await api.get('/zones/tree')).data,
  });

  const { data: flatZones = [] } = useQuery({
    queryKey: ['zones-flat'],
    queryFn: async () => (await api.get('/zones')).data,
  });

  const createMutation = useMutation({
    mutationFn: (body: { name: string; parentId?: string }) =>
      api.post('/zones', body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['zones-tree'] });
      queryClient.invalidateQueries({ queryKey: ['zones-flat'] });
      setName('');
      setParentId('');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/zones/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['zones-tree'] });
      queryClient.invalidateQueries({ queryKey: ['zones-flat'] });
    },
  });

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Zone Management</h1>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card">
          <h2 className="font-semibold mb-4">Create Zone</h2>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate({
                name,
                parentId: parentId || undefined,
              });
            }}
          >
            <input
              className="input"
              placeholder="Zone name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <select
              className="input"
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
            >
              <option value="">No parent (root)</option>
              {flatZones.map((z: { _id: string; name: string }) => (
                <option key={z._id} value={z._id}>
                  {z.name}
                </option>
              ))}
            </select>
            <button className="btn-primary flex items-center gap-2">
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
          </div>
        </div>
      </div>
    </div>
  );
}
