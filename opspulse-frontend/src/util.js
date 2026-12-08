export const SEVS = ['SEV1', 'SEV2', 'SEV3', 'SEV4'];
export const STATUSES = ['OPEN', 'ACKNOWLEDGED', 'INVESTIGATING', 'MITIGATED', 'RESOLVED'];

export const SEV_LABEL = { SEV1: 'Critical', SEV2: 'High', SEV3: 'Medium', SEV4: 'Low' };
export const SEV_SLA = {
  SEV1: 'Ack 5m · Resolve 1h',
  SEV2: 'Ack 15m · Resolve 4h',
  SEV3: 'Ack 1h · Resolve 24h',
  SEV4: 'Ack 4h · Resolve 3d',
};
export const STATUS_LABEL = {
  OPEN: 'Open',
  ACKNOWLEDGED: 'Acknowledged',
  INVESTIGATING: 'Investigating',
  MITIGATED: 'Mitigated',
  RESOLVED: 'Resolved',
};

export function fmtDuration(ms) {
  const s = Math.floor(Math.abs(ms) / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${String(m).padStart(2, '0')}m`;
  if (m) return `${m}m ${String(sec).padStart(2, '0')}s`;
  return `${sec}s`;
}

export function fmtMinutes(min) {
  if (min == null) return '—';
  if (min < 60) return `${Math.round(min)}m`;
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return m ? `${h}h ${m}m` : `${h}h`;
}

export function timeAgo(iso, now = Date.now()) {
  const diff = now - new Date(iso).getTime();
  if (diff < 45_000) return 'just now';
  return `${fmtDuration(diff)} ago`;
}

export function fmtTime(iso) {
  return new Date(iso).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** SLA state for one incident at time `now` (ms). */
export function slaState(inc, now) {
  const deadline = new Date(inc.slaDeadline).getTime();
  if (inc.status === 'RESOLVED') {
    return { tone: inc.slaBreached ? 'breach' : 'ok', text: inc.slaBreached ? 'SLA missed' : 'Within SLA', pct: 100 };
  }
  const remaining = deadline - now;
  const total = deadline - new Date(inc.createdAt).getTime();
  const pct = Math.max(0, Math.min(100, ((total - remaining) / total) * 100));
  if (remaining <= 0) return { tone: 'breach', text: `Breached ${fmtDuration(remaining)} ago`, pct: 100 };
  return { tone: pct > 75 ? 'warn' : 'ok', text: `${fmtDuration(remaining)} left`, pct };
}
