function log(level, action, message, extra = {}) {
  const registro = {
    timestamp: new Date().toISOString(),
    level,
    action,
    error_code: extra.error_code || null,
    message,
    ...extra
  };

  console.log(JSON.stringify(registro));
}

module.exports = {
  log
};