import { useQuery } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import { api } from '../api/client';

export default function ScreensPage() {
  const { data: screens = [] } = useQuery({
    queryKey: ['screens'],
    queryFn: async () => (await api.get('/screens')).data,
    refetchInterval: 15000,
  });

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Screen Management</h1>
      <p className="text-[var(--muted)] mb-4">
        Screens self-register via the{' '}
        <a href="/player" className="text-[var(--primary)]">
          Player Website
        </a>
        .
      </p>

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[var(--muted)] border-b border-[var(--border)]">
              <th className="pb-3 pr-4">Screen</th>
              <th className="pb-3 pr-4">City / Zone</th>
              <th className="pb-3 pr-4">Building</th>
              <th className="pb-3 pr-4">Status</th>
              <th className="pb-3 pr-4">Last Seen</th>
              <th className="pb-3">Current Ad</th>
            </tr>
          </thead>
          <tbody>
            {screens.map(
              (s: {
                _id: string;
                name: string;
                city: string;
                zoneId?: { name: string };
                building: string;
                floor: string;
                status: string;
                lastSeen: string;
                currentAd: string;
              }) => (
                <tr
                  key={s._id}
                  className="border-b border-[var(--border)] last:border-0"
                >
                  <td className="py-3 pr-4 font-medium">{s.name}</td>
                  <td className="py-3 pr-4">
                    {s.city} / {s.zoneId?.name ?? '-'}
                  </td>
                  <td className="py-3 pr-4">
                    {s.building}, {s.floor}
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
                  <td className="py-3 pr-4 text-[var(--muted)]">
                    {s.lastSeen
                      ? formatDistanceToNow(new Date(s.lastSeen), {
                          addSuffix: true,
                        })
                      : '-'}
                  </td>
                  <td className="py-3">{s.currentAd || '-'}</td>
                </tr>
              ),
            )}
          </tbody>
        </table>
        {!screens.length && (
          <p className="text-center text-[var(--muted)] py-8">
            No screens registered yet
          </p>
        )}
      </div>
    </div>
  );
}
