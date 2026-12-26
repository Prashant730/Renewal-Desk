const cors = require('cors');
const express = require('express');
const authRoutes = require('./routes/auth');
const healthRoutes = require('./routes/health');
const renewalRoutes = require('./routes/renewals');
const { errorHandler, notFound } = require('./middleware/errorHandler');

const app = express();

app.use(cors());
app.use(express.json({ limit: '32kb' }));
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/renewals', renewalRoutes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
