const express = require("express");
const helmet = require("helmet");
const { randomUUID } = require("crypto");
const { log } = require("./logger");

const {
  metricsMiddleware,
  metricsHandler
} = require("./metrics");

const {
  validarProduto,
  criarProduto
} = require("./services/produtoService");

const app = express();

/*
 * Configurações de segurança HTTP.
 * Remove informações desnecessárias sobre a tecnologia
 * utilizada e adiciona cabeçalhos de proteção.
 */
app.disable("x-powered-by");

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        "upgrade-insecure-requests": null
      }
    }
  })
);

/*
 * Cabeçalhos adicionais de segurança.
 */
app.use((req, res, next) => {
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()"
  );

  res.setHeader("Cache-Control", "no-store");

  next();
});

app.use(express.json());

/*
 * Middleware responsável pela coleta das métricas
 * de requisições HTTP.
 */
app.use(metricsMiddleware);

/*
 * Middleware de observabilidade.
 * Cria um Trace ID para cada requisição e registra
 * método, rota, status HTTP e tempo de resposta.
 */
app.use((req, res, next) => {
  const inicio = Date.now();

  req.traceId =
    req.headers["x-trace-id"] || randomUUID();

  res.setHeader("X-Trace-Id", req.traceId);

  res.on("finish", () => {
    const tempoResposta = Date.now() - inicio;

    log(
      res.statusCode >= 500
        ? "ERROR"
        : res.statusCode >= 400
          ? "WARN"
          : "INFO",
      "http_request",
      `${req.method} ${req.originalUrl}`,
      {
        trace_id: req.traceId,
        method: req.method,
        path: req.originalUrl,
        status_code: res.statusCode,
        response_time_ms: tempoResposta,
        error_code:
          res.statusCode >= 500
            ? "INTERNAL_SERVER_ERROR"
            : res.statusCode >= 400
              ? "HTTP_CLIENT_ERROR"
              : null
      }
    );
  });

  next();
});

/*
 * Endpoint utilizado pelo Prometheus para coletar
 * as métricas da aplicação DevStore.
 */
app.get("/metrics", metricsHandler);

const produtos = [];

/*
 * Rota principal da API.
 */
app.get("/", (req, res) => {
  res.json({
    mensagem: "API DevStore funcionando com sucesso!"
  });
});

/*
 * Cadastro de produtos.
 */
app.post("/produtos", (req, res) => {
  const { nome, preco } = req.body;

  const validacao = validarProduto(
    nome,
    preco
  );

  if (!validacao.valido) {
    log(
      "WARN",
      "produto_validacao",
      validacao.mensagem,
      {
        trace_id: req.traceId,
        error_code: "PRODUTO_INVALIDO"
      }
    );

    return res.status(400).json({
      mensagem: validacao.mensagem
    });
  }

  const produto = criarProduto(
    produtos.length + 1,
    nome,
    preco
  );

  produtos.push(produto);

  log(
    "INFO",
    "produto_criado",
    "Produto cadastrado com sucesso.",
    {
      trace_id: req.traceId,
      produto_id: produto.id
    }
  );

  return res.status(201).json({
    mensagem: "Produto cadastrado com sucesso.",
    produto
  });
});

/*
 * Listagem dos produtos cadastrados.
 */
app.get("/produtos", (req, res) => {
  res.json(produtos);
});

/*
 * Tratamento personalizado para rotas inexistentes.
 * Evita a resposta 404 padrão do Express e mantém
 * os cabeçalhos de segurança definidos pelo Helmet.
 */
app.use((req, res) => {
  res.status(404).json({
    mensagem: "Recurso não encontrado."
  });
});

module.exports = app;