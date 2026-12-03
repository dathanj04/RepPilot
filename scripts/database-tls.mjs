/** Preserve pg's current strict TLS behavior for hosted connections. */
export function normalizeDatabaseTls(connectionString) {
  const url = new URL(connectionString);
  if (["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) return connectionString;
  const mode = url.searchParams.get("sslmode");
  if (url.searchParams.get("uselibpqcompat") === "true") return connectionString;
  if (!mode || ["prefer", "require", "verify-ca"].includes(mode)) {
    url.searchParams.set("sslmode", "verify-full");
    return url.toString();
  }
  return connectionString;
}
