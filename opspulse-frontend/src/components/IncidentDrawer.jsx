import { useEffect, useState } from 'react';
import { X, MessageSquare, ArrowRightLeft, TrendingUp, UserCheck, Flag, Send, UserRound } from 'lucide-react';
import { api } from '../api.js';
import { useNow } from '../hooks.js';
import { SEV_LABEL, SEV_SLA, STATUS_LABEL, fmtTime, slaState, timeAgo } from '../util.js';

const ACTION_LABEL = {
  ACKNOWLEDGED: 'Acknowledge',
  INVESTIGATING: 'Start investigating',
  MITIGATED: 'Mark mitigated',
  RESOLVED: 'Resolve',
};

const TYPE_ICON = {
  CREATED: Flag,
  STATUS_CHANGE: ArrowRightLeft,
  COMMENT: MessageSquare,
  ESCALATION: TrendingUp,
  ASSIGNMENT: UserCheck,
};

export default function IncidentDrawer({ incident, user, onClose, onChanged }) {
  const now = useNow(1000);
  const [pending, setPending] = useState(null); // status awaiting a note
  const [note, setNote] = useState('');
  const [comment, setComment] = useState('');
  const [assignee, setAssignee] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  // reset transient UI when switching incidents
  useEffect(() => {
    setPending(null);
    setNote('');
    setComment('');
    setAssignee('');
    setError(null);
  }, [incident.id]);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const run = async (fn) => {
    setBusy(true);
    setError(null);
    try {
      onChanged(await fn());
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const move = async (status, text) => {
    const ok = await run(() => api.changeStatus(incident.id, { status, note: text, author: user }));
    if (ok) {
      setPending(null);
      setNote('');
    }
  };

  const onAction = (status) => {
    if (status === 'ACKNOWLEDGED') move(status, '');
    else {
      setPending(status);
      setError(null);
    }
  };

  const sla = slaState(incident, now);
  const resolved = incident.status === 'RESOLVED';
  const timeline = [...incident.timeline].reverse(); // newest first

  return (
    <>
      <div className="scrim" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-label="Incident details">
        <header className="drawer-head">
          <div className="drawer-badges">
            <span className={`sev-badge ${incident.severity}`}>{incident.severity}</span>
            <span className={`status-pill ${incident.status}`}>{STATUS_LABEL[incident.status]}</span>
            <span className="tag">{incident.service}</span>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </header>

        <div className="drawer-body">
          <h2 className="drawer-title">
            #{incident.id} · {incident.title}
          </h2>
          {incident.description && <p className="drawer-desc">{incident.description}</p>}

          <div className="facts">
            <div>
              <span>Severity</span>
              <b>
                {SEV_LABEL[incident.severity]} <small>{SEV_SLA[incident.severity]}</small>
              </b>
            </div>
            <div>
              <span>Owner</span>
              <b>{incident.assignee || 'Unassigned'}</b>
            </div>
            <div>
              <span>Opened</span>
              <b>{timeAgo(incident.createdAt, now)}</b>
            </div>
            <div>
              <span>SLA</span>
              <b className={`sla ${sla.tone}`}>{sla.text}</b>
            </div>
          </div>

          {incident.escalationCount > 0 && (
            <div className="banner warn">
              <TrendingUp size={14} /> Auto-escalated {incident.escalationCount}× because it was not acknowledged in time.
            </div>
          )}

          <section className="block">
            <h3>Workflow</h3>
            <div className="actions">
              {incident.allowedNext.map((s) => (
                <button
                  key={s}
                  className={`btn ${s === 'RESOLVED' ? 'good' : s === 'ACKNOWLEDGED' ? 'primary' : ''} ${pending === s ? 'active' : ''}`}
                  disabled={busy}
                  onClick={() => onAction(s)}
                >
                  {resolved && s === 'INVESTIGATING' ? 'Reopen' : ACTION_LABEL[s]}
                </button>
              ))}
            </div>

            {pending && (
              <div className="note-form">
                <textarea
                  autoFocus
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={pending === 'RESOLVED' ? 'Resolution note (required) — what was the fix?' : 'Add a note (optional)'}
                />
                <div className="note-actions">
                  <button className="btn ghost" onClick={() => setPending(null)}>
                    Cancel
                  </button>
                  <button
                    className="btn primary"
                    disabled={busy || (pending === 'RESOLVED' && !note.trim())}
                    onClick={() => move(pending, note)}
                  >
                    Confirm {STATUS_LABEL[pending].toLowerCase()}
                  </button>
                </div>
              </div>
            )}

            {!resolved && (
              <form
                className="inline-form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!assignee.trim()) return;
                  if (await run(() => api.assign(incident.id, { assignee, author: user }))) setAssignee('');
                }}
              >
                <label className="input-icon">
                  <UserRound size={14} />
                  <input
                    value={assignee}
                    onChange={(e) => setAssignee(e.target.value)}
                    placeholder={incident.assignee ? `Reassign (now ${incident.assignee})` : 'Assign to…'}
                  />
                </label>
                <button className="btn" disabled={busy || !assignee.trim()}>
                  Assign
                </button>
              </form>
            )}

            {error && <div className="banner error">{error}</div>}
          </section>

          <section className="block">
            <h3>Timeline</h3>
            <form
              className="inline-form"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!comment.trim()) return;
                if (await run(() => api.comment(incident.id, { message: comment, author: user }))) setComment('');
              }}
            >
              <input className="grow" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Post an update to the timeline…" />
              <button className="btn icon" disabled={busy || !comment.trim()} aria-label="Post update">
                <Send size={15} />
              </button>
            </form>

            <ol className="timeline">
              {timeline.map((u) => {
                const Icon = TYPE_ICON[u.type] || MessageSquare;
                return (
                  <li key={u.id} className={u.type}>
                    <span className="t-icon">
                      <Icon size={13} />
                    </span>
                    <div>
                      <div className="t-msg">{u.message}</div>
                      <div className="t-meta">
                        {u.author} · {fmtTime(u.createdAt)}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>
      </aside>
    </>
  );
}
