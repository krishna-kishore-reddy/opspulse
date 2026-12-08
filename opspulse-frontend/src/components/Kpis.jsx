import { Flame, ShieldAlert, CheckCircle2, Timer, Hourglass } from 'lucide-react';
import { SEVS, fmtMinutes } from '../util.js';

function Kpi({ icon: Icon, label, value, hint, tone }) {
  return (
    <div className={`kpi ${tone || ''}`}>
      <div className="kpi-icon">
        <Icon size={18} />
      </div>
      <div className="kpi-body">
        <span className="kpi-label">{label}</span>
        <span className="kpi-value">{value}</span>
        {hint && <span className="kpi-hint">{hint}</span>}
      </div>
    </div>
  );
}

export default function Kpis({ stats }) {
  const s = stats;
  const total = s ? Math.max(1, s.active) : 1;

  return (
    <section className="kpis">
      <Kpi icon={Flame} label="Active incidents" value={s ? s.active : '–'} tone="accent" hint={s?.active === 0 ? 'All clear' : 'Not yet resolved'} />
      <Kpi
        icon={ShieldAlert}
        label="SLA breached"
        value={s ? s.slaBreached : '–'}
        tone={s?.slaBreached > 0 ? 'danger' : ''}
        hint="Past resolution deadline"
      />
      <Kpi icon={CheckCircle2} label="Resolved · 24h" value={s ? s.resolvedLast24h : '–'} tone="good" hint="Closed in last day" />
      <Kpi icon={Timer} label="MTTA · 30d" value={s ? fmtMinutes(s.mttaMinutes) : '–'} hint="Mean time to acknowledge" />
      <Kpi icon={Hourglass} label="MTTR · 30d" value={s ? fmtMinutes(s.mttrMinutes) : '–'} hint="Mean time to resolve" />

      <div className="kpi sev-dist">
        <span className="kpi-label">Active by severity</span>
        <div className="dist-bar">
          {SEVS.map((sev) => {
            const n = s?.activeBySeverity?.[sev] || 0;
            return n > 0 ? <span key={sev} className={`seg ${sev}`} style={{ flex: n / total }} title={`${sev}: ${n}`} /> : null;
          })}
          {(!s || s.active === 0) && <span className="seg empty" style={{ flex: 1 }} />}
        </div>
        <div className="dist-legend">
          {SEVS.map((sev) => (
            <span key={sev}>
              <i className={`dot ${sev}`} />
              {sev} <b>{s?.activeBySeverity?.[sev] ?? 0}</b>
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
