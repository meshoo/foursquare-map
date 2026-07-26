'use strict';

const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');
const { applySchema } = require('./schema');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '../../data/checkins.db');

let _db = null;

function getDb() {
    if (_db) return _db;

    fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

    _db = new Database(DB_PATH);
    _db.pragma('journal_mode = WAL');
    applySchema(_db);
    console.log(`[db] Connected: ${DB_PATH}`);

    return _db;
}

module.exports = { getDb };
