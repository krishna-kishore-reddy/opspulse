import { useMemo, useState } from 'react';
import { Search, TrendingUp, UserRound, Clock } from 'lucide-react';
import { useNow } from '../hooks.js';
import { SEVS, STATUS_LABEL, slaState, timeAgo } from '../util.js';

const VIEWS = [
  { key: 'ACTIVE', label: 'Active' },
  { key: 'RESOLVED', label: 'Resolved' },
  { key: 'ALL', label: 'All' },
];

function Row({ inc, now, selected, flash, onSelect }) {
  const sla = slaState(inc, now);
  return (
    <li>
      <button
        className={`row ${inc.severity} ${selected ? 'selected' : ''} ${flash ? 'flash' : ''}`}
        onClick={() => onSelect(inc.id)}
      >
        <span className={`sev-badge ${inc.severity}`}>{inc.severity}</span>
        <div className="row-main">
          <div className="row-title">
            {inc.title}
            {inc.escalationCount > 0 && (
              <span className="esc" title={`Auto-escalated ${inc.escalationCount}×`}>
                <TrendingUp size={12} /> {inc.escalationCount}
              </span>
            )}
          </div>
          <div className="row-meta">
            <span className="tag">{inc.service}</span>
            <span className="meta-item">
              <UserRound size={12} />
              {inc.assignee || 'Unassigned'}
            </span>
            <span className="meta-item">
              <Clock size={12} />
              {timeAgo(inc.createdAt, now)}
            </span>
          </div>
        </div>
        <div className="row-side">
          <span className={`status-pill ${inc.status}`}>{STATUS_LABEL[inc.status]}</span>
          <span className={`sla ${sla.tone}`}>{sla.text}</span>
          <span className="sla-track">
            <i className={sla.tone} style={{ width: `${sla.pct}%` }} />
          </span>
        </div>
      </button>
    </li>
  );
}

export default function IncidentList({ incidents, loading, services, selectedId, flashId, onSelect }) {
  const now = useNow(1000);
  const [view, setView] = useState('ACTIVE');
  const [sev, setSev] = useState('ALL');
  const [service, setService] = useState('ALL');
  const [q, setQ] = useState('');

  const allServices = useMemo(
    () => [...new Set([...services, ...incidents.map((i) => i.service)])],
    [services, incidents]
  );

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return incidents
      .filter((i) => (view === 'ACTIVE' ? i.status !== 'RESOLVED' : view === 'RESOLVED' ? i.status === 'RESOLVED' : true))
      .filter((i) => sev === 'ALL' || i.severity === sev)
      .filter((i) => service === 'ALL' || i.service === service)
      .filter((i) => !needle || i.title.toLowerCase().includes(needle) || (i.description || '').toLowerCase().includes(needle))
      .sort((a, b) => {
        if (view === 'ACTIVE') {
          // most severe first, then oldest first (longest-running)
          return SEVS.indexOf(a.severity) - SEVS.indexOf(b.severity) || new Date(a.createdAt) - new Date(b.createdAt);
        }
        return new Date(b.createdAt) - new Date(a.createdAt);
      });
  }, [incidents, view, sev, service, q]);

  const counts = useMemo(
    () => ({
      ACTIVE: incidents.filter((i) => i.status !== 'RESOLVED').length,
      RESOLVED: incidents.filter((i) => i.status === 'RESOLVED').length,
      ALL: incidents.length,
    }),
    [incidents]
  );

  return (
    <>
      <div className="panel-head wrap">
        <div className="tabs">
          {VIEWS.map((v) => (
            <button key={v.key} className={`tab ${view === v.key ? 'active' : ''}`} onClick={() => setView(v.key)}>
              {v.label} <span className="count">{counts[v.key]}</span>
            </button>
          ))}
        </div>
        <div className="filters">
          <label className="search">
            <Search size={14} />
            <input placeholder="Search incidents…" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <select value={sev} onChange={(e) => setSev(e.target.value)} aria-label="Severity filter">
            <option value="ALL">All severities</option>
            {SEVS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select value={service} onChange={(e) => setService(e.target.value)} aria-label="Service filter">
            <option value="ALL">All services</option>
            {allServices.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="empty">Loading incidents…</div>
      ) : filtered.length === 0 ? (
        <div className="empty">
          <b>{view === 'ACTIVE' && !q && sev === 'ALL' && service === 'ALL' ? 'No active incidents' : 'Nothing matches'}</b>
          <span>{view === 'ACTIVE' && !q ? 'Everything is running smoothly.' : 'Try clearing a filter.'}</span>
        </div>
      ) : (
        <ul className="rows">
          {filtered.map((inc) => (
            <Row key={inc.id} inc={inc} now={now} selected={inc.id === selectedId} flash={inc.id === flashId} onSelect={onSelect} />
          ))}
        </ul>
      )}
    </>
  );
}
