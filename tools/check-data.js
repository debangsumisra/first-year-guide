// Checks your data files for mistakes. Run:  node tools/check-data.js
const fs = require('node:fs');
const path = require('node:path');
const Lg = require('../js/logic.js');

const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let problems = [];

for (const [file, kind] of [['data/stays.csv', 'stays'], ['data/places.csv', 'places']]) {
  const rows = Lg.csvToObjects(read(file));
  problems = problems.concat(Lg.checkRows(rows, kind));
  const sample = rows.filter(r => /^yes$/i.test(r.is_sample)).length;
  const verified = rows.filter(r => /^yes$/i.test(r.verified)).length;
  console.log(`${file}: ${rows.length} rows (${verified} verified, ${sample} sample)`);
}
for (const f of ['data/college.json', 'data/checklist.json']) {
  try { JSON.parse(read(f)); } catch (e) { problems.push(`${f}: not valid JSON - ${e.message}`); }
}

if (problems.length) {
  console.log('\nPlease fix these:');
  problems.forEach(p => console.log(' - ' + p));
  process.exit(1);
}
console.log('\nAll data looks good.');
