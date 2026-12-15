import { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import {
  Bell, ChevronDown, KeyRound, LogOut, Menu, Moon, PanelLeftClose, PanelLeftOpen, Siren, Sun,
} from 'lucide-react';
import { setMobileSidebar, toggleSidebar } from '../../store/slices/uiSlice';
import { logout, selectActualRoles, selectPrimaryRole } from '../../store/slices/authSlice';
import { Avatar } from '../ui/PersonCell';
import Badge from '../ui/Badge';
import ChangePasswordDialog from './ChangePasswordDialog';
import { useTheme } from '../../utils/theme';
import { cn, formatDateTime } from '../../utils/helpers';

function useOutside(ref, onOut) {
  useEffect(() => {
    const h = (e) => !ref.current?.contains(e.target) && onOut();
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [ref, onOut]);
}

const iconBtn = 'rounded-lg p-2 text-ink-2 transition hover:bg-surface-sunk hover:text-ink';

export default function Topbar() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { theme, toggle } = useTheme();
  const collapsed = useSelector((s) => s.ui.sidebarCollapsed);
  const user = useSelector((s) => s.auth.user);
  const role = useSelector(selectPrimaryRole);
  const actualRoles = useSelector(selectActualRoles);
  const [pwOpen, setPwOpen] = useState(false);
  const sosItems = useSelector((s) => s.sosAlerts.items);
  const live = useMemo(() => sosItems.filter((a) => ['Active', 'Escalated'].includes(a.status)), [sosItems]);
  const [menu, setMenu] = useState(null);
  const ref = useRef(null);
  useOutside(ref, () => setMenu(null));

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line bg-paper/80 px-4 backdrop-blur-md sm:px-6">
      <button
        type="button"
        aria-label="Open menu"
        onClick={() => dispatch(setMobileSidebar(true))}
        className={cn(iconBtn, 'lg:hidden')}
      >
        <Menu className="h-5 w-5" />
      </button>
      <button
        type="button"
        aria-label="Collapse sidebar"
        onClick={() => dispatch(toggleSidebar())}
        className={cn(iconBtn, 'hidden lg:block')}
      >
        {collapsed ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
      </button>

      {live.length > 0 && (
        <button
          type="button"
          onClick={() => navigate('/sos-alerts')}
          className="hidden items-center gap-2 rounded-full bg-oxblood-soft px-3 py-1.5 text-sm font-medium text-oxblood ring-1 ring-oxblood/20 transition ring-inset hover:ring-oxblood/40 md:flex"
        >
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-oxblood opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-oxblood" />
          </span>
          {live.length} live SOS {live.length === 1 ? 'alert' : 'alerts'}
        </button>
      )}

      <div ref={ref} className="ml-auto flex items-center gap-1.5">
        <button
          type="button"
          onClick={toggle}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className={iconBtn}
        >
          {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>

        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            aria-label="Notifications"
            onClick={() => setMenu(menu === 'bell' ? null : 'bell')}
            className={cn(iconBtn, 'relative', menu === 'bell' && 'bg-surface-sunk text-ink')}
          >
            <Bell className="h-5 w-5" />
            {live.length > 0 && <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-oxblood ring-2 ring-paper" />}
          </button>
          {menu === 'bell' && (
            <div className="absolute right-0 mt-2 w-80 animate-pop-in rounded-xl border border-line bg-surface shadow-pop">
              <p className="border-b border-line px-4 py-3 text-sm font-semibold text-ink">Notifications</p>
              <div className="max-h-80 overflow-y-auto p-1.5">
                {live.length === 0 && <p className="px-3 py-6 text-center text-sm text-ink-3">All clear</p>}
                {live.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      setMenu(null);
                      navigate('/sos-alerts');
                    }}
                    className="flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-surface-sunk"
                  >
                    <span className="mt-0.5 rounded-lg bg-oxblood-soft p-1.5 text-oxblood">
                      <Siren className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-ink">
                        {a.advocate} · Category {a.category}
                      </span>
                      <span className="block text-xs text-ink-3">
                        {a.city} · {formatDateTime(a.triggeredAt)}
                      </span>
                    </span>
                    <Badge>{a.status}</Badge>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <span className="mx-1 hidden h-6 w-px bg-line sm:block" />

        {/* Profile + role switcher */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenu(menu === 'user' ? null : 'user')}
            className={cn(
              'flex items-center gap-2.5 rounded-lg py-1 pr-2 pl-1 transition hover:bg-surface-sunk',
              menu === 'user' && 'bg-surface-sunk',
            )}
          >
            <Avatar name={user.name} size="h-8 w-8 text-xs" />
            <span className="hidden text-left sm:block">
              <span className="block text-sm leading-tight font-medium text-ink">{user.name}</span>
              <span className="block text-xs leading-tight text-ink-3">{role}</span>
            </span>
            <ChevronDown className="h-4 w-4 text-ink-3" />
          </button>
          {menu === 'user' && (
            <div className="absolute right-0 mt-2 w-60 animate-pop-in rounded-xl border border-line bg-surface p-1.5 shadow-pop">
              <div className="px-3 py-2">
                <p className="text-sm font-medium text-ink">{user.name}</p>
                <p className="text-xs text-ink-3">{user.email}</p>
                <p className="mt-1.5 flex flex-wrap gap-1">
                  {actualRoles.map((r) => <Badge key={r} dot={false}>{r}</Badge>)}
                </p>
              </div>
              <div className="my-1 h-px bg-line" />
              <button
                type="button"
                onClick={() => {
                  setMenu(null);
                  setPwOpen(true);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink-2 hover:bg-surface-sunk"
              >
                <KeyRound className="h-4 w-4" /> Change password
              </button>
              <div className="my-1 h-px bg-line" />
              <button
                type="button"
                onClick={() => {
                  dispatch(logout());
                  navigate('/login', { replace: true });
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-oxblood hover:bg-oxblood-soft"
              >
                <LogOut className="h-4 w-4" /> Sign out
              </button>
            </div>
          )}
        </div>
      </div>
      <ChangePasswordDialog open={pwOpen} onClose={() => setPwOpen(false)} />
    </header>
  );
}
