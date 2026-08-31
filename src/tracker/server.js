require('dotenv').config();
const path = require('path');
const express = require('express');
const trackerRoutes = require('./routes');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', '..', 'public', 'tracker')));
app.use(trackerRoutes);

const PORT = process.env.TRACKER_PORT || 4000;
app.listen(PORT, () => console.log(`Designer productivity tracker listening on port ${PORT}`));

module.exports = app;
