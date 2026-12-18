/**
 * Centralised error handler. Return both `message` and `error` for compatibility
 * with existing frontend error handling.
 */
module.exports = function errorHandler(err, _req, res, _next) {
  const status = Number(err.status) || 500;
  if (status >= 500) console.error('[error]', err);

  const message = err.message || 'Server error';
  res.status(status).json({
    message,
    error: message,
    ...(err.details ? { details: err.details } : {}),
  });
};
