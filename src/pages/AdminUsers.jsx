import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Ban, Check, Copy, KeyRound, Loader2, Plus, RotateCw, Search, ShieldCheck } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Panel, { CheckboxGroup, ErrorState } from '../components/ui/Panel';
import DataTable from '../components/ui/DataTable';
import PersonCell from '../components/ui/PersonCell';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import FormField, { inputClass } from '../components/ui/FormField';
import { createAdmin, disableAdmin, fetchAdmins, updateAdminRoles } from '../store/slices/adminsSlice';
import { fetchMe } from '../store/slices/authSlice';
import { addToast } from '../store/slices/uiSlice';
import { fieldErrors } from '../store/apiThunk';
import { ROLE_LABEL } from '../services/normalize';
import { cn, formatDate, formatDateTime } from '../utils/helpers';

const ROLE_OPTIONS = [
  { value: 'verifier', label: 'Verifier' },
  { value: 'moderator', label: 'Moderator' },
  { value: 'super', label: 'Super Admin' },
];
const ROLE_HELP = {
  verifier: 'Reviews advocate enrolments.',
  moderator: 'Edits courts and court holidays.',
  super: 'Everything, plus suspensions, audit log and admin accounts.',
};

function CreateAdmin({ onClose }) {
  const dispatch = useDispatch();
  const [form, setForm] = useState({ name: '', email: '', roles: ['verifier'] });
  const [errs, setErrs] = useState({});
  const [formError, setFormError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(null); // { admin, temporaryPassword } — kept only in this component
  const [copied, setCopied] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const local = {};
    if (!form.name.trim()) local.name = 'Required.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) local.email = 'Enter a valid email.';
    if (!form.roles.length) local.roles = 'Pick at least one role.';
    setErrs(local);
    if (Object.keys(local).length) return;
    setBusy(true);
    setFormError(null);
    try {
      const res = await dispatch(createAdmin({ name: form.name.trim(), email: form.email.trim(), roles: form.roles })).unwrap();
      setCreated(res);
    } catch (err) {
      setErrs(fieldErrors(err));
      setFormError(err);
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(created.temporaryPassword);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked: the password is still selectable */
    }
  };

  if (created) {
    return (
      <Modal
        open
        onClose={onClose}
        title="Admin account created"
        subtitle={`${created.admin.name} · ${created.admin.email}`}
        footer={<Button onClick={onClose}>I've shared it safely</Button>}
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-brass/30 bg-brass-soft p-4">
            <p className="flex items-center gap-2 text-xs font-semibold tracking-wider text-brass uppercase">
              <KeyRound className="h-3.5 w-3.5" /> Temporary password
            </p>
            <div className="mt-2 flex items-center gap-2">
              <code className="flex-1 rounded-lg bg-surface px-3 py-2 font-mono text-base text-ink select-all">
                {created.temporaryPassword || 'Not returned by the API'}
              </code>
              {created.temporaryPassword && (
                <Button variant="secondary" icon={copied ? Check : Copy} onClick={copy}>
                  {copied ? 'Copied' : 'Copy'}
                </Button>
              )}
            </div>
          </div>
          <p className="text-sm leading-6 text-ink-2">
            This is shown <span className="font-semibold text-ink">once only</span>. Give it to {created.admin.name.split(' ')[0]} privately
            (not by email). They should change it after signing in, from <span className="font-medium">Change password</span> in the profile menu.
          </p>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Add an admin"
      subtitle="They'll get a one-time temporary password."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="admin-form" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Create account
          </Button>
        </>
      }
    >
      <form id="admin-form" onSubmit={submit} noValidate className="space-y-4">
        <ErrorState error={formError} />
        <FormField field={{ key: 'name', label: 'Full name', required: true }} value={form.name} error={errs.name} onChange={(v) => setForm((p) => ({ ...p, name: v }))} />
        <FormField field={{ key: 'email', label: 'Work email', type: 'email', required: true }} value={form.email} error={errs.email} onChange={(v) => setForm((p) => ({ ...p, email: v }))} />
        <CheckboxGroup label="Roles" required options={ROLE_OPTIONS} value={form.roles} error={errs.roles} onChange={(v) => setForm((p) => ({ ...p, roles: v }))} />
        <ul className="space-y-1 rounded-xl bg-surface-sunk px-3.5 py-3 text-xs text-ink-2">
          {ROLE_OPTIONS.map((r) => (
            <li key={r.value}>
              <span className="font-semibold text-ink">{r.label}:</span> {ROLE_HELP[r.value]}
            </li>
          ))}
        </ul>
      </form>
    </Modal>
  );
}

function ChangeRoles({ admin, isMe, onClose }) {
  const dispatch = useDispatch();
  const [roles, setRoles] = useState(admin.roles);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const unchanged = [...roles].sort().join() === [...admin.roles].sort().join();
  const droppingOwnSuper = isMe && admin.roles.includes('super') && !roles.includes('super');

  const save = async (e) => {
    e.preventDefault();
    if (!roles.length) {
      setErr({ message: 'Pick at least one role.' });
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      await dispatch(updateAdminRoles({ id: admin.id, roles })).unwrap();
      // Takes effect on their current sign-in; refresh my own profile if I changed myself.
      if (isMe) dispatch(fetchMe());
      dispatch(addToast({ message: `${admin.name}'s roles updated` }));
      onClose();
    } catch (e2) {
      setErr(
        e2.code === 'LAST_SUPER_ADMIN'
          ? { message: 'There must always be at least one active Super Admin. Make someone else a Super Admin first.' }
          : e2,
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Change roles: ${admin.name}`}
      subtitle="Applies straight away, without signing them out."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="roles-form" disabled={busy || unchanged || !roles.length}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Save roles
          </Button>
        </>
      }
    >
      <form id="roles-form" onSubmit={save} className="space-y-4">
        <ErrorState error={err} />
        <CheckboxGroup label="Roles" required options={ROLE_OPTIONS} value={roles} onChange={setRoles} error={!roles.length ? 'Pick at least one role.' : undefined} />
        <ul className="space-y-1 rounded-xl bg-surface-sunk px-3.5 py-3 text-xs text-ink-2">
          {ROLE_OPTIONS.map((r) => (
            <li key={r.value}>
              <span className="font-semibold text-ink">{r.label}:</span> {ROLE_HELP[r.value]}
            </li>
          ))}
        </ul>
        {droppingOwnSuper && (
          <p className="rounded-xl bg-amber-soft px-3.5 py-3 text-sm text-amber">
            You're removing your own Super Admin role. You'll lose access to admin accounts, the audit log and settings straight away.
          </p>
        )}
      </form>
    </Modal>
  );
}

export default function AdminUsers() {
  const dispatch = useDispatch();
  const me = useSelector((s) => s.auth.user);
  const { items, status, error } = useSelector((s) => s.admins);
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);
  const [disabling, setDisabling] = useState(null);
  const [editingRoles, setEditingRoles] = useState(null);

  const load = () => dispatch(fetchAdmins());
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    load();
  }, [dispatch]);

  const rows = useMemo(() => {
    const t = search.trim().toLowerCase();
    return t ? items.filter((a) => `${a.name} ${a.email} ${a.roles.join(' ')}`.toLowerCase().includes(t)) : items;
  }, [items, search]);

  const disable = async () => {
    const a = disabling;
    setDisabling(null);
    try {
      await dispatch(disableAdmin(a.id)).unwrap();
      dispatch(addToast({ message: `${a.name} can no longer sign in`, tone: 'info' }));
    } catch (e) {
      dispatch(addToast({ message: e.message, tone: 'error' }));
    }
  };

  const columns = [
    { key: 'name', label: 'Admin', render: (r) => <PersonCell name={r.name} sub={r.email} /> },
    {
      key: 'roles',
      label: 'Roles',
      render: (r) => (
        <span className="flex flex-wrap gap-1">
          {r.roles.map((role) => <Badge key={role} dot={false}>{ROLE_LABEL[role] || role}</Badge>)}
        </span>
      ),
    },
    { key: 'lastLoginAt', label: 'Last sign-in', render: (r) => (r.lastLoginAt ? formatDateTime(r.lastLoginAt) : <span className="text-ink-4">Never</span>) },
    { key: 'createdAt', label: 'Added', render: (r) => formatDate(r.createdAt) },
    { key: 'status', label: 'Status', render: (r) => <Badge tone={r.status === 'Active' ? 'green' : 'slate'}>{r.status}</Badge> },
  ];

  return (
    <div>
      <PageHeader
        title="Admin users"
        subtitle="Who can sign in to this console, and in which roles."
        actions={<Button icon={Plus} onClick={() => setAdding(true)}>Add admin</Button>}
      />

      <Panel>
        <div className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-3" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, email or role…" className={cn(inputClass, 'pl-9')} />
          </div>
          <Button variant="ghost" icon={RotateCw} onClick={load} className="sm:ml-auto">Refresh</Button>
        </div>
        <ErrorState error={status === 'failed' ? error : null} onRetry={load} className="mx-4 mb-4" />
        <DataTable
          columns={columns}
          rows={rows}
          loading={status === 'loading'}
          rowMenu={(r) => [
            {
              label: 'Change roles',
              icon: ShieldCheck,
              disabled: r.status !== 'Active',
              onClick: () => setEditingRoles(r),
            },
            { divider: true },
            {
              label: r.id === me?.id ? "You can't disable yourself" : 'Disable account',
              icon: Ban,
              tone: 'danger',
              disabled: r.status !== 'Active' || r.id === me?.id,
              onClick: () => setDisabling(r),
            },
          ]}
          emptyText={search ? 'No admins match your search' : 'No admin accounts yet'}
        />
        <div className="border-t border-line px-4 py-3 text-sm text-ink-3">
          {rows.length} of {items.length} admins
        </div>
      </Panel>

      {adding && <CreateAdmin onClose={() => setAdding(false)} />}
      {editingRoles && <ChangeRoles admin={editingRoles} isMe={editingRoles.id === me?.id} onClose={() => setEditingRoles(null)} />}

      <ConfirmDialog
        open={Boolean(disabling)}
        onClose={() => setDisabling(null)}
        onConfirm={disable}
        title={`Disable ${disabling?.name}?`}
        confirmLabel="Disable account"
        message={`${disabling?.email} will no longer be able to sign in. Their past actions stay in the audit log.`}
      />
    </div>
  );
}
