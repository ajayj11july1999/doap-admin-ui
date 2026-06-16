import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Hash } from 'lucide-react';
import { api } from '../api/client';

interface PincodeRange {
  _id: string;
  name: string;
  startPincode: string;
  endPincode: string;
}

interface PincodeForm {
  name: string;
  startPincode: string;
  endPincode: string;
}

const emptyForm = (): PincodeForm => ({
  name: '',
  startPincode: '',
  endPincode: '',
});

function formatRangeLabel(range: PincodeRange): string {
  if (range.startPincode === range.endPincode) {
    return range.startPincode;
  }
  return `${range.startPincode} – ${range.endPincode}`;
}

export default function PincodesPage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<PincodeForm>(emptyForm());
  const [testPincode, setTestPincode] = useState('');
  const [matchResult, setMatchResult] = useState<{
    matched: boolean;
    pincode: string;
    ranges: PincodeRange[];
  } | null>(null);

  const { data: pincodes = [] } = useQuery<PincodeRange[]>({
    queryKey: ['pincodes'],
    queryFn: async () => (await api.get('/pincodes')).data,
  });

  const createMutation = useMutation({
    mutationFn: (body: PincodeForm) => api.post('/pincodes', body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pincodes'] });
      setForm(emptyForm());
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/pincodes/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pincodes'] });
    },
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate(form);
  };

  const handleTestMatch = async () => {
    if (!/^\d{6}$/.test(testPincode)) return;
    try {
      const { data } = await api.post('/pincodes/match', {
        pincode: testPincode,
      });
      setMatchResult(data);
    } catch {
      setMatchResult(null);
    }
  };

  const isValidRange =
    /^\d{6}$/.test(form.startPincode) &&
    /^\d{6}$/.test(form.endPincode) &&
    form.startPincode <= form.endPincode &&
    form.name.trim().length > 0;

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Pincode Management</h1>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card">
          <h2 className="font-semibold mb-4">Add Pincode Range</h2>
          <p className="text-sm text-[var(--muted)] mb-4">
            Create a range like 629001 to 629050. Campaigns can target these
            ranges and players receive campaign media when their pincode falls inside.
          </p>

          <form className="space-y-4" onSubmit={handleCreate}>
            <input
              className="input"
              placeholder="Range name (e.g. Tuticorin Central)"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="field-label">Start pincode</label>
                <input
                  className="input"
                  placeholder="629001"
                  maxLength={6}
                  value={form.startPincode}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      startPincode: e.target.value.replace(/\D/g, '').slice(0, 6),
                    })
                  }
                  required
                />
              </div>
              <div>
                <label className="field-label">End pincode</label>
                <input
                  className="input"
                  placeholder="629050"
                  maxLength={6}
                  value={form.endPincode}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      endPincode: e.target.value.replace(/\D/g, '').slice(0, 6),
                    })
                  }
                  required
                />
              </div>
            </div>

            {form.startPincode &&
              form.endPincode &&
              form.startPincode > form.endPincode && (
                <p className="text-xs text-red-400">
                  Start pincode must be less than or equal to end pincode
                </p>
              )}

            <button
              className="btn-primary flex items-center gap-2"
              disabled={!isValidRange || createMutation.isPending}
            >
              <Plus size={16} /> Add Pincode Range
            </button>
          </form>

          <div className="mt-6 pt-6 border-t border-[var(--border)]">
            <h3 className="font-medium mb-3">Test pincode match</h3>
            <div className="flex gap-2">
              <input
                className="input flex-1"
                placeholder="629025"
                maxLength={6}
                value={testPincode}
                onChange={(e) =>
                  setTestPincode(e.target.value.replace(/\D/g, '').slice(0, 6))
                }
              />
              <button
                type="button"
                className="btn-primary shrink-0 px-4"
                disabled={!/^\d{6}$/.test(testPincode)}
                onClick={handleTestMatch}
              >
                Test
              </button>
            </div>
            {matchResult && (
              <div
                className={`mt-3 rounded-lg border px-3 py-2 text-sm ${
                  matchResult.matched
                    ? 'border-emerald-900/50 bg-emerald-950/20 text-emerald-300'
                    : 'border-amber-900/50 bg-amber-950/20 text-amber-300'
                }`}
              >
                {matchResult.matched ? (
                  <>
                    Pincode <strong>{matchResult.pincode}</strong> matches:{' '}
                    {matchResult.ranges
                      .map((r) => `${r.name} (${formatRangeLabel(r)})`)
                      .join(', ')}
                  </>
                ) : (
                  <>
                    No pincode range found for <strong>{matchResult.pincode}</strong>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <h2 className="font-semibold mb-4">Pincode Ranges</h2>
          <div className="space-y-2 max-h-[32rem] overflow-auto">
            {pincodes.map((range) => (
              <div
                key={range._id}
                className="flex items-start gap-3 p-3 rounded-lg border border-[var(--border)] group"
              >
                <Hash
                  size={16}
                  className="text-[var(--primary)] mt-1 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="font-medium">{range.name}</p>
                  <p className="text-xs text-[var(--muted)] mt-0.5">
                    {formatRangeLabel(range)}
                  </p>
                </div>
                <button
                  className="opacity-0 group-hover:opacity-100 text-red-500 shrink-0"
                  onClick={() => deleteMutation.mutate(range._id)}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
            {!pincodes.length && (
              <p className="text-[var(--muted)] text-sm text-center py-6">
                No pincode ranges yet. Add one above (e.g. 629001 to 629050).
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
