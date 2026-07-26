'use strict';

const path = require('path');
const { resolveCheckinEntries } = require('./readCheckinFiles');
const { upsertCheckinsBatch, insertImportLog } = require('../db/queries');

// Source `createdAt` looks like "2025-06-19 19:55:51.000000" and is UTC.
function parseCreatedAtUtc(createdAt) {
    const iso = createdAt.replace(' ', 'T').slice(0, 23) + 'Z';
    return new Date(iso);
}

// Date-range search filters on local wall-clock time ("what day was I in
// Seattle" is a local-time question, not a UTC one).
function toLocalIsoString(utcDate, timeZoneOffsetMinutes) {
    const offsetMs = (timeZoneOffsetMinutes || 0) * 60 * 1000;
    return new Date(utcDate.getTime() + offsetMs).toISOString().slice(0, 19);
}

function transformCheckinItem(item) {
    if (!item || !item.id || !item.createdAt) return null;

    const utcDate = parseCreatedAtUtc(item.createdAt);
    if (Number.isNaN(utcDate.getTime())) return null;

    const venue = item.venue || {};

    return {
        id: item.id,
        venueId: venue.id || null,
        venueName: venue.name || null,
        venueUrl: venue.url || null,
        lat: typeof item.lat === 'number' ? item.lat : null,
        lng: typeof item.lng === 'number' ? item.lng : null,
        createdAtUtc: utcDate.toISOString(),
        createdAtLocal: toLocalIsoString(utcDate, item.timeZoneOffset),
        shout: item.shout || null,
        rawJson: JSON.stringify(item),
    };
}

/**
 * Imports every checkinsN.json found at inputPath (a zip or a directory)
 * into the DB. Idempotent: re-running against the same or a newer full
 * export safely upserts by checkin id.
 */
function runImport(db, inputPath) {
    const entries = resolveCheckinEntries(inputPath);

    if (entries.length === 0) {
        throw new Error(`No checkins*.json files found in ${inputPath}`);
    }

    let itemsSeen = 0;
    let itemsSkipped = 0;
    const rows = [];

    for (const entry of entries) {
        let parsed;
        try {
            parsed = JSON.parse(entry.getContent());
        } catch (err) {
            console.warn(`[import] Skipping ${entry.name}: invalid JSON (${err.message})`);
            continue;
        }

        if (!parsed || !Array.isArray(parsed.items)) {
            console.warn(`[import] Skipping ${entry.name}: no "items" array`);
            continue;
        }

        for (const item of parsed.items) {
            itemsSeen += 1;
            const row = transformCheckinItem(item);
            if (!row) {
                itemsSkipped += 1;
                continue;
            }
            rows.push(row);
        }
    }

    upsertCheckinsBatch(db, rows);

    const summary = {
        filesProcessed: entries.length,
        itemsSeen,
        itemsUpserted: rows.length,
        itemsSkipped,
    };

    insertImportLog(db, {
        importedAt: new Date().toISOString(),
        sourceFile: path.basename(inputPath),
        ...summary,
    });

    return summary;
}

module.exports = { runImport, transformCheckinItem };
