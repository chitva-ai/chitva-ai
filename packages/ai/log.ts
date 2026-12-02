/**
 * Minimal structured logger for Cloud Run.
 *
 * Cloud Logging parses single-line JSON on stdout/stderr into `jsonPayload`
 * and maps the `severity` field to the log entry severity — no client library
 * or agent needed (cf. AWS: CloudWatch embedded-metric/JSON log lines).
 *
 * Never pass user-authored text here; log sizes, ids and outcomes only.
 */

export type Severity = 'DEBUG' | 'INFO' | 'WARNING' | 'ERROR';

export function logEvent(
  severity: Severity,
  message: string,
  fields: Record<string, unknown> = {}
): void {
  const line = JSON.stringify({ severity, message, ...fields });
  if (severity === 'ERROR' || severity === 'WARNING') {
    console.error(line);
  } else {
    console.log(line);
  }
}
