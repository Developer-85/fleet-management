import { NavLink } from 'react-router-dom'
import { LayoutGrid, Truck, FileText, TriangleAlert, MapPin, Settings, Users, Bell, Leaf, Power } from './icons'
import { useFleet } from '../context/FleetContext'
import electrieLogo from '../assets/ELECTRIE_LOGO.png'

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutGrid, end: true },
  { to: '/vehicles', label: 'Vehicles', icon: Truck, countKey: 'total' },
  { to: '/reports', label: 'Reports', icon: FileText },
  { to: '/esg', label: 'ESG Savings', icon: Leaf },
  { to: '/alerts', label: 'Alerts', icon: TriangleAlert, countKey: 'critical' },
  { to: '/geofences', label: 'Geofences', icon: MapPin },
  { to: '/admins', label: 'Admins', icon: Users },
]

export default function Sidebar() {
  const { stats, logout, currentUser } = useFleet()
  const isOperator = currentUser?.role === 'operator'
  const visibleNavItems = isOperator
    ? NAV_ITEMS.filter((item) => item.to !== '/admins')
    : NAV_ITEMS

  return (
    <>
      <aside data-component="Sidebar" aria-label="Main Sidebar Navigation" className="hidden md:flex md:sticky md:top-0 md:self-start md:h-dvh w-54 shrink-0 flex-col border-r border-line bg-panel p-3">
        <div className="px-2 pb-4 pt-1">
          <div className="flex items-center gap-2.5">
            <img
              src={electrieLogo}
              alt="ElectriE Logo"
              className="h-9 w-9 shrink-0 object-contain drop-shadow-[0_2px_8px_rgba(0,255,102,0.2)]"
            />
            <div>
              <div className="font-display text-2xl font-bold leading-none tracking-tight">
                Electri<span className="text-green-400 [filter:drop-shadow(0_0_2px_rgba(0,255,102,0.95))_drop-shadow(0_0_20px_rgba(0,255,102,0.6))]">E</span>
              </div>
              <div className="mt-1 font-mono text-[10px] uppercase tracking-wider text-dim">Fleet Monitor</div>
            </div>
          </div>
        </div>

        <nav aria-label="Sidebar Links" data-slot="sidebar-nav" className="mt-2 flex flex-col gap-0.5">
          {visibleNavItems.map(({ to, label, icon: Icon, end, countKey }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors ${
                  isActive ? 'bg-accent/15 text-accent' : 'text-lo hover:bg-hover hover:text-hi'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" strokeWidth={2} />
              <span>{label}</span>
              {countKey && (
                <span className="ml-auto rounded-full bg-panel-2 px-1.5 py-0.5 font-mono text-xs text-dim tabular-nums">
                  {stats[countKey]}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="mt-4 border-t border-line-soft pt-2.5">
          <div className="nav-label px-2.5 pb-1 text-xs font-semibold uppercase tracking-wide text-dim">
            System
          </div>
          <NavLink
            to="/settings"
            className={({ isActive }) =>
              `flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                isActive ? 'bg-accent/15 text-accent' : 'text-lo hover:bg-hover hover:text-hi'
              }`
            }
          >
            <Settings className="h-4 w-4" strokeWidth={2} />
            Settings
          </NavLink>
          <button
            data-action="logout" onClick={logout}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-lo hover:bg-red/10 hover:text-red transition-colors cursor-pointer"
          >
            <Power className="h-4 w-4" strokeWidth={2} />
            Sign Out
          </button>
        </div>

        <div className="mt-auto pt-3.5">
          <div data-slot="sidebar-live-status" className="flex items-center gap-2 rounded-lg border border-line-soft bg-panel-2 px-2.5 py-2.5">
            <span className="h-1.5 w-1.5 shrink-0 animate-pulse-dot rounded-full bg-green shadow-[0_0_0_3px_rgba(61,220,132,0.13)]" />
            <p className="text-xs leading-snug text-lo">
              <b className="font-semibold text-hi tabular-nums">{stats.online}</b> devices reporting live
            </p>
          </div>
        </div>
      </aside>

      <nav aria-label="Mobile Bottom Navigation" className="fixed bottom-0 left-0 right-0 z-40 flex overflow-x-auto scrollbar-none border-t border-line bg-panel/95 px-2 py-2 backdrop-blur md:hidden">
        {[...visibleNavItems, { to: '/settings', label: 'Settings', icon: Settings }].map(({ to, label, icon: Icon, end, countKey }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `relative flex min-w-17 flex-1 flex-col items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors ${
                isActive ? 'bg-accent/15 text-accent' : 'text-lo'
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0" strokeWidth={2} />
            <span className="max-w-full truncate">{label}</span>
            {countKey && stats[countKey] > 0 && (
              <span className="absolute right-1 top-0 rounded-full bg-panel-2 px-1 font-mono text-xs text-dim tabular-nums">
                {stats[countKey]}
              </span>
            )}
          </NavLink>
        ))}
        <button
          onClick={logout}
          aria-label="Sign Out"
          className="relative flex min-w-17 flex-1 flex-col items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-lo hover:text-red transition-colors cursor-pointer"
        >
          <Power className="h-4 w-4 shrink-0 text-red/80" strokeWidth={2} />
          <span className="max-w-full truncate">Sign Out</span>
        </button>
      </nav>
    </>
  )
}
