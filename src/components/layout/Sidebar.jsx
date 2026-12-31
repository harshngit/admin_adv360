import { NavLink } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { LayoutDashboard, Settings, X } from 'lucide-react';
import { NAV_GROUPS, navItemsFor } from '../../config/resources';
import { setMobileSidebar } from '../../store/slices/uiSlice';
import { selectIsSuper, selectRoles } from '../../store/slices/authSlice';
import { LogoMark } from '../ui/Logo';
import { cn } from '../../utils/helpers';

// Oxblood is kept for emergencies, so only the SOS count uses it.
const BADGE_TONES = {
  sos: 'bg-oxblood text-white',
  default: 'bg-amber-soft text-amber',
};

function Item({ to, icon: Icon, label, collapsed, badge, badgeTone, end }) {
  const dispatch = useDispatch();
  return (
    <NavLink
      to={to}
      end={end}
      title={collapsed ? label : undefined}
      onClick={() => dispatch(setMobileSidebar(false))}
      className={({ isActive }) =>
        cn(
          'group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition',
          collapsed && 'lg:justify-center lg:px-0',
          isActive
            ? 'bg-navy-soft font-semibold text-navy'
            : 'font-medium text-ink-2 hover:bg-surface-sunk hover:text-ink',
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && <span className="absolute top-1.5 bottom-1.5 -left-3 w-[3px] rounded-r-full bg-navy" />}
          <Icon className={cn('h-[18px] w-[18px] shrink-0', isActive ? 'text-navy' : 'text-ink-3 group-hover:text-ink-2')} />
          <span className={cn('flex-1 truncate', collapsed && 'lg:hidden')}>{label}</span>
          {badge > 0 && (
            <span
              className={cn(
                'rounded-full px-1.5 py-0.5 text-[10px] leading-none font-semibold',
                badgeTone,
                collapsed && 'lg:absolute lg:top-0.5 lg:right-1.5 lg:px-1',
              )}
            >
              {badge}
            </span>
          )}
        </>
      )}
    </NavLink>
  );
}

export default function Sidebar() {
  const dispatch = useDispatch();
  const { sidebarCollapsed: collapsed, mobileSidebarOpen } = useSelector((s) => s.ui);
  const roles = useSelector(selectRoles);
  const isSuper = useSelector(selectIsSuper);
  // Badges reflect data already loaded (the top bar polls open SOS); they never trigger extra requests.
  const openSos = useSelector((s) => s.sos.open.items.length);
  const awaiting = useSelector((s) => s.verifications.items.filter((v) => v.status === 'submitted').length);
  const openReports = useSelector((s) => (s.reports.params.status === 'open' ? s.reports.items.filter((r) => r.status === 'open').length : 0));
  const newMessages = useSelector((s) => (s.contacts.params.status === 'new' || !s.contacts.params.status ? s.contacts.items.filter((c) => c.status === 'new').length : 0));
  const badges = { sos: openSos, verifications: awaiting, reports: openReports, contacts: newMessages };

  return (
    <>
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-30 animate-fade-in bg-navy-deep/40 backdrop-blur-[2px] lg:hidden"
          onClick={() => dispatch(setMobileSidebar(false))}
        />
      )}
      <aside
        className={cn(
          // Mobile: a full-height fixed drawer (h-dvh = the visible screen, incl. Safari's toolbars).
          // Desktop: a sticky column. `self-start` must stay desktop-only: on a fixed box Safari treats
          // align-self:start as "shrink to content", which collapsed the nav list to nothing.
          'fixed inset-y-0 left-0 z-40 flex h-dvh w-64 shrink-0 flex-col border-r border-line bg-surface transition-all duration-200',
          'lg:sticky lg:top-0 lg:h-screen lg:self-start',
          mobileSidebarOpen ? 'translate-x-0 shadow-pop' : '-translate-x-full lg:translate-x-0',
          collapsed && 'lg:w-[72px]',
        )}
      >
        <div className={cn('flex h-16 items-center gap-3 px-5', collapsed && 'lg:justify-center lg:px-0')}>
          <LogoMark />
          <div className={cn('min-w-0 flex-1 leading-tight', collapsed && 'lg:hidden')}>
            <p className="text-[15px] font-semibold tracking-tight text-ink">Advocate 360</p>
            <p className="text-xs text-ink-3">Admin console</p>
          </div>
          <button
            type="button"
            className="rounded-lg p-1 text-ink-3 hover:text-ink lg:hidden"
            onClick={() => dispatch(setMobileSidebar(false))}
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="scroll-thin min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-3 py-4">
          <Item to="/" end icon={LayoutDashboard} label="Dashboard" collapsed={collapsed} />
          {NAV_GROUPS.map((group) => {
            const items = navItemsFor(group, roles);
            if (!items.length) return null;
            return (
              <div key={group}>
                <p
                  className={cn(
                    'mb-2 px-3 text-[11px] font-semibold tracking-wider text-ink-3 uppercase',
                    collapsed && 'lg:hidden',
                  )}
                >
                  {group}
                </p>
                {collapsed && <div className="mx-auto mb-2 hidden h-px w-6 bg-line lg:block" />}
                <div className="space-y-0.5">
                  {items.map((r) => (
                    <Item
                      key={r.key}
                      to={r.path}
                      icon={r.icon}
                      label={r.title.replace(' 2027', '')}
                      collapsed={collapsed}
                      badge={badges[r.key]}
                      badgeTone={BADGE_TONES[r.key] || BADGE_TONES.default}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </nav>

        {isSuper && (
          <div className="border-t border-line p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <Item to="/settings" icon={Settings} label="Settings" collapsed={collapsed} />
          </div>
        )}
      </aside>
    </>
  );
}
