'use strict';

require('dotenv').config();

const { getDb } = require('./src/db/index');
const { createApp } = require('./src/app');

const PORT = parseInt(process.env.PORT || '3001', 10);

const db = getDb();
const app = createApp(db);

app.listen(PORT, '0.0.0.0', () => {
    console.log(`[server] foursquare-map running on port ${PORT}`);
});
