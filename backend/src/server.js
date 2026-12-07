const app = require("./app");
const { log } = require("./logger");

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  log(
    "INFO",
    "server_start",
    "Servidor DevStore iniciado com sucesso.",
    {
      port: Number(PORT)
    }
  );
});