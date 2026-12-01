const express = require("express");
const { randomUUID } = require("crypto");
const { log } = require("./logger");

const {
  validarProduto,
  criarProduto
} = require("./services/produtoService");

const app = express();

app.use(express.json());

app.use((req, res, next) => {
  const inicio = Date.now();

  req.traceId = req.headers["x-trace-id"] || randomUUID();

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

const produtos = [];

app.get("/", (req, res) => {
  res.json({
    mensagem: "API DevStore funcionando com sucesso!"
  });
});

app.post("/produtos", (req, res) => {
  const { nome, preco } = req.body;
  const validacao = validarProduto(nome, preco);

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

app.get("/produtos", (req, res) => {
  res.json(produtos);
});

module.exports = app;