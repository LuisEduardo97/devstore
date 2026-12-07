const client = require("@prometheus-io/client");

const registry = new client.Registry();

client.collectDefaultMetrics({
  register: registry,
  prefix: "devstore_"
});

const httpRequestsTotal = new client.Counter({
  name: "devstore_http_requests_total",
  help: "Total de requisicoes HTTP recebidas pela DevStore",
  labelNames: ["method", "route", "status_code"],
  registers: [registry]
});

const httpErrorsTotal = new client.Counter({
  name: "devstore_http_errors_total",
  help: "Total de requisicoes HTTP com erro na DevStore",
  labelNames: ["method", "route", "status_code"],
  registers: [registry]
});

const httpRequestDuration = new client.Histogram({
  name: "devstore_http_request_duration_seconds",
  help: "Tempo de resposta das requisicoes HTTP da DevStore",
  labelNames: ["method", "route", "status_code"],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [registry]
});

function metricsMiddleware(req, res, next) {
  const inicio = process.hrtime.bigint();

  res.on("finish", () => {
    const fim = process.hrtime.bigint();
    const duracaoSegundos = Number(fim - inicio) / 1e9;

    const route =
      req.route?.path ||
      req.path ||
      req.originalUrl.split("?")[0];

    const labels = {
      method: req.method,
      route,
      status_code: String(res.statusCode)
    };

    httpRequestsTotal.inc(labels);

    if (res.statusCode >= 400) {
      httpErrorsTotal.inc(labels);
    }

    httpRequestDuration.observe(labels, duracaoSegundos);
  });

  next();
}

async function metricsHandler(req, res, next) {
  try {
    res.setHeader("Content-Type", registry.contentType);
    res.end(await registry.metrics());
  } catch (error) {
    next(error);
  }
}

module.exports = {
  registry,
  metricsMiddleware,
  metricsHandler
};