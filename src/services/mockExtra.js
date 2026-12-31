// Demo-backend routes for: notifications, credits, SOS controls, court requests, limitation rules,
// reports, careers jobs, SOS monitor, legal updates, file uploads and background jobs.
// Shapes follow ADMIN_PANEL_API_GUIDE.md / the live OpenAPI spec. Used only when VITE_API_URL is unset.

const DAY = 864e5;
const ago = (ms) => new Date(Date.now() - ms).toISOString();
const ahead = (ms) => new Date(Date.now() + ms).toISOString();

/** Builds the seed data once, using the main demo db's users / advocates / courts. */
export function createExtraDb({ uuid, ME, users, advocates, courts }) {
  const advocateUsers = users.filter((u) => u.role === 'advocate');
  const clientUsers = users.filter((u) => u.role === 'client');
  const someone = (i) => users[i % users.length];

  const notifications = [
    ['verification.submitted', 'New enrolment to review', 'An advocate submitted their documents.'],
    ['verification.overdue', 'Enrolment waiting over 24 h', 'A submission has passed the 24-hour target.'],
    ['court_request.new', 'Court not listed', 'A user asked for a court that is missing.'],
    ['sos.false_alert', 'SOS reported as false alert', 'A responder reported an SOS as false.'],
    ['content.reported', 'Message reported', null],
    ['job.submitted', 'Job listing to review', 'A new careers listing is waiting.'],
    ['sos.unanswered', 'SOS with no responder', 'Nobody has accepted an SOS for 10 minutes.'],
    ['premium.payment_issue', 'Premium payment issue', null],
  ].map(([type, title, body], i) => ({
    id: uuid(), adminId: ME.id, type, title, body, data: {}, readAt: i > 4 ? ago(DAY) : null, createdAt: ago((i + 1) * 3.6e6 * 3),
  }));

  const courtRequests = [
    ['Civil Court (Jr. Div.), Wai', 'Maharashtra', 'Satara', 'Wai', 'Opened last year near the bus stand.'],
    ['Family Court, Kalyan', 'Maharashtra', 'Thane', 'Kalyan', null],
    ['JMFC Court, Ponda', 'Goa', 'North Goa', 'Ponda', 'Taluka court, I practise here.'],
    ['Consumer Commission, Nagpur', 'Maharashtra', 'Nagpur', 'Nagpur', null],
    ['Small Causes Court, Pune', 'Maharashtra', 'Pune', 'Pune', null],
    ['Sessions Court, Mapusa', 'Goa', 'North Goa', 'Mapusa', 'Not in the list.'],
  ].map(([name, state, district, city, note], i) => {
    const by = someone(i * 3);
    return {
      id: uuid(), name, state, district, city, note, status: i === 5 ? 'rejected' : 'pending', court: null,
      rejectReason: i === 5 ? 'Already listed as District and Sessions Court, North Goa.' : null,
      createdAt: ago((i + 1) * DAY * 0.7), decidedAt: i === 5 ? ago(DAY * 0.2) : null,
      requestedBy: { id: by.id, name: by.fullName, role: by.role }, decidedBy: i === 5 ? ME.id : null,
    };
  });

  const rule = (code, title, statuteRef, period, startEvent, status, extra = {}) => ({
    id: uuid(), code, title, statuteRef, period, startEvent, copyTimeExcludable: code.startsWith('LA-ART-1'), notes: null,
    status, isActive: true, source: 'Limitation Act 1963 (bare text)', approvedAt: status === 'approved' ? ago(DAY * 20) : null,
    approvedBy: status === 'approved' ? ME.id : null, createdAt: ago(DAY * 30), updatedAt: ago(DAY * 20), ...extra,
  });
  const periodText = (p) => (p.days ? `${p.days} days` : p.months % 12 === 0 ? `${p.months / 12} year${p.months === 12 ? '' : 's'}` : `${p.months} months`);
  const mkPeriod = (days, months) => {
    const p = { days: days ?? null, months: months ?? null };
    return { ...p, text: periodText(p) };
  };
  const limitationRules = [
    rule('LA-ART-113', 'Any suit for which no period is provided elsewhere', 'Limitation Act 1963, Art. 113', mkPeriod(null, 36), 'When the right to sue accrues', 'approved'),
    rule('LA-ART-54', 'Specific performance of a contract', 'Limitation Act 1963, Art. 54', mkPeriod(null, 36), 'The date fixed for performance', 'approved'),
    rule('LA-ART-116', 'Appeal to a High Court from any decree or order', 'Limitation Act 1963, Art. 116', mkPeriod(90), 'The date of the decree or order', 'approved'),
    rule('LA-ART-131', 'Revision under the Code of Civil Procedure', 'Limitation Act 1963, Art. 131', mkPeriod(90), 'The date of the decree or order', 'draft'),
    rule('NI-138-NOTICE', 'Notice after cheque dishonour', 'Negotiable Instruments Act 1881, s. 138(b)', mkPeriod(30), 'Receipt of the bank memo', 'draft'),
    rule('CPA-35', 'Consumer complaint', 'Consumer Protection Act 2019, s. 69', mkPeriod(null, 24), 'When the cause of action arises', 'approved', { isActive: false }),
  ];

  const job = (i, status) => {
    const poster = advocateUsers[i % advocateUsers.length];
    return {
      id: uuid(), title: ['Junior associate (civil)', 'Litigation intern', 'Associate, criminal practice', 'Legal researcher', 'Associate (property)', 'Intern, family law'][i],
      orgName: ['Patil & Associates', 'Chambers of Adv. Rao', 'Joshi Legal', 'Lex Research LLP', 'Kulkarni Law Office', 'Desai Chambers'][i],
      kind: ['associate', 'internship', 'associate', 'full_time', 'associate', 'internship'][i], city: ['Pune', 'Mumbai', 'Nagpur', 'Remote', 'Thane', 'Panaji'][i],
      location: null, workMode: i === 3 ? 'remote' : i === 4 ? 'hybrid' : 'on_site', practiceAreas: [['civil'], ['criminal', 'civil'], ['criminal'], ['civil', 'property'], ['property'], ['family']][i],
      payText: i % 2 ? 'Stipend ₹10,000 / month' : '₹25,000–35,000 / month', experienceText: i % 2 ? 'Law students (4th/5th year)' : '1–3 years',
      applyBy: null, publishedAt: status === 'live' ? ago(DAY * 3) : null, status, closedReason: status === 'closed' ? 'filled' : null,
      poster: { id: poster.id, name: poster.fullName, photoUrl: null, verified: poster.advocate?.status === 'verified', yearsAtBar: 4 + i },
      description: 'Drafting, research and court appearances before the district courts. Good written English and Marathi preferred. Send a short note about your interest.',
      court: { id: courts[i + 1].id, name: courts[i + 1].name, kind: courts[i + 1].kind, district: courts[i + 1].district, state: courts[i + 1].state, city: courts[i + 1].city, taluka: null, highCourt: null },
      createdAt: ago(DAY * (6 - i)), rejectReason: null, openReports: i === 1 ? 2 : 0,
    };
  };
  const careerJobs = [job(0, 'pending_review'), job(1, 'live'), job(2, 'pending_review'), job(3, 'live'), job(4, 'rejected'), job(5, 'closed')];
  careerJobs[4].rejectReason = 'Pay is not stated. Add a range and send it again.';

  const sender = (i) => {
    const u = someone(i * 7);
    return { id: u.id, name: u.fullName, role: u.role };
  };
  const report = (i, targetType, reason, status, extra) => ({
    id: uuid(), targetType, targetId: extra.targetId, reason, note: i % 2 ? 'Please check this.' : null, status, resolution: status === 'open' ? null : status === 'actioned' ? 'removed' : 'dismissed',
    reporter: { id: someone(i).id, name: someone(i).fullName }, createdAt: ago((i + 1) * 3.6e6 * 7), resolvedAt: status === 'open' ? null : ago(3.6e6),
    message: null, job: null, openRequest: null, ...extra.detail,
  });
  const msgId1 = uuid();
  const reqId = uuid();
  const reports = [
    report(0, 'message', 'harassment', 'open', { targetId: msgId1, detail: { message: { id: msgId1, chatKind: 'direct', kind: 'text', sender: sender(1), body: 'You will regret taking this case. Withdraw now.', location: null, file: null, sentAt: ago(DAY * 0.4), editedAt: null, deletedAt: null } } }),
    report(1, 'message', 'spam', 'open', { targetId: msgId1, detail: { message: { id: msgId1, chatKind: 'direct', kind: 'text', sender: sender(1), body: 'You will regret taking this case. Withdraw now.', location: null, file: null, sentAt: ago(DAY * 0.4), editedAt: null, deletedAt: null } } }),
    report(2, 'job', 'misleading', 'open', { targetId: careerJobs[1].id, detail: { job: { id: careerJobs[1].id, title: careerJobs[1].title, orgName: careerJobs[1].orgName, description: careerJobs[1].description, status: 'live', poster: { id: careerJobs[1].poster.id, name: careerJobs[1].poster.name } } } }),
    report(3, 'open_request', 'fake', 'open', { targetId: reqId, detail: { openRequest: { id: reqId, matterType: 'property_dispute', description: 'Need urgent help with a land dispute in Hinjewadi. Pay any amount.', areaText: 'Pune', status: 'open', acceptCount: 3, client: { id: clientUsers[0].id, name: clientUsers[0].fullName } } } }),
    report(4, 'message', 'spam', 'dismissed', { targetId: uuid(), detail: { message: { id: uuid(), chatKind: 'group', kind: 'text', sender: sender(4), body: null, location: null, file: null, sentAt: ago(DAY * 3), editedAt: null, deletedAt: null } } }),
  ];

  const statuses = ['active', 'responding', 'resolved', 'resolved', 'resolved', 'false_alert', 'cancelled', 'resolved'];
  const sos = Array.from({ length: 20 }, (_, i) => {
    const requester = advocateUsers[(i * 5) % advocateUsers.length];
    // Only the two newest are still open; older ones have ended.
    const past = statuses[i % statuses.length];
    const status = i < 2 ? (i === 0 ? 'active' : 'responding') : ['active', 'responding'].includes(past) ? 'resolved' : past;
    const createdAt = i < 2 ? ago((i + 1) * 6e5 * 1.5) : ago(DAY * (0.3 + i * 0.65));
    const accepted = status === 'active' ? 0 : 1 + (i % 3);
    // Search ring 1–7 km (the active one widens live in sosView). Admins only see that a message exists, never its content.
    const ring = status === 'active' ? 1 : Math.min(7, 2 + (i % 6));
    const messageType = [null, 'text', null, 'audio', null, 'both'][i % 6];
    return {
      id: uuid(), code: `SOS-${String(4120 - i)}`, status, category: i % 3 === 0 ? 'A' : 'B', band: ring, currentRingKm: ring, nextRingAt: null,
      hasMessage: Boolean(messageType), messageType, searchStartedAt: status === 'active' ? new Date().toISOString() : null,
      countdownEndsAt: createdAt, createdAt, activatedAt: createdAt, endedAt: ['resolved', 'cancelled', 'false_alert'].includes(status) ? ago(Date.now() - new Date(createdAt).getTime() - 1.8e6) : null,
      resolution: status === 'resolved' ? (i % 2 ? 'marked_safe' : 'admin_closed') : null,
      counts: { notified: 6 + i, seen: 4 + (i % 5), accepted, reached: status === 'resolved' ? Math.max(0, accepted - 1) : 0 },
      responders: Array.from({ length: accepted }, (__, k) => {
        const r = advocateUsers[(i + k + 3) % advocateUsers.length];
        return {
          id: r.id, name: r.fullName, photoUrl: null, status: k === 0 && status === 'resolved' ? 'reached' : 'on_the_way', distanceKm: 1.2 + k * 0.8, etaSec: 300 + k * 120,
          reachConfirmed: k === 0 && status === 'resolved', bandKm: Math.min(ring, 1 + k), // the ring in which this advocate was alerted
        };
      }),
      requester: { id: requester.id, name: requester.fullName, phone: requester.phone, role: requester.role },
      lastLocation: { lat: 18.52 + i * 0.01, lng: 73.85 + i * 0.008, at: createdAt },
      addressText: ['Shivajinagar Court, Pune', 'Near Bandra Family Court, Mumbai', 'Sitabuldi, Nagpur', 'Panaji Court Complex'][i % 4],
      note: i % 4 === 0 ? 'Being threatened outside the court room.' : null,
      falseAlertReports: i === 2 ? [{ id: uuid(), reporter: { id: someone(5).id, name: someone(5).fullName }, note: 'Requester said it was pressed by mistake.' }] : [],
      timeline: [
        { key: 'raised', label: 'SOS raised', at: createdAt },
        messageType ? { type: 'message_updated', at: ago(Date.now() - new Date(createdAt).getTime() - 2e4) } : null,
        // New lines: "Search widened to N km" every 15 s while nobody has accepted (no label: the panel words it).
        ...Array.from({ length: ring - 1 }, (__, k) => ({ type: 'ring_widened', km: k + 2, at: ago(Date.now() - new Date(createdAt).getTime() - (k + 1) * 15000) })),
        accepted ? { key: 'accepted', label: 'First responder accepted', at: ago(Date.now() - new Date(createdAt).getTime() - 2.4e5) } : null,
      ].filter(Boolean),
      calls: [],
    };
  });

  const updates = [
    ['Supreme Court on anticipatory bail without time limit', 'judgment', 'published', 'Supreme Court of India'],
    ['New e-filing rules for district courts in Maharashtra', 'notification', 'published', 'Bombay High Court'],
    ['Bar Council reminder: annual certificate of practice', 'bar_council', 'draft', null],
    ['Commercial courts: pre-institution mediation explained', 'legislation', 'archived', null],
  ].map(([title, category, status, court], i) => ({
    id: uuid(), title, category, source: 'Advo360 Editorial', excerpt: `${title}. What changes for advocates, in two minutes.`, court, readMins: 2 + i,
    bodyMd: `## What happened\n\n${title}.\n\n## What it means for you\n\n- Check your pending matters\n- Read the **full text** before relying on it\n\nSource: [official website](https://main.sci.gov.in/)`,
    sourceUrl: 'https://main.sci.gov.in/', file: null, updatedAt: ago(DAY * (i + 1)), status, version: 1 + i, publishedAt: status !== 'draft' ? ago(DAY * (i + 2)) : null,
    notifiedAt: status === 'published' ? ago(DAY * (i + 2)) : null, createdAt: ago(DAY * (i + 5)),
    // Blogs: written by an admin, optional cover image (coverFileId → coverImage in responses).
    sourceType: 'editorial', imageUrl: null, coverFileId: i < 2 ? `democover${i}` : null,
    authorId: i % 2 === 0 ? ME.id : 'demo-author-2', authorName: i % 2 === 0 ? null : 'Rohan Deshmukh',
    metaTitle: i === 0 ? 'Anticipatory bail without a time limit | Advo360' : null,
    metaDescription: i === 0 ? 'What the Supreme Court said about anticipatory bail, and what it means for your clients.' : null,
    canonicalUrl: null,
    metaLinks: i === 0 ? [{ label: 'Supreme Court of India', url: 'https://main.sci.gov.in/' }] : [],
  }));
  // Imported news (bodyMd null): photo, publisher and a link to the original article.
  [
    ['Competent care: on the High Court and the Maharashtra Homoeopathic (Amendment) Act', 'high_courts', 'published', 'The Hindu',
      'The striking down of Sections 2-5 of the Maharashtra Homoeopathic (Amendment) Act is effectively a referendum on the need for reasonable limits on State innovation vis-à-vis health-care delivery',
      'https://www.thehindu.com/opinion/editorial/competent-care-on-the-striking-down-of-the-maharashtra-homoeopathic-amendment-act/article71849141.ece',
      'https://www.thehindu.com/static/content/images/20260921062859/editorialLeadImg.jpg', 'bombay_hc', null],
    ['Supreme Court seeks Centre’s reply on plea over undertrial prisoners', 'supreme_court', 'pending', 'Indian Express',
      'A bench asked the Union government to respond within four weeks to a petition on the long detention of undertrials across States.',
      'https://indianexpress.com/', 'https://picsum.photos/seed/advo-court/800/450', 'supreme_court', null],
    ['Delhi High Court issues guidelines on e-filing of commercial suits', 'high_courts', 'rejected', 'LiveLaw',
      'Fresh practice directions cover page limits, bookmarking and the format of statements of truth for commercial suits.',
      'https://www.livelaw.in/', null, 'delhi_hc', 'Duplicate of an update we already published.'],
  ].forEach(([title, category, status, publisher, excerpt, url, imageUrl, matchedSearch, rejectReason], i) => {
    updates.unshift({
      id: uuid(), title, category, source: publisher, excerpt, court: null, readMins: 1, bodyMd: null, sourceUrl: url, file: null,
      status, version: 1, publishedAt: status === 'published' ? ago(3.6e6 * (12 + i)) : null, notifiedAt: null,
      createdAt: ago(3.6e6 * (2 + i)), updatedAt: ago(3.6e6 * (2 + i)),
      sourceType: 'news', publisher, originalUrl: url, imageUrl, attribution: 'Powered by NewsData.io', matchedSearch,
      // Full text as GNews sends it when the plan allows (only the first demo item has it).
      content: i === 0
        ? `${excerpt}.\n\nThe Bombay High Court struck down Sections 2 to 5 of the amendment, holding that the State could not allow practitioners to prescribe outside their own system of medicine without proper safeguards.\n\nThe Bench said reasonable limits on innovation in health-care delivery protect patients, and asked the State to frame rules after consulting the medical councils.`
        : null,
      bodyAvailable: i === 0 ? true : i === 1 ? false : null, author: null,
      importedAt: ago(3.6e6 * (2 + i)), reviewedAt: rejectReason ? ago(3.6e6) : null, rejectReason,
    });
  });
  const revisions = {};

  const backgroundJobs = {
    purgeMode: 'report',
    pushProvider: 'log',
    items: [
      ['reminders', 'Hearing and limitation reminders', '* * * * *', false, 'ok', { sent: 14 }],
      ['account_purge', 'Erase accounts deleted more than 30 days ago', '0 3 * * *', true, 'ok', { wouldDelete: 2 }],
      ['case_purge', 'Erase case data of erased accounts', '15 3 * * *', true, 'ok', { wouldDelete: 0 }],
      ['verification_retention', 'Delete enrolment documents after review + 90 days', '30 3 * * *', true, 'ok', { wouldDeleteFiles: 5 }],
      ['notification_retention', 'Delete read notifications older than 180 days', '0 4 * * *', true, 'failed', null],
      ['file_cleanup', 'Remove uploads that were never completed', '0 * * * *', true, 'ok', { wouldDelete: 1 }],
      ['courts_sync', 'Weekly courts sync from eCourts (off by default)', '0 2 * * 0', false, null, null],
    ].map(([name, description, schedule, destructive, lastStatus, lastReport], i) => ({
      name, description, schedule, enabled: name !== 'courts_sync', destructive,
      lastStartedAt: lastStatus ? ago(3.6e6 * (i + 1)) : null, lastFinishedAt: lastStatus ? ago(3.6e6 * (i + 1) - 4200) : null,
      lastStatus, lastReport, lastError: lastStatus === 'failed' ? 'timeout: query exceeded 30s' : null, runs: lastStatus ? 40 + i * 7 : 0,
    })),
  };

  const credits = {};
  const walletOf = (advocateId) => {
    if (!credits[advocateId]) {
      credits[advocateId] = [
        { id: uuid(), kind: 'starting', delta: 20, balanceAfter: 20, openRequestId: null, createdAt: ago(DAY * 40), note: null },
        { id: uuid(), kind: 'accept', delta: -2, balanceAfter: 18, openRequestId: uuid(), createdAt: ago(DAY * 12), note: null },
        { id: uuid(), kind: 'purchase', delta: 25, balanceAfter: 43, openRequestId: null, createdAt: ago(DAY * 8), note: 'Pack of 25' },
        { id: uuid(), kind: 'refund', delta: 2, balanceAfter: 45, openRequestId: uuid(), createdAt: ago(DAY * 2), note: 'Request removed as fake' },
      ].reverse();
    }
    return credits[advocateId];
  };

  return { notifications, courtRequests, limitationRules, careerJobs, reports, sos, updates, revisions, backgroundJobs, walletOf, sosState: {}, uploads: {}, periodText, advocates };
}

/** Returns a response for the extra routes, or undefined if the path isn't one of them. */
export function handleExtra(ctx) {
  const { method, is, body, query, fail, invalid, log, page, uuid, now, ME, db, x } = ctx;
  let m;

  /* Notifications (own only) */
  if (is('GET', '/notifications')) {
    let items = x.notifications.filter((n) => n.adminId === ME.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (query.unread === 'true') items = items.filter((n) => !n.readAt);
    if (query.unread === 'false') items = items.filter((n) => n.readAt);
    return page(items.map(({ adminId, ...n }) => n), query);
  }
  if (is('GET', '/notifications/unread-count')) return { count: x.notifications.filter((n) => n.adminId === ME.id && !n.readAt).length };
  if (is('POST', '/notifications/read')) {
    const all = body?.all === true;
    const ids = Array.isArray(body?.ids) ? body.ids : [];
    if (!all && (ids.length < 1 || ids.length > 100)) return invalid([{ path: 'ids', message: 'Send 1 to 100 ids, or all: true.' }]);
    let updated = 0;
    x.notifications.forEach((n) => {
      if (n.adminId === ME.id && !n.readAt && (all || ids.includes(n.id))) {
        n.readAt = now();
        updated += 1;
      }
    });
    return { updated };
  }
  if (is('POST', '/notifications/test')) {
    const u = db.users.find((y) => y.id === body?.userId && y.status !== 'deleted');
    if (!u) return fail(404, 'NOT_FOUND', 'User not found.');
    log('notification.test', 'user', u.id);
    return { notificationId: uuid(), provider: 'log', deliveries: [{ id: uuid(), status: 'skipped', target: 'a1b2c3', error: 'provider log: recorded, not sent' }] };
  }

  /* Credits (super) */
  if ((m = is('GET', '/advocates/:id/credits'))) {
    if (!db.advocates[m.id]) return fail(404, 'NOT_FOUND', 'Advocate not found.');
    const items = x.walletOf(m.id);
    log('advocate.credits_view', 'advocate', m.id);
    return { advocateId: m.id, balance: items[0]?.balanceAfter ?? 0, ...page(items, { ...query, limit: query.limit || 20 }) };
  }
  if ((m = is('POST', '/advocates/:id/credits'))) {
    if (!db.advocates[m.id]) return fail(404, 'NOT_FOUND', 'Advocate not found.');
    const delta = body?.delta;
    const fields = [];
    if (!Number.isInteger(delta) || delta === 0 || delta < -500 || delta > 500) fields.push({ path: 'delta', message: 'A whole number from −500 to 500, not 0.' });
    if (!String(body?.reason || '').trim()) fields.push({ path: 'reason', message: 'Required.' });
    if (fields.length) return invalid(fields);
    const items = x.walletOf(m.id);
    const balance = items[0]?.balanceAfter ?? 0;
    if (balance + delta < 0) return fail(409, 'CREDITS_INSUFFICIENT', 'Not enough credits.');
    items.unshift({ id: uuid(), kind: 'admin_adjust', delta, balanceAfter: balance + delta, openRequestId: null, createdAt: now(), note: body.reason });
    log('advocate.credits_adjust', 'advocate', m.id, { delta });
    return { advocateId: m.id, balance: balance + delta, ...page(items, { limit: 20 }) };
  }

  /* SOS controls on a user */
  const sosUser = (id) => db.users.find((u) => u.id === id);
  const stateOf = (id) => {
    x.sosState[id] = x.sosState[id] || { userId: id, sosSuspendedAt: null, cooldownUntil: null, limitLiftedUntil: null };
    return x.sosState[id];
  };
  if ((m = is('POST', '/users/:id/sos-suspend')) || (m = is('POST', '/users/:id/sos-unsuspend'))) {
    if (!sosUser(m.id)) return fail(404, 'NOT_FOUND', 'User not found.');
    const len = String(body?.reason || '').trim().length;
    if (len < 3 || len > 500) return invalid([{ path: 'reason', message: 'Write 3 to 500 characters.' }]);
    const st = stateOf(m.id);
    const suspend = ctx.path.endsWith('/sos-suspend');
    Object.assign(st, suspend ? { sosSuspendedAt: now() } : { sosSuspendedAt: null, cooldownUntil: null });
    log(suspend ? 'user.sos_suspend' : 'user.sos_unsuspend', 'user', m.id);
    return { ...st };
  }
  if ((m = is('POST', '/users/:id/sos-limit-lift'))) {
    if (!sosUser(m.id)) return fail(404, 'NOT_FOUND', 'User not found.');
    const st = stateOf(m.id);
    st.limitLiftedUntil = ahead(DAY);
    log('user.sos_limit_lift', 'user', m.id);
    return { ...st };
  }

  /* Court requests */
  const courtCard = (c) => ({ id: c.id, name: c.name, kind: c.kind, district: c.district, state: c.state, city: c.city, taluka: c.taluka ?? null, highCourt: null });
  if (is('GET', '/court-requests')) {
    const st = query.status || 'pending';
    const items = (st === 'all' ? x.courtRequests : x.courtRequests.filter((r) => r.status === st)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return page(items, { ...query, limit: query.limit || 50 });
  }
  const findReq = (id) => x.courtRequests.find((r) => r.id === id);
  if ((m = is('POST', '/court-requests/:id/approve')) || (m = is('POST', '/court-requests/:id/merge')) || (m = is('POST', '/court-requests/:id/reject'))) {
    const r = findReq(m.id);
    if (!r) return fail(404, 'NOT_FOUND', 'Request not found.');
    if (r.status !== 'pending') return fail(409, 'COURT_REQUEST_DECIDED', 'This request is already decided.');
    const action = ctx.path.split('/').pop();
    if (action === 'approve') {
      if (!body?.kind) return invalid([{ path: 'kind', message: 'Required.' }]);
      const name = body.name || r.name;
      const state = body.state || r.state;
      if (db.courts.some((c) => c.name.toLowerCase() === name.toLowerCase() && c.state === state)) return fail(409, 'COURT_EXISTS', 'A court with this name and state already exists.');
      const court = { id: uuid(), name, state, district: body.district ?? r.district, city: body.city ?? r.city, kind: body.kind, isActive: true, parentCourtId: null, saturdayRule: 'unknown', subordinateSaturdayRule: 'unknown', createdAt: now(), updatedAt: now(), websiteUrl: body.websiteUrl ?? null };
      db.courts.unshift(court);
      Object.assign(r, { status: 'approved', court: courtCard(court) });
    } else if (action === 'merge') {
      const c = db.courts.find((y) => y.id === body?.courtId && y.isActive);
      if (!c) return invalid([{ path: 'courtId', message: 'Pick an active court.' }]);
      Object.assign(r, { status: 'merged', court: courtCard(c) });
    } else {
      if (!String(body?.reason || '').trim()) return invalid([{ path: 'reason', message: 'Required.' }]);
      Object.assign(r, { status: 'rejected', rejectReason: body.reason });
    }
    Object.assign(r, { decidedAt: now(), decidedBy: ME.id });
    log(`court_request.${action}`, 'court_request', r.id);
    return { ...r };
  }

  /* Limitation rules */
  const ruleBody = (b, partial) => {
    const fields = [];
    const periods = ['days', 'months', 'years'].filter((k) => b[k] != null);
    if (!partial || periods.length) {
      if (periods.length !== 1) fields.push({ path: 'days', message: 'Give exactly one of days, months or years.' });
    }
    if (!partial) ['code', 'title', 'statuteRef'].forEach((k) => !String(b[k] || '').trim() && fields.push({ path: k, message: 'Required.' }));
    return fields;
  };
  const applyRule = (r, b) => {
    ['code', 'title', 'statuteRef', 'startEvent', 'copyTimeExcludable', 'notes', 'source', 'isActive'].forEach((k) => {
      if (b[k] !== undefined) r[k] = k === 'code' ? String(b[k]).toUpperCase() : b[k];
    });
    if (b.days != null || b.months != null || b.years != null) {
      const p = { days: b.days ?? null, months: b.years != null ? b.years * 12 : b.months ?? null };
      r.period = { ...p, text: x.periodText(p) };
    }
  };
  if (is('GET', '/limitation-rules')) {
    let items = [...x.limitationRules].sort((a, b) => a.code.localeCompare(b.code));
    if (query.status) items = items.filter((r) => r.status === query.status);
    if (query.q) {
      const t = String(query.q).toLowerCase();
      items = items.filter((r) => `${r.code} ${r.title} ${r.statuteRef}`.toLowerCase().includes(t));
    }
    return page(items, { ...query, limit: query.limit || 50 });
  }
  if (is('POST', '/limitation-rules/import')) {
    const rows = String(body || '').trim().split(/\r?\n/).slice(1).filter(Boolean);
    if (!rows.length) return invalid([{ path: 'file', message: 'The CSV file is empty.' }]);
    const out = rows.map((line, i) => {
      const [code, title, statuteRef, days, months] = line.split(',').map((c) => c.trim());
      const errors = [];
      if (!code || !title || !statuteRef) errors.push({ field: 'code', message: 'code, title and statute_ref are required' });
      if (Boolean(days) === Boolean(months)) errors.push({ field: 'period_days', message: 'Give exactly one of period_days / period_months' });
      const exists = x.limitationRules.some((r) => r.code === String(code).toUpperCase());
      return { row: i + 2, action: errors.length ? 'error' : exists ? 'update' : 'create', key: code || `row ${i + 2}`, changes: [], errors, warnings: [], data: { code, title, statuteRef, days: days ? Number(days) : null, months: months ? Number(months) : null } };
    });
    const count = (a) => out.filter((r) => r.action === a).length;
    const summary = { rows: out.length, create: count('create'), update: count('update'), unchanged: 0, errors: count('error') };
    const apply = String(query.apply) === 'true';
    if (apply && summary.errors) return fail(400, 'VALIDATION_FAILED', `${summary.errors} row(s) have errors. Nothing was saved.`);
    if (apply) {
      out.forEach(({ data }) => {
        let r = x.limitationRules.find((y) => y.code === data.code.toUpperCase());
        if (!r) {
          r = { id: uuid(), status: 'draft', isActive: true, copyTimeExcludable: false, notes: null, source: 'CSV import', startEvent: null, approvedAt: null, approvedBy: null, createdAt: now() };
          x.limitationRules.push(r);
        }
        applyRule(r, data);
        Object.assign(r, { status: 'draft', updatedAt: now() });
      });
      log('limitation_rule.import', 'limitation_rule', null, { rows: out.length });
    }
    return { applied: apply, summary, rows: out.map(({ data, ...rest }) => rest) };
  }
  if (is('POST', '/limitation-rules')) {
    const fields = ruleBody(body || {}, false);
    if (fields.length) return invalid(fields);
    if (x.limitationRules.some((r) => r.code === String(body.code).toUpperCase())) return fail(409, 'LIMITATION_RULE_EXISTS', 'A rule with this code exists.');
    const r = { id: uuid(), status: 'draft', isActive: true, copyTimeExcludable: false, notes: null, source: null, startEvent: null, approvedAt: null, approvedBy: null, createdAt: now(), updatedAt: now() };
    applyRule(r, body);
    x.limitationRules.push(r);
    log('limitation_rule.create', 'limitation_rule', r.id);
    return r;
  }
  const findRule = (id) => x.limitationRules.find((r) => r.id === id);
  if ((m = is('GET', '/limitation-rules/:id'))) return findRule(m.id) ?? fail(404, 'NOT_FOUND', 'Rule not found.');
  if ((m = is('PATCH', '/limitation-rules/:id'))) {
    const r = findRule(m.id);
    if (!r) return fail(404, 'NOT_FOUND', 'Rule not found.');
    if (!body || !Object.keys(body).length) return invalid([{ path: 'body', message: 'Change at least one field.' }]);
    const fields = ruleBody(body, true);
    if (fields.length) return invalid(fields);
    if (body.code && x.limitationRules.some((y) => y.id !== r.id && y.code === String(body.code).toUpperCase())) return fail(409, 'LIMITATION_RULE_EXISTS', 'Code in use.');
    const resets = ['days', 'months', 'years', 'startEvent', 'copyTimeExcludable'].some((k) => body[k] !== undefined);
    applyRule(r, body);
    if (resets && r.status === 'approved') Object.assign(r, { status: 'draft', approvedAt: null, approvedBy: null });
    r.updatedAt = now();
    log('limitation_rule.update', 'limitation_rule', r.id);
    return r;
  }
  if ((m = is('POST', '/limitation-rules/:id/approve'))) {
    const r = findRule(m.id);
    if (!r) return fail(404, 'NOT_FOUND', 'Rule not found.');
    if (!ME.roles.includes('super')) return fail(403, 'FORBIDDEN', 'Only a super admin can approve rules.');
    if (r.status !== 'approved') Object.assign(r, { status: 'approved', approvedAt: now(), approvedBy: ME.id, updatedAt: now() });
    log('limitation_rule.approve', 'limitation_rule', r.id);
    return r;
  }

  /* Reports */
  const summaryOf = ({ message, job, openRequest, ...rest }) => rest;
  if (is('GET', '/reports')) {
    let items = x.reports.filter((r) => r.status === (query.status || 'open'));
    if (query.targetType) items = items.filter((r) => r.targetType === query.targetType);
    return page(items.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(summaryOf), { ...query, limit: query.limit || 50 });
  }
  const findReport = (id) => x.reports.find((r) => r.id === id);
  if ((m = is('GET', '/reports/:id'))) {
    const r = findReport(m.id);
    if (!r) return fail(404, 'NOT_FOUND', 'Report not found.');
    log('report.view', 'report', r.id);
    return r;
  }
  if ((m = is('POST', '/reports/:id/resolve'))) {
    const r = findReport(m.id);
    if (!r) return fail(404, 'NOT_FOUND', 'Report not found.');
    if (!['dismiss', 'remove'].includes(body?.action)) return invalid([{ path: 'action', message: 'dismiss or remove' }]);
    if (r.status !== 'open') return fail(409, 'REPORT_ALREADY_RESOLVED', 'Already resolved.');
    const targets = body.action === 'remove' ? x.reports.filter((y) => y.targetId === r.targetId && y.status === 'open') : [r];
    targets.forEach((y) => {
      Object.assign(y, { status: body.action === 'remove' ? 'actioned' : 'dismissed', resolution: body.action === 'remove' ? 'removed' : 'dismissed', resolvedAt: now() });
      if (y.message) y.message = { ...y.message, body: null, file: null, deletedAt: body.action === 'remove' ? now() : y.message.deletedAt };
    });
    if (body.action === 'remove' && r.targetType === 'job') {
      const j = x.careerJobs.find((y) => y.id === r.targetId);
      if (j) Object.assign(j, { status: 'closed', closedReason: 'removed', rejectReason: body.note || 'Removed by a moderator.', openReports: 0 });
    }
    log(`report.${body.action}`, 'report', r.id);
    return r;
  }

  /* Careers jobs */
  if (is('GET', '/careers/jobs')) {
    const st = query.status || 'pending_review';
    const items = x.careerJobs.filter((j) => j.status === st).sort((a, b) => (st === 'pending_review' ? a.createdAt.localeCompare(b.createdAt) : b.createdAt.localeCompare(a.createdAt)));
    return page(items, { ...query, limit: query.limit || 50 });
  }
  const findJob = (id) => x.careerJobs.find((j) => j.id === id);
  if ((m = is('GET', '/careers/jobs/:id'))) {
    const j = findJob(m.id);
    if (!j) return fail(404, 'NOT_FOUND', 'Listing not found.');
    log('job.view', 'job', j.id);
    return j;
  }
  if ((m = is('POST', '/careers/jobs/:id/approve')) || (m = is('POST', '/careers/jobs/:id/reject')) || (m = is('POST', '/careers/jobs/:id/remove'))) {
    const j = findJob(m.id);
    if (!j) return fail(404, 'NOT_FOUND', 'Listing not found.');
    const action = ctx.path.split('/').pop();
    if (action !== 'approve') {
      const len = String(body?.reason || '').trim().length;
      if (len < 10 || len > 300) return invalid([{ path: 'reason', message: 'Write 10 to 300 characters.' }]);
    }
    if (action === 'approve' || action === 'reject') {
      if (j.status !== 'pending_review') return fail(409, 'JOB_STATE_CONFLICT', 'Not waiting for review.');
      Object.assign(j, action === 'approve' ? { status: 'live', publishedAt: now(), rejectReason: null } : { status: 'rejected', rejectReason: body.reason });
    } else {
      if (!['pending_review', 'live'].includes(j.status)) return fail(409, 'JOB_STATE_CONFLICT', 'Already closed.');
      Object.assign(j, { status: 'closed', closedReason: 'removed', rejectReason: body.reason, openReports: 0 });
      x.reports.filter((r) => r.targetId === j.id && r.status === 'open').forEach((r) => Object.assign(r, { status: 'actioned', resolution: 'removed', resolvedAt: now() }));
    }
    log(`job.${action}`, 'job', j.id);
    return j;
  }

  /* SOS monitor */
  const OPEN = ['countdown', 'active', 'responding'];
  if (is('GET', '/sos')) {
    let items = [...x.sos].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (query.status === 'open') items = items.filter((s) => OPEN.includes(s.status));
    else if (query.status) items = items.filter((s) => s.status === query.status);
    if (query.category) items = items.filter((s) => s.category === query.category);
    if (query.from) items = items.filter((s) => s.createdAt >= query.from);
    if (query.to) items = items.filter((s) => s.createdAt <= query.to);
    if (query.falseAlertReported === 'true') items = items.filter((s) => s.falseAlertReports.length);
    if (query.falseAlertReported === 'false') items = items.filter((s) => !s.falseAlertReports.length);
    return page(items.map(({ timeline, calls, ...s }) => ({ ...s, falseAlertReported: s.falseAlertReports.length > 0 })), { ...query, limit: query.limit || 50 });
  }
  const findSos = (id) => x.sos.find((s) => s.id === id);
  const sosView = ({ searchStartedAt, ...s }) => {
    const out = { ...s, falseAlertReported: s.falseAlertReports.length > 0 };
    // The demo's active SOS widens 1 km every 15 s from when the demo started, up to 7 km.
    if (searchStartedAt && s.status === 'active') {
      const steps = Math.floor((Date.now() - Date.parse(searchStartedAt)) / 15000);
      const ring = Math.min(7, 1 + steps);
      Object.assign(out, {
        currentRingKm: ring, band: ring,
        nextRingAt: ring < 7 ? new Date(Date.parse(searchStartedAt) + (steps + 1) * 15000).toISOString() : null,
        timeline: [
          ...s.timeline,
          ...Array.from({ length: ring - 1 }, (_, k) => ({ type: 'ring_widened', km: k + 2, at: new Date(Date.parse(searchStartedAt) + (k + 1) * 15000).toISOString() })),
        ],
      });
    }
    return out;
  };
  if ((m = is('GET', '/sos/:id'))) {
    const s = findSos(m.id);
    if (!s) return fail(404, 'NOT_FOUND', 'Incident not found.');
    log('sos.view', 'sos', s.id);
    return sosView(s);
  }
  if ((m = is('POST', '/sos/:id/close'))) {
    const s = findSos(m.id);
    if (!s) return fail(404, 'NOT_FOUND', 'Incident not found.');
    const len = String(body?.reason || '').trim().length;
    if (len < 3 || len > 500) return invalid([{ path: 'reason', message: 'Write 3 to 500 characters.' }]);
    if (!OPEN.includes(s.status)) return fail(409, 'SOS_ALREADY_ENDED', 'This SOS has already ended.');
    Object.assign(s, { status: 'resolved', resolution: 'admin_closed', endedAt: now() });
    s.timeline.push({ key: 'admin_closed', label: `Closed by an admin: ${body.reason}`, at: now() });
    log('sos.close', 'sos', s.id);
    return sosView(s);
  }
  if ((m = is('POST', '/sos/:id/false-alert/review'))) {
    const s = findSos(m.id);
    if (!s) return fail(404, 'NOT_FOUND', 'Incident not found.');
    if (!['confirm', 'dismiss'].includes(body?.decision)) return invalid([{ path: 'decision', message: 'confirm or dismiss' }]);
    if (!s.falseAlertReports.length) return fail(409, 'NO_FALSE_ALERT_REPORTS', 'Nothing to review.');
    if (body.decision === 'confirm') {
      Object.assign(s, { status: 'false_alert', endedAt: s.endedAt || now() });
      s.timeline.push({ key: 'false_alert', label: 'Confirmed as a false alert', at: now() });
    }
    s.falseAlertReports = [];
    log(`sos.false_alert_${body.decision}`, 'sos', s.id);
    return { ...sosView(s), requesterSuspended: false };
  }

  /* Legal updates: blogs (sourceType editorial, written by admins) and imported news (read-only) */
  // Editorial categories plus the ones imported news uses.
  const CATS = ['judgment', 'legislation', 'notification', 'court_practice', 'bar_council', 'other', 'supreme_court', 'high_courts'];
  const ready = (fileId, purpose) => x.uploads[fileId]?.complete && x.uploads[fileId].purpose === purpose;
  const checkUpdate = (b, partial) => {
    const fields = [];
    if (!partial || b.title !== undefined) {
      if (!String(b.title || '').trim()) fields.push({ path: 'title', message: 'Required.' });
      else if (String(b.title).length > 200) fields.push({ path: 'title', message: 'At most 200 characters.' });
    }
    if (!partial || b.category !== undefined) if (!CATS.includes(b.category)) fields.push({ path: 'category', message: 'Pick a category.' });
    if (!partial || b.excerpt !== undefined) {
      if (!String(b.excerpt || '').trim()) fields.push({ path: 'excerpt', message: 'Required.' });
      else if (String(b.excerpt).length > 300) fields.push({ path: 'excerpt', message: 'At most 300 characters.' });
    }
    if (!partial || b.bodyMd !== undefined) {
      if (!String(b.bodyMd || '').trim()) fields.push({ path: 'bodyMd', message: 'Required.' });
      else if (/<[a-z!/][^>]*>/i.test(b.bodyMd)) fields.push({ path: 'bodyMd', message: 'No HTML.' });
      else if (String(b.bodyMd).length > 20000) fields.push({ path: 'bodyMd', message: 'At most 20,000 characters.' });
      else if (/\]\((?!https:\/\/)[^)]*\)/.test(b.bodyMd)) fields.push({ path: 'bodyMd', message: 'Links must start with https://' });
    }
    if (b.sourceUrl && !String(b.sourceUrl).startsWith('https://')) fields.push({ path: 'sourceUrl', message: 'Links must be https.' });
    // SEO (blogs only, all optional): metaTitle ≤ 70, metaDescription ≤ 160, canonicalUrl https, metaLinks ≤ 10 unique.
    if (b.metaTitle && String(b.metaTitle).length > 70) fields.push({ path: 'metaTitle', message: 'At most 70 characters.' });
    if (b.metaDescription && String(b.metaDescription).length > 160) fields.push({ path: 'metaDescription', message: 'At most 160 characters.' });
    if (b.canonicalUrl && !/^https:\/\/\S+$/.test(b.canonicalUrl)) fields.push({ path: 'canonicalUrl', message: 'One https:// link.' });
    if (b.metaLinks !== undefined) {
      if (!Array.isArray(b.metaLinks)) fields.push({ path: 'metaLinks', message: 'A list of links.' });
      else {
        if (b.metaLinks.length > 10) fields.push({ path: 'metaLinks', message: 'At most 10 links.' });
        const seen = new Set();
        b.metaLinks.forEach((l, i) => {
          if (!String(l?.label || '').trim() || String(l.label).length > 80) fields.push({ path: `metaLinks.${i}.label`, message: '1 to 80 characters.' });
          if (!/^https:\/\/\S+$/.test(l?.url || '')) fields.push({ path: `metaLinks.${i}.url`, message: 'Must be an https:// link.' });
          else if (seen.has(l.url)) fields.push({ path: `metaLinks.${i}.url`, message: 'This link is listed twice.' });
          seen.add(l?.url);
        });
      }
    }
    return fields;
  };
  /** Ids that aren't a finished upload of the right kind → 422 FILE_NOT_READY. */
  const fileProblem = (b) =>
    (b.fileId && !ready(b.fileId, 'legal_update')) || (b.coverFileId && !ready(b.coverFileId, 'blog_cover'))
      ? fail(422, 'FILE_NOT_READY', 'That file is not a finished upload of the right kind. Upload it again.')
      : null;
  const withFiles = (u, b) => {
    if (b.fileId === null) u.file = null;
    else if (b.fileId) u.file = { id: b.fileId, sizeBytes: x.uploads[b.fileId].sizeBytes, sha256: x.uploads[b.fileId].sha256 };
    if (b.coverFileId !== undefined) u.coverFileId = b.coverFileId;
  };
  /** Response shape: author { id, name } and a short-lived cover link for blogs. */
  const viewUpdate = (u) => {
    const { authorId, authorName, coverFileId, ...rest } = u;
    if (u.sourceType === 'news') return { ...rest, metaTitle: null, metaDescription: null, canonicalUrl: null, metaLinks: [] };
    const coverImage = coverFileId
      ? { fileId: coverFileId, url: `https://picsum.photos/seed/${coverFileId}/1200/675`, expiresAt: ahead(9e5), mime: x.uploads[coverFileId]?.mime || 'image/jpeg' }
      : null;
    return {
      ...rest,
      author: authorId ? { id: authorId, name: authorId === ME.id ? ME.name : authorName } : null,
      coverImage,
      imageUrl: coverImage?.url ?? null,
    };
  };
  if (is('GET', '/updates')) {
    let items = [...x.updates].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    if (query.sourceType) items = items.filter((u) => (u.sourceType || 'editorial') === query.sourceType);
    if (query.status) items = items.filter((u) => u.status === query.status);
    return page(items.map(viewUpdate), { ...query, limit: query.limit || 20 });
  }
  if (is('POST', '/updates')) {
    const fields = checkUpdate(body || {}, false);
    if (fields.length) return invalid(fields);
    const problem = fileProblem(body);
    if (problem) return problem;
    const u = {
      id: uuid(), sourceType: 'editorial', title: body.title, category: body.category, source: body.source || 'Advo360 Editorial', excerpt: body.excerpt,
      court: body.court ?? null, readMins: Math.max(1, Math.round(String(body.bodyMd).split(/\s+/).length / 200)), bodyMd: body.bodyMd,
      sourceUrl: body.sourceUrl ?? null, file: null, coverFileId: null, imageUrl: null, authorId: ME.id, authorName: null,
      metaTitle: body.metaTitle || null, metaDescription: body.metaDescription || null, canonicalUrl: body.canonicalUrl ?? null, metaLinks: body.metaLinks ?? [],
      updatedAt: now(), status: 'draft', version: 1, publishedAt: null, notifiedAt: null, createdAt: now(),
    };
    withFiles(u, body);
    x.updates.unshift(u);
    log('update.create', 'update', u.id);
    return viewUpdate(u);
  }
  const findUpdate = (id) => x.updates.find((u) => u.id === id);
  if ((m = is('GET', '/updates/:id/revisions'))) {
    if (!findUpdate(m.id)) return fail(404, 'NOT_FOUND', 'Update not found.');
    return { items: [...(x.revisions[m.id] || [])].reverse() };
  }
  if ((m = is('GET', '/updates/:id'))) {
    const u = findUpdate(m.id);
    return u ? viewUpdate(u) : fail(404, 'NOT_FOUND', 'Update not found.');
  }
  if ((m = is('PATCH', '/updates/:id'))) {
    const u = findUpdate(m.id);
    if (!u) return fail(404, 'NOT_FOUND', 'Update not found.');
    if (u.sourceType === 'news') return fail(422, 'NEWS_FIELD_READ_ONLY', 'Imported news cannot be edited.');
    if (!Number.isInteger(body?.version)) return invalid([{ path: 'version', message: 'Required.' }]);
    if (body.version !== u.version) return fail(409, 'VERSION_CONFLICT', 'Someone else saved a newer version.');
    const fields = checkUpdate(body, true);
    if (fields.length) return invalid(fields);
    const problem = fileProblem(body);
    if (problem) return problem;
    (x.revisions[u.id] = x.revisions[u.id] || []).push({ version: u.version, snapshot: { title: u.title, excerpt: u.excerpt, bodyMd: u.bodyMd, category: u.category, court: u.court, source: u.source, sourceUrl: u.sourceUrl, metaTitle: u.metaTitle ?? null, metaDescription: u.metaDescription ?? null, canonicalUrl: u.canonicalUrl ?? null, metaLinks: u.metaLinks ?? [] }, adminId: ME.id, createdAt: now() });
    ['title', 'category', 'source', 'excerpt', 'bodyMd', 'court', 'sourceUrl', 'canonicalUrl', 'metaLinks'].forEach((k) => body[k] !== undefined && (u[k] = body[k]));
    // "" clears these two, like null.
    ['metaTitle', 'metaDescription'].forEach((k) => body[k] !== undefined && (u[k] = body[k] || null));
    withFiles(u, body);
    Object.assign(u, { version: u.version + 1, updatedAt: now(), readMins: Math.max(1, Math.round(String(u.bodyMd).split(/\s+/).length / 200)) });
    log('update.edit', 'update', u.id);
    return viewUpdate(u);
  }
  if ((m = is('DELETE', '/updates/:id'))) {
    const u = findUpdate(m.id);
    if (!u) return fail(404, 'NOT_FOUND', 'Update not found.');
    if (u.status === 'published') return fail(409, 'UPDATE_STATE_CONFLICT', 'Archive it first.');
    x.updates.splice(x.updates.indexOf(u), 1);
    log('update.delete', 'update', u.id);
    return null;
  }
  if ((m = is('POST', '/updates/:id/publish')) || (m = is('POST', '/updates/:id/archive')) || (m = is('POST', '/updates/:id/unpublish'))) {
    const u = findUpdate(m.id);
    if (!u) return fail(404, 'NOT_FOUND', 'Update not found.');
    const action = ctx.path.split('/').pop();
    if (action === 'publish') {
      if (body?.originalContent !== true) return invalid([{ path: 'originalContent', message: 'Confirm this is original content.' }]);
      if (u.status === 'published') return fail(409, 'UPDATE_STATE_CONFLICT', 'Already published.');
      Object.assign(u, { status: 'published', publishedAt: now(), notifiedAt: body.notify === false ? u.notifiedAt : now() });
      if (u.sourceType === 'news') Object.assign(u, { reviewedAt: now(), rejectReason: null });
    } else if (action === 'archive') Object.assign(u, { status: 'archived' });
    // Unpublish: a blog goes back to draft, imported news back to waiting for review.
    else Object.assign(u, { status: u.sourceType === 'news' ? 'pending' : 'draft' });
    u.updatedAt = now();
    log(`update.${action}`, 'update', u.id);
    return viewUpdate(u);
  }

  /* File uploads: legal update PDFs and blog cover images */
  if (is('POST', '/files/uploads')) {
    const fields = [];
    const cover = body?.purpose === 'blog_cover';
    if (!['legal_update', 'blog_cover'].includes(body?.purpose)) fields.push({ path: 'purpose', message: 'legal_update or blog_cover.' });
    else if (cover && !['image/jpeg', 'image/png', 'image/webp'].includes(body?.mime)) fields.push({ path: 'mime', message: 'JPG, PNG or WebP only.' });
    else if (!cover && body?.mime !== 'application/pdf') fields.push({ path: 'mime', message: 'PDF only.' });
    const max = cover ? 5242880 : 20971520;
    if (!Number.isInteger(body?.sizeBytes) || body.sizeBytes < 1 || body.sizeBytes > max) fields.push({ path: 'sizeBytes', message: cover ? 'Up to 5 MB.' : 'Up to 20 MB.' });
    if (!/^[0-9a-f]{64}$/.test(body?.sha256 || '')) fields.push({ path: 'sha256', message: 'A hex SHA-256.' });
    if (fields.length) return invalid(fields);
    const fileId = uuid();
    x.uploads[fileId] = { sizeBytes: body.sizeBytes, sha256: body.sha256, purpose: body.purpose, mime: body.mime, complete: false };
    return { fileId, uploadUrl: `demo://uploads/${fileId}`, method: 'PUT', headers: { 'Content-Type': body.mime }, expiresAt: ahead(9e5) };
  }
  if ((m = is('POST', '/files/:id/complete'))) {
    const f = x.uploads[m.id];
    if (!f) return fail(404, 'NOT_FOUND', 'Upload not found.');
    f.complete = true;
    return { id: m.id, sizeBytes: f.sizeBytes, sha256: f.sha256 };
  }

  /* Background jobs (super) */
  if (is('GET', '/jobs')) return x.backgroundJobs;

  return undefined;
}
