// Headless-browser check + screenshots for the ACIP optimizer PR -> docs/screens/3x_*.png
// Run: PPT=/path/to/node_modules/puppeteer-core node tests/screens_acip.js   (exit code 1 on any failed check)
const puppeteer = require(process.env.PPT || 'puppeteer-core');
const out = __dirname + '/../docs/screens/';
const fails = []; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails.push(m); };
// 2026-07-011-like case: floating 12-ft ACIP in stiff swelling clay, plus a 12-ft uplift case that must fail
const base = { acipP: 9.16, acipPD: 1.63, acipH: 0.39, acipStick: 1.83, acipLayers: '0,30,clay,1500,120\n30,60,clay,2000,120', acipDw: 10,
  acipLatIgn: 3, acipLmin: 8, acipLmax: 12, acipLstep: 0.5, acipSpacing: 8.2, acipN: 18 };
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const pg = await b.newPage(); await pg.setViewport({ width: 1100, height: 900 });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('file://' + __dirname + '/../index.html');
  // 1) selecting ACIP forces round concrete and disables square
  const st = await pg.evaluate(() => { const m = document.getElementById('instMethod'); m.value = 'acip'; toggleInstOptions(); calculate();
    const sh = document.getElementById('shape');
    return { shape: sh.value, sqDisabled: Array.from(sh.options).find(o => o.value === 'square').disabled, type: document.getElementById('pileType').value,
             tolShown: getComputedStyle(document.querySelector('.instAcip')).display !== 'none' }; });
  ok(st.shape === 'round' && st.sqDisabled, 'ACIP forces round shape, square disabled');
  ok(st.type === 'concrete', 'ACIP forces concrete');
  ok(st.tolShown, 'auger diameter tolerance input shown');
  // 2) optimizer: uplift case within 12 ft must fail; floating case must pass
  const set = v => pg.evaluate(v => { document.getElementById('acipPanel').open = true;
    for (const [k, val] of Object.entries(v)) { const el = document.getElementById(k); if (!el) throw new Error('missing ' + k); el.value = val; } }, v);
  await set(Object.assign({}, base, { acipZex: 10, acipZswell: 10, acipFup: 1000 }));
  const r1 = await pg.evaluate(() => { const r = runACIP(); return { best: !!r.best, txt: document.getElementById('acipOut').innerText }; });
  ok(!r1.best && /no length/i.test(r1.txt), '12-ft ACIP with 10-ft swell grip reports no passing pile');
  await set(Object.assign({}, base, { acipZex: 3, acipZswell: 0, acipFup: 0 }));
  const r2 = await pg.evaluate(() => { const r = runACIP(); const svg = document.querySelector('#acipOut svg');
    const mk = svg && svg.querySelector('marker path');
    return { best: r.best && { D: r.best.D, L: r.best.L, rf: r.best.rf.label }, txt: document.getElementById('acipOut').innerText,
      marker: mk && mk.getAttribute('d'), fill: mk && (mk.getAttribute('fill') || getComputedStyle(mk).fill) }; });
  console.log('   floating optimum:', JSON.stringify(r2.best));
  ok(!!r2.best && r2.best.D >= 12, 'floating ACIP optimum found, D >= 12"');
  ok(/DFI/.test(r2.txt) && /115%/.test(r2.txt), 'DFI manual notes (115% grout) shown');
  ok(r2.marker && /z\s*$/i.test(r2.marker.trim()) && r2.fill && r2.fill !== 'none', 'diagram arrowheads closed and filled');
  await (await pg.$('#acipPanel')).screenshot({ path: out + '30_acip_optimizer_floating_12in.png' });
  // 3) printed calc sheet carries the ACIP method and references
  await pg.emulateMediaType('print');
  const cs = await pg.evaluate(() => document.getElementById('calcSheet').innerText);
  ok(/Augered cast-in-place/i.test(cs), 'calc sheet has the ACIP section');
  ok(/DFI/.test(cs) && /GEC.?10/.test(cs) && /1810\.3/.test(cs), 'calc sheet cites DFI, GEC-10, IBC 1810.3');
  await pg.screenshot({ path: out + '31_acip_calc_sheet_print_view.png', fullPage: true });
  await pg.emulateMediaType('screen');
  // 4) existing driven-pile workflow still runs after switching back
  const back = await pg.evaluate(() => { const m = document.getElementById('instMethod'); m.value = 'driven'; toggleInstOptions();
    const sh = document.getElementById('shape'); calculate();
    return { sq: !Array.from(sh.options).find(o => o.value === 'square').disabled, badge: !!document.querySelector('#embedResults .badge') }; });
  ok(back.sq && back.badge, 'switching back re-enables square and the main calc still renders');
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close();
  console.log(fails.length ? `${fails.length} FAILED` : 'ALL PASS'); process.exit(fails.length ? 1 : 0);
})();
