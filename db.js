/* ==========================================================================
   Greenline Pitch Club — SQLite Database Layer (Node 22 built-in node:sqlite)
   ========================================================================== */

'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const OPEN_HOUR = 8;
const CLOSE_HOUR = 23;
const PEAK_START_HOUR = 18;

const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'data', 'greenline.db');

function pad2(n) {
  return String(n).padStart(2, '0');
}

function toISODate(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function todayISO() {
  return toISODate(new Date());
}

function addDays(isoDate, days) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return toISODate(dt);
}

function getHourRate(pitch, hour) {
  return Number(hour) >= PEAK_START_HOUR ? Number(pitch.peakPrice) : Number(pitch.basePrice);
}

function areConsecutive(hours) {
  if (!Array.isArray(hours) || hours.length === 0) return false;
  const sorted = [...hours].sort((a, b) => a - b);
  for (let i = 1; i < sorted.length; i += 1) {
    if (sorted[i] !== sorted[i - 1] + 1) return false;
  }
  return true;
}

function isValidDateISO(str) {
  return typeof str === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(str);
}

function ensureDir(filePath) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

ensureDir(DB_PATH);
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA busy_timeout = 5000;');

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS pitches (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      short_name TEXT NOT NULL,
      format TEXT NOT NULL,
      players_max INTEGER NOT NULL,
      environment TEXT NOT NULL,
      surface TEXT NOT NULL,
      dimensions TEXT NOT NULL,
      base_price REAL NOT NULL,
      peak_price REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      image TEXT NOT NULL,
      description TEXT NOT NULL,
      amenities_json TEXT NOT NULL DEFAULT '[]',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS addons (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      price REAL NOT NULL,
      billing TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      pitch_id TEXT NOT NULL,
      date TEXT NOT NULL,
      hours_json TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      team_name TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      addon_ids_json TEXT NOT NULL DEFAULT '[]',
      payment_method TEXT NOT NULL DEFAULT 'venue',
      payment_status TEXT NOT NULL DEFAULT 'pending',
      pitch_total REAL NOT NULL,
      addons_total REAL NOT NULL,
      total REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'confirmed',
      created_at TEXT NOT NULL
    );

    -- Enforces zero double-booking atomically at the database level
    CREATE TABLE IF NOT EXISTS booking_slots (
      pitch_id TEXT NOT NULL,
      date TEXT NOT NULL,
      hour INTEGER NOT NULL,
      booking_id TEXT NOT NULL,
      PRIMARY KEY (pitch_id, date, hour),
      FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS blocked_slots (
      id TEXT PRIMARY KEY,
      pitch_id TEXT NOT NULL,
      date TEXT NOT NULL,
      hour INTEGER NOT NULL,
      reason TEXT NOT NULL,
      UNIQUE (pitch_id, date, hour)
    );
  `);
}

function getDefaultPitches() {
  return [
    {
      id: 'pitch-canopy-5',
      name: 'Pitch 1 · Timber Canopy',
      shortName: 'Timber Canopy',
      format: '5v5',
      playersMax: 10,
      environment: 'Covered',
      surface: '4G Hybrid Turf',
      dimensions: '40 × 20 m',
      basePrice: 45,
      peakPrice: 60,
      status: 'active',
      image: 'assets/pitch-5v5-covered.jpg',
      description: 'Open-sided timber arch canopy with natural daylight, sheltered from rain and strong sun year-round.',
      amenities: ['All-weather roof', 'Sideline benches', 'LED floodlights', 'Changing rooms'],
    },
    {
      id: 'pitch-terrace-5',
      name: 'Pitch 2 · Rooftop Terrace',
      shortName: 'Rooftop Terrace',
      format: '5v5',
      playersMax: 10,
      environment: 'Outdoor',
      surface: 'FIFA Quality Pro',
      dimensions: '38 × 19 m',
      basePrice: 40,
      peakPrice: 55,
      status: 'active',
      image: 'assets/pitch-5v5-terrace.jpg',
      description: 'Elevated rooftop cage framed by olive planters and panoramic skyline views. Ideal for fast evening games.',
      amenities: ['Full safety netting', 'City views', 'Water station', 'Warm-up deck'],
    },
    {
      id: 'pitch-garden-7',
      name: 'Pitch 3 · Cypress Meadow',
      shortName: 'Cypress Meadow',
      format: '7v7',
      playersMax: 14,
      environment: 'Outdoor',
      surface: 'Shock-Pad Turf',
      dimensions: '58 × 38 m',
      basePrice: 70,
      peakPrice: 90,
      status: 'active',
      image: 'assets/pitch-7v7-outdoor.jpg',
      description: 'Our signature neighborhood 7-a-side pitch bordered by cypress trees, cushioned for joints and crisp ball roll.',
      amenities: ['Full penalty boxes', 'Low-glare lights', 'Scoreboard', 'Shower suites'],
    },
    {
      id: 'pitch-stadium-11',
      name: 'Pitch 4 · Grand Terrace',
      shortName: 'Grand Terrace',
      format: '11v11',
      playersMax: 22,
      environment: 'Outdoor',
      surface: 'Pro Striped Turf',
      dimensions: '100 × 64 m',
      basePrice: 120,
      peakPrice: 155,
      status: 'active',
      image: 'assets/pitch-11v11-full.jpg',
      description: 'Full-size match ground with stepped concrete spectator seating, dugouts, and stadium mast lighting.',
      amenities: ['Spectator seating', 'Team dugouts', 'Corner flags', 'Broadcast mast'],
    },
  ];
}

function getDefaultAddons() {
  return [
    {
      id: 'bibs',
      name: 'Match Bibs Set (14 pcs)',
      description: 'Freshly laundered two-tone training vests in breathable mesh.',
      price: 5,
      billing: 'flat',
    },
    {
      id: 'balls',
      name: 'Pro Match Balls (×2)',
      description: 'FIFA-approved thermo-bonded balls checked to exact pressure.',
      price: 6,
      billing: 'flat',
    },
    {
      id: 'gloves',
      name: 'Goalkeeper Gloves (Pair)',
      description: 'Two pairs of high-grip latex keeper gloves, sizes M–XL.',
      price: 8,
      billing: 'flat',
    },
    {
      id: 'referee',
      name: 'Certified Referee',
      description: 'Licensed match official for full match duration with whistle & cards.',
      price: 25,
      billing: 'perHour',
    },
    {
      id: 'lighting',
      name: 'Night Floodlight Boost',
      description: 'Full stadium-grade LED mast illumination for crisp evening visibility.',
      price: 10,
      billing: 'perHour',
    },
  ];
}

function getDefaultBookings() {
  const today = todayISO();
  const tomorrow = addDays(today, 1);
  const dayAfter = addDays(today, 2);

  return [
    {
      id: 'bk-seed-1',
      code: 'GL-4821',
      pitchId: 'pitch-canopy-5',
      date: today,
      hours: [18, 19],
      customerName: 'Arben Hoxha',
      customerEmail: 'arben.hoxha@example.com',
      customerPhone: '+355 69 412 8801',
      teamName: 'Blloku Five',
      notes: 'Celebrating a birthday — please leave bibs at the bench.',
      addonIds: ['bibs', 'balls'],
      paymentMethod: 'venue',
      paymentStatus: 'paid',
      pitchTotal: 120,
      addonsTotal: 11,
      total: 131,
      status: 'confirmed',
      createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    },
    {
      id: 'bk-seed-2',
      code: 'GL-5190',
      pitchId: 'pitch-garden-7',
      date: tomorrow,
      hours: [19],
      customerName: 'Arben Hoxha',
      customerEmail: 'arben.hoxha@example.com',
      customerPhone: '+355 69 412 8801',
      teamName: 'Greenline Thursdays',
      notes: 'Friendly 7v7 match.',
      addonIds: ['balls', 'referee'],
      paymentMethod: 'card_arrival',
      paymentStatus: 'pending',
      pitchTotal: 90,
      addonsTotal: 31,
      total: 121,
      status: 'confirmed',
      createdAt: new Date(Date.now() - 86400000).toISOString(),
    },
    {
      id: 'bk-seed-3',
      code: 'GL-3014',
      pitchId: 'pitch-canopy-5',
      date: today,
      hours: [10, 11],
      customerName: 'Elena Kola',
      customerEmail: 'elena.k@example.com',
      customerPhone: '+355 68 205 1134',
      teamName: 'Morning Press FC',
      notes: '',
      addonIds: ['bibs'],
      paymentMethod: 'online',
      paymentStatus: 'paid',
      pitchTotal: 90,
      addonsTotal: 5,
      total: 95,
      status: 'confirmed',
      createdAt: new Date(Date.now() - 72000000).toISOString(),
    },
    {
      id: 'bk-seed-4',
      code: 'GL-6620',
      pitchId: 'pitch-terrace-5',
      date: today,
      hours: [17, 18],
      customerName: 'Dorian Shehu',
      customerEmail: 'dorian.shehu@example.com',
      customerPhone: '+355 69 784 0021',
      teamName: 'Skyline Utd',
      notes: '',
      addonIds: ['balls', 'lighting'],
      paymentMethod: 'venue',
      paymentStatus: 'pending',
      pitchTotal: 95,
      addonsTotal: 26,
      total: 121,
      status: 'confirmed',
      createdAt: new Date(Date.now() - 52000000).toISOString(),
    },
    {
      id: 'bk-seed-5',
      code: 'GL-7745',
      pitchId: 'pitch-stadium-11',
      date: today,
      hours: [16, 17],
      customerName: 'Kledi Bardhi',
      customerEmail: 'kledi@albaclub.org',
      customerPhone: '+355 67 550 9200',
      teamName: 'Tirana Rovers',
      notes: 'League warm-up fixture.',
      addonIds: ['referee'],
      paymentMethod: 'online',
      paymentStatus: 'paid',
      pitchTotal: 240,
      addonsTotal: 50,
      total: 290,
      status: 'confirmed',
      createdAt: new Date(Date.now() - 42000000).toISOString(),
    },
    {
      id: 'bk-seed-6',
      code: 'GL-8302',
      pitchId: 'pitch-garden-7',
      date: dayAfter,
      hours: [20, 21],
      customerName: 'Sara Dervishi',
      customerEmail: 'sara.d@example.com',
      customerPhone: '+355 69 331 4409',
      teamName: 'Sunday Seven',
      notes: '',
      addonIds: ['bibs', 'gloves', 'lighting'],
      paymentMethod: 'card_arrival',
      paymentStatus: 'pending',
      pitchTotal: 180,
      addonsTotal: 33,
      total: 213,
      status: 'confirmed',
      createdAt: new Date(Date.now() - 36000000).toISOString(),
    },
  ];
}

function getDefaultBlockedSlots() {
  const today = todayISO();
  const tomorrow = addDays(today, 1);
  return [
    {
      id: 'blk-seed-1',
      pitchId: 'pitch-terrace-5',
      date: today,
      hour: 12,
      reason: 'Turf brushing & infill check',
    },
    {
      id: 'blk-seed-2',
      pitchId: 'pitch-terrace-5',
      date: today,
      hour: 13,
      reason: 'Turf brushing & infill check',
    },
    {
      id: 'blk-seed-3',
      pitchId: 'pitch-stadium-11',
      date: tomorrow,
      hour: 10,
      reason: 'Private youth academy session',
    },
  ];
}

function runInTransaction(fn) {
  db.exec('BEGIN IMMEDIATE;');
  try {
    const result = fn();
    db.exec('COMMIT;');
    return result;
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

function insertSeedData() {
  const insertPitch = db.prepare(`
    INSERT INTO pitches (
      id, name, short_name, format, players_max, environment, surface, dimensions,
      base_price, peak_price, status, image, description, amenities_json, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  getDefaultPitches().forEach((p, idx) => {
    insertPitch.run(
      p.id, p.name, p.shortName, p.format, p.playersMax, p.environment, p.surface, p.dimensions,
      p.basePrice, p.peakPrice, p.status, p.image, p.description, JSON.stringify(p.amenities), idx
    );
  });

  const insertAddon = db.prepare(`
    INSERT INTO addons (id, name, description, price, billing, sort_order)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  getDefaultAddons().forEach((a, idx) => {
    insertAddon.run(a.id, a.name, a.description, a.price, a.billing, idx);
  });

  const insertBooking = db.prepare(`
    INSERT INTO bookings (
      id, code, pitch_id, date, hours_json, customer_name, customer_email, customer_phone,
      team_name, notes, addon_ids_json, payment_method, payment_status,
      pitch_total, addons_total, total, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertBookingSlot = db.prepare(`
    INSERT INTO booking_slots (pitch_id, date, hour, booking_id)
    VALUES (?, ?, ?, ?)
  `);

  getDefaultBookings().forEach((b) => {
    insertBooking.run(
      b.id, b.code, b.pitchId, b.date, JSON.stringify(b.hours),
      b.customerName, b.customerEmail, b.customerPhone, b.teamName, b.notes,
      JSON.stringify(b.addonIds), b.paymentMethod, b.paymentStatus,
      b.pitchTotal, b.addonsTotal, b.total, b.status, b.createdAt
    );
    if (b.status === 'confirmed') {
      b.hours.forEach((h) => insertBookingSlot.run(b.pitchId, b.date, h, b.id));
    }
  });

  const insertBlock = db.prepare(`
    INSERT INTO blocked_slots (id, pitch_id, date, hour, reason)
    VALUES (?, ?, ?, ?, ?)
  `);

  getDefaultBlockedSlots().forEach((s) => {
    insertBlock.run(s.id, s.pitchId, s.date, s.hour, s.reason);
  });
}

function seedIfEmpty() {
  const row = db.prepare('SELECT COUNT(*) AS count FROM pitches').get();
  if (!row || row.count === 0) {
    runInTransaction(() => insertSeedData());
  }
}

function resetDemoData() {
  runInTransaction(() => {
    db.exec('DELETE FROM booking_slots;');
    db.exec('DELETE FROM bookings;');
    db.exec('DELETE FROM blocked_slots;');
    db.exec('DELETE FROM addons;');
    db.exec('DELETE FROM pitches;');
    insertSeedData();
  });
  return getState();
}

function mapPitch(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    shortName: row.short_name,
    format: row.format,
    playersMax: row.players_max,
    environment: row.environment,
    surface: row.surface,
    dimensions: row.dimensions,
    basePrice: row.base_price,
    peakPrice: row.peak_price,
    status: row.status,
    image: row.image,
    description: row.description,
    amenities: JSON.parse(row.amenities_json || '[]'),
  };
}

function mapAddon(row) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    price: row.price,
    billing: row.billing,
  };
}

function mapBooking(row) {
  if (!row) return null;
  return {
    id: row.id,
    code: row.code,
    pitchId: row.pitch_id,
    date: row.date,
    hours: JSON.parse(row.hours_json || '[]'),
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    customerPhone: row.customer_phone,
    teamName: row.team_name,
    notes: row.notes,
    addonIds: JSON.parse(row.addon_ids_json || '[]'),
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    pitchTotal: row.pitch_total,
    addonsTotal: row.addons_total,
    total: row.total,
    status: row.status,
    createdAt: row.created_at,
  };
}

function mapBlock(row) {
  return {
    id: row.id,
    pitchId: row.pitch_id,
    date: row.date,
    hour: row.hour,
    reason: row.reason,
  };
}

function getState() {
  const pitches = db.prepare('SELECT * FROM pitches ORDER BY sort_order ASC, rowid ASC').all().map(mapPitch);
  const addons = db.prepare('SELECT * FROM addons ORDER BY sort_order ASC, rowid ASC').all().map(mapAddon);
  const bookings = db.prepare('SELECT * FROM bookings ORDER BY created_at DESC').all().map(mapBooking);
  const blockedSlots = db.prepare('SELECT * FROM blocked_slots ORDER BY date ASC, hour ASC').all().map(mapBlock);

  return {
    version: 2,
    pitches,
    addons,
    bookings,
    blockedSlots,
    config: {
      openHour: OPEN_HOUR,
      closeHour: CLOSE_HOUR,
      peakStartHour: PEAK_START_HOUR,
    },
  };
}

function calculateTotalsServer(pitch, hours, addonIds) {
  const sorted = [...hours].sort((a, b) => a - b);
  const duration = sorted.length;
  const pitchTotal = sorted.reduce((sum, h) => sum + getHourRate(pitch, h), 0);

  const uniqueAddonIds = [...new Set(Array.isArray(addonIds) ? addonIds : [])];
  const addonsRows = db.prepare('SELECT * FROM addons').all().map(mapAddon);
  const validAddonIds = [];
  let addonsTotal = 0;

  uniqueAddonIds.forEach((id) => {
    const addon = addonsRows.find((a) => a.id === id);
    if (!addon) return;
    validAddonIds.push(addon.id);
    addonsTotal += addon.billing === 'perHour' ? addon.price * duration : addon.price;
  });

  return {
    pitchTotal,
    addonsTotal,
    total: pitchTotal + addonsTotal,
    validAddonIds,
  };
}

function validateHours(hours) {
  if (!Array.isArray(hours) || hours.length === 0) {
    throw new HttpError(400, 'Please select at least one hourly time slot.');
  }
  const unique = [...new Set(hours.map(Number))].sort((a, b) => a - b);
  for (const h of unique) {
    if (!Number.isInteger(h) || h < OPEN_HOUR || h >= CLOSE_HOUR) {
      throw new HttpError(400, `Invalid hour slot: ${h}. Allowed hours are ${OPEN_HOUR}:00–${CLOSE_HOUR - 1}:00.`);
    }
  }
  if (!areConsecutive(unique)) {
    throw new HttpError(400, 'Selected time slots must be consecutive hours.');
  }
  return unique;
}

function generateUniqueCode() {
  const check = db.prepare('SELECT 1 FROM bookings WHERE code = ?');
  for (let i = 0; i < 60; i += 1) {
    const code = `GL-${Math.floor(1000 + Math.random() * 9000)}`;
    if (!check.get(code)) return code;
  }
  return `GL-${Date.now().toString().slice(-5)}`;
}

function createBooking(payload) {
  const pitchId = String(payload.pitchId || '').trim();
  const date = String(payload.date || '').trim();
  const customerName = String(payload.customerName || '').trim();
  const customerPhone = String(payload.customerPhone || '').trim();
  const customerEmail = String(payload.customerEmail || '').trim();
  const teamName = String(payload.teamName || '').trim();
  const notes = String(payload.notes || '').trim();
  const paymentMethod = ['venue', 'card_arrival', 'online'].includes(payload.paymentMethod)
    ? payload.paymentMethod
    : 'venue';

  if (!isValidDateISO(date)) throw new HttpError(400, 'Please provide a valid date (YYYY-MM-DD).');
  if (!customerName) throw new HttpError(400, 'Please enter your full name.');
  if (!customerPhone) throw new HttpError(400, 'Please enter a contact phone number.');
  if (!customerEmail || !customerEmail.includes('@')) throw new HttpError(400, 'Please enter a valid email address.');

  const sortedHours = validateHours(payload.hours);

  return runInTransaction(() => {
    const pitch = mapPitch(db.prepare('SELECT * FROM pitches WHERE id = ?').get(pitchId));
    if (!pitch) throw new HttpError(404, 'Selected pitch was not found.');
    if (pitch.status !== 'active') throw new HttpError(409, 'This pitch is currently closed for maintenance.');

    // Check blocked slots
    const findBlock = db.prepare('SELECT reason FROM blocked_slots WHERE pitch_id = ? AND date = ? AND hour = ?');
    for (const h of sortedHours) {
      const blk = findBlock.get(pitchId, date, h);
      if (blk) {
        throw new HttpError(409, `Slot ${pad2(h)}:00 is blocked (${blk.reason}).`);
      }
    }

    // Check existing bookings
    const findBooked = db.prepare('SELECT 1 FROM booking_slots WHERE pitch_id = ? AND date = ? AND hour = ?');
    for (const h of sortedHours) {
      if (findBooked.get(pitchId, date, h)) {
        throw new HttpError(409, `Sorry, ${pad2(h)}:00 on ${date} was just booked by someone else.`);
      }
    }

    const totals = calculateTotalsServer(pitch, sortedHours, payload.addonIds);
    const booking = {
      id: `bk-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      code: generateUniqueCode(),
      pitchId,
      date,
      hours: sortedHours,
      customerName,
      customerEmail,
      customerPhone,
      teamName,
      notes,
      addonIds: totals.validAddonIds,
      paymentMethod,
      paymentStatus: paymentMethod === 'online' ? 'paid' : 'pending',
      pitchTotal: totals.pitchTotal,
      addonsTotal: totals.addonsTotal,
      total: totals.total,
      status: 'confirmed',
      createdAt: new Date().toISOString(),
    };

    db.prepare(`
      INSERT INTO bookings (
        id, code, pitch_id, date, hours_json, customer_name, customer_email, customer_phone,
        team_name, notes, addon_ids_json, payment_method, payment_status,
        pitch_total, addons_total, total, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      booking.id, booking.code, booking.pitchId, booking.date, JSON.stringify(booking.hours),
      booking.customerName, booking.customerEmail, booking.customerPhone, booking.teamName, booking.notes,
      JSON.stringify(booking.addonIds), booking.paymentMethod, booking.paymentStatus,
      booking.pitchTotal, booking.addonsTotal, booking.total, booking.status, booking.createdAt
    );

    const insertSlot = db.prepare('INSERT INTO booking_slots (pitch_id, date, hour, booking_id) VALUES (?, ?, ?, ?)');
    for (const h of sortedHours) {
      insertSlot.run(pitchId, date, h, booking.id);
    }

    return booking;
  });
}

function rescheduleBooking(id, payload) {
  const pitchId = String(payload.pitchId || '').trim();
  const date = String(payload.date || '').trim();
  if (!isValidDateISO(date)) throw new HttpError(400, 'Please provide a valid date (YYYY-MM-DD).');
  const sortedHours = validateHours(payload.hours);

  return runInTransaction(() => {
    const existing = mapBooking(db.prepare('SELECT * FROM bookings WHERE id = ?').get(id));
    if (!existing) throw new HttpError(404, 'Booking not found.');
    if (existing.status !== 'confirmed') throw new HttpError(409, 'Only confirmed bookings can be rescheduled.');

    const pitch = mapPitch(db.prepare('SELECT * FROM pitches WHERE id = ?').get(pitchId));
    if (!pitch) throw new HttpError(404, 'Selected pitch was not found.');
    if (pitch.status !== 'active') throw new HttpError(409, 'This pitch is currently closed for maintenance.');

    // Check blocked slots
    const findBlock = db.prepare('SELECT reason FROM blocked_slots WHERE pitch_id = ? AND date = ? AND hour = ?');
    for (const h of sortedHours) {
      const blk = findBlock.get(pitchId, date, h);
      if (blk) {
        throw new HttpError(409, `Slot ${pad2(h)}:00 is blocked (${blk.reason}).`);
      }
    }

    // Check existing bookings excluding this booking
    const findOther = db.prepare(
      'SELECT 1 FROM booking_slots WHERE pitch_id = ? AND date = ? AND hour = ? AND booking_id != ?'
    );
    for (const h of sortedHours) {
      if (findOther.get(pitchId, date, h, id)) {
        throw new HttpError(409, `Slot ${pad2(h)}:00 on ${date} is already booked.`);
      }
    }

    const totals = calculateTotalsServer(pitch, sortedHours, existing.addonIds);

    db.prepare('DELETE FROM booking_slots WHERE booking_id = ?').run(id);
    const insertSlot = db.prepare('INSERT INTO booking_slots (pitch_id, date, hour, booking_id) VALUES (?, ?, ?, ?)');
    for (const h of sortedHours) {
      insertSlot.run(pitchId, date, h, id);
    }

    db.prepare(`
      UPDATE bookings
      SET pitch_id = ?, date = ?, hours_json = ?, pitch_total = ?, addons_total = ?, total = ?
      WHERE id = ?
    `).run(pitchId, date, JSON.stringify(sortedHours), totals.pitchTotal, totals.addonsTotal, totals.total, id);

    return mapBooking(db.prepare('SELECT * FROM bookings WHERE id = ?').get(id));
  });
}

function cancelBooking(id) {
  return runInTransaction(() => {
    const existing = mapBooking(db.prepare('SELECT * FROM bookings WHERE id = ?').get(id));
    if (!existing) throw new HttpError(404, 'Booking not found.');
    db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?").run(id);
    db.prepare('DELETE FROM booking_slots WHERE booking_id = ?').run(id);
    return mapBooking(db.prepare('SELECT * FROM bookings WHERE id = ?').get(id));
  });
}

function setBookingPayment(id, paymentStatus) {
  const existing = mapBooking(db.prepare('SELECT * FROM bookings WHERE id = ?').get(id));
  if (!existing) throw new HttpError(404, 'Booking not found.');
  const next = paymentStatus === 'paid' || paymentStatus === 'pending'
    ? paymentStatus
    : existing.paymentStatus === 'paid'
      ? 'pending'
      : 'paid';
  db.prepare('UPDATE bookings SET payment_status = ? WHERE id = ?').run(next, id);
  return mapBooking(db.prepare('SELECT * FROM bookings WHERE id = ?').get(id));
}

function createBlock(payload) {
  const pitchId = String(payload.pitchId || '').trim();
  const date = String(payload.date || '').trim();
  const hour = Number(payload.hour);
  const reason = String(payload.reason || 'Scheduled turf maintenance').trim();

  if (!isValidDateISO(date)) throw new HttpError(400, 'Invalid date.');
  if (!Number.isInteger(hour) || hour < OPEN_HOUR || hour >= CLOSE_HOUR) {
    throw new HttpError(400, 'Invalid hour slot.');
  }

  return runInTransaction(() => {
    if (!db.prepare('SELECT 1 FROM pitches WHERE id = ?').get(pitchId)) {
      throw new HttpError(404, 'Pitch not found.');
    }
    if (db.prepare('SELECT 1 FROM booking_slots WHERE pitch_id = ? AND date = ? AND hour = ?').get(pitchId, date, hour)) {
      throw new HttpError(409, 'This slot already has a confirmed booking. Cancel it first.');
    }
    if (db.prepare('SELECT 1 FROM blocked_slots WHERE pitch_id = ? AND date = ? AND hour = ?').get(pitchId, date, hour)) {
      throw new HttpError(409, 'This slot is already blocked.');
    }

    const block = {
      id: `blk-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      pitchId,
      date,
      hour,
      reason: reason || 'Blocked by admin',
    };
    db.prepare('INSERT INTO blocked_slots (id, pitch_id, date, hour, reason) VALUES (?, ?, ?, ?, ?)').run(
      block.id, block.pitchId, block.date, block.hour, block.reason
    );
    return block;
  });
}

function removeBlock(id) {
  const existing = db.prepare('SELECT * FROM blocked_slots WHERE id = ?').get(id);
  if (!existing) throw new HttpError(404, 'Blocked slot not found.');
  db.prepare('DELETE FROM blocked_slots WHERE id = ?').run(id);
  return mapBlock(existing);
}

function createPitch(payload) {
  const name = String(payload.name || '').trim();
  if (!name) throw new HttpError(400, 'Pitch name is required.');

  const format = ['5v5', '7v7', '11v11'].includes(payload.format) ? payload.format : '5v5';
  const playersMax = format === '5v5' ? 10 : format === '7v7' ? 14 : 22;
  const dimensions = format === '5v5' ? '40 × 20 m' : format === '7v7' ? '58 × 38 m' : '100 × 64 m';
  const environment = payload.environment === 'Covered' ? 'Covered' : 'Outdoor';
  const basePrice = Math.max(1, Number(payload.basePrice) || 50);
  const peakPrice = Math.max(1, Number(payload.peakPrice) || 65);
  const allowedImages = [
    'assets/pitch-5v5-covered.jpg',
    'assets/pitch-5v5-terrace.jpg',
    'assets/pitch-7v7-outdoor.jpg',
    'assets/pitch-11v11-full.jpg',
  ];
  const image = allowedImages.includes(payload.image) ? payload.image : allowedImages[0];
  const description =
    String(payload.description || '').trim() ||
    'Freshly installed turf with low-glare LED floodlights and sideline seating.';
  const shortName = name.includes('·') ? name.split('·')[1].trim() : name;
  const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM pitches').get().m;

  const id = `pitch-${Date.now()}`;
  db.prepare(`
    INSERT INTO pitches (
      id, name, short_name, format, players_max, environment, surface, dimensions,
      base_price, peak_price, status, image, description, amenities_json, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, name, shortName, format, playersMax, environment, '4G Hybrid Turf', dimensions,
    basePrice, peakPrice, 'active', image, description,
    JSON.stringify(['LED floodlights', 'Sideline benches']), maxOrder + 1
  );

  return mapPitch(db.prepare('SELECT * FROM pitches WHERE id = ?').get(id));
}

function updatePitch(id, payload) {
  const existing = mapPitch(db.prepare('SELECT * FROM pitches WHERE id = ?').get(id));
  if (!existing) throw new HttpError(404, 'Pitch not found.');

  const name = String(payload.name || existing.name).trim() || existing.name;
  const shortName = name.includes('·') ? name.split('·')[1].trim() : name;
  const basePrice = Math.max(1, Number(payload.basePrice) || existing.basePrice);
  const peakPrice = Math.max(1, Number(payload.peakPrice) || existing.peakPrice);
  const status = payload.status === 'maintenance' ? 'maintenance' : 'active';

  db.prepare(`
    UPDATE pitches
    SET name = ?, short_name = ?, base_price = ?, peak_price = ?, status = ?
    WHERE id = ?
  `).run(name, shortName, basePrice, peakPrice, status, id);

  return mapPitch(db.prepare('SELECT * FROM pitches WHERE id = ?').get(id));
}

function deletePitch(id) {
  return runInTransaction(() => {
    const count = db.prepare('SELECT COUNT(*) AS count FROM pitches').get().count;
    if (count <= 1) throw new HttpError(409, 'At least one pitch must remain active.');
    const existing = mapPitch(db.prepare('SELECT * FROM pitches WHERE id = ?').get(id));
    if (!existing) throw new HttpError(404, 'Pitch not found.');
    db.prepare('DELETE FROM blocked_slots WHERE pitch_id = ?').run(id);
    db.prepare('DELETE FROM pitches WHERE id = ?').run(id);
    return existing;
  });
}

initSchema();
seedIfEmpty();

module.exports = {
  DB_PATH,
  HttpError,
  getState,
  resetDemoData,
  createBooking,
  rescheduleBooking,
  cancelBooking,
  setBookingPayment,
  createBlock,
  removeBlock,
  createPitch,
  updatePitch,
  deletePitch,
};
