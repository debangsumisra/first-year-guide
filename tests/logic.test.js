// Run with:  node --test tests
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Lg = require('../js/logic.js');

const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

test('CSV: commas inside quotes, escaped quotes, Windows line endings, Excel BOM', () => {
  const rows = Lg.parseCSV('﻿a,b\r\n"x, y","say ""hi"""\r\n\r\n');
  assert.deepEqual(rows, [['a', 'b'], ['x, y', 'say "hi"']]);
});

test('CSV rows become clean stay records', () => {
  const [o] = Lg.csvToObjects('id,name,type,for,rent_monthly,food,facilities,lat,lng,verified,is_sample\n' +
    'p1,Test,PG,Girls,"₹6,500",veg,wifi; AC ,26.9,81.0,Yes,no');
  const s = Lg.normalizeStay(o);
  assert.equal(s.type, 'pg'); assert.equal(s.for, 'girls'); assert.equal(s.rent, 6500);
  assert.deepEqual(s.facilities, ['wifi', 'ac']); assert.equal(s.verified, true); assert.equal(s.sample, false);
});

test('distance between two points', () => {
  assert.ok(Math.abs(Lg.distanceKm({ lat: 0, lng: 0 }, { lat: 0, lng: 1 }) - 111.19) < 0.1);
  assert.equal(Lg.distanceKm({ lat: 0, lng: 0 }, { lat: null, lng: 1 }), null);
});

test('days until joining', () => {
  const today = new Date(2026, 11, 14);
  assert.equal(Lg.daysUntil('2026-12-24', today), 10);
  assert.equal(Lg.daysUntil('2026-12-14', today), 0);
  assert.equal(Lg.daysUntil('', today), null);
});

const stays = [
  { id: 'a', type: 'pg', for: 'girls', rent: 6000, km: 1.2, food: 'veg', facilities: ['wifi'], verified: false },
  { id: 'b', type: 'pg', for: 'boys', rent: 5000, km: 0.5, food: 'both', facilities: ['wifi', 'ac'], verified: true },
  { id: 'c', type: 'hostel', for: 'girls', rent: 7500, km: 0.1, food: 'veg', facilities: [], verified: false },
  { id: 'd', type: 'pg', for: 'both', rent: 12000, km: 2.5, food: 'both', facilities: ['wifi', 'ac'], verified: false }
];
const ids = r => r.map(s => s.id);

test("girls' filter shows girls' and co-living, nearest first", () => {
  assert.deepEqual(ids(Lg.filterStays(stays, { gender: 'girls' })), ['c', 'a', 'd']);
});
test('rent, distance, type, facilities, verified and veg filters', () => {
  assert.deepEqual(ids(Lg.filterStays(stays, { maxRent: 6000, sort: 'rent' })), ['b', 'a']);
  assert.deepEqual(ids(Lg.filterStays(stays, { maxKm: 1 })), ['c', 'b']);
  assert.deepEqual(ids(Lg.filterStays(stays, { type: 'hostel' })), ['c']);
  assert.deepEqual(ids(Lg.filterStays(stays, { facilities: ['ac'] })), ['b', 'd']);
  assert.deepEqual(ids(Lg.filterStays(stays, { verifiedOnly: true })), ['b']);
  assert.deepEqual(ids(Lg.filterStays(stays, { vegOnly: true })), ['c', 'a']);
});

test('budget and food matching', () => {
  assert.equal(Lg.fitsBudget(6000, 8000), true);
  assert.equal(Lg.fitsBudget(9000, 8000), false);
  assert.equal(Lg.foodMatch('both', 'veg'), 'warn');
  assert.equal(Lg.foodMatch('veg', 'jain'), 'good');
  assert.equal(Lg.foodMatch('nonveg', 'nonveg'), 'good');
  assert.equal(Lg.foodMatch('none', 'veg'), 'none');
});

test('checklist is personalised by stay choice, joining month and home city', () => {
  const sections = JSON.parse(read('data/checklist.json')).sections;
  const has = (p, id) => Lg.personalizeChecklist(sections, p).some(s => s.items.some(i => i.id === id));
  const pg = { stay: 'pg', joinDate: '2027-08-01', homeCity: 'Gorakhpur' };
  assert.equal(has(pg, 'pg-docs'), true);
  assert.equal(has(pg, 'hostel-form'), false);
  assert.equal(has(pg, 'woollens'), false);
  assert.equal(has(pg, 'ticket'), true);
  const local = { stay: 'unsure', joinDate: '2027-12-01', homeCity: 'Lucknow' };
  assert.equal(has(local, 'pg-docs'), true);
  assert.equal(has(local, 'hostel-form'), true);
  assert.equal(has(local, 'woollens'), true);
  assert.equal(has(local, 'ticket'), false);
});

test('data files have no mistakes', () => {
  const problems = [
    ...Lg.checkRows(Lg.csvToObjects(read('data/stays.csv')), 'stays'),
    ...Lg.checkRows(Lg.csvToObjects(read('data/places.csv')), 'places')
  ];
  assert.deepEqual(problems, []);
  const college = JSON.parse(read('data/college.json'));
  assert.ok(college.lat && college.lng && college.name);
});

test('course decides which official document list is shown', () => {
  assert.equal(Lg.courseGroup('B.Tech CSE'), 'btech');
  assert.equal(Lg.courseGroup('btech'), 'btech');
  assert.equal(Lg.courseGroup('MBA'), 'pg');
  assert.equal(Lg.courseGroup('M.C.A.'), 'pg');
  assert.equal(Lg.courseGroup('BBA'), 'other');
  const sections = JSON.parse(read('data/checklist.json')).sections;
  const ids = c => Lg.personalizeChecklist(sections, { course: c }).flatMap(s => s.items.map(i => i.id));
  assert.ok(ids('MBA').includes('ug-marks') && ids('MBA').includes('migration') && !ids('MBA').includes('tc'));
  assert.ok(ids('B.Tech ME').includes('tc') && !ids('B.Tech ME').includes('ug-marks'));
  const lists = JSON.parse(read('data/checklist.json')).lists;
  for (const g of ['btech', 'pg', 'other']) assert.ok(lists[g].note && lists[g].sources.length);
});

test('rent and location may be empty (not known yet), but must be right when filled', () => {
  const head = 'id,name,type,for,rent_monthly,food,lat,lng,address,verified,last_updated,is_sample\n';
  const ok = Lg.csvToObjects(head + 'a,A,pg,girls,,,,,Near BBD,no,2026-12-15,no');
  assert.deepEqual(Lg.checkRows(ok, 'stays'), []);
  const s = Lg.normalizeStay(ok[0]);
  assert.equal(s.rent, null); assert.equal(s.food, 'unknown'); assert.equal(s.lat, null);
  const bad = Lg.csvToObjects(head + 'a,A,pg,girls,six thousand,,26.9,,Near BBD,no,2026-12-15,no');
  const p = Lg.checkRows(bad, 'stays').join('\n');
  assert.match(p, /rent_monthly/); assert.match(p, /lat\/lng must both/);
});

test('unknown food means "ask", and Google Maps links fall back to a search', () => {
  assert.equal(Lg.foodMatch('unknown', 'veg'), 'ask');
  assert.equal(Lg.foodMatch('yes', 'veg'), 'ask');
  assert.equal(Lg.mapsLink({ name: 'Sudha Girls PG', address: 'Chinhat' }, 'Lucknow'),
    'https://www.google.com/maps/search/?api=1&query=Sudha%20Girls%20PG%2C%20Chinhat%2C%20Lucknow');
  assert.equal(Lg.mapsLink({ lat: 26.9, lng: 81.07 }), 'https://www.google.com/maps/search/?api=1&query=26.9,81.07');
  assert.equal(Lg.mapsLink({ mapsUrl: 'https://maps.google.com/x' }), 'https://maps.google.com/x');
});

test('no sample rows are left in the real data', () => {
  const rows = Lg.csvToObjects(read('data/stays.csv')).concat(Lg.csvToObjects(read('data/places.csv')));
  assert.equal(rows.filter(r => /^yes$/i.test(r.is_sample)).length, 0);
  assert.ok(rows.every(r => !/sample/i.test(r.name)));
});

test('data checker catches common mistakes', () => {
  const rows = Lg.csvToObjects('id,name,type,for,rent_monthly,food,lat,lng,verified,last_updated,is_sample\n' +
    'x,A,flat,girls,abc,veg,26.9,81,yes,14/12/2026,yes\nx,,pg,boys,5000,veg,,,no,2026-12-14,no');
  const p = Lg.checkRows(rows, 'stays').join('\n');
  for (const msg of ['type must be', 'rent_monthly', 'last_updated', 'sample row cannot be marked verified',
    'used twice', 'name is empty', 'lat/lng']) assert.match(p, new RegExp(msg));
});
