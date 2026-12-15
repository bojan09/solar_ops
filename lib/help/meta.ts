// Help metadata without the article text (safe to import in the browser: the "?" button).
import type { Role } from '@/lib/database.types';

export const SLUGS = [
  'getting-started', 'overview', 'plants', 'structure', 'equipment-qr', 'faults', 'work-orders', 'my-work-orders',
  'field-mode', 'alarms', 'production', 'deadlines', 'contacts', 'team', 'notifications', 'settings', 'data-account',
] as const;
export type Slug = (typeof SLUGS)[number];
export type Kind = 'start' | 'daily' | 'setup' | 'account';

type Meta = { roles: Role[]; kind: Kind; screens: RegExp[]; related: Slug[] };
const ALL: Role[] = ['owner', 'technician', 'viewer'];

// screens: paths after /app/<orgId>, e.g. '' (overview), '/work-orders/…'.
export const META: Record<Slug, Meta> = {
  'getting-started': { roles: ALL, kind: 'start', screens: [], related: ['overview', 'notifications', 'data-account'] },
  overview: { roles: ALL, kind: 'daily', screens: [/^$/], related: ['faults', 'work-orders', 'production'] },
  plants: { roles: ALL, kind: 'setup', screens: [/^\/plants(\/new|\/[^/]+(\/edit)?)?$/], related: ['structure', 'contacts', 'deadlines'] },
  structure: { roles: ['owner'], kind: 'setup', screens: [/^\/positions\//], related: ['plants', 'equipment-qr'] },
  'equipment-qr': { roles: ALL, kind: 'daily', screens: [/^\/equipment/, /^\/scan/, /^\/catalog/], related: ['structure', 'faults'] },
  faults: { roles: ALL, kind: 'daily', screens: [/^\/faults/], related: ['work-orders', 'alarms', 'equipment-qr'] },
  'work-orders': { roles: ['owner', 'viewer'], kind: 'daily', screens: [/^\/work-orders/], related: ['faults', 'my-work-orders', 'team'] },
  'my-work-orders': { roles: ['technician', 'owner'], kind: 'daily', screens: [/^\/work-orders/], related: ['field-mode', 'faults', 'equipment-qr'] },
  'field-mode': { roles: ['technician', 'owner'], kind: 'daily', screens: [/^\/field/], related: ['my-work-orders', 'equipment-qr'] },
  alarms: { roles: ['owner', 'viewer'], kind: 'daily', screens: [/^\/alarms/], related: ['faults', 'settings'] },
  production: { roles: ['owner', 'viewer'], kind: 'daily', screens: [/^\/production/], related: ['settings', 'overview'] },
  deadlines: { roles: ['owner', 'viewer'], kind: 'daily', screens: [/^\/deadlines/], related: ['plants', 'equipment-qr'] },
  contacts: { roles: ALL, kind: 'setup', screens: [/^\/contacts/], related: ['plants'] },
  team: { roles: ['owner'], kind: 'setup', screens: [/^\/team/], related: ['getting-started', 'my-work-orders'] },
  notifications: { roles: ALL, kind: 'account', screens: [/^\/notifications/], related: ['data-account', 'my-work-orders'] },
  settings: { roles: ['owner'], kind: 'setup', screens: [/^\/settings/], related: ['production', 'alarms', 'data-account'] },
  'data-account': { roles: ALL, kind: 'account', screens: [/^\/more$/], related: ['notifications', 'settings'] },
};

// Owners see every article (to understand what their team sees); others see the ones written for their role.
export const canRead = (slug: Slug, role: Role) => role === 'owner' || META[slug].roles.includes(role);

// The article that explains a screen (path after /app/<orgId>), preferring the one written for this role.
export function slugForScreen(rest: string, role: Role): Slug {
  const hits = SLUGS.filter((s) => META[s].screens.some((r) => r.test(rest)) && canRead(s, role));
  return hits.find((s) => META[s].roles.includes(role) && !(role === 'owner' && s === 'my-work-orders')) ?? hits[0] ?? 'getting-started';
}
