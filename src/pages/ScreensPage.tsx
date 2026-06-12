import { useQuery } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import { api } from '../api/client';
import { formatAreaLabel } from '../lib/placeLocation';

interface ScreenRow {
  _id: string;
  name: string;
  businessName?: string;
  city: string;
  building: string;
  floor: string;
  status: string;
  lastSeen?: string;
  currentAd?: string;
  campaignCount?: number;
  mediaCount?: number;
  reason?: string;
  location?: {
    name: string;
    areaName?: string;
    venueName?: string;
    locality?: string;
    city?: string;
    state?: string;
    formattedAddress?: string;
  };
  zoneId?: { name: string };
}

function ScreenTable({
  rows,
  showReason,
}: {
  rows: ScreenRow[];
  showReason?: boolean;
}) {
  if (!rows.length) {
    return (
      <p className="text-center text-[var(--muted)] py-6 text-sm">None</p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-[var(--muted)] border-b border-[var(--border)]">
            <th className="pb-3 pr-4">Screen</th>
            <th className="pb-3 pr-4">Area</th>
            <th className="pb-3 pr-4">Address / Venue</th>
            <th className="pb-3 pr-4">Status</th>
            <th className="pb-3 pr-4">Campaigns</th>
            {showReason && <th className="pb-3 pr-4">Issue</th>}
            <th className="pb-3">Last Seen</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <tr
              key={s._id}
              className="border-b border-[var(--border)] last:border-0"
            >
              <td className="py-3 pr-4 font-medium">{s.name}</td>
              <td className="py-3 pr-4">
                {s.location
                  ? formatAreaLabel(s.location) ||
                    s.location.areaName ||
                    s.zoneId?.name ||
                    '-'
                  : s.zoneId?.name ?? '-'}
              </td>
              <td className="py-3 pr-4 text-[var(--muted)]">
                {s.location?.venueName || s.location?.name || '-'}
                {s.location?.formattedAddress && (
                  <span className="block text-xs mt-0.5">
                    {s.location.formattedAddress}
                  </span>
                )}
              </td>
              <td className="py-3 pr-4">
                <span
                  className={
                    s.status === 'online' ? 'badge-online' : 'badge-offline'
                  }
                >
                  {s.status}
                </span>
              </td>
              <td className="py-3 pr-4">
                {s.mediaCount ?? 0} media / {s.campaignCount ?? 0} campaigns
              </td>
              {showReason && (
                <td className="py-3 pr-4 text-amber-500 text-xs">
                  {s.reason === 'no_campaign'
                    ? 'No campaign for this area'
                    : s.reason === 'no_media_in_inventory'
                      ? 'Campaign exists but no videos in inventory'
                      : '-'}
                </td>
              )}
              <td className="py-3 text-[var(--muted)]">
                {s.lastSeen
                  ? formatDistanceToNow(new Date(s.lastSeen), { addSuffix: true })
                  : '-'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function ScreensPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['screens-coverage'],
    queryFn: async () => (await api.get('/screens/coverage')).data,
    refetchInterval: 15000,
  });

  return (
    <div>
      <h1 className="text-2xl font-bold mb-2">Screen Management</h1>
      <p className="text-[var(--muted)] mb-6 text-sm">
        Screens register via the{' '}
        <a href="/player" className="text-[var(--primary)]">
          Player Website
        </a>
        . Areas like Vadapalani or Anna Nagar are used to match campaigns — not
        individual mall names.
      </p>

      {isLoading && (
        <p className="text-[var(--muted)] text-sm mb-4">Loading screens...</p>
      )}

      <div className="card mb-6">
        <h2 className="font-semibold mb-1 text-green-500">
          Screens with ads ({data?.withContent?.length ?? 0})
        </h2>
        <p className="text-xs text-[var(--muted)] mb-4">
          Active campaigns and media available for this screen&apos;s area.
        </p>
        <ScreenTable rows={data?.withContent ?? []} />
      </div>

      <div className="card border-amber-900/40">
        <h2 className="font-semibold mb-1 text-amber-500">
          Screens without content ({data?.withoutContent?.length ?? 0})
        </h2>
        <p className="text-xs text-[var(--muted)] mb-4">
          Registered at a location but no campaign or no videos in inventory for
          that area yet.
        </p>
        <ScreenTable rows={data?.withoutContent ?? []} showReason />
      </div>
    </div>
  );
}
