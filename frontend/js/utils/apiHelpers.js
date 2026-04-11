export function resolveApiBaseUrl() {
  if (window.api && window.api.baseUrl) {
    return window.api.baseUrl;
  }

  const configured =
    window.__RESQMESH_CONFIG__?.apiBaseUrl ||
    window.RESQMESH_API_BASE_URL ||
    window.CONFIG?.apiBaseUrl ||
    window.CONFIG?.API_BASE_URL ||
    window.APP_CONFIG?.apiBaseUrl;

  if (configured) {
    const normalized = String(configured).trim().replace(/\/+$/, "");
    return normalized.endsWith("/api") ? normalized : `${normalized}/api`;
  }

  const isLocal = ["localhost", "127.0.0.1"].includes(window.location.hostname);
  if (isLocal) {
    return "http://localhost:5000/api";
  }

  return `${window.location.origin.replace(/\/+$/, "")}/api`;
}

export function buildApiEndpoint(path) {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${resolveApiBaseUrl()}${normalizedPath}`;
}

export function normalizeAssignmentStatus(status) {
  const normalized = String(status || "")
    .trim()
    .toLowerCase();
  if (normalized === "in_progress") return "in-progress";
  if (normalized === "cancelled") return "canceled";
  return normalized;
}

export function isActiveAssignmentStatus(status) {
  return ["assigned", "in-progress"].includes(
    normalizeAssignmentStatus(status),
  );
}
