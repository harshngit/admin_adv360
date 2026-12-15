import {
  Archive, BadgeCheck, Briefcase, BookOpen, CalendarDays, CircleCheck, CircleX, CreditCard, EyeOff, Flag, Gavel, History,
  Landmark, Mail, MessageSquareText, PhoneCall, Plug, RotateCcw, Send, ShieldAlert, Siren,
  Timer, UserCog, Users,
} from 'lucide-react';
import Badge from '../components/ui/Badge';
import PersonCell from '../components/ui/PersonCell';
import { formatDate, formatDateTime, formatINR } from '../utils/helpers';

const CITIES = ['Mumbai', 'Pune', 'Nagpur', 'Nashik', 'Thane', 'Aurangabad', 'Kolhapur', 'Panaji', 'Margao', 'Solapur'];
const status = (key = 'status') => ({ key, label: 'Status', render: (r) => <Badge>{r[key]}</Badge> });
const muted = (v) => <span className="text-ink-3">{v || '—'}</span>;

/**
 * Pages backed by the admin API (see src/pages). roles mirror the API's permissions;
 * Super Admin always has access. App.jsx maps each key to its page component.
 */
export const livePages = [
  { key: 'users', path: '/users', title: 'App users', icon: Users, group: 'People', roles: ['Verifier', 'Moderator'] },
  { key: 'verifications', path: '/verifications', title: 'Verification queue', icon: BadgeCheck, group: 'People', roles: ['Verifier'] },
  { key: 'admins', path: '/admin-users', title: 'Admin users', icon: UserCog, group: 'People', roles: [] },
  { key: 'courts', path: '/courts', title: 'Courts', icon: Landmark, group: 'Legal data', roles: ['Moderator'] },
  { key: 'courtHolidays', path: '/court-holidays', title: 'Court holidays', icon: CalendarDays, group: 'Legal data', roles: ['Moderator'] },
  { key: 'auditLogs', path: '/audit-log', title: 'Audit log', icon: History, group: 'Setup', roles: [] },
];

/**
 * Pages the admin API does not cover yet. They run on local sample data through ResourcePage.
 * roles: which admin roles see the page (Super Admin always sees everything).
 */
export const resources = [
  /* ---------------------------- Operations ---------------------------- */
  {
    key: 'sosAlerts',
    path: '/sos-alerts',
    title: 'SOS alerts',
    searchPlaceholder: 'Search by alert ID, advocate, city…',
    singular: 'SOS alert',
    subtitle: 'Category A alerts with no response in 10 minutes escalate to the on-duty admin.',
    icon: Siren,
    group: 'Operations',
    roles: ['Moderator', 'Verifier'],
    idPrefix: 'SOS',
    creatable: false,
    searchKeys: ['id', 'advocate', 'city', 'nearestPolice'],
    tabs: { key: 'status', values: ['Active', 'Escalated', 'Responded', 'Resolved', 'False alarm'] },
    filters: [
      { key: 'category', label: 'Category', options: ['A', 'B', 'C'] },
      { key: 'city', label: 'City', options: CITIES },
      { key: 'barAlerted', label: 'Bar alerted', options: ['Yes', 'No'] },
    ],
    columns: [
      { key: 'id', label: 'Alert', render: (r) => <span className="font-mono text-xs font-medium text-ink">{r.id}</span> },
      { key: 'advocate', label: 'Advocate', render: (r) => <PersonCell name={r.advocate} sub={r.city} />, noDetailRender: true },
      { key: 'category', label: 'Cat.', render: (r) => <Badge dot={false}>{r.category}</Badge> },
      { key: 'nearestPolice', label: 'Nearest police' },
      { key: 'triggeredAt', label: 'Triggered', render: (r) => formatDateTime(r.triggeredAt) },
      { key: 'responseMins', label: 'Response', render: (r) => (r.responseMins == null ? <span className="font-medium text-oxblood">Waiting…</span> : `${r.responseMins} min`) },
      { key: 'status', label: 'Status', render: (r) => <Badge tone={r.status === 'Active' ? 'red' : undefined}>{r.status}</Badge> },
    ],
    fields: [
      { key: 'advocate', label: 'Advocate', required: true },
      { key: 'category', label: 'Category', type: 'select', options: ['A', 'B', 'C'], required: true },
      { key: 'city', label: 'City', type: 'select', options: CITIES },
      { key: 'nearestPolice', label: 'Nearest police station' },
      { key: 'triggeredAt', label: 'Triggered at', type: 'datetime-local' },
      { key: 'responseMins', label: 'Response time (min)', type: 'number' },
      { key: 'contactsAlerted', label: 'Trusted contacts alerted', type: 'number' },
      { key: 'barAlerted', label: 'Bar Association alerted', type: 'select', options: ['Yes', 'No'] },
      { key: 'status', label: 'Status', type: 'select', options: ['Active', 'Escalated', 'Responded', 'Resolved', 'False alarm'] },
    ],
    rowActions: (r) => [
      { label: 'Call advocate', icon: PhoneCall, patch: {}, toast: `Calling ${r.advocate}…`, toastTone: 'info' },
      { label: 'Escalate', icon: ShieldAlert, tone: 'danger', patch: { status: 'Escalated' }, toast: `${r.id} escalated to on-duty admin`, toastTone: 'error', hidden: !['Active'].includes(r.status) },
      { label: 'Alert Bar Association', icon: Send, patch: { barAlerted: 'Yes' }, toast: 'Bar Association alerted by SMS', hidden: r.barAlerted === 'Yes' },
      { label: 'Mark resolved', icon: CircleCheck, tone: 'success', patch: { status: 'Resolved', responseMins: r.responseMins ?? 5 }, toast: `${r.id} resolved`, hidden: r.status === 'Resolved' },
      { label: 'Mark false alarm', icon: EyeOff, patch: { status: 'False alarm' }, toast: `${r.id} marked as false alarm`, hidden: r.status === 'False alarm' },
    ],
    bulkActions: [{ label: 'Mark resolved', icon: CircleCheck, patch: { status: 'Resolved' } }],
  },
  {
    key: 'cases',
    path: '/cases',
    title: 'Cases',
    singular: 'Case',
    subtitle: 'Case diary entries across advocates. Entered manually until an eCourts feed is licensed.',
    icon: Briefcase,
    group: 'Operations',
    roles: ['Moderator'],
    idPrefix: 'CASE',
    searchKeys: ['caseNo', 'title', 'advocate', 'client', 'court'],
    tabs: { key: 'status', values: ['Open', 'Adjourned', 'Reserved', 'Disposed'] },
    filters: [
      { key: 'type', label: 'Type', options: ['Civil', 'Criminal', 'Family', 'Consumer', 'Property', 'Cheque bounce'] },
    ],
    columns: [
      { key: 'caseNo', label: 'Case no.', render: (r) => <span className="font-mono text-xs font-medium text-ink">{r.caseNo}</span> },
      { key: 'title', label: 'Title', render: (r) => <span className="font-medium text-ink">{r.title}</span> },
      { key: 'type', label: 'Type', hideBelow: '2xl' },
      { key: 'court', label: 'Court', render: (r) => <span className="block max-w-[11rem] truncate" title={r.court}>{r.court}</span> },
      { key: 'advocate', label: 'Advocate' },
      { key: 'nextHearing', label: 'Next hearing', render: (r) => formatDate(r.nextHearing) },
      status(),
    ],
    fields: [
      { key: 'caseNo', label: 'Case number', required: true },
      { key: 'title', label: 'Title', required: true, placeholder: 'Patil vs Joshi' },
      { key: 'type', label: 'Type', type: 'select', options: ['Civil', 'Criminal', 'Family', 'Consumer', 'Property', 'Cheque bounce'] },
      { key: 'court', label: 'Court', required: true },
      { key: 'advocate', label: 'Advocate', required: true },
      { key: 'client', label: 'Client' },
      { key: 'nextHearing', label: 'Next hearing', type: 'date' },
      { key: 'status', label: 'Status', type: 'select', options: ['Open', 'Adjourned', 'Reserved', 'Disposed'], default: 'Open' },
    ],
    rowActions: (r) => [
      { label: 'Mark disposed', icon: Archive, patch: { status: 'Disposed' }, toast: `${r.caseNo} marked disposed`, hidden: r.status === 'Disposed' },
      { label: 'Reopen', icon: RotateCcw, patch: { status: 'Open' }, toast: `${r.caseNo} reopened`, hidden: r.status !== 'Disposed' },
    ],
  },
  {
    key: 'reports',
    path: '/moderation',
    title: 'Moderation',
    singular: 'Report',
    subtitle: 'Network posts reported by users. Remove anything that reads as advertising under Bar Council rules.',
    icon: Flag,
    group: 'Operations',
    roles: ['Moderator'],
    idPrefix: 'RPT',
    creatable: false,
    searchKeys: ['excerpt', 'author', 'reportedBy', 'reason'],
    tabs: { key: 'status', values: ['Open', 'Removed', 'Dismissed'] },
    filters: [{ key: 'reason', label: 'Reason', options: ['Advertising', 'Abusive', 'Spam', 'Misinformation', 'Contempt risk'] }],
    columns: [
      { key: 'excerpt', label: 'Post', render: (r) => <span className="block max-w-[15rem] truncate text-ink">“{r.excerpt}”</span> },
      { key: 'author', label: 'Author' },
      { key: 'reason', label: 'Reason', render: (r) => <Badge tone="amber" dot={false}>{r.reason}</Badge> },
      { key: 'reports', label: 'Reports' },
      { key: 'reportedOn', label: 'Reported', render: (r) => formatDate(r.reportedOn) },
      status(),
    ],
    fields: [
      { key: 'excerpt', label: 'Post text', type: 'textarea', full: true, required: true },
      { key: 'author', label: 'Author' },
      { key: 'reportedBy', label: 'Reported by' },
      { key: 'reason', label: 'Reason', type: 'select', options: ['Advertising', 'Abusive', 'Spam', 'Misinformation', 'Contempt risk'] },
      { key: 'reports', label: 'Number of reports', type: 'number' },
      { key: 'reportedOn', label: 'Reported on', type: 'date' },
      { key: 'status', label: 'Status', type: 'select', options: ['Open', 'Removed', 'Dismissed'] },
    ],
    rowActions: (r) => [
      { label: 'Remove post', icon: EyeOff, tone: 'danger', patch: { status: 'Removed' }, toast: 'Post removed', toastTone: 'error', hidden: r.status === 'Removed' },
      { label: 'Dismiss report', icon: CircleCheck, tone: 'success', patch: { status: 'Dismissed' }, toast: 'Report dismissed', hidden: r.status === 'Dismissed' },
      { label: 'Warn author', icon: Mail, patch: {}, toast: `Warning sent to ${r.author}`, toastTone: 'info' },
    ],
    bulkActions: [
      { label: 'Remove', icon: EyeOff, patch: { status: 'Removed' } },
      { label: 'Dismiss', icon: CircleCheck, patch: { status: 'Dismissed' } },
    ],
  },

  /* ---------------------------- Legal data ---------------------------- */
  {
    key: 'barAssociations',
    path: '/bar-associations',
    title: 'Bar associations',
    singular: 'Bar association',
    subtitle: 'The SOS number receives text alerts when an advocate nearby triggers SOS.',
    icon: Gavel,
    group: 'Legal data',
    roles: ['Verifier'],
    idPrefix: 'BAR',
    searchKeys: ['name', 'city', 'secretary'],
    tabs: { key: 'status', values: ['Active', 'Pending'] },
    filters: [],
    columns: [
      { key: 'name', label: 'Association', render: (r) => <span className="font-medium text-ink">{r.name}</span> },
      { key: 'city', label: 'City' },
      { key: 'secretary', label: 'Secretary', render: (r) => <PersonCell name={r.secretary} sub={r.secretaryPhone} />, noDetailRender: true },
      { key: 'sosNumber', label: 'SOS number', render: (r) => r.sosNumber || <Badge tone="red">Missing</Badge> },
      { key: 'members', label: 'Members', render: (r) => r.members.toLocaleString('en-IN') },
      status(),
    ],
    fields: [
      { key: 'name', label: 'Name', required: true, full: true },
      { key: 'city', label: 'City', required: true },
      { key: 'secretary', label: "Secretary's name" },
      { key: 'secretaryPhone', label: "Secretary's mobile", type: 'tel' },
      { key: 'sosNumber', label: 'Number for SOS alerts', type: 'tel', required: true },
      { key: 'members', label: 'Members', type: 'number', default: 0 },
      { key: 'status', label: 'Status', type: 'select', options: ['Active', 'Pending'], default: 'Pending' },
    ],
    rowActions: (r) => [
      { label: 'Send test SOS SMS', icon: Send, patch: {}, toast: `Test SMS sent to ${r.sosNumber || 'secretary'}`, toastTone: 'info' },
      { label: 'Activate', icon: CircleCheck, tone: 'success', patch: { status: 'Active' }, toast: `${r.name} activated`, hidden: r.status === 'Active' },
    ],
  },
  {
    key: 'limitationRules',
    path: '/limitation-rules',
    title: 'Limitation rules',
    singular: 'Rule',
    subtitle: 'Draft list for the limitation calculator. A practising advocate must approve each rule.',
    icon: Timer,
    group: 'Legal data',
    roles: ['Verifier'],
    idPrefix: 'LIM',
    searchKeys: ['article', 'description', 'act'],
    tabs: { key: 'reviewStatus', values: ['Draft', 'Needs change', 'Approved'] },
    filters: [{ key: 'act', label: 'Act', options: ['Limitation Act, 1963', 'NI Act, 1881', 'Arbitration Act, 1996', 'Consumer Protection Act, 2019', 'CPC, 1908'] }],
    columns: [
      { key: 'article', label: 'Provision', render: (r) => <span className="font-mono text-xs font-medium text-ink">{r.article}</span> },
      { key: 'description', label: 'Description', render: (r) => <span className="block max-w-[15rem] truncate">{r.description}</span> },
      { key: 'period', label: 'Period', render: (r) => <span className="font-semibold text-ink">{r.period}</span> },
      { key: 'startsFrom', label: 'Time runs from', hideBelow: '2xl', render: (r) => <span className="block max-w-[14rem] truncate text-ink-3">{r.startsFrom}</span> },
      { key: 'act', label: 'Act' },
      { key: 'reviewStatus', label: 'Review', render: (r) => <Badge>{r.reviewStatus}</Badge> },
    ],
    fields: [
      { key: 'article', label: 'Article / section', required: true },
      { key: 'act', label: 'Act', type: 'select', required: true, options: ['Limitation Act, 1963', 'NI Act, 1881', 'Arbitration Act, 1996', 'Consumer Protection Act, 2019', 'CPC, 1908'] },
      { key: 'description', label: 'Description', required: true, full: true },
      { key: 'period', label: 'Period', required: true, placeholder: '3 years' },
      { key: 'startsFrom', label: 'Time runs from' },
      { key: 'reviewStatus', label: 'Review status', type: 'select', options: ['Draft', 'Needs change', 'Approved'], default: 'Draft' },
    ],
    rowActions: (r) => [
      { label: 'Approve rule', icon: CircleCheck, tone: 'success', patch: { reviewStatus: 'Approved' }, toast: `${r.article} approved`, hidden: r.reviewStatus === 'Approved' },
      { label: 'Request change', icon: RotateCcw, patch: { reviewStatus: 'Needs change' }, toast: `${r.article} sent back for changes`, hidden: r.reviewStatus === 'Needs change' },
    ],
    bulkActions: [{ label: 'Approve', icon: CircleCheck, patch: { reviewStatus: 'Approved' } }],
  },
  {
    key: 'bareActs',
    path: '/bare-acts',
    title: 'Bare acts',
    singular: 'Act',
    subtitle: 'The legal library. Old codes stay as reference, linked to the act that replaced them.',
    icon: BookOpen,
    group: 'Legal data',
    roles: ['Verifier'],
    idPrefix: 'ACT',
    searchKeys: ['name', 'shortName', 'replaces'],
    tabs: { key: 'status', values: ['Published', 'Draft', 'Repealed (reference)'] },
    filters: [],
    columns: [
      { key: 'name', label: 'Act', render: (r) => (
        <div>
          <p className="font-medium text-ink">{r.name}, {r.year}</p>
          <p className="text-xs text-ink-3">{r.shortName}</p>
        </div>
      ), noDetailRender: true },
      { key: 'replaces', label: 'Replaces', render: (r) => muted(r.replaces) },
      { key: 'sections', label: 'Sections' },
      { key: 'pdf', label: 'PDF', render: (r) => <span className="font-mono text-xs text-navy">{r.pdf}</span> },
      status(),
    ],
    fields: [
      { key: 'name', label: 'Act name', required: true, full: true },
      { key: 'shortName', label: 'Short name', required: true },
      { key: 'year', label: 'Year', type: 'number', required: true },
      { key: 'replaces', label: 'Replaces (old act)' },
      { key: 'sections', label: 'Number of sections', type: 'number' },
      { key: 'pdf', label: 'PDF file name' },
      { key: 'status', label: 'Status', type: 'select', options: ['Published', 'Draft', 'Repealed (reference)'], default: 'Draft' },
    ],
    rowActions: (r) => [
      { label: 'Publish', icon: CircleCheck, tone: 'success', patch: { status: 'Published' }, toast: `${r.shortName} published`, hidden: r.status === 'Published' },
      { label: 'Unpublish', icon: EyeOff, patch: { status: 'Draft' }, toast: `${r.shortName} moved to draft`, hidden: r.status !== 'Published' },
    ],
  },

  /* ------------------------------ Revenue ----------------------------- */
  {
    key: 'subscriptions',
    path: '/subscriptions',
    title: 'Subscriptions',
    singular: 'Subscription',
    subtitle: 'Premium plans bought through the App Store and Google Play.',
    icon: CreditCard,
    group: 'Revenue',
    roles: [],
    idPrefix: 'SUB',
    creatable: false,
    searchKeys: ['subscriber', 'id'],
    tabs: { key: 'status', values: ['Active', 'Grace period', 'Cancelled', 'Expired'] },
    filters: [
      { key: 'plan', label: 'Plan', options: ['Monthly', 'Yearly'] },
      { key: 'platform', label: 'Platform', options: ['Android', 'iOS'] },
    ],
    columns: [
      { key: 'subscriber', label: 'Subscriber', render: (r) => <PersonCell name={r.subscriber} sub={r.id} />, noDetailRender: true },
      { key: 'plan', label: 'Plan' },
      { key: 'platform', label: 'Platform' },
      { key: 'amount', label: 'Amount', render: (r) => <span className="font-medium text-ink">{formatINR(r.amount)}</span> },
      { key: 'startDate', label: 'Started', render: (r) => formatDate(r.startDate) },
      { key: 'renewsOn', label: 'Renews', render: (r) => formatDate(r.renewsOn) },
      status(),
    ],
    fields: [
      { key: 'subscriber', label: 'Subscriber', required: true },
      { key: 'plan', label: 'Plan', type: 'select', options: ['Monthly', 'Yearly'] },
      { key: 'platform', label: 'Platform', type: 'select', options: ['Android', 'iOS'] },
      { key: 'amount', label: 'Amount (₹)', type: 'number' },
      { key: 'startDate', label: 'Start date', type: 'date' },
      { key: 'renewsOn', label: 'Renews on', type: 'date' },
      { key: 'status', label: 'Status', type: 'select', options: ['Active', 'Grace period', 'Cancelled', 'Expired'] },
    ],
    rowActions: (r) => [
      { label: 'Cancel renewal', icon: CircleX, tone: 'danger', patch: { status: 'Cancelled' }, toast: 'Renewal cancelled', toastTone: 'error', hidden: r.status !== 'Active' },
    ],
    deletable: false,
  },

  /* ------------------------------- Setup ------------------------------ */
  {
    key: 'templates',
    path: '/message-templates',
    title: 'Message templates',
    singular: 'Template',
    subtitle: 'SMS templates must be registered on the DLT portal under sender ID ADVSOS before any SMS is delivered.',
    icon: MessageSquareText,
    group: 'Setup',
    roles: [],
    idPrefix: 'TPL',
    searchKeys: ['name', 'content', 'usedFor'],
    tabs: { key: 'status', values: ['Draft', 'Submitted', 'Approved', 'Rejected'] },
    filters: [{ key: 'channel', label: 'Channel', options: ['SMS', 'Email'] }],
    columns: [
      { key: 'name', label: 'Template', render: (r) => (
        <div>
          <p className="font-medium text-ink">{r.name}</p>
          <p className="max-w-[16rem] truncate text-xs text-ink-3">{r.content}</p>
        </div>
      ), noDetailRender: true },
      { key: 'channel', label: 'Channel', render: (r) => <Badge tone={r.channel === 'SMS' ? 'blue' : 'violet'} dot={false}>{r.channel}</Badge> },
      { key: 'usedFor', label: 'Used for' },
      { key: 'dltTemplateId', label: 'DLT ID', render: (r) => (r.dltTemplateId ? <span className="font-mono text-xs">{r.dltTemplateId}</span> : muted(r.channel === 'SMS' ? 'Not registered' : 'n/a')) },
      status(),
    ],
    fields: [
      { key: 'name', label: 'Template name', required: true },
      { key: 'channel', label: 'Channel', type: 'select', options: ['SMS', 'Email'], default: 'SMS' },
      { key: 'senderId', label: 'Sender', default: 'ADVSOS' },
      { key: 'dltTemplateId', label: 'DLT template ID' },
      { key: 'content', label: 'Message wording', type: 'textarea', required: true, full: true },
      { key: 'usedFor', label: 'Used for' },
      { key: 'status', label: 'Status', type: 'select', options: ['Draft', 'Submitted', 'Approved', 'Rejected'], default: 'Draft' },
    ],
    rowActions: (r) => [
      { label: 'Mark submitted to DLT', icon: Send, patch: { status: 'Submitted' }, toast: `${r.name} marked submitted`, hidden: r.status !== 'Draft' || r.channel !== 'SMS' },
      { label: 'Mark approved', icon: CircleCheck, tone: 'success', patch: { status: 'Approved' }, toast: `${r.name} approved`, hidden: r.status === 'Approved' },
    ],
  },
  {
    key: 'integrations',
    path: '/integrations',
    title: 'Integrations & accounts',
    singular: 'Integration',
    subtitle: "Every account opened in the company's name, with ASYNK added as a team member.",
    icon: Plug,
    group: 'Setup',
    roles: [],
    idPrefix: 'INT',
    idLength: 2,
    searchKeys: ['service', 'setup', 'neededFor'],
    tabs: { key: 'status', values: ['Not started', 'In progress', 'Done'] },
    filters: [{ key: 'owner', label: 'Owner', options: ['Client', 'ASYNK'] }],
    columns: [
      { key: 'service', label: 'Service', render: (r) => (
        <div>
          <p className="font-medium text-ink">{r.service}</p>
          <p className="max-w-[16rem] truncate text-xs text-ink-3">{r.setup}</p>
        </div>
      ), noDetailRender: true },
      { key: 'neededFor', label: 'Needed for' },
      { key: 'owner', label: 'Owner' },
      status(),
    ],
    fields: [
      { key: 'service', label: 'Service', required: true },
      { key: 'owner', label: 'Owner', type: 'select', options: ['Client', 'ASYNK'], default: 'Client' },
      { key: 'setup', label: 'What to set up', type: 'textarea', full: true },
      { key: 'neededFor', label: 'Needed for', full: true },
      { key: 'status', label: 'Status', type: 'select', options: ['Not started', 'In progress', 'Done'], default: 'Not started' },
    ],
    rowActions: (r) => [
      { label: 'Mark in progress', icon: RotateCcw, patch: { status: 'In progress' }, toast: `${r.service}: in progress`, hidden: r.status === 'In progress' },
      { label: 'Mark done', icon: CircleCheck, tone: 'success', patch: { status: 'Done' }, toast: `${r.service}: done`, hidden: r.status === 'Done' },
    ],
    bulkActions: [{ label: 'Mark done', icon: CircleCheck, patch: { status: 'Done' } }],
  },
];

export const NAV_GROUPS = ['People', 'Operations', 'Legal data', 'Revenue', 'Setup'];

/** userRoles: the admin's role labels. pageRoles: roles allowed besides Super Admin. */
export const canAccess = (userRoles = [], pageRoles = []) =>
  userRoles.includes('Super Admin') || pageRoles.some((r) => userRoles.includes(r));

/** Sidebar entries for a group: live pages first, then sample-data pages. */
export const navItemsFor = (group, userRoles) =>
  [...livePages, ...resources].filter((p) => p.group === group && canAccess(userRoles, p.roles));
