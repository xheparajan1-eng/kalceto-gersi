/* ==========================================================================
   Greenline Pitch Club — API Client, Pricing Helpers & Local "My Bookings"
   ========================================================================== */

(function (global) {
  'use strict';

  const MINE_KEY = 'greenline_my_codes_v2';
  const OPEN_HOUR = 8;
  const CLOSE_HOUR = 23;
  const PEAK_START_HOUR = 18;

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function toISODate(date) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  }

  function addDays(isoDate, days) {
    const [y, m, d] = isoDate.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + days);
    return toISODate(dt);
  }

  function todayISO() {
    return toISODate(new Date());
  }

  function formatHour(hour) {
    return `${pad2(hour)}:00`;
  }

  function formatSlotRange(hours) {
    if (!hours || !hours.length) return 'No slot selected';
    const sorted = [...hours].sort((a, b) => a - b);
    const start = sorted[0];
    const end = sorted[sorted.length - 1] + 1;
    return `${formatHour(start)} – ${formatHour(end)}`;
  }

  function formatDateNice(isoDate, options) {
    const [y, m, d] = isoDate.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const today = todayISO();
    const tomorrow = addDays(today, 1);
    if (options && options.relative) {
      if (isoDate === today) return 'Today';
      if (isoDate === tomorrow) return 'Tomorrow';
    }
    return dt.toLocaleDateString('en-GB', options && options.intl ? options.intl : {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
  }

  function formatEUR(value) {
    const n = Number(value) || 0;
    return `€${Number.isInteger(n) ? n : n.toFixed(2)}`;
  }

  function getHoursList() {
    const arr = [];
    for (let h = OPEN_HOUR; h < CLOSE_HOUR; h += 1) {
      arr.push(h);
    }
    return arr;
  }

  function getHourRate(pitch, hour) {
    if (!pitch) return 0;
    return hour >= PEAK_START_HOUR ? Number(pitch.peakPrice) : Number(pitch.basePrice);
  }

  function isPeakHour(hour) {
    return hour >= PEAK_START_HOUR;
  }

  function calculateTotals(pitch, hours, addonIds, addonsCatalog) {
    const sortedHours = [...(hours || [])].sort((a, b) => a - b);
    const duration = sortedHours.length;
    const pitchTotal = sortedHours.reduce((sum, h) => sum + getHourRate(pitch, h), 0);

    const selectedAddons = (addonIds || [])
      .map((id) => addonsCatalog.find((a) => a.id === id))
      .filter(Boolean);

    const addonsTotal = selectedAddons.reduce((sum, addon) => {
      if (addon.billing === 'perHour') {
        return sum + addon.price * Math.max(duration, 1);
      }
      return sum + addon.price;
    }, 0);

    return {
      duration,
      pitchTotal,
      addonsTotal,
      total: pitchTotal + addonsTotal,
      selectedAddons,
    };
  }

  function getSlotStatus(state, pitchId, date, hour, excludeBookingId) {
    const block = (state.blockedSlots || []).find(
      (s) => s.pitchId === pitchId && s.date === date && s.hour === hour
    );
    if (block) return { status: 'blocked', block };

    const booking = (state.bookings || []).find(
      (b) =>
        b.status === 'confirmed' &&
        b.id !== excludeBookingId &&
        b.pitchId === pitchId &&
        b.date === date &&
        Array.isArray(b.hours) &&
        b.hours.includes(hour)
    );
    if (booking) return { status: 'booked', booking };

    return { status: 'available' };
  }

  function countAvailableSlotsForDate(state, pitchId, date) {
    const pitch = (state.pitches || []).find((p) => p.id === pitchId);
    if (!pitch || pitch.status !== 'active') return 0;
    return getHoursList().filter((h) => getSlotStatus(state, pitchId, date, h).status === 'available').length;
  }

  function areConsecutive(hours) {
    if (!hours || hours.length <= 1) return true;
    const sorted = [...hours].sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i += 1) {
      if (sorted[i] !== sorted[i - 1] + 1) return false;
    }
    return true;
  }

  // Track which bookings were created on this device (plus sample demo codes)
  function getMyCodes() {
    try {
      const raw = localStorage.getItem(MINE_KEY);
      if (!raw) return ['GL-4821', 'GL-5190'];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : ['GL-4821', 'GL-5190'];
    } catch {
      return ['GL-4821', 'GL-5190'];
    }
  }

  function addMyCode(code) {
    try {
      const set = new Set(getMyCodes());
      set.add(code);
      localStorage.setItem(MINE_KEY, JSON.stringify([...set]));
    } catch {
      // Ignore storage failures
    }
  }

  function resetMyCodes() {
    try {
      localStorage.setItem(MINE_KEY, JSON.stringify(['GL-4821', 'GL-5190']));
    } catch {
      // Ignore storage failures
    }
  }

  function hydrateMineFlags(state) {
    const mine = new Set(getMyCodes());
    return {
      ...state,
      bookings: (state.bookings || []).map((b) => ({
        ...b,
        isMine: mine.has(b.code),
      })),
    };
  }

  async function requestJSON(url, options) {
    const opts = {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    };
    const res = await fetch(url, opts);
    let body = null;
    try {
      body = await res.json();
    } catch {
      body = null;
    }
    if (!res.ok) {
      const message = (body && body.error) || `Request failed (${res.status})`;
      const err = new Error(message);
      err.status = res.status;
      throw err;
    }
    return body;
  }

  const api = {
    async fetchState() {
      const state = await requestJSON('/api/state', { method: 'GET' });
      return hydrateMineFlags(state);
    },
    async createBooking(payload) {
      const data = await requestJSON('/api/bookings', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (data.booking && data.booking.code) addMyCode(data.booking.code);
      return { booking: data.booking, state: hydrateMineFlags(data.state) };
    },
    async rescheduleBooking(id, payload) {
      const data = await requestJSON(`/api/bookings/${encodeURIComponent(id)}/reschedule`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      return { booking: data.booking, state: hydrateMineFlags(data.state) };
    },
    async cancelBooking(id) {
      const data = await requestJSON(`/api/bookings/${encodeURIComponent(id)}/cancel`, {
        method: 'PATCH',
      });
      return { booking: data.booking, state: hydrateMineFlags(data.state) };
    },
    async setBookingPayment(id, paymentStatus) {
      const data = await requestJSON(`/api/bookings/${encodeURIComponent(id)}/payment`, {
        method: 'PATCH',
        body: JSON.stringify({ paymentStatus }),
      });
      return { booking: data.booking, state: hydrateMineFlags(data.state) };
    },
    async createBlock(payload) {
      const data = await requestJSON('/api/blocked-slots', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return { block: data.block, state: hydrateMineFlags(data.state) };
    },
    async removeBlock(id) {
      const data = await requestJSON(`/api/blocked-slots/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      return { block: data.block, state: hydrateMineFlags(data.state) };
    },
    async createPitch(payload) {
      const data = await requestJSON('/api/pitches', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return { pitch: data.pitch, state: hydrateMineFlags(data.state) };
    },
    async updatePitch(id, payload) {
      const data = await requestJSON(`/api/pitches/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      return { pitch: data.pitch, state: hydrateMineFlags(data.state) };
    },
    async deletePitch(id) {
      const data = await requestJSON(`/api/pitches/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      return { pitch: data.pitch, state: hydrateMineFlags(data.state) };
    },
    async resetDemoData() {
      const data = await requestJSON('/api/admin/reset', { method: 'POST' });
      resetMyCodes();
      return hydrateMineFlags(data.state);
    },
  };

  function emptyState() {
    return {
      version: 2,
      pitches: [],
      addons: [],
      bookings: [],
      blockedSlots: [],
    };
  }

  global.GreenlineStore = {
    OPEN_HOUR,
    CLOSE_HOUR,
    PEAK_START_HOUR,
    emptyState,
    hydrateMineFlags,
    api,
    todayISO,
    addDays,
    toISODate,
    formatHour,
    formatSlotRange,
    formatDateNice,
    formatEUR,
    getHoursList,
    getHourRate,
    isPeakHour,
    calculateTotals,
    getSlotStatus,
    countAvailableSlotsForDate,
    areConsecutive,
  };
})(window);
