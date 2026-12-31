// Demo-backend routes for the website: contact-form messages and legal pages. Used only when VITE_API_URL is unset.

const DAY = 864e5;
const IST = 330 * 6e4;
const istDayStart = (date, add = 0) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + add) - IST).toISOString();
};

const PEOPLE = [
  ['Ravi Kumar', 'client', 'Pune', 'I need help with a property matter. My neighbour has built a wall on our shared land.'],
  ['Adv. Meera Joshi', 'advocate', 'Mumbai', 'I would like to know how to get my Digital ID verified faster. I submitted my documents last week.'],
  ['Sunil Patil', 'client', 'Nashik', 'My father got a notice from the bank about a loan. We want to talk to a lawyer before replying.'],
  ['Khanna & Associates', 'other', 'Delhi', 'We are a law firm with 12 advocates and want to know about a firm plan for the app.'],
  ['Priya Deshpande', 'client', null, 'Looking for help with a divorce case. Please call me in the evening after 6 pm.'],
  ['Adv. Rohit Shinde', 'advocate', 'Kolhapur', 'The cause list for Kolhapur district court is not showing in the app since Monday.'],
  ['Anita Rao', 'client', 'Bengaluru', 'I want to file a consumer complaint against an online shop that did not refund me.'],
  ['FREE MONEY!!!', 'other', null, 'Click here to win a prize, best SEO services cheap cheap cheap.'],
];

export function createWebsiteDb({ uuid }) {
  const iso = (ms) => new Date(Date.now() - ms).toISOString();
  const STATUSES = ['new', 'new', 'read', 'replied', 'new', 'read', 'replied', 'spam'];
  const contacts = Array.from({ length: 26 }, (_, i) => {
    const [name, senderType, city, message] = PEOPLE[i % PEOPLE.length];
    const status = STATUSES[i % STATUSES.length];
    const createdAt = iso(i * 0.7 * DAY + i * 3.1e6);
    const phone = `+9198${String(76543210 + i * 1111).slice(0, 8)}`;
    return {
      id: uuid(), senderType, name, phone, email: i % 3 === 1 ? null : `${name.toLowerCase().replace(/[^a-z]+/g, '.').replace(/^\.|\.$/g, '')}${i}@example.com`,
      city, message: i >= PEOPLE.length ? `${message} (follow-up ${Math.floor(i / PEOPLE.length)})` : message, status,
      consentAt: createdAt, internalNote: status === 'replied' ? 'Called back and shared the next steps.' : null,
      userAgent: i % 2 ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Safari/604.1' : 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/159.0',
      handledBy: ['read', 'replied', 'spam'].includes(status) ? { id: 'demo-admin-2', name: 'Rohan Deshmukh' } : null,
      handledAt: ['read', 'replied', 'spam'].includes(status) ? iso(i * 0.7 * DAY) : null,
      createdAt, updatedAt: createdAt,
    };
  });

  // The real server starts with these 7 as empty drafts; the demo publishes two to show versions.
  const by = { id: 'demo-admin-2', name: 'Rohan Deshmukh' };
  const page = (slug, title, extra = {}) => ({ slug, title, content: '', versions: [], updatedAt: iso(9 * DAY), updatedBy: by, ...extra });
  const privacyV1 = '# Privacy Policy\n\nWe collect only what we need to run Advo360.\n\n## What we collect\n\n- Your name and mobile number\n- Documents you upload\n\nQuestions? Write to [privacy@advsos360.com](mailto:privacy@advsos360.com).';
  const privacyV2 = `${privacyV1}\n\n## How long we keep it\n\nWe delete your data within 30 days after you delete your account.`;
  const termsV1 = '# Terms of Service\n\nBy using Advo360 you agree to these terms.\n\n## Your account\n\nKeep your login details safe.';
  const legal = [
    page('terms', 'Terms of Service', {
      content: `${termsV1}\n\n## Payments\n\nPlans renew until you cancel.`,
      versions: [{ version: 1, title: 'Terms of Service', content: termsV1, publishedAt: iso(20 * DAY), publishedBy: { id: 'demo-super', name: 'Priya Kulkarni' } }],
      updatedAt: iso(2 * DAY),
    }),
    page('privacy-policy', 'Privacy Policy', {
      content: privacyV2,
      versions: [
        { version: 2, title: 'Privacy Policy', content: privacyV2, publishedAt: iso(5 * DAY), publishedBy: { id: 'demo-super', name: 'Priya Kulkarni' } },
        { version: 1, title: 'Privacy Policy', content: privacyV1, publishedAt: iso(30 * DAY), publishedBy: { id: 'demo-super', name: 'Priya Kulkarni' } },
      ],
      updatedAt: iso(5 * DAY),
    }),
    page('refund-policy', 'Refund Policy'),
    page('community-guidelines', 'Community Guidelines'),
    page('disclaimer', 'Disclaimer'),
    page('delete-account', 'Delete your account'),
    page('about', 'About Advo360'),
  ];
  return { contacts, legal };
}

/** Very small Markdown → HTML for the demo's contentHtml (headings, lists, bold, links). */
function toHtml(md) {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const inline = (s) => esc(s).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\[([^\]]+)\]\(((?:https:\/\/|mailto:)[^)\s]+)\)/g, '<a href="$2">$1</a>');
  return md.split(/\n{2,}/).map((b) => {
    if (/^#\s/.test(b)) return `<h1>${inline(b.slice(2))}</h1>`;
    if (/^##\s/.test(b)) return `<h2>${inline(b.slice(3))}</h2>`;
    if (b.split('\n').every((l) => /^- /.test(l))) return `<ul>${b.split('\n').map((l) => `<li>${inline(l.slice(2))}</li>`).join('')}</ul>`;
    return `<p>${inline(b)}</p>`;
  }).join('');
}

/** Returns a response for the website routes, or undefined if the path isn't one of them. */
export function handleWebsite({ is, body, query, fail, invalid, log, now, page, ME, wdb }) {
  let m;
  const me = () => ({ id: ME.id, name: ME.name });

  /* Contact messages */
  const detail = (c) => ({ ...c });
  const row = ({ message, consentAt, internalNote, userAgent, handledBy, handledAt, ...c }) => ({
    ...c, messagePreview: message.length > 140 ? `${message.slice(0, 140)}…` : message,
  });
  if (is('GET', '/contact-submissions')) {
    const fields = [];
    if (query.status && !['new', 'read', 'replied', 'spam'].includes(query.status)) fields.push({ path: 'status', message: 'new, read, replied or spam.' });
    ['from', 'to'].forEach((k) => query[k] && !/^\d{4}-\d{2}-\d{2}$/.test(query[k]) && fields.push({ path: k, message: 'YYYY-MM-DD.' }));
    if (query.limit !== undefined && !(Number(query.limit) >= 1 && Number(query.limit) <= 50)) fields.push({ path: 'limit', message: '1 to 50.' });
    if (fields.length) return invalid(fields);
    let items = [...wdb.contacts].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (query.status) items = items.filter((c) => c.status === query.status);
    if (query.from) items = items.filter((c) => c.createdAt >= istDayStart(query.from));
    if (query.to) items = items.filter((c) => c.createdAt < istDayStart(query.to, 1));
    if (query.q) {
      const t = String(query.q).toLowerCase();
      const digits = t.replace(/\D/g, '');
      items = items.filter((c) => c.name.toLowerCase().includes(t) || (c.email || '').toLowerCase().includes(t) || (digits.length >= 3 && c.phone.includes(digits)));
    }
    return page(items.map(row), { ...query, limit: query.limit || 20 });
  }
  const findContact = (id) => wdb.contacts.find((c) => c.id === id);
  if ((m = is('GET', '/contact-submissions/:id'))) {
    const c = findContact(m.id);
    return c ? detail(c) : fail(404, 'NOT_FOUND', 'Message not found.');
  }
  if ((m = is('PATCH', '/contact-submissions/:id'))) {
    const c = findContact(m.id);
    if (!c) return fail(404, 'NOT_FOUND', 'Message not found.');
    const b = body || {};
    const fields = [];
    if (b.status === undefined && b.internalNote === undefined) fields.push({ path: 'status', message: 'Send status and/or internalNote.' });
    if (b.status !== undefined && !['new', 'read', 'replied', 'spam'].includes(b.status)) fields.push({ path: 'status', message: 'new, read, replied or spam.' });
    if (b.internalNote != null && String(b.internalNote).length > 2000) fields.push({ path: 'internalNote', message: 'At most 2000 characters.' });
    if (fields.length) return invalid(fields);
    if (b.status !== undefined) c.status = b.status;
    if (b.internalNote !== undefined) c.internalNote = b.internalNote || null;
    Object.assign(c, { handledBy: me(), handledAt: now(), updatedAt: now() });
    log('contact_submission.update', 'contact_submission', c.id);
    return detail(c);
  }

  /* Legal pages */
  const live = (p) => p.versions[0] || null;
  const summary = (p) => {
    const l = live(p);
    return {
      slug: p.slug, title: p.title, status: l ? 'published' : 'draft', version: l?.version ?? 0,
      hasUnpublishedChanges: !l || l.title !== p.title || l.content !== p.content,
      publishedAt: l?.publishedAt ?? null, updatedAt: p.updatedAt, updatedBy: p.updatedBy,
    };
  };
  const full = (p) => ({ ...summary(p), content: p.content, versions: p.versions.map(({ content, ...v }) => v) });
  const contentProblem = (c) =>
    c.length > 100000 ? 'At most 100,000 characters.'
      : /<[a-z!/][^>]*>/i.test(c) ? 'HTML is not allowed.'
        : /\]\((?!https:\/\/|mailto:)[^)]*\)/.test(c) ? 'Links must start with https:// or mailto:' : null;
  const find = (slug) => wdb.legal.find((p) => p.slug === slug);

  if (is('GET', '/legal-pages')) return { items: wdb.legal.map(summary), nextCursor: null };
  if (is('POST', '/legal-pages')) {
    const b = body || {};
    const fields = [];
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(b.slug || '') || b.slug.length > 80) fields.push({ path: 'slug', message: 'Lowercase letters, digits and single hyphens, up to 80.' });
    if (!String(b.title || '').trim()) fields.push({ path: 'title', message: 'Required.' });
    const problem = b.content ? contentProblem(b.content) : null;
    if (problem) fields.push({ path: 'content', message: problem });
    if (fields.length) return invalid(fields);
    if (find(b.slug)) return fail(409, 'SLUG_TAKEN', 'A page with this slug already exists.');
    const p = { slug: b.slug, title: b.title.trim(), content: b.content || '', versions: [], updatedAt: now(), updatedBy: me() };
    wdb.legal.push(p);
    log('legal_page.create', 'legal_page', p.slug);
    return full(p);
  }
  if ((m = is('GET', '/legal-pages/:slug/versions/:version'))) {
    const p = find(m.slug);
    const v = p?.versions.find((x) => x.version === Number(m.version));
    if (!v) return fail(404, 'NOT_FOUND', 'Version not found.');
    return { slug: p.slug, version: v.version, title: v.title, content: v.content, contentHtml: toHtml(v.content), publishedAt: v.publishedAt, publishedBy: v.publishedBy };
  }
  if ((m = is('POST', '/legal-pages/:slug/publish'))) {
    const p = find(m.slug);
    if (!p) return fail(404, 'NOT_FOUND', 'Page not found.');
    if (!p.content.trim()) return fail(422, 'EMPTY_CONTENT', 'The draft is empty.');
    const l = live(p);
    if (l && l.title === p.title && l.content === p.content) return fail(409, 'NOTHING_TO_PUBLISH', 'The draft is the same as the live version.');
    p.versions.unshift({ version: (l?.version ?? 0) + 1, title: p.title, content: p.content, publishedAt: now(), publishedBy: me() });
    log('legal_page.publish', 'legal_page', p.slug);
    return full(p);
  }
  if ((m = is('GET', '/legal-pages/:slug'))) {
    const p = find(m.slug);
    return p ? full(p) : fail(404, 'NOT_FOUND', 'Page not found.');
  }
  if ((m = is('PUT', '/legal-pages/:slug'))) {
    const p = find(m.slug);
    if (!p) return fail(404, 'NOT_FOUND', 'Page not found.');
    const b = body || {};
    const fields = [];
    if (!String(b.title || '').trim()) fields.push({ path: 'title', message: 'Required.' });
    const problem = contentProblem(String(b.content ?? ''));
    if (problem) fields.push({ path: 'content', message: problem });
    if (fields.length) return invalid(fields);
    Object.assign(p, { title: b.title.trim(), content: b.content ?? '', updatedAt: now(), updatedBy: me() });
    log('legal_page.save', 'legal_page', p.slug);
    return full(p);
  }
  if ((m = is('DELETE', '/legal-pages/:slug'))) {
    const p = find(m.slug);
    if (!p) return fail(404, 'NOT_FOUND', 'Page not found.');
    if (p.versions.length) return fail(409, 'PAGE_PUBLISHED', 'This page has been published and can’t be deleted.');
    wdb.legal.splice(wdb.legal.indexOf(p), 1);
    log('legal_page.delete', 'legal_page', p.slug);
    return null;
  }

  return undefined;
}
