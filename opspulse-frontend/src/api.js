async function request(path, options = {}) {
  const res = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body.detail) detail = body.detail;
    } catch {
      /* non-JSON error body */
    }
    throw new Error(detail);
  }
  return res.status === 204 ? null : res.json();
}

const post = (path, body) => request(path, { method: 'POST', body: JSON.stringify(body) });

export const api = {
  incidents: () => request('/incidents'),
  stats: () => request('/stats'),
  services: () => request('/services'),
  create: (body) => post('/incidents', body),
  changeStatus: (id, body) => post(`/incidents/${id}/status`, body),
  comment: (id, body) => post(`/incidents/${id}/comments`, body),
  assign: (id, body) => request(`/incidents/${id}/assignee`, { method: 'PUT', body: JSON.stringify(body) }),
};
