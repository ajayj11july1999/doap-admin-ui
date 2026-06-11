import { useQuery } from '@tanstack/react-query';
import {
  Monitor,
  Wifi,
  WifiOff,
  Megaphone,
  Play,
  DollarSign,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { api } from '../api/client';

function StatCard({
  label,
  value,
  icon: Icon,
  accent,
}: {
  label: string;
  value: number | string;
  icon: React.ElementType;
  accent: string;
}) {
  return (
    <div className="card">
      <div className="flex items-start justify-between">
        <div>
          <p className="stat-label">{label}</p>
          <p className="stat-value mt-1">{value}</p>
        </div>
        <div
          className="p-2 rounded-lg"
          style={{ background: `${accent}20`, color: accent }}
        >
          <Icon size={20} />
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { data: stats } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: async () => (await api.get('/dashboard/stats')).data,
    refetchInterval: 30000,
  });

  const { data: analytics } = useQuery({
    queryKey: ['analytics-overview'],
    queryFn: async () => (await api.get('/analytics/overview')).data,
  });

  const chartData =
    analytics?.zoneStats?.slice(0, 6).map(
      (z: { zoneName: string; plays: number }) => ({
        name: z.zoneName,
        plays: z.plays,
      }),
    ) ?? [];

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Dashboard</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">
        <StatCard
          label="Total Screens"
          value={stats?.totalScreens ?? 0}
          icon={Monitor}
          accent="#6366f1"
        />
        <StatCard
          label="Online Screens"
          value={stats?.onlineScreens ?? 0}
          icon={Wifi}
          accent="#22c55e"
        />
        <StatCard
          label="Offline Screens"
          value={stats?.offlineScreens ?? 0}
          icon={WifiOff}
          accent="#ef4444"
        />
        <StatCard
          label="Active Campaigns"
          value={stats?.activeCampaigns ?? 0}
          icon={Megaphone}
          accent="#f59e0b"
        />
        <StatCard
          label="Today's Ad Plays"
          value={stats?.todayAdPlays ?? 0}
          icon={Play}
          accent="#8b5cf6"
        />
        <StatCard
          label="Est. Revenue"
          value={`₹${(stats?.revenueOverview?.estimatedRevenue ?? 0).toFixed(0)}`}
          icon={DollarSign}
          accent="#06b6d4"
        />
      </div>

      <div className="card">
        <h2 className="font-semibold mb-4">Zone-wise Performance</h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <XAxis dataKey="name" tick={{ fill: 'var(--muted)', fontSize: 12 }} />
              <YAxis tick={{ fill: 'var(--muted)', fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="plays" fill="var(--primary)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
