import { SEV_LABEL } from '../util.js';

export default function ServiceHealth({ stats }) {
  const services = stats?.services || [];
  const degraded = services.filter((s) => s.activeCount > 0).length;

  return (
    <div className="panel">
      <div className="panel-head">
        <h2>Service health</h2>
        <span className="muted small">
          {stats ? (degraded === 0 ? 'All systems operational' : `${degraded} of ${services.length} affected`) : ''}
        </span>
      </div>
      <ul className="services">
        {services.map((s) => {
          const tone = s.worstSeverity || 'OK';
          return (
            <li key={s.service} className={`service ${tone}`}>
              <i className={`pulse ${tone}`} />
              <span className="service-name">{s.service}</span>
              <span className="service-state">
                {s.worstSeverity ? `${s.activeCount} · ${SEV_LABEL[s.worstSeverity]}` : 'Operational'}
              </span>
            </li>
          );
        })}
        {!stats && <li className="muted small">Loading…</li>}
      </ul>
    </div>
  );
}
