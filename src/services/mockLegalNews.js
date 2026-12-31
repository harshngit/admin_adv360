// Demo-backend routes for the legal-news import (GNews): status, run an import, filter lists, publisher
// blocklist and take-down. Used only when VITE_API_URL is unset.

const HOUR = 36e5;

export function createLegalNewsDb() {
  const ago = (ms) => new Date(Date.now() - ms).toISOString();
  const report = () => ({
    callsUsed: 7, fetched: 63, kept: 9, keptWithBody: 6, keptWithoutBody: 3,
    dropped: { no_keyword: 31, blocked_word: 9, duplicate: 8, too_old: 4, blocked_publisher: 2 },
    keptTitles: [
      'Supreme Court refuses to stay new bail guidelines', 'Bombay High Court orders survey of court complexes',
      'Rajya Sabha passes the Advocates (Amendment) Bill', 'Delhi HC: e-filing mandatory for commercial suits from March',
    ],
    droppedSamples: [
      { title: 'Cricket star’s wedding guest list revealed', reason: 'blocked_word' },
      { title: 'Top 10 smartphones under ₹20,000', reason: 'no_keyword' },
      { title: 'SC refuses to stay bail guidelines (copy)', reason: 'duplicate' },
    ],
    failedQueries: [],
    byQuery: [
      { query: 'supreme court', fetched: 10, kept: 3 }, { query: 'high court', fetched: 10, kept: 2 }, { query: 'bail OR FIR', fetched: 9, kept: 1 },
      { query: 'bar council', fetched: 6, kept: 1 }, { query: 'parliament bill law', fetched: 10, kept: 1 }, { query: 'legal reform', fetched: 8, kept: 1 },
      { query: 'nation (headlines)', fetched: 10, kept: 0 },
    ],
  });
  return {
    callsToday: 42, cap: 200, lastRunAt: ago(1.2 * HOUR), lastSuccessAt: ago(1.2 * HOUR), lastRun: report(), report,
    filters: {
      keywords: ['court', 'bail', 'judgment', 'advocate', 'lawyer', 'fir', 'tribunal', 'supreme court', 'high court', 'bar council'],
      politicsKeywords: ['election', 'polls', 'mla', 'mp', 'assembly', 'parliament', 'lok sabha', 'rajya sabha', 'cabinet', 'minister', 'governor', 'chief minister'],
      blockedWords: ['celebrity', 'cricket', 'gossip', 'dating', 'estranged wife', 'affair', 'bollywood'],
      allowedPhrases: ['corporate affairs', 'consumer affairs'],
      trustedPublishers: ['livelaw.in', 'barandbench.com', 'thehindu.com'],
    },
    blocked: [{ host: 'clickbaitnews.example', reason: 'Low-quality copies of other sites', createdAt: ago(9 * 24 * HOUR), hiddenItems: 4 }],
  };
}

const LISTS = ['keywords', 'politicsKeywords', 'allowedPhrases', 'blockedWords', 'trustedPublishers'];
const hostOf = (v) => {
  const s = String(v || '').trim();
  try {
    return new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return '';
  }
};

/** Returns a response for the legal-news routes, or undefined if the path isn't one of them. */
export function handleLegalNews({ is, body, query, fail, invalid, log, now, ndb, updates }) {
  let m;
  const newsOf = (host) => updates.filter((u) => u.sourceType === 'news' && hostOf(u.originalUrl || u.sourceUrl) === host);

  if (is('GET', '/legal-news/status')) {
    return {
      provider: 'gnews', keyConfigured: true, showFullContent: true, autoPublish: true, callsToday: ndb.callsToday, cap: ndb.cap,
      stoppedToday: ndb.callsToday >= ndb.cap, stopReason: ndb.callsToday >= ndb.cap ? 'quota' : null,
      lastRunAt: ndb.lastRunAt, lastSuccessAt: ndb.lastSuccessAt, lastRun: ndb.lastRun,
    };
  }
  if (is('POST', '/legal-news/import')) {
    if (ndb.callsToday + 7 > ndb.cap) return fail(429, 'RATE_LIMITED', 'Not enough GNews calls left today.');
    ndb.callsToday += 7;
    ndb.lastRun = { ...ndb.report(), kept: 2, keptWithBody: 2, keptWithoutBody: 0, keptTitles: ['Allahabad HC lists 40 new benches for January', 'Bar Council issues advisory on social media use'] };
    ndb.lastRunAt = now();
    ndb.lastSuccessAt = now();
    log('legal_news.import', 'legal_news', null);
    return ndb.lastRun;
  }
  if (is('GET', '/legal-news/filters')) return { ...ndb.filters };
  if (is('PUT', '/legal-news/filters')) {
    const b = body || {};
    const fields = [];
    Object.keys(b).forEach((k) => !LISTS.includes(k) && fields.push({ path: k, message: 'Unknown list.' }));
    LISTS.forEach((k) => {
      if (b[k] === undefined) return;
      if (!Array.isArray(b[k])) fields.push({ path: k, message: 'A list of words.' });
      else b[k].forEach((w, i) => (typeof w !== 'string' || !w.trim() || w.length > (k === 'trustedPublishers' ? 253 : 60)) && fields.push({ path: `${k}.${i}`, message: 'Too long or empty.' }));
    });
    if (Array.isArray(b.keywords) && !b.keywords.length) fields.push({ path: 'keywords', message: 'Keywords can’t be empty.' });
    if (fields.length) return invalid(fields);
    LISTS.forEach((k) => b[k] !== undefined && (ndb.filters[k] = [...new Set(b[k].map((w) => w.trim().toLowerCase()))]));
    log('legal_news.filters_update', 'legal_news', null, { lists: Object.keys(b) });
    return { ...ndb.filters };
  }
  if (is('GET', '/legal-news/publishers/blocked')) return { items: ndb.blocked.map((p) => ({ ...p, hiddenItems: p.hiddenItems + newsOf(p.host).length })) };
  if (is('POST', '/legal-news/publishers/blocked')) {
    const host = hostOf(body?.host);
    if (!host || !host.includes('.')) return invalid([{ path: 'host', message: 'A website name or link.' }]);
    if (ndb.blocked.some((p) => p.host === host)) return fail(409, 'ALREADY_BLOCKED', 'This publisher is already blocked.');
    const p = { host, reason: body.reason || null, createdAt: now(), hiddenItems: 0 };
    ndb.blocked.unshift(p);
    log('legal_news.publisher_block', 'legal_news', host);
    return { host, reason: p.reason, hiddenItems: newsOf(host).length };
  }
  if (is('DELETE', '/legal-news/publishers/blocked')) {
    const host = hostOf(query.host);
    const i = ndb.blocked.findIndex((p) => p.host === host);
    if (i === -1) return fail(404, 'NOT_FOUND', 'This publisher is not blocked.');
    ndb.blocked.splice(i, 1);
    log('legal_news.publisher_unblock', 'legal_news', host);
    return null;
  }
  if ((m = is('POST', '/legal-news/:id/takedown'))) {
    const u = updates.find((x) => x.id === m.id && x.sourceType === 'news');
    if (!u) return fail(404, 'NOT_FOUND', 'News item not found.');
    const reason = String(body?.reason || '').trim();
    if (!reason || reason.length > 300) return invalid([{ path: 'reason', message: 'Write a reason (up to 300 characters).' }]);
    if (u.status === 'rejected') return fail(409, 'ALREADY_TAKEN_DOWN', 'Already taken down.');
    Object.assign(u, { status: 'rejected', rejectReason: reason, reviewedAt: now(), updatedAt: now() });
    log('legal_news.takedown', 'update', u.id);
    return { id: u.id, status: 'rejected', reason };
  }
  return undefined;
}
