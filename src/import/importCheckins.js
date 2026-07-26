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

function median(numbers) {
    const sorted = numbers.slice().sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function haversineKm(lat1, lng1, lat2, lng2) {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLng = ((lng2 - lng1) * Math.PI) / 180;
    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(a));
}

// Foursquare's own GPS fixes are occasionally garbage (a failed fix landing
// near lat 0 while the rest of the coordinate looks plausible, for example)
// even though the venue itself is correct. When a venue has enough repeat
// checkins to establish where it actually is, snap any checkin whose
// coordinate is wildly far from that venue's usual location back to the
// venue's median position, rather than plotting it in the ocean. Venues with
// too few checkins to trust a median, or checkins that are merely a few km
// off (plausible for large venues like parks or campuses), are left alone.
const OUTLIER_MIN_VENUE_CHECKINS = 3;
const OUTLIER_DISTANCE_KM = 50;

function correctVenueOutliers(rows) {
    const byVenue = new Map();

    for (const row of rows) {
        if (!row.venueId || row.lat == null || row.lng == null) continue;
        if (!byVenue.has(row.venueId)) byVenue.set(row.venueId, []);
        byVenue.get(row.venueId).push(row);
    }

    let correctedCount = 0;

    for (const venueRows of byVenue.values()) {
        if (venueRows.length < OUTLIER_MIN_VENUE_CHECKINS) continue;

        const medianLat = median(venueRows.map((r) => r.lat));
        const medianLng = median(venueRows.map((r) => r.lng));

        for (const row of venueRows) {
            if (haversineKm(row.lat, row.lng, medianLat, medianLng) > OUTLIER_DISTANCE_KM) {
                row.lat = medianLat;
                row.lng = medianLng;
                correctedCount += 1;
            }
        }
    }

    return correctedCount;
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

    const coordinatesCorrected = correctVenueOutliers(rows);

    upsertCheckinsBatch(db, rows);

    const summary = {
        filesProcessed: entries.length,
        itemsSeen,
        itemsUpserted: rows.length,
        itemsSkipped,
        coordinatesCorrected,
    };

    insertImportLog(db, {
        importedAt: new Date().toISOString(),
        sourceFile: path.basename(inputPath),
        ...summary,
    });

    return summary;
}

module.exports = { runImport, transformCheckinItem };
