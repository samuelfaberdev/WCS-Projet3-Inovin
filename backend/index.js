require("dotenv").config();

const app = require("./src/app");

const port = parseInt(process.env.APP_PORT ?? "5000", 10);

// Une promesse rejetée sans .catch() est journalisée au lieu de passer inaperçue.
process.on("unhandledRejection", (reason) => {
  console.error("Unhandled promise rejection:", reason);
});

// Après une exception non interceptée, l'état du process n'est plus fiable :
// on journalise et on quitte, pour que Docker relance le conteneur
// (restart policy) au lieu de laisser un backend à moitié mort.
process.on("uncaughtException", (err) => {
  console.error("Uncaught exception, exiting:", err);
  process.exit(1);
});

app.listen(port, (err) => {
  if (err) {
    console.error("Something bad happened");
  } else {
    // eslint-disable-next-line no-restricted-syntax
    console.log(`Server is listening on ${port}`);
  }
});
