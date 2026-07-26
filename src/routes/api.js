'use strict';

const express = require('express');
const { getCheckinsGeoJSON, getCheckinCount, getLastImport } = require('../db/queries');

const router = express.Router();

router.get('/checkins.geojson', (req, res) => {
    const db = req.app.locals.db;
    res.json(getCheckinsGeoJSON(db));
});

router.get('/admin/status', (req, res) => {
    const db = req.app.locals.db;
    const checkinCount = getCheckinCount(db);
    const lastImport = getLastImport(db);

    res.json({
        status: 'ok',
        checkinCount,
        lastImportAt: lastImport ? lastImport.imported_at : null,
    });
});

module.exports = router;
