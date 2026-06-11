import { useQuery } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import { Activity, Monitor } from 'lucide-react';
import { api } from '../api/client';

export default function MonitoringPage() {
  const { data } = useQuery({
    queryKey: ['monitoring'],
    queryFn: async () => (await api.get('/screens/monitoring')).data,
    refetchInterval: 10000,
  });

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Live Monitoring</h1>

      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="card flex items-center gap-3">
          <Monitor className="text-[var(--primary)]" />
          <div>
            <p className="stat-label">Total Screens</p>
            <p className="stat-value">{data?.total ?? 0}</p>
          </div>
        </div>
        <div className="card flex items-center gap-3">
          <Activity className="text-green-500" />
          <div>
            <p className="stat-label">Online</p>
            <p className="stat-value text-green-500">{data?.online ?? 0}</p>
          </div>
        </div>
        <div className="card flex items-center gap-3">
          <Activity className="text-red-500" />
          <div>
            <p className="stat-label">Offline</p>
            <p className="stat-value text-red-500">{data?.offline ?? 0}</p>
          </div>
        </div>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[var(--muted)] border-b border-[var(--border)]">
              <th className="pb-3 pr-4">Screen</th>
              <th className="pb-3 pr-4">Zone</th>
              <th className="pb-3 pr-4">Status</th>
              <th className="pb-3 pr-4">Current Campaign</th>
              <th className="pb-3 pr-4">Current Ad</th>
              <th className="pb-3">Last Heartbeat</th>
            </tr>
          </thead>
          <tbody>
            {data?.screens?.map(
              (s: {
                _id: string;
                name: string;
                zoneId?: { name: string };
                status: string;
                currentCampaignId?: { name: string };
                currentAd: string;
                lastSeen: string;
                resolution: string;
              }) => (
                <tr
                  key={s._id}
                  className="border-b border-[var(--border)] last:border-0"
                >
                  <td className="py-3 pr-4 font-medium">{s.name}</td>
                  <td className="py-3 pr-4">{s.zoneId?.name ?? '-'}</td>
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
                    {s.currentCampaignId?.name ?? '-'}
                  </td>
                  <td className="py-3 pr-4">{s.currentAd || '-'}</td>
                  <td className="py-3 text-[var(--muted)]">
                    {s.lastSeen
                      ? formatDistanceToNow(new Date(s.lastSeen), {
                          addSuffix: true,
                        })
                      : '-'}
                    {s.resolution && (
                      <span className="block text-xs">{s.resolution}</span>
                    )}
                  </td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
