'use strict';

const express = require('express');
const { getCheckinStats, getLastImport } = require('../db/queries');

const router = express.Router();

router.get('/', (req, res) => {
    const db = req.app.locals.db;
    const stats = getCheckinStats(db);
    const lastImport = getLastImport(db);

    const hasData = stats.count > 0;
    const centerOverridden = Boolean(process.env.DEFAULT_MAP_CENTER_LAT || process.env.DEFAULT_MAP_CENTER_LNG);

    const center = {
        lat: process.env.DEFAULT_MAP_CENTER_LAT
            ? parseFloat(process.env.DEFAULT_MAP_CENTER_LAT)
            : (hasData ? stats.avgLat : 20),
        lng: process.env.DEFAULT_MAP_CENTER_LNG
            ? parseFloat(process.env.DEFAULT_MAP_CENTER_LNG)
            : (hasData ? stats.avgLng : 0),
    };
    const zoom = process.env.DEFAULT_MAP_ZOOM
        ? parseInt(process.env.DEFAULT_MAP_ZOOM, 10)
        : (hasData ? 11 : 2);

    res.render('index', { stats, lastImport, center, zoom, centerOverridden });
});

module.exports = router;
