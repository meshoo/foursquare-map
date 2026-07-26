'use strict';

const fs = require('fs');
const path = require('path');
const AdmZip = require('adm-zip');

// Foursquare's export names these checkins1.json, checkins2.json, ... but the
// exact count varies per user/export — match generically, don't assume 9.
const CHECKIN_FILE_RE = /^checkins(\d+)\.json$/i;

/**
 * Returns a list of { name, index, getContent() } for every checkinsN.json
 * file found, sorted ascending by N. Accepts either a path to the export
 * zip or a path to an already-extracted directory.
 */
function resolveCheckinEntries(inputPath) {
    const stat = fs.statSync(inputPath);
    const matched = stat.isDirectory()
        ? resolveFromDirectory(inputPath)
        : resolveFromZip(inputPath);

    return matched.sort((a, b) => a.index - b.index);
}

function resolveFromZip(zipPath) {
    const zip = new AdmZip(zipPath);
    const matched = [];

    for (const entry of zip.getEntries()) {
        if (entry.isDirectory) continue;

        const base = path.basename(entry.entryName);
        const m = base.match(CHECKIN_FILE_RE);
        if (!m) continue;

        matched.push({
            name: base,
            index: Number(m[1]),
            getContent: () => entry.getData().toString('utf8'),
        });
    }

    return matched;
}

function resolveFromDirectory(dirPath) {
    const matched = [];

    (function walk(dir) {
        for (const entryName of fs.readdirSync(dir)) {
            const full = path.join(dir, entryName);
            const stat = fs.statSync(full);

            if (stat.isDirectory()) {
                walk(full);
                continue;
            }

            const m = entryName.match(CHECKIN_FILE_RE);
            if (!m) continue;

            matched.push({
                name: entryName,
                index: Number(m[1]),
                getContent: () => fs.readFileSync(full, 'utf8'),
            });
        }
    })(dirPath);

    return matched;
}

module.exports = { resolveCheckinEntries };
