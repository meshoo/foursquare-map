'use strict';

require('dotenv').config();

const fs = require('fs');
const path = require('path');
const { getDb } = require('../src/db');
const { runImport } = require('../src/import/importCheckins');

const inputArg = process.argv[2];

if (!inputArg) {
    console.error('Usage: node scripts/import.js <path-to-export.zip-or-directory>');
    process.exit(1);
}

const inputPath = path.resolve(inputArg);

if (!fs.existsSync(inputPath)) {
    console.error(`[import] Path not found: ${inputPath}`);
    process.exit(1);
}

try {
    const db = getDb();
    const summary = runImport(db, inputPath);

    console.log(
        `[import] Done. Files processed: ${summary.filesProcessed}, ` +
        `items seen: ${summary.itemsSeen}, upserted: ${summary.itemsUpserted}, ` +
        `skipped: ${summary.itemsSkipped}, coordinates corrected: ${summary.coordinatesCorrected}`
    );
} catch (err) {
    console.error(`[import] Failed: ${err.message}`);
    process.exit(1);
}
