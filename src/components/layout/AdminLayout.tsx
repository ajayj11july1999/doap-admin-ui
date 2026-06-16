import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  MapPin,
  Hash,
  Monitor,
  Megaphone,
  Image,
  Activity,
  BarChart3,
  LogOut,
  Moon,
  Sun,
  Tv,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';

const links = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/zones', label: 'Zones', icon: MapPin },
  { to: '/admin/pincodes', label: 'Pincodes', icon: Hash },
  { to: '/admin/screens', label: 'Screens', icon: Monitor },
  { to: '/admin/campaigns', label: 'Campaigns', icon: Megaphone },
  { to: '/admin/media', label: 'Media Library', icon: Image },
  { to: '/admin/monitoring', label: 'Live Monitoring', icon: Activity },
  { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
];

export default function AdminLayout() {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const { dark, toggle } = useThemeStore();

  return (
    <div className="flex min-h-screen">
      <aside className="w-64 border-r border-[var(--border)] bg-[var(--surface)] p-4 flex flex-col">
        <div className="mb-8 px-2">
          <div className="flex items-center gap-2 font-bold text-lg">
            <Tv className="text-[var(--primary)]" size={22} />
            DOAP Signage
          </div>
          <p className="text-xs text-[var(--muted)] mt-1">Digital Advertising Platform</p>
        </div>

        <nav className="flex-1 space-y-1">
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `sidebar-link ${isActive ? 'active' : ''}`
              }
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-[var(--border)] pt-4 space-y-2">
          <button className="sidebar-link w-full" onClick={toggle}>
            {dark ? <Sun size={18} /> : <Moon size={18} />}
            {dark ? 'Light Mode' : 'Dark Mode'}
          </button>
          <a href="/player" target="_blank" className="sidebar-link">
            <Tv size={18} />
            Open Player
          </a>
          <button
            className="sidebar-link w-full text-red-500"
            onClick={() => {
              logout();
              navigate('/login');
            }}
          >
            <LogOut size={18} />
            Logout
          </button>
          <p className="text-xs text-[var(--muted)] px-2">{user?.name}</p>
        </div>
      </aside>

      <main className="flex-1 p-6 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}
