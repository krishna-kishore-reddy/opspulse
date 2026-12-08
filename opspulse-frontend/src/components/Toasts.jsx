import { X, TrendingUp, Siren } from 'lucide-react';

export default function Toasts({ toasts, onOpen, onDismiss }) {
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.tone}`}>
          <span className="toast-icon">{t.tone === 'ESCALATED' ? <TrendingUp size={16} /> : <Siren size={16} />}</span>
          <button className="toast-body" onClick={() => { onOpen(t.incidentId); onDismiss(t.id); }}>
            <b>{t.title}</b>
            <span>{t.body}</span>
          </button>
          <button className="icon-btn" onClick={() => onDismiss(t.id)} aria-label="Dismiss">
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
