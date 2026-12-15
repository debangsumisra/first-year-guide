/* Pure helper functions (no screen code). Used by the app AND by the tests. */
(function (root) {
  'use strict';

  // ---------- CSV (the format Excel / Google Sheets can save) ----------
  function parseCSV(text) {
    text = String(text || '').replace(/^﻿/, '');
    const rows = []; let row = []; let field = ''; let inQ = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (inQ) {
        if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else inQ = false; }
        else field += c;
      } else if (c === '"') inQ = true;
      else if (c === ',') { row.push(field); field = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(field); rows.push(row); row = []; field = '';
      } else field += c;
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows.filter(r => r.some(v => v.trim() !== ''));
  }

  function csvToObjects(text) {
    const rows = parseCSV(text);
    if (!rows.length) return [];
    const head = rows[0].map(h => h.trim().toLowerCase());
    return rows.slice(1).map(r => {
      const o = {};
      head.forEach((h, i) => { o[h] = (r[i] || '').trim(); });
      return o;
    });
  }

  const yes = v => /^(yes|y|true|1)$/i.test(String(v || '').trim());
  const num = v => {
    const s = String(v ?? '').replace(/[₹,\s]/g, '');
    if (s === '') return null;
    const n = Number(s);
    return isFinite(n) ? n : null;
  };
  const list = v => String(v || '').split(';').map(s => s.trim().toLowerCase()).filter(Boolean);

  // ---------- Known values ----------
  const FACILITIES = {
    wifi: 'Wi-Fi', ac: 'AC', laundry: 'Laundry', attached_bathroom: 'Attached bathroom',
    power_backup: 'Power backup', cctv: 'CCTV', warden: 'Warden / caretaker',
    ro_water: 'RO drinking water', housekeeping: 'Room cleaning', study_table: 'Study table',
    geyser: 'Hot water', gym: 'Gym', security: 'Security guard', parking: 'Parking',
    kitchen: 'Kitchen'
  };
  const PLACE_CATEGORIES = ['bedding', 'mess', 'medical', 'hospital', 'atm', 'bank', 'sim',
    'laundry', 'stationery', 'police', 'bus'];
  const STAY_TYPES = ['hostel', 'pg'];
  const STAY_FOR = ['girls', 'boys', 'both'];
  // unknown = we don't know yet; yes = food is given but veg/non-veg not known
  const FOOD = ['unknown', 'none', 'veg', 'nonveg', 'both', 'yes'];

  // ---------- Turning spreadsheet rows into clean records ----------
  function normalizeStay(o) {
    return {
      id: o.id, name: o.name, type: (o.type || '').toLowerCase(), for: (o.for || '').toLowerCase(),
      rent: num(o.rent_monthly), priceNote: o.price_note || '',
      food: (o.food || 'unknown').toLowerCase(), sharing: o.sharing || '', onCampus: yes(o.on_campus),
      mapsUrl: o.maps_url || '', source: o.source || '',
      deposit: num(o.deposit), notice: num(o.notice_period_days), curfew: o.curfew || '',
      facilities: list(o.facilities), lat: num(o.lat), lng: num(o.lng), address: o.address || '',
      contact: o.contact || '', verified: yes(o.verified), updated: o.last_updated || '',
      sample: yes(o.is_sample), notes: o.notes || ''
    };
  }

  function normalizePlace(o) {
    return {
      id: o.id, name: o.name, category: (o.category || '').toLowerCase(), items: list(o.items),
      priceNote: o.price_note || '', lat: num(o.lat), lng: num(o.lng), address: o.address || '',
      hours: o.open_hours || '', contact: o.contact || '', verified: yes(o.verified),
      mapsUrl: o.maps_url || '', source: o.source || '',
      updated: o.last_updated || '', sample: yes(o.is_sample), notes: o.notes || ''
    };
  }

  // ---------- Data checks (used by tools/check-data.js and the tests) ----------
  const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s + 'T00:00:00'));
  const inIndia = (lat, lng) => lat != null && lng != null && lat > 6 && lat < 37.5 && lng > 68 && lng < 98;

  function checkRows(raw, kind) {
    const problems = []; const seen = new Set();
    raw.forEach((o, i) => {
      const at = `${kind} row ${i + 2}${o.name ? ' (' + o.name + ')' : ''}`;
      const bad = m => problems.push(`${at}: ${m}`);
      if (!o.id) bad('id is empty'); else if (seen.has(o.id)) bad(`id "${o.id}" is used twice`); else seen.add(o.id);
      if (!o.name) bad('name is empty');
      // location may be left empty until someone copies it from Google Maps, but if given it must be right
      const hasLoc = (o.lat || '') !== '' || (o.lng || '') !== '';
      if (hasLoc && !inIndia(num(o.lat), num(o.lng))) bad('lat/lng must both be filled and be in India (e.g. 26.8908, 81.0736)');
      if (kind === 'stays' && !hasLoc && !yes(o.on_campus) && !o.address) bad('needs either lat/lng or an address');
      if (!/^(yes|no)$/i.test(o.verified || '')) bad('verified must be yes or no');
      if (!/^(yes|no)$/i.test(o.is_sample || '')) bad('is_sample must be yes or no');
      if (!isDate(o.last_updated || '')) bad('last_updated must look like 2026-12-14');
      if (yes(o.verified) && yes(o.is_sample)) bad('a sample row cannot be marked verified');
      if (kind === 'stays') {
        if (!STAY_TYPES.includes((o.type || '').toLowerCase())) bad('type must be hostel or pg');
        if (!STAY_FOR.includes((o.for || '').toLowerCase())) bad('for must be girls, boys or both');
        if ((o.rent_monthly || '') !== '' && num(o.rent_monthly) == null) bad('rent_monthly must be a number (or empty if not known)');
        if (!FOOD.includes((o.food || 'unknown').toLowerCase())) bad('food must be empty, none, veg, nonveg, both or yes');
        list(o.facilities).forEach(f => { if (!FACILITIES[f]) bad(`unknown facility "${f}"`); });
      } else {
        if (!PLACE_CATEGORIES.includes((o.category || '').toLowerCase())) bad(`category must be one of: ${PLACE_CATEGORIES.join(', ')}`);
      }
    });
    return problems;
  }

  // ---------- Maths ----------
  function distanceKm(a, b) {
    if ([a && a.lat, a && a.lng, b && b.lat, b && b.lng].some(v => v == null)) return null;
    const R = 6371, rad = d => d * Math.PI / 180;
    const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  function daysUntil(dateStr, today) {
    const [y, m, d] = String(dateStr || '').split('-').map(Number);
    if (!y || !m || !d) return null;
    const t = today || new Date();
    const start = new Date(t.getFullYear(), t.getMonth(), t.getDate());
    return Math.round((new Date(y, m - 1, d) - start) / 86400000);
  }

  const formatINR = n => n == null ? '—' : '₹' + Math.round(n).toLocaleString('en-IN');

  function formatDate(s) {
    const [y, m, d] = String(s || '').split('-').map(Number);
    if (!y) return '';
    return new Date(y, m - 1, d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  // ---------- Personalisation ----------
  function isWinterJoin(joinDate) {
    const m = Number(String(joinDate || '').split('-')[1]);
    return [10, 11, 12, 1, 2].includes(m);
  }

  // Which official SRMCEM document list applies: 'btech', 'pg' (MBA / MCA) or 'other'
  function courseGroup(course) {
    const c = String(course || '').toLowerCase();
    if (/\bm\.?\s?b\.?\s?a\b|\bm\.?\s?c\.?\s?a\b/.test(c)) return 'pg';
    if (/\bb\.?\s?tech\b|\bb\.?\s?e\b|engineering|lateral/.test(c)) return 'btech';
    return 'other';
  }

  // Each checklist item may have "when": {stay:"pg"|"hostel", winter:true, outstation:true, course:["btech","pg","other"]}
  function personalizeChecklist(sections, profile) {
    const p = profile || {};
    const outstation = !!p.homeCity && !/lucknow/i.test(p.homeCity);
    const group = courseGroup(p.course);
    const ok = w => {
      if (!w) return true;
      if (w.course && !w.course.includes(group)) return false;
      if (w.stay && p.stay && p.stay !== 'unsure' && p.stay !== w.stay) return false;
      if (w.winter && !isWinterJoin(p.joinDate)) return false;
      if (w.outstation && !outstation) return false;
      return true;
    };
    return sections
      .map(s => ({ ...s, items: s.items.filter(it => ok(it.when)) }))
      .filter(s => s.items.length);
  }

  // How well a stay's food fits the student's food preference
  function foodMatch(stayFood, pref) {
    if (!stayFood || stayFood === 'none') return 'none';
    if (stayFood === 'unknown' || stayFood === 'yes') return 'ask';
    const vegPerson = pref === 'veg' || pref === 'jain';
    if (vegPerson) return stayFood === 'veg' ? 'good' : 'warn';
    return 'good';
  }

  const fitsBudget = (rent, budget) => rent != null && !!budget && rent <= budget;

  // A Google Maps link for a place: its own link if we have one, else a search by name + address.
  function mapsLink(x, city) {
    if (x.mapsUrl) return x.mapsUrl;
    if (x.lat != null && x.lng != null) return `https://www.google.com/maps/search/?api=1&query=${x.lat},${x.lng}`;
    const q = [x.name, x.address, city].filter(Boolean).join(', ');
    return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
  }

  // filters: {gender:'girls'|'boys'|'any', type:'hostel'|'pg'|'any', maxRent, maxKm,
  //           facilities:[...], verifiedOnly, vegOnly, sort:'distance'|'rent'}
  function filterStays(stays, f) {
    f = f || {};
    const out = stays.filter(s => {
      if (f.gender === 'girls' && !(s.for === 'girls' || s.for === 'both')) return false;
      if (f.gender === 'boys' && !(s.for === 'boys' || s.for === 'both')) return false;
      if (f.type && f.type !== 'any' && s.type !== f.type) return false;
      if (f.maxRent && (s.rent == null || s.rent > Number(f.maxRent))) return false;
      if (f.maxKm && (s.km == null || s.km > Number(f.maxKm))) return false;
      if (f.verifiedOnly && !s.verified) return false;
      if (f.vegOnly && s.food !== 'veg') return false;
      if (f.facilities && f.facilities.some(x => !s.facilities.includes(x))) return false;
      return true;
    });
    const key = f.sort === 'rent' ? 'rent' : 'km';
    return out.sort((a, b) => (a[key] ?? Infinity) - (b[key] ?? Infinity));
  }

  const api = {
    parseCSV, csvToObjects, normalizeStay, normalizePlace, checkRows, distanceKm, daysUntil,
    formatINR, formatDate, isWinterJoin, personalizeChecklist, courseGroup, foodMatch, fitsBudget, filterStays, mapsLink,
    FACILITIES, PLACE_CATEGORIES
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Logic = api;
})(this);
