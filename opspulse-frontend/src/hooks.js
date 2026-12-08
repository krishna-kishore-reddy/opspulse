import { useEffect, useRef, useState } from 'react';
import { Client } from '@stomp/stompjs';

/** Re-renders every `ms` so countdowns tick without any server traffic. */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

/**
 * STOMP-over-WebSocket subscription to the backend.
 * Handlers are kept in a ref so the socket is created once and never re-created on re-render.
 * `onConnect` fires on every (re)connect so the app can resync after a dropped connection.
 */
export function useLive({ onIncident, onStats, onConnect }) {
  const [connected, setConnected] = useState(false);
  const handlers = useRef({});
  handlers.current = { onIncident, onStats, onConnect };

  useEffect(() => {
    const scheme = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const client = new Client({
      brokerURL: `${scheme}://${window.location.host}/ws`,
      reconnectDelay: 3000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      onConnect: () => {
        setConnected(true);
        client.subscribe('/topic/incidents', (m) => handlers.current.onIncident?.(JSON.parse(m.body)));
        client.subscribe('/topic/stats', (m) => handlers.current.onStats?.(JSON.parse(m.body)));
        handlers.current.onConnect?.();
      },
      onWebSocketClose: () => setConnected(false),
      onStompError: () => setConnected(false),
    });
    client.activate();
    return () => {
      client.deactivate();
    };
  }, []);

  return connected;
}
