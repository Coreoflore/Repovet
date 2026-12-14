import { trace, log, AppError } from '../utils/runtime.js';
import { randomUUID } from 'node:crypto';
import { notify } from '../services/discordService.js';
export function requestId(req, res, next) {
  const id = randomUUID(),
    start = Date.now();
  res.set('X-Request-Id', id);
  res.set('Cache-Control', 'no-store');
  const stop = new AbortController();
  req.clientSignal = stop.signal;
  res.once('close', () => {
    if (!res.writableEnded) stop.abort();
  });
  res.once('finish', () =>
    log.info(
      {
        requestId: id,
        path: req.route?.path || 'other',
        method: req.method,
        status: res.statusCode,
        ms: Date.now() - start,
      },
      'Request'
    )
  );
  trace.run({ id }, next);
}
export function errorHandler(error, req, res, _next) {
  if (res.headersSent) return res.end();
  let status = 500,
    code = 'INTERNAL',
    message = 'Unexpected server error.';
  if (error instanceof AppError) {
    status = error.statusCode;
    code = error.code;
    message = error.message;
  } else if (error.code === 'LIMIT_FILE_SIZE' || error.type === 'entity.too.large') {
    status = 413;
    code = 'TOO_LARGE';
    message = 'The uploaded file or request exceeds the allowed size.';
  } else if (
    error.name === 'MulterError' ||
    error.status === 400 ||
    error.type === 'entity.parse.failed' ||
    error.name === 'CastError'
  ) {
    status = 400;
    code = 'BAD_REQUEST';
    message = 'Check the request or upload a PDF or DOCX in the resume field.';
  } else if (error.status === 415) {
    status = 415;
    code = 'UNSUPPORTED';
    message = 'Unsupported content type.';
  }
  if (status >= 500) {
    log.error({ code, status }, 'Request failed');
    notify('error');
  }
  res.status(status).json({ error: message, code, requestId: res.get('X-Request-Id') });
}
