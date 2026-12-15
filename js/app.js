/* First Year Guide - Phase 1 app (onboarding, checklist, stays, map).
   Everything the student types is saved ONLY in this browser (localStorage). Nothing is sent anywhere. */
{
  const Lg = window.Logic;
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const inr = Lg.formatINR;

  // ?demo in the address bar fills a pretend student so you can look around without saving anything
  const DEMO = new URLSearchParams(location.search).has('demo');
  const DEMO_PROFILE = { homeCity: 'Gorakhpur', college: 'srmcem-lko', course: 'B.Tech CSE', joinDate: '2027-08-01',
    gender: 'female', budget: 10000, food: 'veg', stay: 'unsure' };

  const store = {
    get(k, d) { if (DEMO) return k === 'profile' ? DEMO_PROFILE : d; try { const v = localStorage.getItem('fyg.' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { if (DEMO) return; try { localStorage.setItem('fyg.' + k, JSON.stringify(v)); } catch { /* storage blocked: app still works */ } },
    clear() { try { Object.keys(localStorage).filter(k => k.startsWith('fyg.')).forEach(k => localStorage.removeItem(k)); } catch { } }
  };

  let D = null;                       // all data files
  let profile = store.get('profile', null);
  let checks = store.get('checks', {});
  let custom = store.get('custom', []);
  let payChecks = store.get('pay', {});
  let SF = null;                      // stay filters
  let mapCats = null;                 // categories switched on in the map
  let focusId = null;                 // marker to open when the map loads
  let map = null;

  const CATS = {
    hostel: { label: 'Hostels', color: '#3b1f5c', l: 'H' },
    pg: { label: 'PGs', color: '#b0279b', l: 'P' },
    bedding: { label: 'Bedding & bucket', color: '#d97706', l: 'B' },
    mess: { label: 'Mess / tiffin', color: '#15803d', l: 'M' },
    medical: { label: 'Medical stores', color: '#dc2626', l: '+' },
    hospital: { label: 'Hospitals', color: '#991b1b', l: 'H+' },
    atm: { label: 'ATMs', color: '#0e7490', l: '₹' },
    bank: { label: 'Banks', color: '#155e75', l: 'Bk' },
    sim: { label: 'SIM shops', color: '#7c3aed', l: 'S' },
    laundry: { label: 'Laundry', color: '#2563eb', l: 'L' },
    stationery: { label: 'Stationery & printing', color: '#a16207', l: 'St' },
    police: { label: 'Police', color: '#1e3a8a', l: 'Po' },
    bus: { label: 'Bus stops', color: '#4b5563', l: 'Bu' }
  };

  const FOOD_LABEL = { none: 'No food', veg: 'Veg food', nonveg: 'Non-veg food', both: 'Veg + non-veg food',
    yes: 'Food given (veg / non-veg not known)', unknown: 'Food: not known yet' };
  const hasLoc = x => x.lat != null && x.lng != null;
  const distText = s => s.onCampus ? 'Inside campus' : s.km != null ? s.km.toFixed(1) + ' km from college' : 'Distance not known yet';
  const FOR_LABEL = { girls: 'Girls', boys: 'Boys', both: 'Co-living' };

  // ---------------- Onboarding questions ----------------
  const STEPS = [
    { id: 'homeCity', q: 'Which city are you coming from?', help: 'Your home town or city.', type: 'text', ph: 'e.g. Gorakhpur' },
    { id: 'college', q: 'Which college did you get into?', help: 'More colleges and cities will be added later.', type: 'choice',
      options: () => [[D.college.id, `${D.college.short}, ${D.college.city}`]] },
    { id: 'course', q: 'Which course?', help: 'Write it the way it is on your admission letter.', type: 'text', ph: 'e.g. B.Tech CSE, MBA' },
    { id: 'joinDate', q: 'When do you join?', help: 'Reporting date from your admission letter. A rough date is fine for now.', type: 'date' },
    { id: 'gender', q: 'Gender', help: "Only used to show girls' or boys' hostels and PGs. You can skip it.", type: 'choice',
      options: () => [['female', 'Female'], ['male', 'Male'], ['skip', 'Prefer not to say']] },
    { id: 'budget', q: 'Monthly budget (₹)', help: 'Total you can spend in a month: rent + food + daily costs.', type: 'number', ph: 'e.g. 10000' },
    { id: 'food', q: 'Food preference', type: 'choice',
      options: () => [['veg', 'Vegetarian'], ['nonveg', 'Non-vegetarian'], ['egg', 'Eggetarian'], ['jain', 'Jain']] },
    { id: 'stay', q: 'Where do you want to stay?', help: 'Not sure is fine - the Stay tab compares both.', type: 'choice',
      options: () => [['hostel', 'College hostel'], ['pg', 'PG'], ['unsure', 'Not sure yet']] }
  ];
  let step = 0, draft = {};

  function renderOnboarding() {
    $('#tabs').hidden = true;
    const s = STEPS[step];
    const val = draft[s.id] ?? '';
    let input;
    if (s.type === 'choice') {
      input = `<div class="choices">${s.options().map(([v, t]) =>
        `<label class="choice"><input type="radio" name="ans" value="${esc(v)}" ${val === v ? 'checked' : ''}> ${esc(t)}</label>`).join('')}</div>`;
    } else {
      input = `<input id="ans" type="${s.type}" value="${esc(val)}" placeholder="${esc(s.ph || '')}" ${s.type === 'number' ? 'inputmode="numeric" min="0" step="500"' : ''} autocomplete="off">`;
    }
    $('#view').innerHTML = `<form class="ob" id="obForm">
      ${step === 0 ? `<p class="notice">Your answers are saved <b>only on this phone</b>. Nothing is sent to anyone.</p>` : ''}
      <div class="steps">${STEPS.map((_, i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>
      <span class="tag">Step ${step + 1} of ${STEPS.length}</span>
      <h1 style="margin-top:12px"><label for="ans">${esc(s.q)}</label></h1>
      ${s.help ? `<p class="help">${esc(s.help)}</p>` : ''}
      ${input}
      <div class="err" id="obErr"></div>
      <div class="nav">
        ${step > 0 ? '<button type="button" class="btn" id="obBack">Back</button>' : '<span></span>'}
        <button class="btn main">${step === STEPS.length - 1 ? 'Build my plan' : 'Continue'} <span class="arrow">→</span></button>
      </div></form>`;
    const first = $('#ans') || $('input[name=ans]');
    if (first && s.type !== 'choice') first.focus();
    $('#obForm').addEventListener('submit', e => {
      e.preventDefault();
      const v = s.type === 'choice' ? ($('input[name=ans]:checked') || {}).value : $('#ans').value.trim();
      if (!v) { $('#obErr').textContent = 'Please answer this to continue.'; return; }
      if (s.type === 'number' && !(Number(v) > 0)) { $('#obErr').textContent = 'Please enter an amount in rupees.'; return; }
      draft[s.id] = s.type === 'number' ? Number(v) : v;
      if (step < STEPS.length - 1) { step++; renderOnboarding(); return; }
      profile = { ...draft };
      store.set('profile', profile);
      SF = null; mapCats = null;
      location.hash = '#home'; route();
    });
    const back = $('#obBack');
    if (back) back.addEventListener('click', () => { step--; renderOnboarding(); });
  }

  // ---------------- Home ----------------
  function renderHome() {
    const days = Lg.daysUntil(profile.joinDate);
    const when = days == null ? '' : days > 0 ? `<div class="big">${days}</div><p>days till you join ${esc(D.college.short)} 🚀</p>`
      : days === 0 ? `<div class="big">Today</div><p>is joining day. You got this! 🔥</p>`
        : `<div class="big">Day ${-days + 1}</div><p>of your first year</p>`;
    const sections = Lg.personalizeChecklist(D.checklist.sections, profile);
    const all = sections.flatMap(s => s.items).concat(custom);
    const done = all.filter(i => checks[i.id]).length;
    const stays = matchingStays();
    const inBudget = stays.filter(s => Lg.fitsBudget(s.rent, profile.budget)).length;
    const rentsKnown = stays.some(s => s.rent != null);

    const pct = all.length ? done / all.length * 100 : 0;
    const ic = d => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
    $('#view').innerHTML = `
      <section class="hero">
        <span class="tag">✦ Campus HQ</span>
        ${when}
        <p class="route">${esc(profile.homeCity)} → ${esc(D.college.city)} · ${esc(profile.course)}</p>
        <a class="ready" href="#checklist">
          <span class="spread"><span>Before-you-leave checklist</span><b>${done}/${all.length} done</b></span>
          <span class="bar"><i style="width:${pct}%"></i></span>
        </a>
      </section>
      <div class="bento">
        <a class="card tile wide" href="#stay">
          <span class="spread"><span class="row"><span class="ico indigo">${ic('M3 21V8l9-5 9 5v13M8 21v-6h8v6')}</span>
            <span><h3>Where to stay</h3><span class="muted small">Hostel vs PG, compared</span></span></span><span class="go">›</span></span>
          <span class="inner">${stays.length} places for you · ${rentsKnown ? `${inBudget} with rent within ${inr(profile.budget)}` : 'rents not collected yet'}</span>
        </a>
        <a class="card tile" href="#map">
          <span class="spread"><span class="ico lime">${ic('M12 21s-7-6.2-7-12a7 7 0 0114 0c0 5.8-7 12-7 12zM12 11.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z')}</span><span class="go">›</span></span>
          <h3>Map</h3><span class="muted small">Shops, mess, medical, ATMs near college</span>
        </a>
        <a class="card tile" href="#checklist">
          <span class="spread"><span class="ico green">${ic('M20 6L9 17l-5-5')}</span><span class="go">›</span></span>
          <h3>Checklist</h3><span class="muted small">Documents & packing for ${esc(profile.course)}</span>
        </a>
        <button type="button" class="card tile wide sos-tile" id="sosTile">
          <span class="row"><span class="ico coral">${ic('M12 9v4M12 17h.01M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z')}</span>
          <span><h3>Safety & emergency</h3><span class="muted small">112 · ambulance · women helpline · anti-ragging</span></span></span>
        </button>
      </div>
      <h2>Your answers</h2>
      <div class="card">
        <div class="facts" style="color:inherit">
          <span>From: <b>${esc(profile.homeCity)}</b></span>
          <span>Joining: <b>${esc(Lg.formatDate(profile.joinDate))}</b></span>
          <span>Budget: <b>${inr(profile.budget)}/month</b></span>
          <span>Food: <b>${esc({ veg: 'Veg', nonveg: 'Non-veg', egg: 'Eggetarian', jain: 'Jain' }[profile.food] || '')}</b></span>
          <span>Stay: <b>${esc({ hostel: 'Hostel', pg: 'PG', unsure: 'Not sure' }[profile.stay] || '')}</b></span>
        </div>
        <div class="row" style="margin-top:8px">
          <button class="btn" id="editProfile">Change answers</button>
          <button class="btn link" id="resetAll">Delete all my data</button>
        </div>
        <p class="muted small">Saved only on this device${DEMO ? ' (demo mode: nothing is saved)' : ''}.</p>
      </div>
      <h2>Coming in later phases</h2>
      <p class="muted">Trains from ${esc(profile.homeCity)}, station to college, day-one steps, budget tracker, reminders, safety & emergency, seniors' tips.</p>`;
    $('#sosTile').onclick = openSOS;
    $('#editProfile').onclick = () => { draft = { ...profile }; step = 0; location.hash = '#start'; };
    $('#resetAll').onclick = () => openSheet(`<h2 id="sheetTitle">Delete all your data?</h2>
      <p>This removes your answers and ticks from this device. It cannot be undone.</p>
      <div class="row"><button class="btn main" id="yesDel">Yes, delete</button><button class="btn" data-close>Cancel</button></div>`,
      () => { $('#yesDel').onclick = () => { store.clear(); profile = null; checks = {}; custom = []; payChecks = {}; draft = {}; step = 0; closeSheet(); location.hash = '#start'; route(); }; });
  }

  // ---------------- Checklist ----------------
  let hideDone = false;
  function renderChecklist() {
    const sections = Lg.personalizeChecklist(D.checklist.sections, profile);
    const list = D.checklist.lists[Lg.courseGroup(profile.course)];
    if (custom.length) sections.push({ id: 'mine', title: 'My own items', items: custom, mine: true });
    const all = sections.flatMap(s => s.items);
    const done = all.filter(i => checks[i.id]).length;
    const tag = w => !w ? '' : w.stay ? `<span class="badge">For ${w.stay === 'pg' ? 'PG' : 'hostel'}</span>`
      : w.winter ? '<span class="badge">Winter joining</span>' : w.outstation ? '<span class="badge">Travelling</span>' : '';
    $('#view').innerHTML = `
      <h1 style="margin-top:20px">Before you leave</h1>
      <div class="spread"><span class="muted">${done} of ${all.length} ready</span>
        <label class="chip"><input type="checkbox" id="hideDone" ${hideDone ? 'checked' : ''}> Hide done</label></div>
      <div class="bar" style="margin:8px 0"><i style="width:${all.length ? done / all.length * 100 : 0}%"></i></div>
      <p class="notice">${esc(list.note)}
        ${list.sources.map(([t, u]) => `<br><a class="small" href="${esc(u)}" target="_blank" rel="noopener">Official ${esc(t)}</a>`).join('')}
        <br><span class="small">${D.checklist.verified ? 'Verified' : 'Not yet checked by our team'} · updated ${esc(Lg.formatDate(D.checklist.last_updated))}</span></p>
      ${sections.map(s => {
        const items = s.items.filter(i => !(hideDone && checks[i.id]));
        const d = s.items.filter(i => checks[i.id]).length;
        if (!items.length) return '';
        return `<section class="card"><div class="spread"><h3>${esc(s.title)}</h3><span class="muted small">${d}/${s.items.length}</span></div>
          <ul class="ck">${items.map(i => `<li class="${checks[i.id] ? 'done' : ''}"><label>
            <input type="checkbox" data-ck="${esc(i.id)}" ${checks[i.id] ? 'checked' : ''}>
            <span><span class="t">${esc(i.text)}</span> ${tag(i.when)}
              ${i.note ? `<br><span class="n">${esc(i.note)}</span>` : ''}
              ${i.link ? `<br><a class="small" href="${esc(i.link)}" target="_blank" rel="noopener">${esc(i.link.replace(/^https?:\/\//, ''))}</a>` : ''}
              ${s.mine ? ` <button class="btn link small" data-del="${esc(i.id)}">Remove</button>` : ''}
            </span></label></li>`).join('')}</ul></section>`;
      }).join('')}
      <form class="card add" id="addForm"><label for="addText" class="muted small" hidden>Add your own item</label>
        <input id="addText" placeholder="Add your own item…" maxlength="120"><button class="btn main">Add</button></form>`;
    $('#hideDone').onchange = e => { hideDone = e.target.checked; renderChecklist(); };
    document.querySelectorAll('[data-ck]').forEach(cb => cb.onchange = () => {
      checks[cb.dataset.ck] = cb.checked; if (!cb.checked) delete checks[cb.dataset.ck];
      store.set('checks', checks); renderChecklist();
    });
    document.querySelectorAll('[data-del]').forEach(b => b.onclick = e => {
      e.preventDefault(); custom = custom.filter(c => c.id !== b.dataset.del); delete checks[b.dataset.del];
      store.set('custom', custom); store.set('checks', checks); renderChecklist();
    });
    $('#addForm').onsubmit = e => {
      e.preventDefault(); const t = $('#addText').value.trim(); if (!t) return;
      custom.push({ id: 'mine-' + Date.now(), text: t }); store.set('custom', custom); renderChecklist();
    };
  }

  // ---------------- Stay ----------------
  function defaultFilters() {
    return {
      gender: profile.gender === 'female' ? 'girls' : profile.gender === 'male' ? 'boys' : 'any',
      type: profile.stay === 'hostel' || profile.stay === 'pg' ? profile.stay : 'any',
      maxRent: '', maxKm: '', facilities: [], verifiedOnly: false,
      vegOnly: false, sort: 'distance'
    };
  }
  function matchingStays() { return Lg.filterStays(D.stays, { ...defaultFilters() }); }

  function stayCard(s) {
    const fm = Lg.foodMatch(s.food, profile.food);
    return `<article class="card stay">
      <div class="spread"><h3>${esc(s.name)}</h3>${s.sample ? '<span class="badge sample">Sample data</span>' : ''}</div>
      <div class="row">${verifiedBadge(s)}
        <span class="badge">${esc(s.type === 'hostel' ? 'College hostel' : 'PG')} · ${esc(FOR_LABEL[s.for] || s.for)}</span>
        ${Lg.fitsBudget(s.rent, profile.budget) ? '<span class="badge ok">Rent within budget</span>' : ''}</div>
      <div class="spread" style="margin-top:6px">${s.rent != null
        ? `<span class="price">${inr(s.rent)}<span class="muted small" style="font-weight:400"> /month</span></span>`
        : `<span><b>Rent not known yet</b>${s.priceNote ? '' : ' - ask the owner'}</span>`}
        <span class="muted">${esc(distText(s))}</span></div>
      ${s.rent == null && s.priceNote ? `<p class="small" style="margin:2px 0">${esc(s.priceNote)}</p>` : ''}
      <div class="facts"><span>${esc(FOOD_LABEL[s.food] || '')}${foodBadge(fm)}</span>
        ${s.deposit != null ? `<span>Deposit ${inr(s.deposit)}</span>` : ''}${s.notice ? `<span>Notice ${esc(s.notice)} days</span>` : ''}
        ${s.curfew ? `<span>Curfew ${esc(s.curfew)}</span>` : ''}
        ${s.facilities.length ? `<span>${s.facilities.map(f => esc(Lg.FACILITIES[f] || f)).join(' · ')}</span>` : ''}</div>
      <p class="muted small" style="margin:0 0 8px">${esc(s.address)}</p>
      <div class="row"><button class="btn main" data-open="${esc(s.id)}">Details & before you pay</button>
        ${hasLoc(s) ? `<button class="btn" data-mapto="${esc(s.id)}">On map</button>` : `<a class="btn" href="${esc(Lg.mapsLink(s, D.college.city))}" target="_blank" rel="noopener">Find on Google Maps</a>`}</div></article>`;
  }

  function foodBadge(fm) {
    const veg = profile.food === 'veg' || profile.food === 'jain';
    if (fm === 'warn' && veg) return ' <span class="badge warn">Not veg-only</span>';
    if (fm === 'ask' && veg) return ' <span class="badge warn">Ask if veg-only</span>';
    return '';
  }

  function verifiedBadge(x) {
    return (x.verified ? '<span class="badge ok">✓ Verified</span>' : '<span class="badge no">Not verified</span>') +
      (x.updated ? ` <span class="muted small">updated ${esc(Lg.formatDate(x.updated))}</span>` : '');
  }

  function renderStay() {
    if (!SF) SF = defaultFilters();
    const list = Lg.filterStays(D.stays, SF);
    const active = ['gender', 'type'].filter(k => SF[k] !== 'any').length + (SF.maxRent ? 1 : 0) + (SF.maxKm ? 1 : 0)
      + SF.facilities.length + (SF.verifiedOnly ? 1 : 0) + (SF.vegOnly ? 1 : 0);
    const sel = (id, opts, v) => `<select id="${id}">${opts.map(([k, t]) => `<option value="${k}" ${String(v) === k ? 'selected' : ''}>${t}</option>`).join('')}</select>`;

    $('#view').innerHTML = `
      <h1 style="margin-top:20px">Where to stay</h1>
      ${D.stays.some(s => s.sample) ? '<p class="notice"><b>Sample data:</b> some listings are made-up examples to show how the app works. They are not real places.</p>' : ''}
      ${D.stays.some(s => !s.sample && !s.verified) ? '<p class="notice">Real places, collected from Google Maps listings and websites. <b>Not yet checked in person</b> - rents and rules can change. Call or visit before you pay.</p>' : ''}
      <details class="card" ${profile.stay === 'unsure' ? 'open' : ''}>
        <summary><b>Hostel or PG? Compare</b></summary>
        <div class="scroll"><table>
          <thead><tr><th></th><th>College hostel</th><th>PG</th></tr></thead>
          <tbody>${D.checklist.compare.map(r => `<tr><td><b>${esc(r.label)}</b></td><td>${esc(r.hostel)}</td><td>${esc(r.pg)}</td></tr>`).join('')}</tbody>
        </table></div>
      </details>
      <details class="filters" ${active ? '' : ''}>
        <summary>Filters${active ? ` (${active} on)` : ''} · ${list.length} found</summary>
        <div class="fgrid">
          <label>For ${sel('fGender', [['any', 'Everyone'], ['girls', "Girls' (+ co-living)"], ['boys', "Boys' (+ co-living)"]], SF.gender)}</label>
          <label>Type ${sel('fType', [['any', 'Hostel + PG'], ['hostel', 'College hostel'], ['pg', 'PG']], SF.type)}</label>
          <label>Max rent (₹/month)<input type="number" id="fRent" inputmode="numeric" min="0" step="500" value="${esc(SF.maxRent)}" placeholder="Any"></label>
          <label>Max distance ${sel('fKm', [['', 'Any'], ['1', '1 km'], ['2', '2 km'], ['3', '3 km'], ['5', '5 km']], SF.maxKm)}</label>
          <label>Sort by ${sel('fSort', [['distance', 'Nearest first'], ['rent', 'Cheapest first']], SF.sort)}</label>
        </div>
        <p class="muted small" style="margin:0 0 6px">Must have:</p>
        <div class="chips" style="padding-bottom:10px">
          ${Object.entries(Lg.FACILITIES).map(([k, t]) => `<label class="chip"><input type="checkbox" data-fac="${k}" ${SF.facilities.includes(k) ? 'checked' : ''}>${t}</label>`).join('')}
          <label class="chip"><input type="checkbox" id="fVeg" ${SF.vegOnly ? 'checked' : ''}>Veg-only food</label>
          <label class="chip"><input type="checkbox" id="fVer" ${SF.verifiedOnly ? 'checked' : ''}>Verified only</label>
        </div>
        <div class="row" style="padding-bottom:12px"><button class="btn" id="fBudget">Rent within my budget (${inr(profile.budget)})</button><button class="btn link" id="fReset">Reset</button></div>
      </details>
      ${list.length ? list.map(stayCard).join('') : `<div class="card"><p><b>Nothing matches these filters.</b></p><p class="muted">Try a higher rent, a longer distance or fewer "must have" items.${SF.verifiedOnly && !D.stays.some(s => s.verified) ? ' No listing is verified yet.' : ''}${SF.maxRent && !D.stays.some(s => s.rent != null) ? ' Rents have not been collected yet, so the rent filter hides everything.' : ''}${SF.maxKm && D.stays.some(s => s.km == null) ? ' Places without a map location are hidden by the distance filter.' : ''}</p></div>`}
      <p class="muted small">Distance is in a straight line from college, so the road distance is a little longer.</p>`;

    const keep = () => { const d = document.querySelector('.filters'); return d && d.open; };
    const upd = () => { const open = keep(); renderStay(); if (open) document.querySelector('.filters').open = true; };
    $('#fGender').onchange = e => { SF.gender = e.target.value; upd(); };
    $('#fType').onchange = e => { SF.type = e.target.value; upd(); };
    $('#fRent').onchange = e => { SF.maxRent = e.target.value; upd(); };
    $('#fKm').onchange = e => { SF.maxKm = e.target.value; upd(); };
    $('#fSort').onchange = e => { SF.sort = e.target.value; upd(); };
    $('#fVeg').onchange = e => { SF.vegOnly = e.target.checked; upd(); };
    $('#fVer').onchange = e => { SF.verifiedOnly = e.target.checked; upd(); };
    $('#fBudget').onclick = () => { SF.maxRent = String(profile.budget); upd(); };
    $('#fReset').onclick = () => { SF = defaultFilters(); upd(); };
    document.querySelectorAll('[data-fac]').forEach(cb => cb.onchange = () => {
      SF.facilities = cb.checked ? [...SF.facilities, cb.dataset.fac] : SF.facilities.filter(f => f !== cb.dataset.fac); upd();
    });
    bindListButtons();
  }

  function bindListButtons() {
    document.querySelectorAll('[data-open]').forEach(b => b.onclick = () => openStay(b.dataset.open));
    document.querySelectorAll('[data-mapto]').forEach(b => b.onclick = () => { focusId = b.dataset.mapto; closeSheet(); location.hash = '#map'; });
  }

  // Directions if we know the exact spot, otherwise a Google Maps search by name + address
  function dirLink(x) {
    return hasLoc(x) && !x.onCampus ? `https://www.google.com/maps/dir/?api=1&destination=${x.lat},${x.lng}` : Lg.mapsLink(x.onCampus ? D.college : x, D.college.city);
  }

  function openStay(id) {
    const s = D.stays.find(x => x.id === id); if (!s) return;
    const ticks = payChecks[id] || {};
    const fm = Lg.foodMatch(s.food, profile.food);
    openSheet(`
      ${s.sample ? '<p class="notice"><b>Sample data</b> - this is not a real place. It shows how a real listing will look.</p>' : ''}
      <h2 id="sheetTitle" style="margin-top:0">${esc(s.name)}</h2>
      <div class="row">${verifiedBadge(s)}</div>
      <div class="scroll"><table style="margin-top:10px"><tbody>
        <tr><th>Type</th><td>${esc(s.type === 'hostel' ? 'College hostel' : 'PG')} · ${esc(FOR_LABEL[s.for] || s.for)}</td></tr>
        <tr><th>Rent</th><td>${s.rent != null ? `<b>${inr(s.rent)}</b> per month ${Lg.fitsBudget(s.rent, profile.budget) ? `<span class="badge ok">leaves ${inr(profile.budget - s.rent)} of your budget</span>` : `<span class="badge warn">more than your ${inr(profile.budget)} budget</span>`}` : `<b>Not known yet</b>`}
          ${s.priceNote ? `<br><span class="small">${esc(s.priceNote)}</span>` : ''}</td></tr>
        <tr><th>Deposit</th><td>${s.deposit != null ? inr(s.deposit) : 'Not known yet - ask'}</td></tr>
        <tr><th>Notice period</th><td>${s.notice ? esc(s.notice) + ' days' : 'Not known yet - ask'}</td></tr>
        <tr><th>Room</th><td>${esc(s.sharing || 'Not known yet - ask')}</td></tr>
        <tr><th>Food</th><td>${esc(FOOD_LABEL[s.food] || '—')}${fm === 'warn' && (profile.food === 'veg' || profile.food === 'jain') ? ' <span class="badge warn">kitchen is not veg-only</span>' : ''}</td></tr>
        <tr><th>Curfew</th><td>${esc(s.curfew || 'Not known yet - ask')}</td></tr>
        <tr><th>Distance</th><td>${s.onCampus ? 'Inside campus' : s.km != null ? s.km.toFixed(1) + ' km from college (straight line)' : 'Not known yet (location not added)'}</td></tr>
        <tr><th>Facilities</th><td>${s.facilities.map(f => esc(Lg.FACILITIES[f] || f)).join(', ') || '—'}</td></tr>
        <tr><th>Address</th><td>${esc(s.address || '—')}</td></tr>
        <tr><th>Contact</th><td>${s.contact ? esc(s.contact) : '<span class="muted">Not added yet</span>'}</td></tr>
        ${s.notes ? `<tr><th>Notes</th><td>${esc(s.notes)}</td></tr>` : ''}
        ${s.source ? `<tr><th>Source</th><td>${esc(s.source)}</td></tr>` : ''}
      </tbody></table></div>
      <div class="row" style="margin:12px 0">${hasLoc(s) ? `<button class="btn" data-mapto="${esc(s.id)}">Show on map</button>` : ''}
        <a class="btn" href="${esc(dirLink(s))}" target="_blank" rel="noopener">${hasLoc(s) && !s.onCampus ? 'Directions' : 'Find on Google Maps'}</a></div>
      <h3>Before you pay</h3>
      <ul class="ck">${D.checklist.beforeYouPay.map((t, i) => `<li class="${ticks[i] ? 'done' : ''}"><label>
        <input type="checkbox" data-pay="${i}" ${ticks[i] ? 'checked' : ''}><span class="t" style="font-weight:400">${esc(t)}</span></label></li>`).join('')}</ul>`,
      () => {
        bindListButtons();
        document.querySelectorAll('[data-pay]').forEach(cb => cb.onchange = () => {
          payChecks[id] = { ...(payChecks[id] || {}), [cb.dataset.pay]: cb.checked };
          store.set('pay', payChecks); cb.closest('li').classList.toggle('done', cb.checked);
        });
      });
  }

  // ---------------- Map ----------------
  function pinIcon(cat, sample, extra) {
    const c = CATS[cat] || { color: '#555', l: '?' };
    return L.divIcon({ className: '', iconSize: [30, 30], iconAnchor: [15, 30], popupAnchor: [0, -28],
      html: `<div class="pin ${sample ? 'sample' : ''} ${extra || ''}" style="background:${c.color}"><b>${esc(c.l)}</b></div>` });
  }

  function renderMap() {
    if (typeof L === 'undefined') { $('#view').innerHTML = '<div class="card"><h2>Map could not load</h2><p>Check your internet connection and reload.</p></div>'; return; }
    if (!mapCats) {
      mapCats = new Set(Object.keys(CATS));
      // girls/boys filter is applied to PGs & hostels on the map too
    }
    const g = defaultFilters().gender;
    const stays = Lg.filterStays(D.stays, { gender: g });
    const everything = stays.filter(s => !s.onCampus).map(s => ({ ...s, cat: s.type, kind: 'stay' }))
      .concat(D.places.map(p => ({ ...p, cat: p.category, kind: 'place' })));
    const points = everything.filter(hasLoc);
    const missing = everything.filter(p => !hasLoc(p));
    const campus = stays.filter(s => s.onCampus);

    $('#view').innerHTML = `
      <div class="map-bar"><div class="chips">
        ${Object.entries(CATS).map(([k, c]) => `<label class="chip"><input type="checkbox" data-cat="${k}" ${mapCats.has(k) ? 'checked' : ''}><span class="dot" style="background:${c.color}"></span>${c.label}</label>`).join('')}
      </div>
      <div class="row" style="margin-top:8px"><button class="btn" id="allCats">Show all</button><button class="btn" id="noCats">Hide all</button>
        <button class="btn gold" id="nearMe">Where am I?</button></div>
      <p class="muted small" style="margin:6px 0 0">${points.some(p => p.sample) ? 'Pins with a dashed border are <b>sample data</b>, not real places. ' : ''}${g !== 'any' ? `Showing ${g === 'girls' ? "girls'" : "boys'"} and co-living stays. ` : ''}${D.college.location_verified ? '' : 'College pin is not yet confirmed as the main gate. '}${missing.length ? `<a href="#notOnMap">${missing.length} places are not on the map yet</a> - see the list below the map.` : ''}</p>
      </div>
      <div class="map-wrap"><div id="map" role="application" aria-label="Map around college"></div></div>
      <section id="notOnMap"></section>`;

    const drawMissing = () => {
      const rows = missing.filter(p => mapCats.has(p.cat));
      $('#notOnMap').innerHTML = !rows.length ? '' : `<h2>Not on the map yet (${rows.length})</h2>
        <p class="muted small">We know these places but haven't added their exact location. Tap to search for them on Google Maps.</p>
        ${Object.keys(CATS).filter(k => rows.some(p => p.cat === k)).map(k => `<div class="card"><h3><span class="dot" style="background:${CATS[k].color}"></span> ${CATS[k].label}</h3>
          <ul class="ck">${rows.filter(p => p.cat === k).map(p => `<li style="padding:8px 0">
            <b>${esc(p.name)}</b> ${p.kind === 'stay' ? `<button class="btn link small" data-open="${esc(p.id)}">Details</button>` : ''}<br>
            <span class="n">${esc(p.address)}${p.hours ? ' · ' + esc(p.hours) : ''}</span><br>
            ${p.kind === 'place' && p.items.length ? `<span class="n">${esc(p.items.join(', '))}</span><br>` : ''}
            ${p.priceNote ? `<span class="n">${esc(p.priceNote)}</span><br>` : ''}
            ${verifiedBadge(p)} · <a class="small" href="${esc(Lg.mapsLink(p, D.college.city))}" target="_blank" rel="noopener">Find on Google Maps</a>
          </li>`).join('')}</ul></div>`).join('')}`;
      document.querySelectorAll('#notOnMap [data-open]').forEach(b => b.onclick = () => openStay(b.dataset.open));
    };

    if (map) { map.remove(); map = null; }
    map = L.map('map', { zoomControl: true }).setView([D.college.lat, D.college.lng], 15);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);

    const collegeMarker = L.marker([D.college.lat, D.college.lng], { icon: L.divIcon({ className: '', iconSize: [38, 38], iconAnchor: [19, 38], popupAnchor: [0, -34], html: `<div class="pin college"><b>${esc(D.college.short.slice(0, 3))}</b></div>` }) })
      .addTo(map).bindPopup(`<b>${esc(D.college.name)}</b><br>${esc(D.college.address)}<br>
        <span class="badge ${D.college.location_verified ? 'ok' : 'warn'}">${D.college.location_verified ? '✓ Location verified' : 'Approximate location'}</span>
        ${campus.length ? `<br>Inside campus: ${campus.map(s => `<a href="#stay" data-pop="${esc(s.id)}">${esc(s.name)}</a>`).join(', ')}` : ''}
        ${D.college.website ? `<br><a href="${esc(D.college.website)}" target="_blank" rel="noopener">College website</a>` : ''}
        ${D.college.maps_url ? ` · <a href="${esc(D.college.maps_url)}" target="_blank" rel="noopener">Google Maps</a>` : ''}`);

    const markers = {};
    const layer = L.layerGroup().addTo(map);
    const draw = () => {
      layer.clearLayers();
      points.filter(p => mapCats.has(p.cat)).forEach(p => {
        const m = L.marker([p.lat, p.lng], { icon: pinIcon(p.cat, p.sample), title: p.name });
        const what = p.kind === 'stay' ? `${inr(p.rent)}/month · ${esc(FOR_LABEL[p.for] || '')}` : p.items.length ? esc(p.items.join(', ')) : '';
        m.bindPopup(`${p.sample ? '<span class="badge sample">Sample data</span><br>' : ''}<b>${esc(p.name)}</b><br>
          <span class="muted">${esc(CATS[p.cat] ? CATS[p.cat].label : p.cat)}</span>${what ? '<br>' + what : ''}<br>
          ${verifiedBadge(p)}<br>
          <a href="${dirLink(p)}" target="_blank" rel="noopener">Directions</a>${p.kind === 'stay' ? ` · <a href="#stay" data-pop="${esc(p.id)}">Details</a>` : ''}`);
        m.addTo(layer); markers[p.id] = m;
      });
    };
    draw(); drawMissing();
    map.on('popupopen', e => {
      e.popup.getElement().querySelectorAll('[data-pop]').forEach(a => { a.onclick = ev => { ev.preventDefault(); openStay(a.dataset.pop); }; });
    });

    document.querySelectorAll('[data-cat]').forEach(cb => cb.onchange = () => {
      cb.checked ? mapCats.add(cb.dataset.cat) : mapCats.delete(cb.dataset.cat); draw(); drawMissing();
    });
    $('#allCats').onclick = () => { mapCats = new Set(Object.keys(CATS)); document.querySelectorAll('[data-cat]').forEach(c => c.checked = true); draw(); drawMissing(); };
    $('#noCats').onclick = () => { mapCats.clear(); document.querySelectorAll('[data-cat]').forEach(c => c.checked = false); draw(); drawMissing(); };

    let me = null;
    $('#nearMe').onclick = () => {
      if (!navigator.geolocation) return;
      $('#nearMe').textContent = 'Finding you…';
      navigator.geolocation.getCurrentPosition(pos => {
        const ll = [pos.coords.latitude, pos.coords.longitude];
        if (me) me.remove();
        me = L.marker(ll, { icon: L.divIcon({ className: '', iconSize: [18, 18], html: '<div class="me-dot"></div>' }) })
          .addTo(map).bindPopup('You are here. Your location stays on this phone.');
        map.setView(ll, 15); $('#nearMe').textContent = 'Where am I?';
      }, () => { $('#nearMe').textContent = 'Location not allowed'; }, { enableHighAccuracy: true, timeout: 10000 });
    };

    if (focusId && campus.some(s => s.id === focusId)) {
      map.setView(collegeMarker.getLatLng(), 16); collegeMarker.openPopup();
    } else if (focusId && markers[focusId]) {
      const m = markers[focusId]; map.setView(m.getLatLng(), 17); m.openPopup();
    } else if (focusId) {
      const s = D.stays.find(x => x.id === focusId);
      if (s) { mapCats.add(s.type); draw(); if (markers[focusId]) { map.setView(markers[focusId].getLatLng(), 17); markers[focusId].openPopup(); } }
    }
    else {
      // show every visible pin (plus the college) when the map opens
      const ll = points.filter(p => mapCats.has(p.cat)).map(p => [p.lat, p.lng]).concat([[D.college.lat, D.college.lng]]);
      if (ll.length > 1) map.fitBounds(ll, { padding: [30, 30], maxZoom: 16 });
    }
    focusId = null;
  }

  // ---------------- Bottom sheet ----------------
  let lastFocus = null;
  function openSheet(html, bind) {
    lastFocus = document.activeElement;
    $('#sheetBody').innerHTML = html; $('#sheet').hidden = false;
    if (bind) bind();
    $('.sheet-x').focus();
  }
  function closeSheet() { $('#sheet').hidden = true; if (lastFocus && lastFocus.focus) lastFocus.focus(); }
  $('#sheet').addEventListener('click', e => { if (e.target.closest('[data-close]')) closeSheet(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet(); });

  // ---------------- SOS ----------------
  // Official public numbers only. Never add a private person's number here.
  const SOS = [
    ['112', 'Emergency (police, fire, ambulance)', 'All of India, 24x7', 'main'],
    ['108', 'Ambulance', 'Free, 24x7'],
    ['1090', 'Women Power Line (UP Police)', 'For women, 24x7'],
    ['1800-180-5522', 'National Anti-Ragging Helpline', 'Toll-free, 24x7']
  ];
  function openSOS() {
    openSheet(`<h2 id="sheetTitle" class="sos-title"><i></i>Safety & emergency</h2>
      <p class="muted small">Tap to call. If calling doesn't start, dial the number shown.</p>
      <div class="sos-list">${SOS.map(([n, t, sub, main]) =>
        `<a class="sos-row ${main || ''}" href="tel:${n.replace(/-/g, '')}"><span><b>${esc(t)}</b><span class="small">${esc(sub)}</span></span><span class="num">${esc(n)}</span></a>`).join('')}</div>
      <p class="muted small">Ragging can also be reported at antiragging.in. College warden and helpdesk numbers will be added once we confirm them.</p>`);
  }
  $('#sosBtn').onclick = openSOS;

  // ---------------- Router ----------------
  const VIEWS = { home: renderHome, checklist: renderChecklist, stay: renderStay, map: renderMap };
  function route() {
    if (!D) return;
    const r = location.hash.slice(1) || 'home';
    if (!profile || r === 'start') { if (!profile) { draft = draft || {}; } renderOnboarding(); return; }
    const view = VIEWS[r] ? r : 'home';
    if (view !== 'map' && map) { map.remove(); map = null; }
    $('#tabs').hidden = false;
    document.querySelectorAll('#tabs a').forEach(a => a.classList.toggle('on', a.dataset.r === view));
    VIEWS[view]();
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);

  // ---------------- Load data ----------------
  async function load() {
    try {
      const get = (f, t) => fetch(f, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(f); return t ? r.text() : r.json(); });
      const [college, checklist, stays, places] = await Promise.all([
        get('data/college.json'), get('data/checklist.json'), get('data/stays.csv', 1), get('data/places.csv', 1)]);
      D = { college, checklist,
        stays: Lg.csvToObjects(stays).map(Lg.normalizeStay),
        places: Lg.csvToObjects(places).map(Lg.normalizePlace) };
      D.stays.forEach(s => {
        if (s.onCampus) { s.lat = college.lat; s.lng = college.lng; s.km = 0; }
        else s.km = Lg.distanceKm(college, s);
      });
      $('#collegeTag').textContent = `${college.short} · ${college.city}${DEMO ? ' · demo' : ''}`;
      route();
    } catch (err) {
      $('#view').innerHTML = `<div class="card"><h2>Couldn't load the data</h2>
        <p>Start the app by double-clicking <b>start.bat</b> (not by opening index.html directly).</p>
        <p class="muted small">${esc(err.message)}</p></div>`;
    }
  }
  load();
}
