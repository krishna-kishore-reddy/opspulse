import { useState } from 'react';
import { X } from 'lucide-react';
import { api } from '../api.js';
import { SEVS, SEV_LABEL, SEV_SLA } from '../util.js';

export default function CreateModal({ services, user, onClose, onCreated }) {
  const [form, setForm] = useState({ title: '', description: '', service: services[0] || '', severity: 'SEV3' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const valid = form.title.trim() && form.service.trim();

  const submit = async (e) => {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    setError(null);
    try {
      onCreated(await api.create({ ...form, reporter: user }));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="modal-wrap">
      <div className="scrim" onClick={onClose} />
      <form className="modal" onSubmit={submit}>
        <header className="modal-head">
          <h2>Report an incident</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </header>

        <label className="field">
          <span>Title</span>
          <input autoFocus maxLength={200} value={form.title} onChange={set('title')} placeholder="e.g. 5xx spike on checkout route" />
        </label>

        <label className="field">
          <span>Description</span>
          <textarea rows={3} value={form.description} onChange={set('description')} placeholder="What are you seeing? Impact, scope, suspected cause…" />
        </label>

        <div className="field">
          <span>Affected service</span>
          <input list="svc-list" value={form.service} onChange={set('service')} placeholder="Pick or type a service" />
          <datalist id="svc-list">
            {services.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </div>

        <div className="field">
          <span>Severity</span>
          <div className="sev-picker">
            {SEVS.map((s) => (
              <button
                key={s}
                type="button"
                className={`sev-opt ${s} ${form.severity === s ? 'on' : ''}`}
                onClick={() => setForm((f) => ({ ...f, severity: s }))}
              >
                <b>{s}</b>
                <span>{SEV_LABEL[s]}</span>
                <small>{SEV_SLA[s]}</small>
              </button>
            ))}
          </div>
        </div>

        {error && <div className="banner error">{error}</div>}

        <footer className="modal-foot">
          <button type="button" className="btn ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn primary" disabled={!valid || busy}>
            {busy ? 'Reporting…' : 'Report incident'}
          </button>
        </footer>
      </form>
    </div>
  );
}
