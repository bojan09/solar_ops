import type { Role } from '@/lib/database.types';
const TONE: Record<Role, string> = { owner: 'bg-brand-soft text-brand-ink', technician: 'bg-sun-soft text-sun-strong', viewer: 'bg-surface-2 text-ink-2' };
export const RoleBadge = ({ role, label }: { role: Role; label: string }) => <span className={`badge ${TONE[role]}`}>{label}</span>;
