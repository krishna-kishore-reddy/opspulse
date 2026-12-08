import { useState } from 'react';

export default function NameModal({ initial, onSave, onCancel }) {
  const [name, setName] = useState(initial || '');
  return (
    <div className="modal-wrap">
      <div className="scrim" onClick={onCancel || undefined} />
      <form
        className="modal small"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(name);
        }}
      >
        <header className="modal-head">
          <h2>Who's on call?</h2>
        </header>
        <p className="muted">Your name is attached to every action you take, so the timeline shows who did what.</p>
        <label className="field">
          <span>Your name</span>
          <input autoFocus maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. krishna" />
        </label>
        <footer className="modal-foot">
          {onCancel && (
            <button type="button" className="btn ghost" onClick={onCancel}>
              Cancel
            </button>
          )}
          <button className="btn primary" disabled={!name.trim()}>
            Continue
          </button>
        </footer>
      </form>
    </div>
  );
}
