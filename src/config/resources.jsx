import {
  BadgeCheck, BriefcaseBusiness, CreditCard, Cog, Flag, Gauge, Hash, History, Inbox, Landmark, Layers, MonitorPlay, Network, Newspaper, Rss, ScrollText,
  Siren, TicketPercent, Timer, UserCog, Users,
} from 'lucide-react';

/**
 * Every page in the menu. All are backed by the admin API (see src/pages); roles mirror the API's
 * permissions and Super Admin always has access. App.jsx maps each key to its page component.
 */
export const livePages = [
  { key: 'users', path: '/users', title: 'App users', icon: Users, group: 'People', roles: ['Verifier', 'Moderator'] },
  { key: 'verifications', path: '/verifications', title: 'Verification queue', icon: BadgeCheck, group: 'People', roles: ['Verifier'] },
  { key: 'admins', path: '/admin-users', title: 'Admin users', icon: UserCog, group: 'People', roles: [] },
  { key: 'sos', path: '/sos', title: 'SOS monitor', icon: Siren, group: 'Operations', roles: ['Moderator'] },
  { key: 'reports', path: '/moderation', title: 'Moderation', icon: Flag, group: 'Operations', roles: ['Moderator'] },
  { key: 'careerJobs', path: '/careers-jobs', title: 'Careers jobs', icon: BriefcaseBusiness, group: 'Operations', roles: ['Moderator'] },
  { key: 'courts', path: '/courts', title: 'Courts', icon: Landmark, group: 'Legal data', roles: ['Moderator'] },
  { key: 'limitationRules', path: '/limitation-rules', title: 'Limitation rules', icon: Timer, group: 'Legal data', roles: ['Moderator'] },
  // Court data (module 17): moderator + super; the full directory update and the settings are super only.
  { key: 'courtEstablishments', path: '/court-codes', title: 'CNR court codes', icon: Hash, group: 'Legal data', roles: ['Moderator'] },
  { key: 'courtDirectory', path: '/court-directory', title: 'Court directory', icon: Network, group: 'Legal data', roles: ['Moderator'] },
  // Any admin can view live streams; adding / editing and website discovery are moderator + super.
  { key: 'courtLiveStreams', path: '/court-live-streams', title: 'Court live streams', icon: MonitorPlay, group: 'Legal data', roles: ['Moderator', 'Verifier'] },
  // Every admin writes blogs; imported news inside it is moderator / super only.
  { key: 'legalUpdates', path: '/legal-updates', title: 'News & blogs', icon: Newspaper, group: 'Legal data', roles: ['Moderator', 'Verifier'] },
  // GNews import settings (moderator + super; running an import is super only).
  { key: 'newsImport', path: '/news-import', title: 'News import', icon: Rss, group: 'Legal data', roles: ['Moderator'] },
  // Public website: contact-form messages and legal pages (moderator + super; publishing legal pages is super only).
  { key: 'contacts', path: '/contact-messages', title: 'Contact messages', icon: Inbox, group: 'Website', roles: ['Moderator'] },
  { key: 'legalPages', path: '/legal-pages', title: 'Legal pages', icon: ScrollText, group: 'Website', roles: ['Moderator'] },
  { key: 'plans', path: '/plans', title: 'Plans & pricing', icon: Layers, group: 'Billing', roles: [] },
  { key: 'coupons', path: '/coupons', title: 'Coupons', icon: TicketPercent, group: 'Billing', roles: [] },
  { key: 'payments', path: '/payments', title: 'Payments', icon: CreditCard, group: 'Billing', roles: [] },
  { key: 'courtData', path: '/court-data', title: 'Court data & cost', icon: Gauge, group: 'Setup', roles: [] },
  { key: 'auditLogs', path: '/audit-log', title: 'Audit log', icon: History, group: 'Setup', roles: [] },
  { key: 'backgroundJobs', path: '/background-jobs', title: 'Background jobs', icon: Cog, group: 'Setup', roles: [] },
];

export const NAV_GROUPS = ['People', 'Operations', 'Legal data', 'Website', 'Billing', 'Setup'];

/** userRoles: the admin's role labels. pageRoles: roles allowed besides Super Admin. */
export const canAccess = (userRoles = [], pageRoles = []) =>
  userRoles.includes('Super Admin') || pageRoles.some((r) => userRoles.includes(r));

/** Sidebar entries for a group, filtered by the admin's roles. */
export const navItemsFor = (group, userRoles) =>
  livePages.filter((p) => p.group === group && canAccess(userRoles, p.roles));
