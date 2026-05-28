const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const rawPath = process.env.DATABASE_URL || './db/piso.db';
const dbPath  = path.isAbsolute(rawPath) ? rawPath : path.resolve(__dirname, '..', rawPath);
const dbDir   = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true });

const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS pisos (
    id   INTEGER PRIMARY KEY AUTOINCREMENT,
    codigo TEXT UNIQUE NOT NULL,
    nombre TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS tareas (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    piso_id    INTEGER NOT NULL REFERENCES pisos(id),
    titulo     TEXT NOT NULL,
    prioridad  TEXT DEFAULT 'media',
    asignado_a TEXT,
    completada INTEGER DEFAULT 0,
    created_by TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS turnos (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    piso_id    INTEGER NOT NULL REFERENCES pisos(id),
    titulo     TEXT NOT NULL,
    persona    TEXT NOT NULL,
    semana     TEXT,
    created_by TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS gastos (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    piso_id      INTEGER NOT NULL REFERENCES pisos(id),
    descripcion  TEXT NOT NULL,
    importe      REAL NOT NULL,
    pagado_por   TEXT NOT NULL,
    participantes TEXT NOT NULL,
    created_at   DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS compra (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    piso_id    INTEGER NOT NULL REFERENCES pisos(id),
    articulo   TEXT NOT NULL,
    cantidad   TEXT DEFAULT '1',
    comprado   INTEGER DEFAULT 0,
    created_by TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS mensajes (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    piso_id    INTEGER NOT NULL REFERENCES pisos(id),
    autor      TEXT NOT NULL,
    texto      TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS debates (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    piso_id     INTEGER NOT NULL REFERENCES pisos(id),
    titulo      TEXT NOT NULL,
    descripcion TEXT,
    opciones    TEXT NOT NULL,
    created_by  TEXT,
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS votos (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    debate_id  INTEGER NOT NULL REFERENCES debates(id) ON DELETE CASCADE,
    opcion     TEXT NOT NULL,
    usuario    TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(debate_id, usuario)
  );

  CREATE TABLE IF NOT EXISTS reclamaciones (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    piso_id      INTEGER NOT NULL REFERENCES pisos(id),
    autor        TEXT NOT NULL,
    texto        TEXT NOT NULL,
    destinatario TEXT,
    resuelta     INTEGER DEFAULT 0,
    created_at   DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

module.exports = db;
