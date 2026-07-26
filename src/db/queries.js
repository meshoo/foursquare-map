'use strict';

/**
 * All SQL query functions.
 * better-sqlite3 is synchronous — no async/await needed.
 */

// ─── Checkins ───────────────────────────────────────────────────────────────

const upsertCheckinSql = `
    INSERT INTO checkins (
        id, venue_id, venue_name, venue_url, lat, lng,
        created_at_utc, created_at_local, shout, raw_json
    ) VALUES (
        @id, @venueId, @venueName, @venueUrl, @lat, @lng,
        @createdAtUtc, @createdAtLocal, @shout, @rawJson
    )
    ON CONFLICT(id) DO UPDATE SET
        venue_id = excluded.venue_id,
        venue_name = excluded.venue_name,
        venue_url = excluded.venue_url,
        lat = excluded.lat,
        lng = excluded.lng,
        created_at_utc = excluded.created_at_utc,
        created_at_local = excluded.created_at_local,
        shout = excluded.shout,
        raw_json = excluded.raw_json
`;

// Runs the whole batch in one transaction — fast, and atomic (a bad file
// partway through aborts the entire import with no partial write).
function upsertCheckinsBatch(db, checkinRows) {
    const stmt = db.prepare(upsertCheckinSql);
    const runBatch = db.transaction((rows) => {
        for (const row of rows) stmt.run(row);
    });
    runBatch(checkinRows);
}

function getCheckinCount(db) {
    return db.prepare('SELECT COUNT(*) AS count FROM checkins').get().count;
}

function getCheckinStats(db) {
    return db.prepare(`
        SELECT
            COUNT(*) AS count,
            MIN(created_at_local) AS earliest,
            MAX(created_at_local) AS latest,
            AVG(lat) AS avgLat,
            AVG(lng) AS avgLng
        FROM checkins
        WHERE lat IS NOT NULL AND lng IS NOT NULL
    `).get();
}

function getCheckinsGeoJSON(db) {
    const rows = db.prepare(`
        SELECT id, venue_name, venue_url, created_at_local, shout, lat, lng
        FROM checkins
        WHERE lat IS NOT NULL AND lng IS NOT NULL
        ORDER BY created_at_local DESC
    `).all();

    return {
        type: 'FeatureCollection',
        features: rows.map((row) => ({
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [row.lng, row.lat] },
            properties: {
                id: row.id,
                name: row.venue_name,
                venueUrl: row.venue_url,
                createdAtLocal: row.created_at_local,
                shout: row.shout,
            },
        })),
    };
}

// ─── Import log ─────────────────────────────────────────────────────────────

function insertImportLog(db, entry) {
    db.prepare(`
        INSERT INTO import_log (
            imported_at, source_file, files_processed, items_seen, items_upserted, items_skipped
        ) VALUES (@importedAt, @sourceFile, @filesProcessed, @itemsSeen, @itemsUpserted, @itemsSkipped)
    `).run(entry);
}

function getLastImport(db) {
    return db.prepare(`
        SELECT imported_at, source_file, items_upserted
        FROM import_log
        ORDER BY id DESC
        LIMIT 1
    `).get();
}

module.exports = {
    upsertCheckinsBatch,
    getCheckinCount,
    getCheckinStats,
    getCheckinsGeoJSON,
    insertImportLog,
    getLastImport,
};
