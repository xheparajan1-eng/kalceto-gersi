/* ==========================================================================
   Greenline Pitch Club — Express + SQLite Backend Server
   ========================================================================== */

'use strict';

const os = require('node:os');
const path = require('node:path');
const express = require('express');
const db = require('./db');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';

const app = express();
app.use(express.json());

// Basic security & cache headers for API
app.use('/api', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

// Helper to keep route handlers concise
function wrap(handler) {
  return (req, res, next) => {
    try {
      const result = handler(req, res);
      if (result !== undefined && !res.headersSent) {
        res.json(result);
      }
    } catch (err) {
      next(err);
    }
  };
}

// ==========================================================================
// API Routes
// ==========================================================================

app.get(
  '/api/health',
  wrap(() => ({
    ok: true,
    engine: 'sqlite',
    timestamp: new Date().toISOString(),
  }))
);

app.get(
  '/api/state',
  wrap(() => db.getState())
);

app.post(
  '/api/bookings',
  wrap((req, res) => {
    const booking = db.createBooking(req.body || {});
    res.status(201).json({ booking, state: db.getState() });
  })
);

app.patch(
  '/api/bookings/:id/reschedule',
  wrap((req, res) => {
    const booking = db.rescheduleBooking(req.params.id, req.body || {});
    res.json({ booking, state: db.getState() });
  })
);

app.patch(
  '/api/bookings/:id/cancel',
  wrap((req, res) => {
    const booking = db.cancelBooking(req.params.id);
    res.json({ booking, state: db.getState() });
  })
);

app.patch(
  '/api/bookings/:id/payment',
  wrap((req, res) => {
    const booking = db.setBookingPayment(req.params.id, req.body && req.body.paymentStatus);
    res.json({ booking, state: db.getState() });
  })
);

app.post(
  '/api/blocked-slots',
  wrap((req, res) => {
    const block = db.createBlock(req.body || {});
    res.status(201).json({ block, state: db.getState() });
  })
);

app.delete(
  '/api/blocked-slots/:id',
  wrap((req, res) => {
    const block = db.removeBlock(req.params.id);
    res.json({ block, state: db.getState() });
  })
);

app.post(
  '/api/pitches',
  wrap((req, res) => {
    const pitch = db.createPitch(req.body || {});
    res.status(201).json({ pitch, state: db.getState() });
  })
);

app.patch(
  '/api/pitches/:id',
  wrap((req, res) => {
    const pitch = db.updatePitch(req.params.id, req.body || {});
    res.json({ pitch, state: db.getState() });
  })
);

app.delete(
  '/api/pitches/:id',
  wrap((req, res) => {
    const pitch = db.deletePitch(req.params.id);
    res.json({ pitch, state: db.getState() });
  })
);

app.post(
  '/api/admin/reset',
  wrap(() => ({ state: db.resetDemoData() }))
);

// Serve only public frontend files (never expose server.js, db.js, data/, or node_modules)
const STATIC_FILES = new Set(['/index.html', '/styles.css', '/store.js', '/app.js']);
app.use('/assets', express.static(path.join(__dirname, 'assets'), { maxAge: '1h' }));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.get([...STATIC_FILES], (req, res) => {
  res.sendFile(path.join(__dirname, req.path.slice(1)));
});

// Unknown API routes return JSON 404
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Error handler
app.use((err, req, res, next) => {
  const status = err instanceof db.HttpError ? err.status : 500;
  if (status >= 500) {
    console.error('Server error:', err);
  }
  res.status(status).json({
    error: status >= 500 ? 'Internal server error.' : err.message,
  });
});

function getLocalNetworkURLs() {
  const nets = os.networkInterfaces();
  const urls = [];
  Object.values(nets).forEach((ifaces) => {
    (ifaces || []).forEach((iface) => {
      if (iface.family === 'IPv4' && !iface.internal) {
        urls.push(`http://${iface.address}:${PORT}`);
      }
    });
  });
  return urls;
}

app.listen(PORT, HOST, () => {
  console.log(`Greenline Pitch Club server running on http://localhost:${PORT}`);
  const lan = getLocalNetworkURLs();
  if (lan.length) {
    console.log(`Local network (same Wi-Fi): ${lan.join(', ')}`);
  }
  console.log(`SQLite database: ${db.DB_PATH}`);
});
