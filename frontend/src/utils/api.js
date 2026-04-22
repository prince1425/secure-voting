// frontend/src/utils/api.js
const BASE = "/api";

function getToken() {
  return localStorage.getItem("voting_token");
}

async function req(path, options = {}) {
  const token = getToken();
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

export const api = {
  register: (body) => req("/auth/register", { method: "POST", body: JSON.stringify(body) }),
  login: (body) => req("/auth/login", { method: "POST", body: JSON.stringify(body) }),
  me: () => req("/me"),
  election: () => req("/election"),
  voterStatus: (addr) => req(`/voter-status/${addr}`),
  auditVotes: () => req("/audit/votes"),
  pendingVoters: () => req("/admin/pending-voters"),
  approveVoter: (username) =>
    req("/admin/approve-voter", { method: "POST", body: JSON.stringify({ username }) }),
};

export function saveToken(t) { localStorage.setItem("voting_token", t); }
export function clearToken() { localStorage.removeItem("voting_token"); }
