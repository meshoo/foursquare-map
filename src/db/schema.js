'use strict';

function applySchema(db) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS checkins (
            id               TEXT PRIMARY KEY,
            venue_id         TEXT,
            venue_name       TEXT,
            venue_url        TEXT,
            lat              REAL,
            lng              REAL,
            created_at_utc   TEXT NOT NULL,
            created_at_local TEXT NOT NULL,
            shout            TEXT,
            raw_json         TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_checkins_created_at_local ON checkins(created_at_local);
        CREATE INDEX IF NOT EXISTS idx_checkins_venue_id ON checkins(venue_id);

        CREATE TABLE IF NOT EXISTS import_log (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            imported_at     TEXT NOT NULL,
            source_file     TEXT NOT NULL,
            files_processed INTEGER NOT NULL,
            items_seen      INTEGER NOT NULL,
            items_upserted  INTEGER NOT NULL,
            items_skipped   INTEGER NOT NULL
        );
    `);
}

module.exports = { applySchema };
