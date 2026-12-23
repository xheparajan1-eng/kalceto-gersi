/* ==========================================================================
   Greenline Pitch Club — Application Logic
   ========================================================================== */

(function () {
  'use strict';

  const Store = window.GreenlineStore;

  const ICONS = {
    check: `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
    users: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    grid: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="12" y1="3" x2="12" y2="21"/></svg>`,
    sun: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`,
    shield: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
    close: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
    calendar: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
    clock: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 15"/></svg>`,
    copy: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
    download: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
  };

  const PAYMENT_LABELS = {
    venue: 'Pay at venue',
    card_arrival: 'Card on arrival',
    online: 'Paid online (demo)',
  };

  const PITCH_IMAGES = [
    { label: 'Timber Canopy (5v5)', path: 'assets/pitch-5v5-covered.jpg' },
    { label: 'Rooftop Terrace (5v5)', path: 'assets/pitch-5v5-terrace.jpg' },
    { label: 'Cypress Meadow (7v7)', path: 'assets/pitch-7v7-outdoor.jpg' },
    { label: 'Grand Terrace (11v11)', path: 'assets/pitch-11v11-full.jpg' },
  ];

  // App state (hydrated from SQLite backend via /api/state)
  let data = Store.emptyState();
  let isLoadingState = true;
  let isBusy = false;

  const ui = {
    view: 'book',
    catalogFilter: 'all',
    selectedPitchId: '',
    selectedDate: Store.todayISO(),
    selectedHours: [],
    selectedAddonIds: [],
    paymentMethod: 'venue',
    selectionNotice: '',
    // My Bookings
    bkFilter: 'all',
    bkQuery: '',
    // Admin
    adminTab: 'schedule',
    adminDate: Store.todayISO(),
    adminLedgerQuery: '',
    adminLedgerStatus: 'all',
  };

  function ensureValidSelectedPitch() {
    if (!data.pitches.find((p) => p.id === ui.selectedPitchId)) {
      const firstActive = data.pitches.find((p) => p.status === 'active') || data.pitches[0];
      ui.selectedPitchId = firstActive ? firstActive.id : '';
    }
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getPitch(pitchId) {
    return data.pitches.find((p) => p.id === pitchId) || null;
  }

  function applyServerState(nextState) {
    if (!nextState) return;
    data = nextState;
    ensureValidSelectedPitch();
    ui.selectedHours = ui.selectedHours.filter(
      (h) => Store.getSlotStatus(data, ui.selectedPitchId, ui.selectedDate, h).status === 'available'
    );
    if (!Store.areConsecutive(ui.selectedHours)) ui.selectedHours = [];
    updateNavBadge();
  }

  async function refreshState(silent) {
    try {
      const next = await Store.api.fetchState();
      applyServerState(next);
      isLoadingState = false;
      renderActiveView();
    } catch (err) {
      isLoadingState = false;
      if (!silent) {
        showToast(err.message || 'Could not reach booking server.', 'error');
      }
    }
  }

  function showToast(message, type) {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast${type ? ` is-${type}` : ''}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      toast.style.transition = 'all 180ms ease';
      setTimeout(() => toast.remove(), 200);
    }, 3200);
  }

  function updateNavBadge() {
    const count = data.bookings.filter((b) => b.isMine && b.status === 'confirmed').length;
    const badge = document.getElementById('my-bookings-count');
    if (badge) badge.textContent = String(count);
  }

  // ==========================================================================
  // Routing / Views
  // ==========================================================================

  function switchView(viewName, options) {
    const allowed = ['book', 'bookings', 'admin'];
    ui.view = allowed.includes(viewName) ? viewName : 'book';

    document.querySelectorAll('.view').forEach((el) => {
      const active = el.id === `view-${ui.view}`;
      el.classList.toggle('hidden', !active);
      if (active) {
        el.classList.remove('view-enter');
        // trigger reflow for clean fade-in
        void el.offsetWidth;
        el.classList.add('view-enter');
      }
    });

    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.view === ui.view);
    });

    if (history.replaceState && !(options && options.skipHash)) {
      history.replaceState(null, '', `#${ui.view}`);
    }

    renderActiveView();
    if (!(options && options.preserveScroll)) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function renderActiveView() {
    ensureValidSelectedPitch();
    updateNavBadge();
    if (ui.view === 'book') {
      renderCatalog();
      renderStudio();
    } else if (ui.view === 'bookings') {
      renderMyBookings();
    } else if (ui.view === 'admin') {
      renderAdmin();
    }
  }

  // ==========================================================================
  // VIEW 1: Pitch Catalog
  // ==========================================================================

  function renderCatalog() {
    const grid = document.getElementById('pitch-catalog-grid');
    if (!grid) return;

    const filtered = data.pitches.filter((p) => {
      if (ui.catalogFilter === 'all') return true;
      if (ui.catalogFilter === 'covered') return p.environment.toLowerCase() === 'covered';
      return p.format === ui.catalogFilter;
    });

    document.querySelectorAll('[data-format]').forEach((chip) => {
      chip.classList.toggle('is-active', chip.dataset.format === ui.catalogFilter);
    });

    if (!filtered.length) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <h3>No pitches match this filter</h3>
          <p>Try viewing all pitch formats to inspect available grounds.</p>
          <button type="button" class="btn btn-secondary" id="reset-catalog-filter">Show all pitches</button>
        </div>
      `;
      const resetBtn = document.getElementById('reset-catalog-filter');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          ui.catalogFilter = 'all';
          renderCatalog();
        });
      }
      return;
    }

    const today = Store.todayISO();
    grid.innerHTML = filtered
      .map((pitch) => {
        const isSelected = pitch.id === ui.selectedPitchId;
        const openToday = Store.countAvailableSlotsForDate(data, pitch.id, today);
        const maintenance = pitch.status !== 'active';

        return `
          <article class="pitch-card ${isSelected ? 'is-selected' : ''}" data-pitch-card="${esc(pitch.id)}">
            <div class="pitch-media">
              <img src="${esc(pitch.image)}" alt="${esc(pitch.name)}" loading="lazy" />
              <div class="pitch-tag-row">
                <span class="badge badge-light">${esc(pitch.format)} · ${esc(pitch.environment)}</span>
                ${
                  maintenance
                    ? `<span class="badge badge-red">Maintenance</span>`
                    : `<span class="badge badge-green tabular">${openToday} slots today</span>`
                }
              </div>
            </div>
            <div class="pitch-body">
              <div class="pitch-top">
                <h3 class="pitch-name">${esc(pitch.name)}</h3>
                <div class="pitch-price">
                  <div class="pitch-price-amount">${Store.formatEUR(pitch.basePrice)}</div>
                  <div class="pitch-price-unit">from / hr · peak ${Store.formatEUR(pitch.peakPrice)}</div>
                </div>
              </div>
              <p class="pitch-desc">${esc(pitch.description)}</p>
              <div class="pitch-specs">
                <span class="pitch-spec">${ICONS.users} Up to ${esc(pitch.playersMax)} players</span>
                <span class="pitch-spec">${ICONS.grid} ${esc(pitch.dimensions)}</span>
                <span class="pitch-spec">${ICONS.shield} ${esc(pitch.surface)}</span>
              </div>
              <div class="pitch-footer">
                <div class="pitch-avail">
                  ${
                    maintenance
                      ? `Temporarily unavailable`
                      : `Next open: <strong>${getNextAvailableLabel(pitch.id)}</strong>`
                  }
                </div>
                <button
                  type="button"
                  class="btn ${isSelected ? 'btn-secondary' : 'btn-primary'} btn-sm"
                  id="book-card-${esc(pitch.id)}"
                  data-select-pitch="${esc(pitch.id)}"
                  ${maintenance ? 'disabled' : ''}
                >
                  ${maintenance ? 'Unavailable' : isSelected ? 'Selected — pick time' : 'Book this pitch'}
                </button>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    grid.querySelectorAll('[data-select-pitch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pitchId = btn.dataset.selectPitch;
        if (ui.selectedPitchId !== pitchId) {
          ui.selectedPitchId = pitchId;
          ui.selectedHours = [];
          ui.selectionNotice = '';
        }
        renderCatalog();
        renderStudio();
        document.getElementById('booking-studio').scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  function getNextAvailableLabel(pitchId) {
    const today = Store.todayISO();
    const hours = Store.getHoursList();
    for (let d = 0; d < 7; d += 1) {
      const iso = Store.addDays(today, d);
      for (const h of hours) {
        if (Store.getSlotStatus(data, pitchId, iso, h).status === 'available') {
          const dayLabel = d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : Store.formatDateNice(iso);
          return `${dayLabel}, ${Store.formatHour(h)}`;
        }
      }
    }
    return 'Check calendar';
  }

  // ==========================================================================
  // VIEW 1: Booking Studio
  // ==========================================================================

  function renderStudio() {
    renderStudioPitchTabs();
    renderStudioDateStrip();
    renderStudioSlots();
    renderStudioAddons();
    renderSummaryCard();
  }

  function renderStudioPitchTabs() {
    const wrap = document.getElementById('studio-pitch-tabs');
    if (!wrap) return;

    wrap.innerHTML = data.pitches
      .map((pitch) => {
        const active = pitch.id === ui.selectedPitchId;
        const avail = Store.countAvailableSlotsForDate(data, pitch.id, ui.selectedDate);
        return `
          <button
            type="button"
            role="tab"
            aria-selected="${active}"
            class="pitch-tab ${active ? 'is-active' : ''}"
            id="studio-tab-${esc(pitch.id)}"
            data-studio-pitch="${esc(pitch.id)}"
          >
            <div class="pitch-tab-name">
              <span>${esc(pitch.shortName)}</span>
              <span class="badge ${pitch.status === 'active' ? 'badge-slate' : 'badge-red'}" style="font-size:11px;padding:2px 7px;">
                ${pitch.status === 'active' ? esc(pitch.format) : 'Closed'}
              </span>
            </div>
            <div class="pitch-tab-meta tabular">
              ${pitch.status === 'active'
                ? `${Store.formatEUR(pitch.basePrice)}/hr · ${avail} open`
                : 'Under maintenance'}
            </div>
          </button>
        `;
      })
      .join('');

    wrap.querySelectorAll('[data-studio-pitch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextId = btn.dataset.studioPitch;
        if (nextId !== ui.selectedPitchId) {
          ui.selectedPitchId = nextId;
          ui.selectedHours = ui.selectedHours.filter(
            (h) => Store.getSlotStatus(data, nextId, ui.selectedDate, h).status === 'available'
          );
          if (!Store.areConsecutive(ui.selectedHours)) ui.selectedHours = [];
          ui.selectionNotice = '';
          renderCatalog();
          renderStudio();
        }
      });
    });
  }

  function renderStudioDateStrip() {
    const strip = document.getElementById('studio-date-strip');
    const input = document.getElementById('studio-date-input');
    const readout = document.getElementById('selected-date-readout');
    if (!strip || !input) return;

    const today = Store.todayISO();
    input.min = today;
    input.value = ui.selectedDate;
    if (readout) {
      readout.textContent = Store.formatDateNice(ui.selectedDate, {
        intl: { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
      });
    }

    const dates = [];
    for (let i = 0; i < 7; i += 1) {
      dates.push(Store.addDays(today, i));
    }

    strip.innerHTML = dates
      .map((iso) => {
        const [y, m, d] = iso.split('-').map(Number);
        const dt = new Date(y, m - 1, d);
        const dow = iso === today ? 'Today' : dt.toLocaleDateString('en-GB', { weekday: 'short' });
        const month = dt.toLocaleDateString('en-GB', { month: 'short' });
        const active = iso === ui.selectedDate;
        return `
          <button
            type="button"
            class="date-btn ${active ? 'is-active' : ''}"
            id="date-btn-${iso}"
            data-date="${iso}"
          >
            <span class="date-btn-dow">${dow}</span>
            <span class="date-btn-day">${d}</span>
            <span class="date-btn-month">${month}</span>
          </button>
        `;
      })
      .join('');

    strip.querySelectorAll('[data-date]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setStudioDate(btn.dataset.date);
      });
    });
  }

  function setStudioDate(iso) {
    if (!iso || iso === ui.selectedDate) return;
    ui.selectedDate = iso;
    ui.selectedHours = ui.selectedHours.filter(
      (h) => Store.getSlotStatus(data, ui.selectedPitchId, iso, h).status === 'available'
    );
    if (!Store.areConsecutive(ui.selectedHours)) ui.selectedHours = [];
    ui.selectionNotice = '';
    renderStudio();
  }

  function renderStudioSlots() {
    const grid = document.getElementById('studio-slots-grid');
    const note = document.getElementById('slot-selection-note');
    if (!grid) return;

    const pitch = getPitch(ui.selectedPitchId);
    if (!pitch) {
      grid.innerHTML = `<p class="panel-hint">Add a pitch in Admin Console to open bookings.</p>`;
      return;
    }

    if (pitch.status !== 'active') {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1; padding: 32px 20px;">
          <h3>${esc(pitch.shortName)} is closed for maintenance</h3>
          <p>Choose another pitch above or re-open this ground in the Admin Console.</p>
        </div>
      `;
      if (note) note.classList.add('hidden');
      return;
    }

    const hours = Store.getHoursList();
    grid.innerHTML = hours
      .map((hour) => {
        const info = Store.getSlotStatus(data, pitch.id, ui.selectedDate, hour);
        const peak = Store.isPeakHour(hour);
        const selected = ui.selectedHours.includes(hour);
        const rate = Store.getHourRate(pitch, hour);
        const disabled = info.status !== 'available';

        let subLabel = peak ? 'Peak' : 'Open';
        if (info.status === 'booked') subLabel = 'Booked';
        if (info.status === 'blocked') subLabel = 'Blocked';
        if (selected) subLabel = 'Selected';

        const classes = ['slot-btn'];
        if (peak) classes.push('is-peak');
        if (selected) classes.push('is-selected');
        if (info.status === 'blocked') classes.push('is-blocked');

        const titleAttr =
          info.status === 'blocked' && info.block
            ? `Blocked: ${info.block.reason}`
            : info.status === 'booked'
              ? 'Already reserved'
              : `${Store.formatHour(hour)}–${Store.formatHour(hour + 1)} (${Store.formatEUR(rate)})`;

        return `
          <button
            type="button"
            class="${classes.join(' ')}"
            id="slot-${pitch.id}-${hour}"
            data-hour="${hour}"
            title="${esc(titleAttr)}"
            aria-pressed="${selected}"
            ${disabled ? 'disabled' : ''}
          >
            <span class="slot-time">${Store.formatHour(hour)}</span>
            <span class="slot-price">${Store.formatEUR(rate)}</span>
            <span class="slot-sub">${subLabel}</span>
          </button>
        `;
      })
      .join('');

    grid.querySelectorAll('[data-hour]').forEach((btn) => {
      btn.addEventListener('click', () => {
        handleSlotClick(Number(btn.dataset.hour));
      });
    });

    if (note) {
      if (ui.selectedHours.length > 0) {
        const sorted = [...ui.selectedHours].sort((a, b) => a - b);
        const duration = sorted.length;
        note.classList.remove('hidden', 'is-warning');
        note.innerHTML = `
          <span>
            Selected <strong>${Store.formatSlotRange(sorted)}</strong> (${duration} ${duration === 1 ? 'hour' : 'hours'})
            ${ui.selectionNotice ? ` · ${esc(ui.selectionNotice)}` : ' — click an adjacent hour to extend.'}
          </span>
          <button type="button" class="btn btn-ghost btn-sm" id="clear-slots-btn" style="padding:4px 10px;">Clear</button>
        `;
        document.getElementById('clear-slots-btn').addEventListener('click', () => {
          ui.selectedHours = [];
          ui.selectionNotice = '';
          renderStudioSlots();
          renderStudioAddons();
          renderSummaryCard();
        });
      } else if (ui.selectionNotice) {
        note.classList.remove('hidden');
        note.classList.add('is-warning');
        note.textContent = ui.selectionNotice;
      } else {
        note.classList.add('hidden');
      }
    }
  }

  function handleSlotClick(hour) {
    ui.selectionNotice = '';
    const sorted = [...ui.selectedHours].sort((a, b) => a - b);

    if (sorted.length === 0) {
      ui.selectedHours = [hour];
    } else if (sorted.includes(hour)) {
      // Allow removing from start or end; if middle, trim to clicked slot
      if (hour === sorted[0] || hour === sorted[sorted.length - 1]) {
        ui.selectedHours = sorted.filter((h) => h !== hour);
      } else {
        ui.selectedHours = [hour];
        ui.selectionNotice = 'Selection reset to single hour.';
      }
    } else {
      const min = sorted[0];
      const max = sorted[sorted.length - 1];
      if (hour === min - 1 || hour === max + 1) {
        ui.selectedHours = [...sorted, hour].sort((a, b) => a - b);
      } else {
        // Fill range only if every slot between is available and span <= 4 hours
        const rangeStart = Math.min(min, hour);
        const rangeEnd = Math.max(max, hour);
        const range = [];
        let allOpen = true;
        for (let h = rangeStart; h <= rangeEnd; h += 1) {
          if (Store.getSlotStatus(data, ui.selectedPitchId, ui.selectedDate, h).status !== 'available') {
            allOpen = false;
            break;
          }
          range.push(h);
        }
        if (allOpen && range.length <= 4) {
          ui.selectedHours = range;
        } else {
          ui.selectedHours = [hour];
          ui.selectionNotice = 'Bookings must be consecutive hours — started a new selection.';
        }
      }
    }

    renderStudioSlots();
    renderStudioAddons();
    renderSummaryCard();
  }

  function renderStudioAddons() {
    const grid = document.getElementById('studio-addons-grid');
    if (!grid) return;

    const hrs = Math.max(ui.selectedHours.length, 1);
    grid.innerHTML = data.addons
      .map((addon) => {
        const selected = ui.selectedAddonIds.includes(addon.id);
        const note =
          addon.billing === 'perHour'
            ? ui.selectedHours.length > 1
              ? `${Store.formatEUR(addon.price)}/hr × ${hrs}`
              : 'per hour'
            : 'per booking';
        const priceDisplay = addon.billing === 'perHour' ? addon.price * hrs : addon.price;

        return `
          <button
            type="button"
            class="addon-card ${selected ? 'is-selected' : ''}"
            id="addon-${esc(addon.id)}"
            data-addon="${esc(addon.id)}"
            aria-pressed="${selected}"
          >
            <span class="addon-check" aria-hidden="true">${selected ? ICONS.check : ''}</span>
            <span class="addon-info">
              <span class="addon-title">${esc(addon.name)}</span>
              <span class="addon-desc">${esc(addon.description)}</span>
            </span>
            <span class="addon-price">
              +${Store.formatEUR(priceDisplay)}
              <span class="addon-price-note">${note}</span>
            </span>
          </button>
        `;
      })
      .join('');

    grid.querySelectorAll('[data-addon]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.addon;
        if (ui.selectedAddonIds.includes(id)) {
          ui.selectedAddonIds = ui.selectedAddonIds.filter((x) => x !== id);
        } else {
          ui.selectedAddonIds = [...ui.selectedAddonIds, id];
        }
        renderStudioAddons();
        renderSummaryCard();
      });
    });
  }

  function renderSummaryCard() {
    const card = document.getElementById('booking-summary-card');
    if (!card) return;

    const pitch = getPitch(ui.selectedPitchId);
    if (!pitch) {
      card.innerHTML = `<div class="summary-body"><p class="panel-hint">No pitch selected.</p></div>`;
      return;
    }

    const totals = Store.calculateTotals(pitch, ui.selectedHours, ui.selectedAddonIds, data.addons);
    const hasHours = totals.duration > 0;
    const perPlayer = hasHours ? totals.total / pitch.playersMax : 0;

    const addonRows = totals.selectedAddons
      .map((addon) => {
        const cost = addon.billing === 'perHour' ? addon.price * Math.max(totals.duration, 1) : addon.price;
        return `
          <div class="summary-row">
            <span class="summary-row-label">${esc(addon.name)}</span>
            <span class="summary-row-value">${Store.formatEUR(cost)}</span>
          </div>
        `;
      })
      .join('');

    const slotBreakdown = hasHours
      ? [...ui.selectedHours]
          .sort((a, b) => a - b)
          .map((h) => {
            const rate = Store.getHourRate(pitch, h);
            return `${Store.formatHour(h)} (${Store.formatEUR(rate)})`;
          })
          .join(', ')
      : '';

    card.innerHTML = `
      <div class="summary-media">
        <img src="${esc(pitch.image)}" alt="${esc(pitch.name)}" />
      </div>
      <div class="summary-body">
        <h3 class="summary-pitch-name">${esc(pitch.name)}</h3>
        <p class="summary-pitch-meta">${esc(pitch.format)} · ${esc(pitch.environment)} · ${esc(pitch.surface)}</p>

        <div class="summary-rows">
          <div class="summary-row">
            <span class="summary-row-label">Date</span>
            <span class="summary-row-value">${Store.formatDateNice(ui.selectedDate, { relative: true })}</span>
          </div>
          <div class="summary-row">
            <span class="summary-row-label">Time</span>
            <span class="summary-row-value tabular">
              ${hasHours ? `${Store.formatSlotRange(ui.selectedHours)} (${totals.duration}h)` : 'Select a slot'}
            </span>
          </div>
          ${
            hasHours
              ? `
            <div class="summary-row">
              <span class="summary-row-label">Pitch rental</span>
              <span class="summary-row-value">${Store.formatEUR(totals.pitchTotal)}</span>
            </div>
            <div style="font-size:11.5px; color:var(--ink-muted); margin-top:-6px; text-align:right;">${slotBreakdown}</div>
          `
              : ''
          }
          ${addonRows}
          <div class="summary-row">
            <span class="summary-row-label">Payment</span>
            <span class="summary-row-value">${esc(PAYMENT_LABELS[ui.paymentMethod])}</span>
          </div>
        </div>

        <div class="summary-divider"></div>

        <div class="summary-total">
          <span class="summary-total-label">Total</span>
          <span class="summary-total-amount">${hasHours ? Store.formatEUR(totals.total) : '€0'}</span>
        </div>
        <div class="summary-split tabular">
          ${
            hasHours
              ? `Approx. ${Store.formatEUR(perPlayer.toFixed(2))} per player (${pitch.playersMax} players)`
              : 'Pick one or more hours to calculate total'
          }
        </div>

        <button
          type="button"
          class="btn btn-primary btn-lg btn-block"
          id="confirm-booking-btn"
          ${!hasHours || pitch.status !== 'active' ? 'disabled' : ''}
        >
          ${hasHours ? `Confirm booking · ${Store.formatEUR(totals.total)}` : 'Select a time slot first'}
        </button>

        <p class="summary-policy">
          Free cancellation &amp; rescheduling up to 24 hours before kick-off.
        </p>
      </div>
    `;

    const confirmBtn = document.getElementById('confirm-booking-btn');
    if (confirmBtn) {
      confirmBtn.addEventListener('click', submitBooking);
    }
  }

  async function submitBooking() {
    if (isBusy) return;
    const pitch = getPitch(ui.selectedPitchId);
    if (!pitch || pitch.status !== 'active') {
      showToast('Please select an active pitch.', 'error');
      return;
    }
    if (!ui.selectedHours.length) {
      showToast('Please choose at least one hourly time slot.', 'error');
      return;
    }

    const nameInput = document.getElementById('cust-name');
    const phoneInput = document.getElementById('cust-phone');
    const emailInput = document.getElementById('cust-email');
    const teamInput = document.getElementById('cust-team');
    const notesInput = document.getElementById('cust-notes');

    const name = nameInput.value.trim();
    const phone = phoneInput.value.trim();
    const email = emailInput.value.trim();

    if (!name) {
      nameInput.focus();
      showToast('Please enter your full name.', 'error');
      return;
    }
    if (!phone) {
      phoneInput.focus();
      showToast('Please enter a contact phone number.', 'error');
      return;
    }
    if (!email || !email.includes('@')) {
      emailInput.focus();
      showToast('Please enter a valid email address.', 'error');
      return;
    }

    const confirmBtn = document.getElementById('confirm-booking-btn');
    isBusy = true;
    if (confirmBtn) {
      confirmBtn.disabled = true;
      confirmBtn.textContent = 'Confirming...';
    }

    try {
      const result = await Store.api.createBooking({
        pitchId: pitch.id,
        date: ui.selectedDate,
        hours: [...ui.selectedHours].sort((a, b) => a - b),
        customerName: name,
        customerEmail: email,
        customerPhone: phone,
        teamName: teamInput.value.trim(),
        notes: notesInput.value.trim(),
        addonIds: [...ui.selectedAddonIds],
        paymentMethod: ui.paymentMethod,
      });

      applyServerState(result.state);
      ui.selectedHours = [];
      ui.selectedAddonIds = [];
      ui.selectionNotice = '';
      notesInput.value = '';

      renderCatalog();
      renderStudio();
      openConfirmationModal(result.booking);
    } catch (err) {
      showToast(err.message || 'Could not complete booking.', 'error');
      await refreshState(true);
    } finally {
      isBusy = false;
    }
  }

  function downloadICS(booking) {
    const pitch = getPitch(booking.pitchId);
    const sorted = [...booking.hours].sort((a, b) => a - b);
    const [y, m, d] = booking.date.split('-');
    const pad = (n) => String(n).padStart(2, '0');
    const startH = pad(sorted[0]);
    const endH = pad(sorted[sorted.length - 1] + 1);
    const dtStart = `${y}${m}${d}T${startH}0000`;
    const dtEnd = `${y}${m}${d}T${endH}0000`;
    const summary = `Soccer at ${pitch ? pitch.name : 'Greenline Pitch Club'}`;
    const desc = `Confirmation Code: ${booking.code}\\nPlayer: ${booking.customerName}\\nTotal: ${Store.formatEUR(booking.total)}`;

    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Greenline Pitch Club//Booking//EN',
      'BEGIN:VEVENT',
      `UID:${booking.code}@greenlinepitch.club`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      `SUMMARY:${summary}`,
      `DESCRIPTION:${desc}`,
      'LOCATION:Greenline Pitch Club',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `greenline-${booking.code.toLowerCase()}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Calendar invite downloaded.', 'success');
  }

  function openConfirmationModal(booking) {
    const pitch = getPitch(booking.pitchId);
    const addonNames = booking.addonIds
      .map((id) => data.addons.find((a) => a.id === id))
      .filter(Boolean)
      .map((a) => a.name);

    openModal(`
      <div class="modal-head">
        <div>
          <p class="section-kicker" style="margin-bottom:6px;">Reservation Confirmed</p>
          <h2 class="modal-title">You’re on the pitch.</h2>
        </div>
        <button type="button" class="modal-close" data-modal-close aria-label="Close modal">${ICONS.close}</button>
      </div>
      <p style="font-size:14.5px; color:var(--ink-secondary);">
        Save your confirmation code to reschedule or cancel anytime under <strong>My Bookings</strong>.
      </p>

      <div class="confirm-code-box">
        <div>
          <div class="confirm-code-label">Confirmation Code</div>
          <div class="confirm-code-value">${esc(booking.code)}</div>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" id="modal-copy-code">
          ${ICONS.copy} Copy code
        </button>
      </div>

      <div class="modal-detail-list">
        <div class="modal-detail-row">
          <span>Pitch</span>
          <span>${esc(pitch ? pitch.name : 'Pitch')}</span>
        </div>
        <div class="modal-detail-row">
          <span>Date &amp; time</span>
          <span class="tabular">${Store.formatDateNice(booking.date)} · ${Store.formatSlotRange(booking.hours)}</span>
        </div>
        <div class="modal-detail-row">
          <span>Organizer</span>
          <span>${esc(booking.customerName)}${booking.teamName ? ` (${esc(booking.teamName)})` : ''}</span>
        </div>
        ${
          addonNames.length
            ? `<div class="modal-detail-row"><span>Add-ons</span><span>${esc(addonNames.join(', '))}</span></div>`
            : ''
        }
        <div class="modal-detail-row">
          <span>Payment</span>
          <span>${esc(PAYMENT_LABELS[booking.paymentMethod])} (${esc(booking.paymentStatus)})</span>
        </div>
        <div class="modal-detail-row">
          <span>Total</span>
          <span style="font-size:17px; color:var(--green-800);">${Store.formatEUR(booking.total)}</span>
        </div>
      </div>

      <div class="modal-actions">
        <button type="button" class="btn btn-secondary" id="modal-download-ics">
          ${ICONS.download} Add to calendar
        </button>
        <button type="button" class="btn btn-primary" id="modal-goto-bookings">
          View in My Bookings
        </button>
      </div>
    `);

    document.getElementById('modal-copy-code').addEventListener('click', () => {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(booking.code).catch(() => {});
      }
      showToast(`Copied ${booking.code} to clipboard.`, 'success');
    });

    document.getElementById('modal-download-ics').addEventListener('click', () => downloadICS(booking));

    document.getElementById('modal-goto-bookings').addEventListener('click', () => {
      closeModal();
      ui.bkFilter = 'all';
      ui.bkQuery = '';
      switchView('bookings');
    });
  }

  // ==========================================================================
  // VIEW 2: My Bookings (Lookup, Reschedule, Cancel)
  // ==========================================================================

  function renderMyBookings() {
    const listEl = document.getElementById('my-bookings-list');
    const input = document.getElementById('lookup-input');
    if (!listEl) return;

    if (input && input.value !== ui.bkQuery) {
      input.value = ui.bkQuery;
    }

    document.querySelectorAll('[data-bk-filter]').forEach((chip) => {
      chip.classList.toggle('is-active', chip.dataset.bkFilter === ui.bkFilter);
    });

    const query = ui.bkQuery.trim().toLowerCase();
    const filtered = data.bookings.filter((b) => {
      if (ui.bkFilter !== 'all' && b.status !== ui.bkFilter) return false;
      if (!query) return b.isMine;
      const pitch = getPitch(b.pitchId);
      const hay = [
        b.code,
        b.customerName,
        b.customerEmail,
        b.teamName,
        pitch ? pitch.name : '',
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(query);
    });

    if (!filtered.length) {
      listEl.innerHTML = `
        <div class="empty-state">
          <h3>${query ? 'No matching bookings found' : 'No bookings here yet'}</h3>
          <p>${
            query
              ? 'Check your confirmation code or try searching by email address.'
              : 'Reserve your next match from the live pitch calendar.'
          }</p>
          <button type="button" class="btn btn-primary" id="empty-book-cta">Book a pitch</button>
        </div>
      `;
      document.getElementById('empty-book-cta').addEventListener('click', () => switchView('book'));
      return;
    }

    listEl.innerHTML = filtered
      .sort((a, b) => (a.date + Store.formatHour(a.hours[0])).localeCompare(b.date + Store.formatHour(b.hours[0])))
      .map((bk) => {
        const pitch = getPitch(bk.pitchId);
        const addonLabels = (bk.addonIds || [])
          .map((id) => data.addons.find((a) => a.id === id))
          .filter(Boolean)
          .map((a) => a.name);
        const isConfirmed = bk.status === 'confirmed';

        return `
          <article class="booking-item" id="booking-card-${esc(bk.code)}">
            <img
              class="booking-thumb"
              src="${esc(pitch ? pitch.image : 'assets/pitch-5v5-covered.jpg')}"
              alt="${esc(pitch ? pitch.name : 'Soccer pitch')}"
            />
            <div>
              <div class="booking-code-row">
                <span class="booking-code">${esc(bk.code)}</span>
                <span class="badge ${isConfirmed ? 'badge-green' : 'badge-red'}">
                  ${isConfirmed ? 'Confirmed' : 'Cancelled'}
                </span>
                <span class="badge ${bk.paymentStatus === 'paid' ? 'badge-slate' : 'badge-amber'}">
                  ${bk.paymentStatus === 'paid' ? 'Paid' : 'Due at venue'}
                </span>
              </div>
              <h3 class="booking-item-title">${esc(pitch ? pitch.name : 'Deleted Pitch')}</h3>
              <div class="booking-item-meta">
                <span>${ICONS.calendar} ${Store.formatDateNice(bk.date, { relative: true })} (${bk.date})</span>
                <span class="tabular">${ICONS.clock} ${Store.formatSlotRange(bk.hours)} (${bk.hours.length}h)</span>
                <span>${esc(bk.customerName)}${bk.teamName ? ` · ${esc(bk.teamName)}` : ''}</span>
              </div>
              ${
                addonLabels.length
                  ? `<div class="booking-addons-line">Add-ons: ${esc(addonLabels.join(', '))}</div>`
                  : ''
              }
            </div>
            <div class="booking-item-side">
              <div class="booking-price">${Store.formatEUR(bk.total)}</div>
              <div class="booking-actions">
                ${
                  isConfirmed
                    ? `
                  <button type="button" class="btn btn-secondary btn-sm" data-ics="${esc(bk.id)}">
                    ${ICONS.download} .ics
                  </button>
                  <button type="button" class="btn btn-secondary btn-sm" id="resched-${esc(bk.code)}" data-reschedule="${esc(bk.id)}">
                    Reschedule
                  </button>
                  <button type="button" class="btn btn-danger btn-sm" id="cancel-${esc(bk.code)}" data-cancel="${esc(bk.id)}">
                    Cancel
                  </button>
                `
                    : `<span style="font-size:12.5px;color:var(--ink-muted);">Slot released</span>`
                }
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    listEl.querySelectorAll('[data-ics]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const bk = data.bookings.find((x) => x.id === btn.dataset.ics);
        if (bk) downloadICS(bk);
      });
    });

    listEl.querySelectorAll('[data-reschedule]').forEach((btn) => {
      btn.addEventListener('click', () => openRescheduleModal(btn.dataset.reschedule));
    });

    listEl.querySelectorAll('[data-cancel]').forEach((btn) => {
      btn.addEventListener('click', () => openCancelModal(btn.dataset.cancel));
    });
  }

  function openRescheduleModal(bookingId) {
    const bk = data.bookings.find((x) => x.id === bookingId);
    if (!bk) return;

    const draft = {
      pitchId: bk.pitchId,
      date: bk.date,
      hours: [...bk.hours].sort((a, b) => a - b),
    };

    function renderContent() {
      const pitch = getPitch(draft.pitchId) || data.pitches[0];
      const totals = Store.calculateTotals(pitch, draft.hours, bk.addonIds, data.addons);
      const diff = totals.total - bk.total;
      const diffLabel =
        diff === 0
          ? 'No price change'
          : diff > 0
            ? `+${Store.formatEUR(diff)} additional`
            : `${Store.formatEUR(diff)} credit`;

      const pitchOptions = data.pitches
        .filter((p) => p.status === 'active')
        .map(
          (p) =>
            `<option value="${esc(p.id)}" ${p.id === draft.pitchId ? 'selected' : ''}>${esc(p.name)} (${p.format})</option>`
        )
        .join('');

      const slotButtons = Store.getHoursList()
        .map((hour) => {
          const statusInfo = Store.getSlotStatus(data, draft.pitchId, draft.date, hour, bk.id);
          const isSelected = draft.hours.includes(hour);
          const rate = Store.getHourRate(pitch, hour);
          const disabled = statusInfo.status !== 'available';
          const classes = ['slot-btn'];
          if (Store.isPeakHour(hour)) classes.push('is-peak');
          if (isSelected) classes.push('is-selected');
          if (statusInfo.status === 'blocked') classes.push('is-blocked');

          return `
            <button
              type="button"
              class="${classes.join(' ')}"
              style="padding:9px 10px;"
              data-rs-hour="${hour}"
              ${disabled ? 'disabled' : ''}
            >
              <span class="slot-time" style="font-size:13px;">${Store.formatHour(hour)}</span>
              <span class="slot-price" style="font-size:11px;">${Store.formatEUR(rate)}</span>
            </button>
          `;
        })
        .join('');

      openModal(
        `
        <div class="modal-head">
          <div>
            <p class="section-kicker" style="margin-bottom:6px;">Reschedule ${esc(bk.code)}</p>
            <h2 class="modal-title">Move your match</h2>
          </div>
          <button type="button" class="modal-close" data-modal-close aria-label="Close modal">${ICONS.close}</button>
        </div>

        <div class="form-grid" style="margin-bottom:14px;">
          <div class="field">
            <label for="rs-pitch">Pitch</label>
            <select id="rs-pitch" class="select">${pitchOptions}</select>
          </div>
          <div class="field">
            <label for="rs-date">New date</label>
            <input type="date" id="rs-date" class="input" min="${Store.todayISO()}" value="${esc(draft.date)}" />
          </div>
        </div>

        <p style="font-size:12.5px; color:var(--ink-secondary); font-weight:600;">
          Pick consecutive time slots (${draft.hours.length}h selected${draft.hours.length ? `: ${Store.formatSlotRange(draft.hours)}` : ''})
        </p>

        <div class="mini-slots-grid">${slotButtons}</div>

        <div class="modal-detail-list" style="margin-top:12px;">
          <div class="modal-detail-row">
            <span>Previous slot</span>
            <span>${Store.formatDateNice(bk.date)} · ${Store.formatSlotRange(bk.hours)}</span>
          </div>
          <div class="modal-detail-row">
            <span>New total</span>
            <span class="tabular">${Store.formatEUR(totals.total)} <small style="color:var(--ink-muted);">(${diffLabel})</small></span>
          </div>
        </div>

        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" data-modal-close>Keep original</button>
          <button type="button" class="btn btn-primary" id="rs-save-btn" ${draft.hours.length === 0 ? 'disabled' : ''}>
            Save new slot
          </button>
        </div>
      `,
        'modal-lg'
      );

      document.getElementById('rs-pitch').addEventListener('change', (e) => {
        draft.pitchId = e.target.value;
        draft.hours = draft.hours.filter(
          (h) => Store.getSlotStatus(data, draft.pitchId, draft.date, h, bk.id).status === 'available'
        );
        renderContent();
      });

      document.getElementById('rs-date').addEventListener('change', (e) => {
        if (!e.target.value) return;
        draft.date = e.target.value;
        draft.hours = draft.hours.filter(
          (h) => Store.getSlotStatus(data, draft.pitchId, draft.date, h, bk.id).status === 'available'
        );
        renderContent();
      });

      document.querySelectorAll('[data-rs-hour]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const h = Number(btn.dataset.rsHour);
          const sorted = [...draft.hours].sort((a, b) => a - b);
          if (sorted.length === 0) {
            draft.hours = [h];
          } else if (sorted.includes(h)) {
            draft.hours = sorted.length === 1 ? [] : h === sorted[0] || h === sorted[sorted.length - 1] ? sorted.filter((x) => x !== h) : [h];
          } else if (h === sorted[0] - 1 || h === sorted[sorted.length - 1] + 1) {
            draft.hours = [...sorted, h].sort((a, b) => a - b);
          } else {
            draft.hours = [h];
          }
          renderContent();
        });
      });

      document.getElementById('rs-save-btn').addEventListener('click', async () => {
        if (!draft.hours.length || isBusy) return;
        const btn = document.getElementById('rs-save-btn');
        isBusy = true;
        btn.disabled = true;
        btn.textContent = 'Saving...';
        try {
          const result = await Store.api.rescheduleBooking(bk.id, {
            pitchId: draft.pitchId,
            date: draft.date,
            hours: [...draft.hours].sort((a, b) => a - b),
          });
          applyServerState(result.state);
          closeModal();
          showToast(
            `Booking ${result.booking.code} rescheduled to ${Store.formatDateNice(result.booking.date)} ${Store.formatSlotRange(result.booking.hours)}.`,
            'success'
          );
          renderActiveView();
        } catch (err) {
          btn.disabled = false;
          btn.textContent = 'Save new slot';
          showToast(err.message || 'Could not reschedule booking.', 'error');
          await refreshState(true);
        } finally {
          isBusy = false;
        }
      });
    }

    renderContent();
  }

  function openCancelModal(bookingId) {
    const bk = data.bookings.find((x) => x.id === bookingId);
    if (!bk) return;
    const pitch = getPitch(bk.pitchId);

    openModal(`
      <div class="modal-head">
        <div>
          <p class="section-kicker" style="color:var(--red-700); margin-bottom:6px;">Cancel Reservation</p>
          <h2 class="modal-title">Cancel ${esc(bk.code)}?</h2>
        </div>
        <button type="button" class="modal-close" data-modal-close aria-label="Close modal">${ICONS.close}</button>
      </div>
      <p style="font-size:14.5px; color:var(--ink-secondary); margin-bottom:16px;">
        Cancelling releases <strong>${esc(pitch ? pitch.name : 'Pitch')}</strong> on
        <strong>${Store.formatDateNice(bk.date)} (${Store.formatSlotRange(bk.hours)})</strong> immediately so other players can book it.
      </p>
      <div class="modal-actions">
        <button type="button" class="btn btn-secondary" data-modal-close>Keep booking</button>
        <button type="button" class="btn btn-danger" id="confirm-cancel-btn">Confirm cancellation</button>
      </div>
    `);

    document.getElementById('confirm-cancel-btn').addEventListener('click', async () => {
      if (isBusy) return;
      isBusy = true;
      try {
        const result = await Store.api.cancelBooking(bk.id);
        applyServerState(result.state);
        closeModal();
        showToast(`Booking ${bk.code} cancelled and slot released.`, 'success');
        renderActiveView();
      } catch (err) {
        showToast(err.message || 'Could not cancel booking.', 'error');
        await refreshState(true);
      } finally {
        isBusy = false;
      }
    });
  }

  // ==========================================================================
  // VIEW 3: Admin Console
  // ==========================================================================

  function renderAdmin() {
    renderAdminKPIs();

    document.querySelectorAll('[data-admin-tab]').forEach((tab) => {
      tab.classList.toggle('is-active', tab.dataset.adminTab === ui.adminTab);
    });

    document.getElementById('admin-panel-schedule').classList.toggle('hidden', ui.adminTab !== 'schedule');
    document.getElementById('admin-panel-pitches').classList.toggle('hidden', ui.adminTab !== 'pitches');
    document.getElementById('admin-panel-ledger').classList.toggle('hidden', ui.adminTab !== 'ledger');

    if (ui.adminTab === 'schedule') {
      renderAdminMatrix();
    } else if (ui.adminTab === 'pitches') {
      renderAdminPitches();
    } else if (ui.adminTab === 'ledger') {
      renderAdminLedger();
    }
  }

  function renderAdminKPIs() {
    const kpiGrid = document.getElementById('admin-kpi-grid');
    if (!kpiGrid) return;

    const today = Store.todayISO();
    const todayConfirmed = data.bookings.filter((b) => b.status === 'confirmed' && b.date === today);
    const totalConfirmedRevenue = data.bookings
      .filter((b) => b.status === 'confirmed')
      .reduce((sum, b) => sum + Number(b.total || 0), 0);

    const activePitches = data.pitches.filter((p) => p.status === 'active');
    const totalCapacityHours = activePitches.length * Store.getHoursList().length;
    const bookedHoursToday = todayConfirmed.reduce((sum, b) => sum + b.hours.length, 0);
    const occupancy = totalCapacityHours > 0 ? Math.round((bookedHoursToday / totalCapacityHours) * 100) : 0;

    const blockedToday = data.blockedSlots.filter((s) => s.date === today).length;

    kpiGrid.innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">Today's Bookings</div>
        <div class="kpi-value">${todayConfirmed.length}</div>
        <div class="kpi-sub">${bookedHoursToday} pitch hours reserved</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Today's Occupancy</div>
        <div class="kpi-value">${occupancy}%</div>
        <div class="kpi-sub">Across ${activePitches.length} active pitches</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Confirmed Revenue</div>
        <div class="kpi-value">${Store.formatEUR(totalConfirmedRevenue)}</div>
        <div class="kpi-sub">${data.bookings.filter((b) => b.status === 'confirmed').length} active reservations</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Blocked Slots Today</div>
        <div class="kpi-value">${blockedToday}</div>
        <div class="kpi-sub">Maintenance &amp; private holds</div>
      </div>
    `;
  }

  function renderAdminMatrix() {
    const wrap = document.getElementById('admin-matrix-wrap');
    const dateInput = document.getElementById('admin-schedule-date');
    if (!wrap || !dateInput) return;

    dateInput.value = ui.adminDate;
    const pitches = data.pitches;
    const hours = Store.getHoursList();

    const headCols = pitches
      .map(
        (p) => `
        <th>
          ${esc(p.shortName)}
          <small>${esc(p.format)} · ${Store.formatEUR(p.basePrice)}/${Store.formatEUR(p.peakPrice)}</small>
        </th>
      `
      )
      .join('');

    const rows = hours
      .map((hour) => {
        const cells = pitches
          .map((pitch) => {
            const info = Store.getSlotStatus(data, pitch.id, ui.adminDate, hour);
            if (info.status === 'booked') {
              const bk = info.booking;
              return `
                <td>
                  <button type="button" class="matrix-cell-btn is-booked" data-admin-bk="${esc(bk.id)}">
                    <strong>${esc(bk.teamName || bk.customerName)}</strong>
                    <span>${esc(bk.code)} · ${bk.paymentStatus === 'paid' ? 'Paid' : 'Pending'}</span>
                  </button>
                </td>
              `;
            }
            if (info.status === 'blocked') {
              return `
                <td>
                  <button type="button" class="matrix-cell-btn is-blocked" data-admin-unblock="${esc(info.block.id)}">
                    <strong>Blocked</strong>
                    <span>${esc(info.block.reason)}</span>
                  </button>
                </td>
              `;
            }
            return `
              <td>
                <button
                  type="button"
                  class="matrix-cell-btn"
                  id="mx-${esc(pitch.id)}-${hour}"
                  data-admin-block-pitch="${esc(pitch.id)}"
                  data-admin-block-hour="${hour}"
                >
                  <span>+ Block slot</span>
                </button>
              </td>
            `;
          })
          .join('');
        return `
          <tr>
            <td class="matrix-time">${Store.formatHour(hour)}</td>
            ${cells}
          </tr>
        `;
      })
      .join('');

    wrap.innerHTML = `
      <table class="schedule-matrix">
        <thead>
          <tr>
            <th style="width:82px;">Hour</th>
            ${headCols}
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;

    wrap.querySelectorAll('[data-admin-block-pitch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openBlockSlotModal(btn.dataset.adminBlockPitch, ui.adminDate, Number(btn.dataset.adminBlockHour));
      });
    });

    wrap.querySelectorAll('[data-admin-unblock]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const blkId = btn.dataset.adminUnblock;
        try {
          const result = await Store.api.removeBlock(blkId);
          applyServerState(result.state);
          showToast(
            `Unblocked ${Store.formatHour(result.block.hour)} on ${Store.formatDateNice(result.block.date)}.`,
            'success'
          );
          renderAdmin();
        } catch (err) {
          showToast(err.message || 'Could not unblock slot.', 'error');
          await refreshState(true);
        }
      });
    });

    wrap.querySelectorAll('[data-admin-bk]').forEach((btn) => {
      btn.addEventListener('click', () => openAdminBookingModal(btn.dataset.adminBk));
    });
  }

  function openBlockSlotModal(pitchId, date, hour) {
    const pitch = getPitch(pitchId);
    openModal(`
      <div class="modal-head">
        <div>
          <p class="section-kicker" style="margin-bottom:6px;">Block Time Slot</p>
          <h2 class="modal-title">${esc(pitch ? pitch.shortName : 'Pitch')} · ${Store.formatHour(hour)}</h2>
        </div>
        <button type="button" class="modal-close" data-modal-close aria-label="Close modal">${ICONS.close}</button>
      </div>
      <p style="font-size:14px; color:var(--ink-secondary); margin-bottom:14px;">
        Blocking <strong>${Store.formatDateNice(date)} (${Store.formatHour(hour)}–${Store.formatHour(hour + 1)})</strong>
        immediately prevents customers from booking this slot.
      </p>
      <div class="field" style="margin-bottom:12px;">
        <label for="block-reason-select">Quick reason</label>
        <select id="block-reason-select" class="select">
          <option value="Scheduled turf maintenance">Scheduled turf maintenance</option>
          <option value="Private academy session">Private academy session</option>
          <option value="Local tournament hold">Local tournament hold</option>
          <option value="Lighting / net inspection">Lighting / net inspection</option>
          <option value="Weather precaution">Weather precaution</option>
        </select>
      </div>
      <div class="field" style="margin-bottom:20px;">
        <label for="block-reason-custom">Custom note (optional)</label>
        <input type="text" id="block-reason-custom" class="input" placeholder="Overrides preset if filled" />
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-secondary" data-modal-close>Cancel</button>
        <button type="button" class="btn btn-primary" id="confirm-block-btn">Block slot</button>
      </div>
    `);

    document.getElementById('confirm-block-btn').addEventListener('click', async () => {
      if (isBusy) return;
      isBusy = true;
      const custom = document.getElementById('block-reason-custom').value.trim();
      const preset = document.getElementById('block-reason-select').value;
      try {
        const result = await Store.api.createBlock({
          pitchId,
          date,
          hour,
          reason: custom || preset,
        });
        applyServerState(result.state);
        closeModal();
        showToast(`Blocked ${Store.formatHour(hour)} on ${pitch ? pitch.shortName : 'pitch'}.`, 'success');
        renderAdmin();
      } catch (err) {
        showToast(err.message || 'Could not block slot.', 'error');
        await refreshState(true);
      } finally {
        isBusy = false;
      }
    });
  }

  function openAdminBookingModal(bookingId) {
    const bk = data.bookings.find((x) => x.id === bookingId);
    if (!bk) return;
    const pitch = getPitch(bk.pitchId);
    const addonNames = bk.addonIds
      .map((id) => data.addons.find((a) => a.id === id))
      .filter(Boolean)
      .map((a) => a.name);

    openModal(`
      <div class="modal-head">
        <div>
          <p class="section-kicker" style="margin-bottom:6px;">Booking ${esc(bk.code)}</p>
          <h2 class="modal-title">${esc(bk.customerName)}</h2>
        </div>
        <button type="button" class="modal-close" data-modal-close aria-label="Close modal">${ICONS.close}</button>
      </div>
      <div class="modal-detail-list">
        <div class="modal-detail-row"><span>Pitch</span><span>${esc(pitch ? pitch.name : 'Pitch')}</span></div>
        <div class="modal-detail-row"><span>Date &amp; time</span><span class="tabular">${bk.date} · ${Store.formatSlotRange(bk.hours)}</span></div>
        <div class="modal-detail-row"><span>Contact</span><span>${esc(bk.customerEmail)} · ${esc(bk.customerPhone)}</span></div>
        ${bk.teamName ? `<div class="modal-detail-row"><span>Team</span><span>${esc(bk.teamName)}</span></div>` : ''}
        ${addonNames.length ? `<div class="modal-detail-row"><span>Add-ons</span><span>${esc(addonNames.join(', '))}</span></div>` : ''}
        ${bk.notes ? `<div class="modal-detail-row"><span>Notes</span><span>${esc(bk.notes)}</span></div>` : ''}
        <div class="modal-detail-row"><span>Total</span><span>${Store.formatEUR(bk.total)} (${esc(bk.paymentStatus)})</span></div>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-danger" id="admin-bk-cancel-btn">Cancel booking</button>
        <button type="button" class="btn btn-primary" id="admin-bk-paid-btn">
          ${bk.paymentStatus === 'paid' ? 'Mark unpaid' : 'Mark as paid'}
        </button>
      </div>
    `);

    document.getElementById('admin-bk-paid-btn').addEventListener('click', async () => {
      try {
        const nextStatus = bk.paymentStatus === 'paid' ? 'pending' : 'paid';
        const result = await Store.api.setBookingPayment(bk.id, nextStatus);
        applyServerState(result.state);
        closeModal();
        showToast(`Updated payment status for ${bk.code}.`, 'success');
        renderAdmin();
      } catch (err) {
        showToast(err.message || 'Could not update payment.', 'error');
      }
    });

    document.getElementById('admin-bk-cancel-btn').addEventListener('click', async () => {
      try {
        const result = await Store.api.cancelBooking(bk.id);
        applyServerState(result.state);
        closeModal();
        showToast(`Booking ${bk.code} cancelled.`, 'success');
        renderAdmin();
      } catch (err) {
        showToast(err.message || 'Could not cancel booking.', 'error');
      }
    });
  }

  function renderAdminPitches() {
    const list = document.getElementById('admin-pitches-list');
    if (!list) return;

    list.innerHTML = data.pitches
      .map(
        (pitch) => `
        <div class="admin-pitch-card" data-ap-card="${esc(pitch.id)}">
          <div class="admin-pitch-head">
            <img src="${esc(pitch.image)}" alt="${esc(pitch.name)}" class="admin-pitch-thumb" />
            <div style="flex:1; min-width:0;">
              <div class="field">
                <label for="ap-name-${esc(pitch.id)}">Pitch name</label>
                <input type="text" class="input" id="ap-name-${esc(pitch.id)}" value="${esc(pitch.name)}" />
              </div>
            </div>
          </div>

          <div class="admin-pitch-fields">
            <div class="field">
              <label for="ap-base-${esc(pitch.id)}">Base €/hr</label>
              <input type="number" min="10" step="5" class="input tabular" id="ap-base-${esc(pitch.id)}" value="${esc(pitch.basePrice)}" />
            </div>
            <div class="field">
              <label for="ap-peak-${esc(pitch.id)}">Peak €/hr (18:00+)</label>
              <input type="number" min="10" step="5" class="input tabular" id="ap-peak-${esc(pitch.id)}" value="${esc(pitch.peakPrice)}" />
            </div>
            <div class="field">
              <label for="ap-status-${esc(pitch.id)}">Status</label>
              <select class="select" id="ap-status-${esc(pitch.id)}">
                <option value="active" ${pitch.status === 'active' ? 'selected' : ''}>Active</option>
                <option value="maintenance" ${pitch.status === 'maintenance' ? 'selected' : ''}>Maintenance</option>
              </select>
            </div>
          </div>

          <div class="admin-pitch-actions">
            <button
              type="button"
              class="btn btn-danger btn-sm"
              data-ap-delete="${esc(pitch.id)}"
              ${data.pitches.length <= 1 ? 'disabled' : ''}
            >
              Remove
            </button>
            <button type="button" class="btn btn-primary btn-sm" id="ap-save-${esc(pitch.id)}" data-ap-save="${esc(pitch.id)}">
              Save changes
            </button>
          </div>
        </div>
      `
      )
      .join('');

    list.querySelectorAll('[data-ap-save]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.apSave;
        const pitch = getPitch(id);
        if (!pitch) return;
        const newName = document.getElementById(`ap-name-${id}`).value.trim();
        const newBase = Math.max(1, Number(document.getElementById(`ap-base-${id}`).value) || pitch.basePrice);
        const newPeak = Math.max(1, Number(document.getElementById(`ap-peak-${id}`).value) || pitch.peakPrice);
        const newStatus = document.getElementById(`ap-status-${id}`).value;

        try {
          const result = await Store.api.updatePitch(id, {
            name: newName || pitch.name,
            basePrice: newBase,
            peakPrice: newPeak,
            status: newStatus,
          });
          applyServerState(result.state);
          showToast(`Saved ${result.pitch.shortName} pricing & status.`, 'success');
          renderAdmin();
        } catch (err) {
          showToast(err.message || 'Could not update pitch.', 'error');
        }
      });
    });

    list.querySelectorAll('[data-ap-delete]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (data.pitches.length <= 1) return;
        const id = btn.dataset.apDelete;
        try {
          const result = await Store.api.deletePitch(id);
          applyServerState(result.state);
          showToast(`Removed ${result.pitch.name}.`, 'success');
          renderAdmin();
        } catch (err) {
          showToast(err.message || 'Could not remove pitch.', 'error');
        }
      });
    });
  }

  function openAddPitchModal() {
    const imgOpts = PITCH_IMAGES.map((i) => `<option value="${esc(i.path)}">${esc(i.label)}</option>`).join('');
    openModal(`
      <div class="modal-head">
        <div>
          <p class="section-kicker" style="margin-bottom:6px;">New Ground</p>
          <h2 class="modal-title">Add a pitch</h2>
        </div>
        <button type="button" class="modal-close" data-modal-close aria-label="Close modal">${ICONS.close}</button>
      </div>
      <div class="form-grid" style="margin-bottom:20px;">
        <div class="field field-full">
          <label for="new-pitch-name">Pitch name *</label>
          <input type="text" id="new-pitch-name" class="input" placeholder="e.g. Pitch 5 · Courtyard Turf" />
        </div>
        <div class="field">
          <label for="new-pitch-format">Format</label>
          <select id="new-pitch-format" class="select">
            <option value="5v5">5v5 (10 players)</option>
            <option value="7v7">7v7 (14 players)</option>
            <option value="11v11">11v11 (22 players)</option>
          </select>
        </div>
        <div class="field">
          <label for="new-pitch-env">Environment</label>
          <select id="new-pitch-env" class="select">
            <option value="Outdoor">Outdoor</option>
            <option value="Covered">Covered</option>
          </select>
        </div>
        <div class="field">
          <label for="new-pitch-base">Base rate (€/hr)</label>
          <input type="number" id="new-pitch-base" class="input tabular" value="50" min="10" step="5" />
        </div>
        <div class="field">
          <label for="new-pitch-peak">Peak rate (€/hr)</label>
          <input type="number" id="new-pitch-peak" class="input tabular" value="65" min="10" step="5" />
        </div>
        <div class="field field-full">
          <label for="new-pitch-image">Cover photo</label>
          <select id="new-pitch-image" class="select">${imgOpts}</select>
        </div>
        <div class="field field-full">
          <label for="new-pitch-desc">Description</label>
          <textarea id="new-pitch-desc" class="textarea" placeholder="Surface details, lighting, seating..."></textarea>
        </div>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-secondary" data-modal-close>Cancel</button>
        <button type="button" class="btn btn-primary" id="save-new-pitch-btn">Create pitch</button>
      </div>
    `);

    document.getElementById('save-new-pitch-btn').addEventListener('click', async () => {
      const name = document.getElementById('new-pitch-name').value.trim();
      if (!name) {
        showToast('Please enter a pitch name.', 'error');
        return;
      }
      try {
        const result = await Store.api.createPitch({
          name,
          format: document.getElementById('new-pitch-format').value,
          environment: document.getElementById('new-pitch-env').value,
          basePrice: Number(document.getElementById('new-pitch-base').value) || 50,
          peakPrice: Number(document.getElementById('new-pitch-peak').value) || 65,
          image: document.getElementById('new-pitch-image').value,
          description: document.getElementById('new-pitch-desc').value.trim(),
        });
        applyServerState(result.state);
        closeModal();
        showToast(`Added ${result.pitch.name} to the club.`, 'success');
        ui.adminTab = 'pitches';
        renderAdmin();
      } catch (err) {
        showToast(err.message || 'Could not create pitch.', 'error');
      }
    });
  }

  function renderAdminLedger() {
    const wrap = document.getElementById('admin-ledger-wrap');
    if (!wrap) return;

    const q = ui.adminLedgerQuery.trim().toLowerCase();
    const rowsData = data.bookings.filter((b) => {
      if (ui.adminLedgerStatus !== 'all' && b.status !== ui.adminLedgerStatus) return false;
      if (!q) return true;
      const pitch = getPitch(b.pitchId);
      return [b.code, b.customerName, b.customerEmail, b.teamName, pitch ? pitch.name : '']
        .join(' ')
        .toLowerCase()
        .includes(q);
    });

    if (!rowsData.length) {
      wrap.innerHTML = `<div style="padding:36px; text-align:center; color:var(--ink-muted);">No bookings match this filter.</div>`;
      return;
    }

    const bodyRows = rowsData
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((bk) => {
        const pitch = getPitch(bk.pitchId);
        return `
          <tr>
            <td><span class="mono" style="font-weight:600;">${esc(bk.code)}</span></td>
            <td>
              <strong>${esc(bk.customerName)}</strong>
              <div style="font-size:12px; color:var(--ink-muted);">${esc(bk.teamName || bk.customerEmail)}</div>
            </td>
            <td>${esc(pitch ? pitch.shortName : 'Removed')}</td>
            <td class="tabular">
              ${bk.date}
              <div style="font-size:12px; color:var(--ink-muted);">${Store.formatSlotRange(bk.hours)}</div>
            </td>
            <td class="tabular"><strong>${Store.formatEUR(bk.total)}</strong></td>
            <td>
              <span class="badge ${bk.status === 'confirmed' ? 'badge-green' : 'badge-red'}">
                ${esc(bk.status)}
              </span>
            </td>
            <td>
              <span class="badge ${bk.paymentStatus === 'paid' ? 'badge-slate' : 'badge-amber'}">
                ${esc(bk.paymentStatus)}
              </span>
            </td>
            <td>
              ${
                bk.status === 'confirmed'
                  ? `<div style="display:flex; gap:6px;">
                      <button type="button" class="btn btn-secondary btn-sm" data-ledger-paid="${esc(bk.id)}">
                        ${bk.paymentStatus === 'paid' ? 'Unpaid' : 'Paid'}
                      </button>
                      <button type="button" class="btn btn-danger btn-sm" data-ledger-cancel="${esc(bk.id)}">
                        Cancel
                      </button>
                    </div>`
                  : `<span style="font-size:12px; color:var(--ink-muted);">—</span>`
              }
            </td>
          </tr>
        `;
      })
      .join('');

    wrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Code</th>
            <th>Organizer</th>
            <th>Pitch</th>
            <th>Date / Time</th>
            <th>Total</th>
            <th>Status</th>
            <th>Payment</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>${bodyRows}</tbody>
      </table>
    `;

    wrap.querySelectorAll('[data-ledger-paid]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const bk = data.bookings.find((x) => x.id === btn.dataset.ledgerPaid);
        if (!bk) return;
        try {
          const nextStatus = bk.paymentStatus === 'paid' ? 'pending' : 'paid';
          const result = await Store.api.setBookingPayment(bk.id, nextStatus);
          applyServerState(result.state);
          renderAdmin();
        } catch (err) {
          showToast(err.message || 'Could not update payment.', 'error');
        }
      });
    });

    wrap.querySelectorAll('[data-ledger-cancel]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const bk = data.bookings.find((x) => x.id === btn.dataset.ledgerCancel);
        if (!bk) return;
        try {
          const result = await Store.api.cancelBooking(bk.id);
          applyServerState(result.state);
          showToast(`Booking ${bk.code} cancelled.`, 'success');
          renderAdmin();
        } catch (err) {
          showToast(err.message || 'Could not cancel booking.', 'error');
        }
      });
    });
  }

  // ==========================================================================
  // Modal Portal Helpers
  // ==========================================================================

  function openModal(innerHTML, sizeClass) {
    const root = document.getElementById('modal-root');
    root.innerHTML = `
      <div class="modal-backdrop" id="active-modal-backdrop">
        <div class="modal ${sizeClass || ''}" role="dialog" aria-modal="true">
          ${innerHTML}
        </div>
      </div>
    `;

    const backdrop = document.getElementById('active-modal-backdrop');
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal();
    });
    root.querySelectorAll('[data-modal-close]').forEach((el) => {
      el.addEventListener('click', closeModal);
    });
  }

  function closeModal() {
    document.getElementById('modal-root').innerHTML = '';
  }

  // ==========================================================================
  // Event Wiring & Boot
  // ==========================================================================

  function bindEvents() {
    // Global view nav buttons (header + footer)
    document.querySelectorAll('[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    document.getElementById('brand-logo').addEventListener('click', (e) => {
      e.preventDefault();
      switchView('book');
    });

    document.getElementById('hero-cta-book').addEventListener('click', () => {
      document.getElementById('booking-studio').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    document.getElementById('hero-cta-pitches').addEventListener('click', () => {
      document.getElementById('pitches-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    // Pitch catalog filter chips
    document.querySelectorAll('[data-format]').forEach((chip) => {
      chip.addEventListener('click', () => {
        ui.catalogFilter = chip.dataset.format;
        renderCatalog();
      });
    });

    // Studio custom date picker
    document.getElementById('studio-date-input').addEventListener('change', (e) => {
      if (e.target.value) setStudioDate(e.target.value);
    });

    // Payment method selector
    document.querySelectorAll('[data-payment]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.paymentMethod = btn.dataset.payment;
        document.querySelectorAll('[data-payment]').forEach((b) => {
          b.classList.toggle('is-active', b.dataset.payment === ui.paymentMethod);
        });
        renderSummaryCard();
      });
    });

    // My Bookings lookup & filters
    document.getElementById('lookup-form').addEventListener('submit', (e) => {
      e.preventDefault();
      ui.bkQuery = document.getElementById('lookup-input').value;
      renderMyBookings();
    });

    document.getElementById('lookup-clear').addEventListener('click', () => {
      ui.bkQuery = '';
      document.getElementById('lookup-input').value = '';
      renderMyBookings();
    });

    document.querySelectorAll('[data-bk-filter]').forEach((chip) => {
      chip.addEventListener('click', () => {
        ui.bkFilter = chip.dataset.bkFilter;
        renderMyBookings();
      });
    });

    // Admin tabs & controls
    document.querySelectorAll('[data-admin-tab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        ui.adminTab = tab.dataset.adminTab;
        renderAdmin();
      });
    });

    document.getElementById('admin-schedule-date').addEventListener('change', (e) => {
      if (e.target.value) {
        ui.adminDate = e.target.value;
        renderAdminMatrix();
      }
    });

    document.getElementById('admin-today-btn').addEventListener('click', () => {
      ui.adminDate = Store.todayISO();
      renderAdminMatrix();
    });

    document.getElementById('admin-tomorrow-btn').addEventListener('click', () => {
      ui.adminDate = Store.addDays(Store.todayISO(), 1);
      renderAdminMatrix();
    });

    document.getElementById('admin-add-pitch-btn').addEventListener('click', openAddPitchModal);

    document.getElementById('admin-reset-demo-btn').addEventListener('click', () => {
      openModal(`
        <div class="modal-head">
          <div>
            <p class="section-kicker" style="margin-bottom:6px;">Reset Storage</p>
            <h2 class="modal-title">Restore demo data?</h2>
          </div>
          <button type="button" class="modal-close" data-modal-close aria-label="Close modal">${ICONS.close}</button>
        </div>
        <p style="font-size:14.5px; color:var(--ink-secondary); margin-bottom:20px;">
          This replaces all local pitches, blocked slots, and bookings with the original sample schedule.
        </p>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" data-modal-close>Cancel</button>
          <button type="button" class="btn btn-danger" id="confirm-reset-btn">Reset everything</button>
        </div>
      `);
      document.getElementById('confirm-reset-btn').addEventListener('click', async () => {
        if (isBusy) return;
        isBusy = true;
        try {
          const nextState = await Store.api.resetDemoData();
          applyServerState(nextState);
          ui.selectedPitchId = data.pitches[0] ? data.pitches[0].id : '';
          ui.selectedHours = [];
          ui.selectedAddonIds = [];
          ui.adminDate = Store.todayISO();
          closeModal();
          showToast('Demo schedule restored.', 'success');
          renderActiveView();
        } catch (err) {
          showToast(err.message || 'Could not reset demo data.', 'error');
        } finally {
          isBusy = false;
        }
      });
    });

    document.getElementById('admin-ledger-search').addEventListener('input', (e) => {
      ui.adminLedgerQuery = e.target.value;
      renderAdminLedger();
    });

    document.getElementById('admin-ledger-status').addEventListener('change', (e) => {
      ui.adminLedgerStatus = e.target.value;
      renderAdminLedger();
    });

    // ESC closes modals
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeModal();
    });
  }

  async function init() {
    bindEvents();
    const initialHash = window.location.hash.replace('#', '');
    if (['book', 'bookings', 'admin'].includes(initialHash)) {
      switchView(initialHash, { skipHash: true, preserveScroll: true });
    }
    await refreshState(false);

    // Keep multiple phones/tabs synced quietly
    setInterval(() => {
      if (document.visibilityState === 'visible' && !isBusy && !document.getElementById('active-modal-backdrop')) {
        refreshState(true);
      }
    }, 15000);
  }

  init();
})();
