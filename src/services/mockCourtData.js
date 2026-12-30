// Demo-backend routes for court data (admin guide, module 17): settings + usage, CNR codes, the court
// directory (with a full update that advances while you watch) and live-stream links.
// Shapes follow /docs/openapi.json. Used only when VITE_API_URL is unset.

const DAY = 864e5;

/** gov / nic / youtube / web (allahabadhighcourt.in), or null for a site that isn't allowed. */
function kindOfUrl(url) {
  try {
    const h = new URL(url).hostname.toLowerCase();
    if (/(^|\.)gov\.in$/.test(h)) return 'gov';
    if (/(^|\.)nic\.in$/.test(h)) return 'nic';
    if (/(^|\.)(youtube\.com|youtu\.be)$/.test(h)) return 'youtube';
    if (/(^|\.)allahabadhighcourt\.in$/.test(h)) return 'web';
  } catch {
    /* not a URL */
  }
  return null;
}
const STATE_CODE = { Maharashtra: 'MH', Goa: 'GA', Delhi: 'DL', Karnataka: 'KA', Gujarat: 'GJ' };
const RANGES = {
  dailyBudgetPaise: [0, 100000000], jobSharePct: [0, 100], refreshCooldownHours: [1, 168], snapshotFreshHours: [1, 720],
  syncHearingSoonDays: [1, 30], syncWeekDays: [1, 30], syncDefaultDays: [1, 60], syncDisposedDays: [1, 120], disposedSyncMonths: [0, 24],
};

export function createCourtDataDb({ uuid, courts, users }) {
  const iso = (ms) => new Date(Date.now() + ms).toISOString();
  const stateCode = (s) => STATE_CODE[s] || String(s || 'XX').slice(0, 2).toUpperCase();

  const envDefaults = {
    dailyBudgetPaise: 50000, jobSharePct: 40, refreshCooldownHours: 6, snapshotFreshHours: 12, syncHearingSoonDays: 1, syncWeekDays: 2,
    syncDefaultDays: 7, syncDisposedDays: 30, disposedSyncMonths: 3, orderPdfSource: 'order-md',
  };
  const overrides = { dailyBudgetPaise: 75000, syncDefaultDays: 5 };

  // CNR codes: state (2) + district (2) + number (2), e.g. MHPU01.
  const SOURCES = ['auto', 'auto', 'advocate', 'admin'];
  const establishments = courts.slice(0, 12).map((c, i) => ({
    code: `${stateCode(c.state)}${String(c.district || 'XX').replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase().padEnd(2, 'X')}${String((i % 9) + 1).padStart(2, '0')}`,
    source: SOURCES[i % SOURCES.length],
    providerCourtName: i % 5 === 3 ? null : `${c.name.replace(/,.*/, '')} ${i % 2 ? 'Court Complex' : 'Courts'}`.toUpperCase(),
    state: c.state, district: c.district, courtId: c.id, updatedAt: iso(-(i + 1) * DAY * 2),
  }));

  // Court directory: one complex per court plus a few not linked yet.
  const complexes = courts.slice(0, 14).map((c, i) => ({
    id: uuid(), stateCode: String(i % 3 === 0 ? 1 : 3), stateName: c.state, districtCode: String(10 + i), districtName: c.district,
    complexCode: String(1270000 + i * 37), complexName: `${c.district} District Court Complex`,
    courtId: i % 6 === 5 ? null : c.id, mappingSource: i % 6 === 5 ? null : i % 4 === 0 ? 'admin' : 'auto',
    courtrooms: 4 + (i * 3) % 17, courtroomsWithJudge: 2 + (i * 3) % 15, lastSyncedAt: iso(-((i % 8) + 1) * DAY), syncError: i === 7 ? 'eCourts returned no courtrooms for this complex.' : null,
  }));
  ['Taluka Court Complex, Wai', 'Civil Court Complex, Karad', 'Family Court Complex, Kalyan'].forEach((name, i) =>
    complexes.push({
      id: uuid(), stateCode: '1', stateName: 'Maharashtra', districtCode: String(40 + i), districtName: ['Satara', 'Satara', 'Thane'][i],
      complexCode: String(1279000 + i), complexName: name, courtId: null, mappingSource: null, courtrooms: 2 + i, courtroomsWithJudge: 1 + i,
      lastSyncedAt: iso(-3 * DAY), syncError: null,
    }));

  // The live-stream screens list the Supreme Court and High Courts first, so the demo adds a few.
  const addCourt = (name, kind, state, district) => {
    const c = {
      id: uuid(), name, kind, state, district, city: district, address: null, pincode: null, phone: null, ecourtsCode: null, parentCourtId: null,
      location: null, websiteUrl: null, ecourtsUrl: null, causeListUrl: null, displayBoardUrl: null, sourceUrl: null, saturdayRule: 'unknown',
      subordinateSaturdayRule: 'unknown', linksVerifiedAt: null, isActive: true, createdAt: iso(-60 * DAY), updatedAt: iso(-60 * DAY),
    };
    courts.push(c);
    return c;
  };
  const hc = courts[0];
  const sc = addCourt('Supreme Court of India', 'supreme_court', 'Delhi', 'New Delhi');
  const allahabad = addCourt('Allahabad High Court', 'high_court', 'Uttar Pradesh', 'Prayagraj');
  const delhi = addCourt('Delhi High Court', 'high_court', 'Delhi', 'New Delhi');
  const gujarat = addCourt('Gujarat High Court', 'high_court', 'Gujarat', 'Ahmedabad');

  // Links: type live_stream / vc_link / display_board; source admin (by hand) or discovered (found on the court site).
  const S = (court, type, title, url, extra = {}) => ({ courtId: court.id, type, title, url, ...extra });
  const streams = [
    S(sc, 'live_stream', 'Live court proceedings', 'https://www.sci.gov.in/live-streaming/', { source: 'admin' }),
    S(sc, 'display_board', 'Display board', 'https://cdb.sci.gov.in/', { source: 'admin' }),
    S(allahabad, 'live_stream', 'Court View: live courts', 'https://courtview2.allahabadhighcourt.in/courtview/', { source: 'discovered', sourcePageUrl: 'https://www.allahabadhighcourt.in/' }),
    S(allahabad, 'display_board', 'Cause list display board', 'https://www.allahabadhighcourt.in/display/', { source: 'discovered', sourcePageUrl: 'https://www.allahabadhighcourt.in/' }),
    S(hc, 'live_stream', 'Court hall 1 live (Chief Justice)', 'https://bombayhighcourt.nic.in/live/court1', { source: 'discovered', sourcePageUrl: 'https://bombayhighcourt.nic.in/' }),
    S(hc, 'live_stream', 'Official YouTube channel', 'https://www.youtube.com/@BombayHighCourtLive', { source: 'admin', isActive: false }),
    S(hc, 'vc_link', 'Join hearing: Court 5 (Webex)', 'https://bombayhighcourt.nic.in/vc/court5', { source: 'discovered', sourcePageUrl: 'https://bombayhighcourt.nic.in/vc.php' }),
    S(hc, 'display_board', 'Live display board', 'https://bombayhighcourt.nic.in/display', { source: 'discovered', failCount: 2, broken: true, sourcePageUrl: 'https://bombayhighcourt.nic.in/' }),
    S(delhi, 'vc_link', 'VC links for all courts', 'https://delhihighcourt.nic.in/vc-links', { source: 'admin' }),
  ].map((s, i) => ({
    id: uuid(), isActive: true, sortOrder: i % 3, failCount: 0, broken: false, createdAt: iso(-(i + 2) * DAY), updatedAt: iso(-(i + 1) * DAY), deletedAt: null,
    foundAt: s.source === 'discovered' ? iso(-(i + 3) * DAY) : null, lastCheckedAt: s.source === 'discovered' ? iso(-DAY / 2) : null,
    kind: kindOfUrl(s.url), ...s,
  }));

  // Last website search per court (Supreme Court + High Courts), plus courts we don't have.
  const discovery = [
    { courtId: sc.id, courtName: sc.name, homepageUrl: 'https://www.sci.gov.in/', status: 'error', error: 'The site answered 403 to our checker. Add links by hand.', lastRunAt: iso(-3 * DAY) },
    { courtId: allahabad.id, courtName: allahabad.name, homepageUrl: 'https://www.allahabadhighcourt.in/', status: 'found', lastRunAt: iso(-3 * DAY) },
    { courtId: hc.id, courtName: hc.name, homepageUrl: 'https://bombayhighcourt.nic.in/', status: 'found', lastRunAt: iso(-3 * DAY) },
    { courtId: delhi.id, courtName: delhi.name, homepageUrl: 'https://delhihighcourt.nic.in/', status: 'not_found', lastRunAt: iso(-3 * DAY) },
    { courtId: gujarat.id, courtName: gujarat.name, homepageUrl: 'https://gujarathighcourt.nic.in/', status: 'not_run', lastRunAt: null },
    { courtId: null, courtName: 'Orissa High Court', homepageUrl: 'https://www.orissahighcourt.nic.in/', status: 'missing_court', lastRunAt: null },
  ];

  const lastRun = { id: uuid(), trigger: 'job', status: 'done', requests: 412, errors: 3, startedAt: iso(-2 * DAY), finishedAt: iso(-2 * DAY + 5.4e6), steps: complexes.length, pending: 0, failed: 1 };

  return {
    envDefaults, overrides, establishments, complexes, streams, discovery, run: lastRun, settingsUpdatedAt: iso(-5 * DAY),
    topUsers: users.filter((u) => u.role === 'advocate').slice(0, 4).map((u, i) => ({ userId: u.id, name: u.fullName, paidTaps: 18 - i * 4, paise: (18 - i * 4) * 250 })),
  };
}

const JUDGES = [
  'Shri A. S. Kulkarni', 'Smt. R. P. Deshmukh', 'Shri M. N. Patil', 'Smt. S. V. Joshi', 'Shri K. R. Shinde', 'Smt. P. A. Gokhale',
  'Shri V. D. Pawar', 'Smt. N. S. Iyer', 'Shri H. G. Bhosale', 'Smt. L. M. Rao', 'Shri D. K. Jadhav', 'Smt. A. R. Menon',
];
const COURT_NAMES = ['Principal District Judge', 'Additional District Judge', 'Civil Judge (Senior Division)', 'Civil Judge (Junior Division)', 'Chief Judicial Magistrate', 'Judicial Magistrate First Class'];

/** Courtrooms for a demo complex: judges for `courtroomsWithJudge` of them, history, and one closed room. */
function makeRooms(c, uuid) {
  const DAY_MS = 864e5;
  const iso = (days) => new Date(Date.now() - days * DAY_MS).toISOString();
  const seed = Number(c.complexCode.slice(-3)) || 1;
  const rooms = Array.from({ length: c.courtrooms }, (_, i) => {
    const hasJudge = i < c.courtroomsWithJudge;
    const judge = JUDGES[(seed + i) % JUDGES.length];
    const before = JUDGES[(seed + i + 5) % JUDGES.length];
    const judges = hasJudge ? (i === 2 ? [judge, JUDGES[(seed + i + 3) % JUDGES.length]] : [judge]) : [];
    const label = judges.length ? judges.join(', ') : 'Judge not listed';
    const history = [
      { judges, judgeLabel: label, from: iso(40 + i * 9), to: null },
      ...(i % 3 !== 1 ? [{ judges: [before], judgeLabel: before, from: iso(400 + i * 20), to: iso(40 + i * 9) }] : []),
      ...(i % 4 === 0 ? [{ judges: [], judgeLabel: 'Judge not listed', from: iso(520 + i * 20), to: iso(400 + i * 20) }] : []),
    ];
    return {
      id: uuid(), courtNo: String(i + 1), courtName: `${COURT_NAMES[i % COURT_NAMES.length]}${i >= COURT_NAMES.length ? ` ${Math.floor(i / COURT_NAMES.length) + 1}` : ''}`,
      division: i % COURT_NAMES.length < 2 ? 'District' : 'Taluka', judges, judgeLabel: label, isActive: true,
      lastSeenAt: c.lastSyncedAt, updatedAt: c.lastSyncedAt, history,
    };
  });
  rooms.push({
    id: uuid(), courtNo: String(rooms.length + 1), courtName: 'Special Court (closed)', division: 'District', judges: [], judgeLabel: 'Judge not listed',
    isActive: false, lastSeenAt: iso(120), updatedAt: iso(120),
    history: [{ judges: [JUDGES[seed % JUDGES.length]], judgeLabel: JUDGES[seed % JUDGES.length], from: iso(700), to: iso(120) }],
  });
  return rooms;
}

/** Returns a response for the court-data routes, or undefined if the path isn't one of them. */
export function handleCourtData({ is, body, query, fail, invalid, log, uuid, now, page, courts, cdb }) {
  let m;
  const courtOf = (id) => courts.find((c) => c.id === id);
  const effective = () => Object.fromEntries(Object.keys(cdb.envDefaults).map((k) => [k, cdb.overrides[k] ?? cdb.envDefaults[k]]));
  const settings = () => ({
    effective: effective(), overrides: Object.fromEntries(Object.keys(cdb.envDefaults).map((k) => [k, cdb.overrides[k] ?? null])), envDefaults: { ...cdb.envDefaults },
    priceTier: 'payg', provider: 'ecourtsindia', flags: { orderAi: true, firPdf: false }, updatedAt: cdb.settingsUpdatedAt,
  });

  /* Settings + usage (super) */
  if (is('GET', '/court-data/settings')) return settings();
  if (is('PUT', '/court-data/settings')) {
    const b = body || {};
    const fields = [];
    Object.entries(b).forEach(([k, v]) => {
      if (k === 'orderPdfSource') {
        if (v !== null && !['order-md', 'order'].includes(v)) fields.push({ path: k, message: 'order-md or order.' });
      } else if (!RANGES[k]) fields.push({ path: k, message: 'Unknown setting.' });
      else if (v !== null && (!Number.isInteger(v) || v < RANGES[k][0] || v > RANGES[k][1])) fields.push({ path: k, message: `A whole number from ${RANGES[k][0]} to ${RANGES[k][1]}.` });
    });
    if (fields.length) return invalid(fields);
    Object.entries(b).forEach(([k, v]) => {
      if (v === null) delete cdb.overrides[k];
      else cdb.overrides[k] = v;
    });
    cdb.settingsUpdatedAt = now();
    log('court_data.settings_update', 'settings', null, { keys: Object.keys(b) });
    return settings();
  }
  if (is('GET', '/court-data/usage')) {
    const e = effective();
    const cap = e.dailyBudgetPaise;
    const jobCap = Math.round((cap * e.jobSharePct) / 100);
    const charged = Math.round(cap * 0.58);
    const reserved = 1500;
    const ist = new Date(Date.now() + 330 * 6e4);
    const day = ist.toISOString().slice(0, 10);
    const resetsAt = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() + 1) - 330 * 6e4).toISOString();
    const endpoints = (scale) => [
      { endpoint: 'case', calls: 340 * scale, providerCalls: 120 * scale, cacheHits: 220 * scale, chargedCalls: 112 * scale, paise: 112 * scale * 250 },
      { endpoint: 'order-md', calls: 96 * scale, providerCalls: 40 * scale, cacheHits: 56 * scale, chargedCalls: 38 * scale, paise: 38 * scale * 150 },
      { endpoint: 'cause-list', calls: 60 * scale, providerCalls: 14 * scale, cacheHits: 46 * scale, chargedCalls: 0, paise: 0 },
      { endpoint: 'court-directory', calls: 30 * scale, providerCalls: 30 * scale, cacheHits: 0, chargedCalls: 0, paise: 0 },
    ];
    const period = (scale) => {
      const rows = endpoints(scale);
      const spent = rows.reduce((s, r) => s + r.paise, 0);
      const calls = rows.reduce((s, r) => s + r.calls, 0);
      const hits = rows.reduce((s, r) => s + r.cacheHits, 0);
      return { spentPaise: spent, cacheHitPct: Math.round((hits / calls) * 1000) / 10, byEndpoint: rows, byTrigger: { job: { calls: Math.round(calls * 0.6), paise: Math.round(spent * 0.45) }, user: { calls: Math.round(calls * 0.4), paise: Math.round(spent * 0.55) } } };
    };
    return {
      budget: {
        day, capPaise: cap, jobSharePct: e.jobSharePct, jobCapPaise: jobCap, committedPaise: charged + reserved, jobCommittedPaise: Math.round(jobCap * 0.7),
        chargedPaise: charged, leftPaise: Math.max(0, cap - charged - reserved), calls: 526, chargedCalls: 150, refusedCalls: 0,
        alerted80At: null, alerted100At: null, resetsAt,
      },
      today: period(1),
      month: { ...period(24), from: `${day.slice(0, 8)}01` },
      topUsers: cdb.topUsers,
      links: { activeLinks: 1284, linkedCnrs: 1107, snapshots: 1093, pendingRefreshes: 3 },
    };
  }

  /* CNR codes (super, moderator) */
  const estView = (e) => {
    const c = courtOf(e.courtId);
    const { courtId, ...rest } = e;
    return { ...rest, court: { id: c.id, name: c.name, district: c.district ?? null, state: c.state } };
  };
  if (is('GET', '/court-establishments')) {
    if (query.source && !['auto', 'advocate', 'admin'].includes(query.source)) return invalid([{ path: 'source', message: 'auto, advocate or admin.' }]);
    let items = [...cdb.establishments].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    if (query.source) items = items.filter((e) => e.source === query.source);
    return page(items.map(estView), { ...query, limit: query.limit || 50 });
  }
  if ((m = is('PUT', '/court-establishments/:code'))) {
    if (!/^[A-Z]{4}[0-9]{2}$/.test(m.code)) return invalid([{ path: 'code', message: 'Like MHPU01.' }]);
    if (!courtOf(body?.courtId)) return invalid([{ path: 'courtId', message: 'Pick one of our courts.' }]);
    let e = cdb.establishments.find((x) => x.code === m.code);
    if (!e) {
      e = { code: m.code, providerCourtName: null, state: null, district: null };
      cdb.establishments.push(e);
    }
    Object.assign(e, { courtId: body.courtId, source: 'admin', updatedAt: now() });
    log('court_establishment.map', 'court_establishment', m.code);
    return estView(e);
  }

  /* Court directory (super, moderator; full update super) */
  const cxView = (c) => {
    const court = c.courtId ? courtOf(c.courtId) : null;
    const { courtId, rooms, ...rest } = c; // rooms: the demo's saved courtrooms, served by …/courtrooms only
    return { ...rest, court: court ? { id: court.id, name: court.name } : null };
  };
  const status = () => {
    // A running update advances a few steps each time someone looks.
    const r = cdb.run;
    if (r?.status === 'running') {
      const step = Math.min(r.pending, 3);
      r.steps += step;
      r.pending -= step;
      r.requests += step * 6;
      if (!r.pending) {
        Object.assign(r, { status: 'done', finishedAt: now() });
        cdb.complexes.forEach((c) => (c.lastSyncedAt = now()));
      }
    }
    const cx = cdb.complexes;
    return {
      providerEnabled: true,
      run: r ? { ...r } : null,
      complexes: {
        total: cx.length, mapped: cx.filter((c) => c.courtId).length, unmapped: cx.filter((c) => !c.courtId).length,
        adminMapped: cx.filter((c) => c.mappingSource === 'admin').length,
        syncedLast24h: cx.filter((c) => c.lastSyncedAt && Date.now() - Date.parse(c.lastSyncedAt) < DAY).length,
        withErrors: cx.filter((c) => c.syncError).length,
      },
      courtrooms: {
        total: cx.reduce((s, c) => s + c.courtrooms, 0), withJudge: cx.reduce((s, c) => s + c.courtroomsWithJudge, 0),
        judgeNotListed: cx.reduce((s, c) => s + c.courtrooms - c.courtroomsWithJudge, 0),
      },
    };
  };
  if (is('GET', '/court-directory/complexes')) {
    if (query.q !== undefined && String(query.q).length < 2) return invalid([{ path: 'q', message: 'At least 2 characters.' }]);
    let items = cdb.complexes;
    if (query.mapped === 'true') items = items.filter((c) => c.courtId);
    if (query.mapped === 'false') items = items.filter((c) => !c.courtId);
    if (query.state) items = items.filter((c) => c.stateCode === query.state);
    if (query.q) {
      const t = String(query.q).toLowerCase();
      items = items.filter((c) => (c.complexName || '').toLowerCase().includes(t) || c.complexCode.includes(t));
    }
    return page(items.map(cxView), { ...query, limit: query.limit || 50 });
  }
  if ((m = is('GET', '/court-directory/complexes/:id/courtrooms'))) {
    const c = cdb.complexes.find((x) => x.id === m.id);
    if (!c) return fail(404, 'NOT_FOUND', 'Complex not found.');
    if (!c.rooms) c.rooms = makeRooms(c, uuid);
    const rooms = query.includeInactive === 'true' ? c.rooms : c.rooms.filter((r) => r.isActive);
    const active = c.rooms.filter((r) => r.isActive);
    Object.assign(c, { courtrooms: active.length, courtroomsWithJudge: active.filter((r) => r.judges.length).length });
    return { complex: cxView(c), source: 'eCourts (via eCourtsIndia)', courtrooms: rooms };
  }
  if ((m = is('PUT', '/court-directory/complexes/:id/court'))) {
    const c = cdb.complexes.find((x) => x.id === m.id);
    if (!c) return fail(404, 'NOT_FOUND', 'Complex not found.');
    if (body?.courtId === undefined) return invalid([{ path: 'courtId', message: 'Required (null to unlink).' }]);
    if (body.courtId !== null && !courtOf(body.courtId)) return invalid([{ path: 'courtId', message: 'Pick one of our courts.' }]);
    Object.assign(c, { courtId: body.courtId, mappingSource: body.courtId ? 'admin' : null });
    log('court_directory.map', 'court_complex', c.id);
    return cxView(c);
  }
  if ((m = is('POST', '/court-directory/complexes/:id/refresh'))) {
    const c = cdb.complexes.find((x) => x.id === m.id);
    if (!c) return fail(404, 'NOT_FOUND', 'Complex not found.');
    // Demo: the refresh finds judges for vacant courtrooms (closing the old "not listed" entry in history).
    if (!c.rooms) c.rooms = makeRooms(c, uuid);
    c.rooms.filter((r) => r.isActive && !r.judges.length).forEach((r, i) => {
      const judge = JUDGES[(i + 7) % JUDGES.length];
      if (r.history[0]) r.history[0].to = now();
      r.history.unshift({ judges: [judge], judgeLabel: judge, from: now(), to: null });
      Object.assign(r, { judges: [judge], judgeLabel: judge, updatedAt: now() });
    });
    c.rooms.forEach((r) => r.isActive && (r.lastSeenAt = now()));
    const active = c.rooms.filter((r) => r.isActive);
    Object.assign(c, { lastSyncedAt: now(), syncError: null, courtrooms: active.length, courtroomsWithJudge: active.filter((r) => r.judges.length).length });
    log('court_directory.refresh', 'court_complex', c.id);
    return cxView(c);
  }
  if (is('POST', '/court-directory/sync')) {
    if (cdb.run?.status === 'running') return fail(409, 'COURT_DIRECTORY_RUNNING', 'A directory update is already running.');
    cdb.run = { id: uuid(), trigger: 'admin', status: 'running', requests: 0, errors: 0, startedAt: now(), finishedAt: null, steps: 0, pending: cdb.complexes.length, failed: 0 };
    log('court_directory.sync', 'court_directory', cdb.run.id);
    return status();
  }
  if (is('GET', '/court-directory/status')) return status();

  /* Live-stream links: grouped page (any admin), add / edit / hide / remove and website search (super, moderator) */
  const TYPES = ['live_stream', 'vc_link', 'display_board'];
  const kindOf = kindOfUrl;
  const checkUrl = (url, officialYoutube, court) => {
    if (!/^https:\/\//.test(url || '')) return 'Must be an https link.';
    const kind = kindOf(url);
    if (!kind) return 'Only *.gov.in, *.nic.in or the court’s official YouTube channel.';
    if (kind === 'youtube' && officialYoutube !== true) return 'Confirm the official YouTube channel (officialYoutube: true).';
    if (kind === 'web' && !/allahabad/i.test(court?.name || '')) return 'allahabadhighcourt.in is allowed only for the Allahabad High Court.';
    return null;
  };
  const platformOf = (s) => (s.kind === 'youtube' ? 'youtube' : 'website');
  const noteOf = (s) =>
    s.type === 'vc_link' ? 'Join from the court’s page (Webex / Zoom / Teams)'
      : s.type === 'display_board' ? 'Shows which case is being heard now'
        : platformOf(s) === 'youtube' ? 'Opens in the YouTube app' : 'Opens the court’s live-stream page';
  const statusOf = (s) => (!s.isActive ? 'hidden' : s.broken ? 'broken' : 'active');
  const courtRank = (c) => (c.kind === 'supreme_court' ? 0 : c.kind === 'high_court' ? 1 : 2);
  const live = () => cdb.streams.filter((s) => !s.deletedAt);
  const checkType = (t, fields) => t !== undefined && !TYPES.includes(t) && fields.push({ path: 'type', message: 'live_stream, vc_link or display_board.' });

  // Old flat shape (still returned by add / edit and the old list).
  const streamView = (s) => ({
    id: s.id, courtId: s.courtId, title: s.title, url: s.url, kind: s.kind, type: s.type, sortOrder: s.sortOrder, isActive: s.isActive,
    createdAt: s.createdAt, updatedAt: s.updatedAt,
  });
  const adminLinkView = (s) => ({
    title: s.title, url: s.url, type: s.type, platform: platformOf(s), note: noteOf(s), id: s.id, kind: s.kind, source: s.source,
    status: statusOf(s), failCount: s.failCount, lastCheckedAt: s.lastCheckedAt, foundAt: s.foundAt, sortOrder: s.sortOrder,
  });
  const discoveryView = (d) => {
    const c = d.courtId ? courtOf(d.courtId) : null;
    return {
      court: c ? { id: c.id, name: c.name, state: c.state } : null, courtName: d.courtName, homepageUrl: d.homepageUrl, status: d.status,
      error: d.error ?? null, lastRunAt: d.lastRunAt,
      links: live().filter((s) => s.courtId === d.courtId && s.source === 'discovered').map((s) => ({
        id: s.id, title: s.title, url: s.url, platform: platformOf(s), type: s.type, source: s.source, status: s.broken ? 'broken' : 'active',
        isActive: s.isActive, sourcePageUrl: s.sourcePageUrl ?? null, foundAt: s.foundAt, lastCheckedAt: s.lastCheckedAt, failCount: s.failCount,
      })),
    };
  };

  if (is('GET', '/live-streams')) {
    if (query.type && !TYPES.includes(query.type)) return invalid([{ path: 'type', message: 'live_stream, vc_link or display_board.' }]);
    if (query.status && !['active', 'broken', 'hidden'].includes(query.status)) return invalid([{ path: 'status', message: 'active, broken or hidden.' }]);
    if (query.q !== undefined && String(query.q).length < 2) return invalid([{ path: 'q', message: 'At least 2 characters.' }]);
    const searched = new Set(cdb.discovery.filter((d) => d.courtId && d.lastRunAt).map((d) => d.courtId));
    const ids = new Set([...live().map((s) => s.courtId), ...searched]);
    let rows = [...ids].map(courtOf).filter(Boolean).map((court) => {
      let links = live().filter((s) => s.courtId === court.id);
      if (query.type) links = links.filter((s) => s.type === query.type);
      if (query.status) links = links.filter((s) => statusOf(s) === query.status);
      const grouped = Object.fromEntries(TYPES.map((t) => [t, links.filter((s) => s.type === t).sort((a, b) => a.sortOrder - b.sortOrder).map(adminLinkView)]));
      const d = cdb.discovery.find((x) => x.courtId === court.id);
      return {
        court: { id: court.id, name: court.name, state: court.state, type: court.kind },
        links: grouped,
        discovery: d && d.lastRunAt ? { status: d.status, error: d.error ?? null, homepageUrl: d.homepageUrl, lastRunAt: d.lastRunAt } : null,
        count: links.length,
      };
    });
    // With a type / status filter only courts with matching links; without, searched courts show even with none.
    if (query.type || query.status) rows = rows.filter((r) => r.count);
    if (query.state) rows = rows.filter((r) => String(r.court.state).toLowerCase() === String(query.state).toLowerCase());
    if (query.q) rows = rows.filter((r) => r.court.name.toLowerCase().includes(String(query.q).toLowerCase()));
    rows.sort((a, b) => courtRank(courtOf(a.court.id)) - courtRank(courtOf(b.court.id)) || a.court.name.localeCompare(b.court.name));
    return { items: rows.map(({ count, ...r }) => r), nextCursor: null };
  }

  if (is('GET', '/court-live-streams/discovery')) return { items: cdb.discovery.map(discoveryView), nextCursor: null };
  if ((m = is('POST', '/court-live-streams/discovery/:courtId/run'))) {
    const d = cdb.discovery.find((x) => x.courtId === m.courtId);
    if (!d) return fail(404, 'NOT_FOUND', 'This court has no website search.');
    // Demo: a site that found nothing still finds nothing; one not run yet finds a live stream.
    if (d.status === 'not_run') {
      const c = courtOf(d.courtId);
      cdb.streams.push({
        id: uuid(), courtId: c.id, type: 'live_stream', title: 'Live streaming of court proceedings', url: `${d.homepageUrl.replace(/\/$/, '')}/live-streaming`,
        kind: kindOf(d.homepageUrl), source: 'discovered', sourcePageUrl: d.homepageUrl, isActive: true, broken: false, failCount: 0, sortOrder: 0,
        foundAt: now(), lastCheckedAt: now(), createdAt: now(), updatedAt: now(), deletedAt: null,
      });
      d.status = 'found';
    }
    d.lastRunAt = now();
    log('court_live_stream.discovery_run', 'court', d.courtId);
    return discoveryView(d);
  }

  if (is('GET', '/court-live-streams')) {
    let items = live().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (query.courtId) items = items.filter((s) => s.courtId === query.courtId);
    return page(items.map(streamView), { ...query, limit: query.limit || 50 });
  }
  if (is('POST', '/court-live-streams')) {
    const b = body || {};
    const fields = [];
    const court = courtOf(b.courtId);
    if (!court) fields.push({ path: 'courtId', message: 'Pick one of our courts.' });
    if (!String(b.title || '').trim() || String(b.title).length > 120) fields.push({ path: 'title', message: '1 to 120 characters.' });
    const urlProblem = checkUrl(b.url, b.officialYoutube, court);
    if (urlProblem) fields.push({ path: 'url', message: urlProblem });
    checkType(b.type, fields);
    if (b.sortOrder !== undefined && !(Number.isInteger(b.sortOrder) && b.sortOrder >= 0 && b.sortOrder <= 1000)) fields.push({ path: 'sortOrder', message: '0 to 1000.' });
    if (fields.length) return invalid(fields);
    const s = {
      id: uuid(), courtId: b.courtId, type: b.type ?? 'live_stream', title: b.title.trim(), url: b.url, kind: kindOf(b.url), sortOrder: b.sortOrder ?? 0,
      isActive: b.isActive ?? true, source: 'admin', broken: false, failCount: 0, foundAt: null, lastCheckedAt: null, createdAt: now(), updatedAt: now(), deletedAt: null,
    };
    cdb.streams.push(s);
    log('court_live_stream.create', 'court_live_stream', s.id);
    return streamView(s);
  }
  const findStream = (id) => cdb.streams.find((s) => s.id === id && !s.deletedAt);
  if ((m = is('PATCH', '/court-live-streams/:id'))) {
    const s = findStream(m.id);
    if (!s) return fail(404, 'NOT_FOUND', 'Link not found.');
    const b = body || {};
    const fields = [];
    if (b.title !== undefined && (!String(b.title).trim() || String(b.title).length > 120)) fields.push({ path: 'title', message: '1 to 120 characters.' });
    if (b.url !== undefined) {
      const urlProblem = checkUrl(b.url, b.officialYoutube, courtOf(s.courtId));
      if (urlProblem) fields.push({ path: 'url', message: urlProblem });
    }
    checkType(b.type, fields);
    if (b.sortOrder !== undefined && !(Number.isInteger(b.sortOrder) && b.sortOrder >= 0 && b.sortOrder <= 1000)) fields.push({ path: 'sortOrder', message: '0 to 1000.' });
    if (fields.length) return invalid(fields);
    ['title', 'url', 'sortOrder', 'isActive', 'type'].forEach((k) => b[k] !== undefined && (s[k] = k === 'title' ? b[k].trim() : b[k]));
    if (b.url !== undefined) Object.assign(s, { kind: kindOf(b.url), broken: false, failCount: 0 });
    s.updatedAt = now();
    log('court_live_stream.update', 'court_live_stream', s.id);
    return streamView(s);
  }
  if ((m = is('DELETE', '/court-live-streams/:id'))) {
    const s = findStream(m.id);
    if (!s) return fail(404, 'NOT_FOUND', 'Link not found.');
    s.deletedAt = now();
    log('court_live_stream.delete', 'court_live_stream', s.id);
    return null;
  }

  return undefined;
}
