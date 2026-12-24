// Health check of the container: exits 0 when Runbook answers its start page, 1 otherwise.
const port = process.env.PORT || '3000';
try {
  const response = await fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(5000) });
  process.exit(response.status < 500 ? 0 : 1);
} catch {
  process.exit(1);
}
