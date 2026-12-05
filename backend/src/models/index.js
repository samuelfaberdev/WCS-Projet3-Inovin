require("dotenv").config();
const mysql = require("mysql2");

// Un pool plutôt qu'une connexion unique : si MySQL ferme une connexion
// (wait_timeout, redémarrage de la base, coupure réseau), le pool la jette
// et en ouvre une nouvelle au prochain appel, au lieu de laisser le backend
// bloqué sur une connexion morte jusqu'au redémarrage du conteneur.
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  maxIdle: 10,
  idleTimeout: 60000,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 10000,
});

// Une erreur sur une connexion du pool ne doit jamais faire tomber le process.
pool.on("connection", (connection) => {
  connection.on("error", (err) => {
    console.error(`MySQL connection error: ${err.code ?? err.message}`);
  });
});

const db = pool.promise();

// Vérification au démarrage, à titre informatif uniquement : si la base
// n'est pas encore prête, le pool réessaiera de lui-même aux requêtes suivantes.
db.query("SELECT 1")
  .then(() => console.info("connected to db"))
  .catch((err) => console.error(`error connecting to db: ${err.message}`));

// SET FOREIGN_KEY_CHECKS ne vaut que pour la connexion qui l'exécute.
// Avec un pool, on réserve donc une connexion pour toute l'opération,
// et on remet toujours les contrôles à 1 avant de la rendre au pool.
db.withoutForeignKeyChecks = async (callback) => {
  const connection = await db.getConnection();
  try {
    await connection.query("SET FOREIGN_KEY_CHECKS=0");
    return await callback(connection);
  } finally {
    try {
      await connection.query("SET FOREIGN_KEY_CHECKS=1");
      connection.release();
    } catch (err) {
      // Connexion inutilisable : on la détruit plutôt que de la remettre
      // dans le pool avec les contrôles de clés étrangères désactivés.
      connection.destroy();
    }
  }
};

module.exports = db;
