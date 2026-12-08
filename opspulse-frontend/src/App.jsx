import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Activity, Plus, Wifi, WifiOff, UserRound } from 'lucide-react';
import { api } from './api.js';
import { useLive } from './hooks.js';
import Kpis from './components/Kpis.jsx';
import ServiceHealth from './components/ServiceHealth.jsx';
import IncidentList from './components/IncidentList.jsx';
import IncidentDrawer from './components/IncidentDrawer.jsx';
import CreateModal from './components/CreateModal.jsx';
import NameModal from './components/NameModal.jsx';
import Toasts from './components/Toasts.jsx';

const loadUser = () => {
  try {
    return localStorage.getItem('opspulse.user') || '';
  } catch {
    return '';
  }
};

export default function App() {
  const [incidents, setIncidents] = useState([]);
  const [stats, setStats] = useState(null);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [user, setUser] = useState(loadUser);
  const [editingName, setEditingName] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [flashId, setFlashId] = useState(null);
  const flashTimer = useRef(null);

  const pushToast = useCallback((toast) => {
    const id = crypto.randomUUID();
    setToasts((t) => [...t.slice(-3), { id, ...toast }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 6000);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const [list, st, svc] = await Promise.all([api.incidents(), api.stats(), api.services()]);
      setIncidents(list);
      setStats(st);
      setServices(svc);
      setError(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const upsert = useCallback((view) => {
    setIncidents((list) => {
      const exists = list.some((i) => i.id === view.id);
      const next = exists ? list.map((i) => (i.id === view.id ? view : i)) : [view, ...list];
      return next.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    });
  }, []);

  const onIncident = useCallback(
    (event) => {
      upsert(event.incident);
      setFlashId(event.incident.id);
      clearTimeout(flashTimer.current);
      flashTimer.current = setTimeout(() => setFlashId(null), 1800);

      if (event.type === 'CREATED') {
        pushToast({
          tone: event.incident.severity,
          title: `New ${event.incident.severity} · ${event.incident.service}`,
          body: event.incident.title,
          incidentId: event.incident.id,
        });
      } else if (event.type === 'ESCALATED') {
        pushToast({
          tone: 'ESCALATED',
          title: `Escalated to ${event.incident.severity}`,
          body: event.incident.title,
          incidentId: event.incident.id,
        });
      }
    },
    [upsert, pushToast]
  );

  const connected = useLive({
    onIncident,
    onStats: setStats,
    onConnect: refresh, // initial load + resync after any reconnect
  });

  useEffect(() => {
    refresh();
  }, [refresh]);

  const selected = useMemo(() => incidents.find((i) => i.id === selectedId) || null, [incidents, selectedId]);

  const saveUser = (name) => {
    const clean = name.trim();
    if (!clean) return;
    setUser(clean);
    setEditingName(false);
    try {
      localStorage.setItem('opspulse.user', clean);
    } catch {
      /* storage unavailable */
    }
  };

  const needName = !user || editingName;

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">
            <Activity size={18} strokeWidth={2.6} />
          </span>
          <div>
            <h1>OpsPulse</h1>
            <p>Live incident command</p>
          </div>
        </div>

        <div className="topbar-right">
          <span className={`live ${connected ? 'on' : 'off'}`}>
            {connected ? <Wifi size={14} /> : <WifiOff size={14} />}
            {connected ? 'Live' : 'Reconnecting…'}
          </span>
          <button className="chip" onClick={() => setEditingName(true)} title="Change your name">
            <UserRound size={14} />
            {user || 'Set name'}
          </button>
          <button className="btn primary" disabled={!user} onClick={() => setShowCreate(true)}>
            <Plus size={16} /> Report incident
          </button>
        </div>
      </header>

      <main className="content">
        {error && (
          <div className="banner error">
            Could not reach the API: {error}. Is the backend running?
          </div>
        )}

        <Kpis stats={stats} />

        <div className="grid">
          <section className="panel incidents-panel">
            <IncidentList
              incidents={incidents}
              loading={loading}
              services={services}
              selectedId={selectedId}
              flashId={flashId}
              onSelect={setSelectedId}
            />
          </section>
          <aside className="side">
            <ServiceHealth stats={stats} />
          </aside>
        </div>
      </main>

      {selected && (
        <IncidentDrawer incident={selected} user={user} onClose={() => setSelectedId(null)} onChanged={upsert} />
      )}
      {showCreate && (
        <CreateModal
          services={services}
          user={user}
          onClose={() => setShowCreate(false)}
          onCreated={(view) => {
            upsert(view);
            setShowCreate(false);
            setSelectedId(view.id);
          }}
        />
      )}
      {needName && <NameModal initial={user} onSave={saveUser} onCancel={user ? () => setEditingName(false) : null} />}
      <Toasts toasts={toasts} onOpen={(id) => setSelectedId(id)} onDismiss={(id) => setToasts((t) => t.filter((x) => x.id !== id))} />
    </div>
  );
}
