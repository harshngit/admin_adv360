import { useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Download, Eye, Info, Pencil, Plus, Search, Trash2, X, SlidersHorizontal } from 'lucide-react';
import DataTable from './ui/DataTable';
import Pagination from './ui/Pagination';
import Modal from './ui/Modal';
import ConfirmDialog from './ui/ConfirmDialog';
import FormField, { inputClass } from './ui/FormField';
import Select from './ui/Select';
import Button from './ui/Button';
import PageHeader from './ui/PageHeader';
import { resourceActions } from '../store/slices/resources';
import { addToast } from '../store/slices/uiSlice';
import { applyQuery, cn, downloadCSV, nextId } from '../utils/helpers';

/**
 * One component drives every list page. Pass a config from src/config/resources.jsx:
 *   key, title, subtitle, singular, idPrefix, searchKeys, tabs, filters, columns, fields, rowActions, bulkActions
 */
export default function ResourcePage({ config }) {
  const dispatch = useDispatch();
  const actions = resourceActions(config.key);
  const { items, query, selected } = useSelector((s) => s[config.key]);
  const [dialog, setDialog] = useState(null); // { type: 'view' | 'form' | 'delete', row?, ids? }
  const [form, setForm] = useState({});
  const [errors, setErrors] = useState({});
  const [showFilters, setShowFilters] = useState(false);

  const filtered = useMemo(
    () => applyQuery(items, query, config.searchKeys),
    [items, query, config.searchKeys],
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / query.pageSize));
  const page = Math.min(query.page, totalPages);
  const pageRows = filtered.slice((page - 1) * query.pageSize, page * query.pageSize);

  const toast = (message, tone = 'success') => dispatch(addToast({ message, tone }));
  const close = () => {
    setDialog(null);
    setErrors({});
  };

  const openForm = (row) => {
    const defaults = Object.fromEntries(config.fields.map((f) => [f.key, f.default ?? '']));
    setForm(row ? { ...row } : defaults);
    setErrors({});
    setDialog({ type: 'form', row });
  };

  const submitForm = (e) => {
    e.preventDefault();
    const errs = {};
    config.fields.forEach((f) => {
      if (f.required && (form[f.key] === '' || form[f.key] == null)) errs[f.key] = `${f.label} is required`;
    });
    if (Object.keys(errs).length) return setErrors(errs);

    if (dialog.row) {
      dispatch(actions.updateItem(form));
      toast(`${config.singular} updated`);
    } else {
      dispatch(actions.addItem({ ...form, id: nextId(items, config.idPrefix, config.idLength) }));
      toast(`${config.singular} added`);
    }
    return close();
  };

  const confirmDelete = () => {
    dispatch(actions.removeItems(dialog.ids));
    toast(dialog.ids.length > 1 ? `${dialog.ids.length} records deleted` : `${config.singular} deleted`);
    close();
  };

  const runPatch = (row, action) => {
    dispatch(actions.updateItem({ id: row.id, ...action.patch }));
    toast(action.toast || `${config.singular} updated`, action.toastTone || 'success');
  };

  const rowMenu = (row) => {
    const custom = (config.rowActions?.(row) || []).filter((a) => !a.hidden);
    return [
      { label: 'View details', icon: Eye, onClick: () => setDialog({ type: 'view', row }) },
      config.editable !== false && { label: 'Edit', icon: Pencil, onClick: () => openForm(row) },
      ...custom.map((a) => ({ ...a, onClick: () => runPatch(row, a) })),
      config.deletable !== false && { divider: true },
      config.deletable !== false && {
        label: 'Delete',
        icon: Trash2,
        tone: 'danger',
        onClick: () => setDialog({ type: 'delete', ids: [row.id], row }),
      },
    ].filter(Boolean);
  };

  const pageIds = pageRows.map((r) => r.id);
  const toggleAll = (checked) =>
    dispatch(
      actions.setSelected(
        checked
          ? [...new Set([...selected, ...pageIds])]
          : selected.filter((id) => !pageIds.includes(id)),
      ),
    );

  const activeFilterCount = Object.keys(query.filters).filter((k) => k !== config.tabs?.key).length;
  const tabCounts = useMemo(() => {
    if (!config.tabs) return {};
    return items.reduce((acc, it) => {
      acc[it[config.tabs.key]] = (acc[it[config.tabs.key]] || 0) + 1;
      return acc;
    }, {});
  }, [items, config.tabs]);

  const exportCsv = () => {
    const cols = config.fields.length ? [{ key: 'id', label: 'ID' }, ...config.fields] : config.columns;
    downloadCSV(`${config.key}.csv`, cols, filtered);
    toast(`Exported ${filtered.length} rows`, 'info');
  };

  return (
    <div>
      <PageHeader
        title={config.title}
        subtitle={config.subtitle}
        actions={
          <>
            <Button variant="secondary" icon={Download} onClick={exportCsv}>
              Export
            </Button>
            {config.creatable !== false && (
              <Button icon={Plus} onClick={() => openForm(null)}>
                Add {config.singular.toLowerCase()}
              </Button>
            )}
          </>
        }
      />

      <p className="mb-4 flex items-center gap-2 rounded-xl border border-dashed border-line-strong px-3.5 py-2.5 text-xs text-ink-3">
        <Info className="h-4 w-4 shrink-0" />
        <span>
          <span className="font-semibold text-ink-2">Sample data.</span> The admin API doesn't cover this page yet, so
          changes here are kept in this browser tab only.
        </span>
      </p>

      <div className="rounded-2xl border border-card-edge bg-surface shadow-card">
        {/* Status tabs */}
        {config.tabs && (
          <div className="scroll-thin flex gap-1 overflow-x-auto border-b border-line px-4 pt-3">
            {['', ...config.tabs.values].map((v) => {
              const active = (query.filters[config.tabs.key] || '') === v;
              const count = v ? tabCounts[v] || 0 : items.length;
              return (
                <button
                  key={v || 'all'}
                  type="button"
                  onClick={() => dispatch(actions.setFilter({ key: config.tabs.key, value: v }))}
                  className={cn(
                    '-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-3 pb-3 text-sm font-medium transition',
                    active
                      ? 'border-navy text-navy'
                      : 'border-transparent text-ink-3 hover:text-ink',
                  )}
                >
                  {v || 'All'}
                  <span
                    className={cn(
                      'rounded-full px-2 py-0.5 text-xs',
                      active ? 'bg-navy-soft text-navy' : 'bg-surface-sunk text-ink-3',
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Toolbar */}
        <div className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1 lg:max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-3" />
            <input
              value={query.search}
              onChange={(e) => dispatch(actions.setSearch(e.target.value))}
              placeholder={config.searchPlaceholder || `Search ${config.title.toLowerCase()}…`}
              className={cn(inputClass, 'pl-9')}
            />
          </div>

          {config.filters?.length > 0 && (
            <>
              <Button
                variant="secondary"
                icon={SlidersHorizontal}
                className="lg:hidden"
                onClick={() => setShowFilters((s) => !s)}
              >
                Filters {activeFilterCount > 0 && `(${activeFilterCount})`}
              </Button>
              <div className={cn('flex-col gap-2 sm:flex-row sm:flex-wrap lg:flex', showFilters ? 'flex' : 'hidden')}>
                {config.filters.map((f) => (
                  <div key={f.key} className="w-full sm:w-auto sm:min-w-44">
                    <Select
                      aria-label={f.label}
                      value={query.filters[f.key] || ''}
                      onChange={(v) => dispatch(actions.setFilter({ key: f.key, value: v }))}
                      options={f.options}
                      emptyLabel={`${f.label}: All`}
                      className={cn(query.filters[f.key] && 'border-navy/40 bg-navy-soft/60')}
                    />
                  </div>
                ))}
              </div>
            </>
          )}

          {(query.search || activeFilterCount > 0) && (
            <Button variant="ghost" icon={X} onClick={() => dispatch(actions.clearFilters())}>
              Clear
            </Button>
          )}
        </div>

        {/* Bulk action bar */}
        {selected.length > 0 && (
          <div className="mx-4 mb-3 flex animate-fade-in flex-wrap items-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm text-white">
            <span className="font-medium">{selected.length} selected</span>
            <span className="mx-1 h-4 w-px bg-white/30" />
            {(config.bulkActions || []).map((a) => (
              <button
                key={a.label}
                type="button"
                onClick={() => {
                  dispatch(actions.updateMany({ ids: selected, patch: a.patch }));
                  toast(`${selected.length} records: ${a.label.toLowerCase()}`);
                  dispatch(actions.setSelected([]));
                }}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-medium hover:bg-white/15"
              >
                {a.icon && <a.icon className="h-4 w-4" />}
                {a.label}
              </button>
            ))}
            {config.deletable !== false && (
              <button
                type="button"
                onClick={() => setDialog({ type: 'delete', ids: selected })}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-medium hover:bg-white/15"
              >
                <Trash2 className="h-4 w-4" /> Delete
              </button>
            )}
            <button
              type="button"
              onClick={() => dispatch(actions.setSelected([]))}
              className="ml-auto rounded-lg px-2.5 py-1 hover:bg-white/15"
            >
              Clear selection
            </button>
          </div>
        )}

        <DataTable
          columns={config.columns}
          rows={pageRows}
          sort={query.sort}
          onSort={(k) => dispatch(actions.setSort(k))}
          selectable
          selected={selected}
          onToggle={(id) => dispatch(actions.toggleSelect(id))}
          onToggleAll={toggleAll}
          rowMenu={rowMenu}
          onRowClick={(row) => setDialog({ type: 'view', row })}
          emptyText={`No ${config.title.toLowerCase()} match your search`}
        />

        <Pagination
          page={page}
          pageSize={query.pageSize}
          total={filtered.length}
          onPageChange={(p) => dispatch(actions.setPage(p))}
          onPageSizeChange={(s) => dispatch(actions.setPageSize(s))}
        />
      </div>

      {/* View details */}
      <Modal
        open={dialog?.type === 'view'}
        onClose={close}
        title={`${config.singular} details`}
        subtitle={dialog?.row?.id}
        size="lg"
        footer={
          config.editable !== false && (
            <Button variant="secondary" icon={Pencil} onClick={() => openForm(dialog.row)}>
              Edit
            </Button>
          )
        }
      >
        {dialog?.row && (
          <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            {(config.fields.length ? config.fields : config.columns).map((f) => {
              const col = config.columns.find((c) => c.key === f.key);
              const value = dialog.row[f.key];
              return (
                <div key={f.key} className={cn(f.full && 'sm:col-span-2')}>
                  <dt className="text-xs font-medium tracking-wide text-ink-3 uppercase">{f.label}</dt>
                  <dd className="mt-1 text-sm text-ink">
                    {col?.render && !col.noDetailRender ? col.render(dialog.row) : value === '' || value == null ? '—' : String(value)}
                  </dd>
                </div>
              );
            })}
          </dl>
        )}
      </Modal>

      {/* Add / edit */}
      <Modal
        open={dialog?.type === 'form'}
        onClose={close}
        title={dialog?.row ? `Edit ${config.singular.toLowerCase()}` : `Add ${config.singular.toLowerCase()}`}
        subtitle={dialog?.row?.id}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" form="resource-form">
              {dialog?.row ? 'Save changes' : `Add ${config.singular.toLowerCase()}`}
            </Button>
          </>
        }
      >
        <form id="resource-form" onSubmit={submitForm} className="grid gap-4 sm:grid-cols-2" noValidate>
          {config.fields.map((f) => (
            <FormField
              key={f.key}
              field={f}
              value={form[f.key]}
              error={errors[f.key]}
              onChange={(v) => {
                setForm((prev) => ({ ...prev, [f.key]: v }));
                if (errors[f.key]) setErrors((prev) => ({ ...prev, [f.key]: undefined }));
              }}
            />
          ))}
        </form>
      </Modal>

      <ConfirmDialog
        open={dialog?.type === 'delete'}
        onClose={close}
        onConfirm={confirmDelete}
        title={dialog?.ids?.length > 1 ? `Delete ${dialog.ids.length} records?` : `Delete ${config.singular.toLowerCase()}?`}
        message={
          dialog?.ids?.length > 1
            ? `The ${dialog.ids.length} selected records will be permanently removed. This cannot be undone.`
            : `${dialog?.row?.name || dialog?.row?.title || dialog?.row?.service || dialog?.ids?.[0]} will be permanently removed. This cannot be undone.`
        }
      />
    </div>
  );
}
