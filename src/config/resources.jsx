import {
  BadgeCheck, BriefcaseBusiness, CreditCard, CalendarDays, Cog, Flag, History, Landmark, Layers, MapPinPlus, Newspaper, Siren, TicketPercent, Timer, UserCog, Users,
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
  { key: 'courtRequests', path: '/court-requests', title: 'Court requests', icon: MapPinPlus, group: 'Legal data', roles: ['Moderator'] },
  { key: 'courtHolidays', path: '/court-holidays', title: 'Court holidays', icon: CalendarDays, group: 'Legal data', roles: ['Moderator'] },
  { key: 'limitationRules', path: '/limitation-rules', title: 'Limitation rules', icon: Timer, group: 'Legal data', roles: ['Moderator'] },
  // Every admin writes blogs; imported news inside it is moderator / super only.
  { key: 'legalUpdates', path: '/legal-updates', title: 'News & blogs', icon: Newspaper, group: 'Legal data', roles: ['Moderator', 'Verifier'] },
  { key: 'plans', path: '/plans', title: 'Plans & pricing', icon: Layers, group: 'Billing', roles: [] },
  { key: 'coupons', path: '/coupons', title: 'Coupons', icon: TicketPercent, group: 'Billing', roles: [] },
  { key: 'payments', path: '/payments', title: 'Payments', icon: CreditCard, group: 'Billing', roles: [] },
  { key: 'auditLogs', path: '/audit-log', title: 'Audit log', icon: History, group: 'Setup', roles: [] },
  { key: 'backgroundJobs', path: '/background-jobs', title: 'Background jobs', icon: Cog, group: 'Setup', roles: [] },
];

export const NAV_GROUPS = ['People', 'Operations', 'Legal data', 'Billing', 'Setup'];

/** userRoles: the admin's role labels. pageRoles: roles allowed besides Super Admin. */
export const canAccess = (userRoles = [], pageRoles = []) =>
  userRoles.includes('Super Admin') || pageRoles.some((r) => userRoles.includes(r));

/** Sidebar entries for a group, filtered by the admin's roles. */
export const navItemsFor = (group, userRoles) =>
  livePages.filter((p) => p.group === group && canAccess(userRoles, p.roles));
