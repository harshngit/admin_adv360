export const cn = (...classes) => classes.filter(Boolean).join(' ');

export function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

/** Hours since an ISO date (0 if missing or invalid). */
export const hoursSince = (value) => {
  const t = new Date(value).getTime();
  return Number.isNaN(t) ? 0 : (Date.now() - t) / 36e5;
};

/** ISO string → value for <input type="datetime-local"> in local time. */
export const toLocalInput = (value = new Date()) => {
  const d = new Date(value);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export const formatINR = (n) =>
  n === '' || n == null ? '—' : `₹${Number(n).toLocaleString('en-IN')}`;

export const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

/** Search + filter + sort a list using a resource slice's query. */
export function applyQuery(items, query, searchKeys = []) {
  const term = query.search.trim().toLowerCase();
  let rows = items;

  if (term) {
    rows = rows.filter((row) =>
      searchKeys.some((k) => String(row[k] ?? '').toLowerCase().includes(term)),
    );
  }

  Object.entries(query.filters).forEach(([key, value]) => {
    rows = rows.filter((row) => String(row[key]) === String(value));
  });

  if (query.sort.key) {
    const { key, dir } = query.sort;
    const mult = dir === 'asc' ? 1 : -1;
    rows = [...rows].sort((a, b) => {
      const av = a[key];
      const bv = b[key];
      if (av == null || av === '') return 1;
      if (bv == null || bv === '') return -1;
      if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * mult;
      return String(av).localeCompare(String(bv), 'en', { numeric: true }) * mult;
    });
  }

  return rows;
}

export function nextId(items, prefix, len = 4) {
  const max = items.reduce((m, it) => {
    const n = parseInt(String(it.id).split('-').pop(), 10);
    return Number.isNaN(n) ? m : Math.max(m, n);
  }, 0);
  return `${prefix}-${String(max + 1).padStart(len, '0')}`;
}

export function downloadCSV(filename, columns, rows) {
  const escape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const header = columns.map((c) => escape(c.label)).join(',');
  const body = rows.map((r) => columns.map((c) => escape(r[c.key])).join(',')).join('\n');
  const blob = new Blob([`${header}\n${body}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
