import { useQuery } from '@tanstack/react-query';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
} from 'recharts';
import { api } from '../api/client';

export default function AnalyticsPage() {
  const { data } = useQuery({
    queryKey: ['analytics-overview'],
    queryFn: async () => (await api.get('/analytics/overview')).data,
  });

  const zoneData =
    data?.zoneStats?.map((z: { zoneName: string; plays: number }) => ({
      name: z.zoneName,
      plays: z.plays,
    })) ?? [];

  const screenData =
    data?.screenStats?.map((s: { screenName: string; plays: number }) => ({
      name: s.screenName,
      plays: s.plays,
    })) ?? [];

  const campaignData =
    data?.campaignStats?.map((c: { name: string; totalPlays: number }) => ({
      name: c.name,
      plays: c.totalPlays,
    })) ?? [];

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Analytics</h1>

      <div className="grid md:grid-cols-3 gap-4 mb-6">
        <div className="card">
          <p className="stat-label">Today's Plays</p>
          <p className="stat-value">{data?.todayPlays ?? 0}</p>
        </div>
        <div className="card">
          <p className="stat-label">Top Campaigns</p>
          <p className="stat-value">{campaignData.length}</p>
        </div>
        <div className="card">
          <p className="stat-label">Zones Tracked</p>
          <p className="stat-value">{zoneData.length}</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card">
          <h2 className="font-semibold mb-4">Campaign Impressions</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={campaignData}>
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis />
                <Tooltip />
                <Bar dataKey="plays" fill="#6366f1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <h2 className="font-semibold mb-4">Screen-wise Performance</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={screenData}>
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis />
                <Tooltip />
                <Line type="monotone" dataKey="plays" stroke="#22c55e" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card lg:col-span-2">
          <h2 className="font-semibold mb-4">Zone-wise Performance</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={zoneData}>
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="plays" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
