type LogRecord = {
  level: 'debug' | 'info' | 'success' | 'warn' | 'error'
  event: string
  outcome: 'success' | 'failure' | 'pending' | 'skipped'
  requestId?: string
  submissionId?: string
  jobId?: string
  durationMs?: number
}

export function log({
  level,
  event,
  outcome,
  requestId,
  submissionId,
  jobId,
  durationMs,
}: LogRecord) {
  if (
    level === 'debug' &&
    process.env.NODE_ENV === 'production' &&
    process.env.LOG_DEBUG !== '1'
  ) {
    return
  }

  const record = JSON.stringify({
    timestamp: new Date().toISOString(),
    level,
    event,
    outcome,
    requestId,
    submissionId,
    jobId,
    durationMs,
  })
  process.stdout.write(`${record}\n`)
}
