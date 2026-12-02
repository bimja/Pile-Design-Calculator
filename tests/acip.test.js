// ACIP (auger-cast) optimizer tests: node tests/acip.test.js  (exit code 1 on any failure)
const assert = require('assert'), fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const js = html.match(/<script>([\s\S]*?)<\/script>/)[1].replace(/window\.onload[\s\S]*?};/, '');
const lib = new Function('document', js + '; return { acipOptimize, acipCheck, acipReinfOptions, acipMn, acipParseLayers, acipNotes, renderACIP, acipSVG, pileDesign, renderCalcSheet, setLast: v => { lastACIP = v; } };')({ getElementById: () => null });
const { fishFace } = require('./fishface_lib');
let pass = 0, fail = 0;
function t(name, fn) { try { fn(); pass++; console.log('ok   ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n     ', e.message); } }
const base = () => ({ P: 40, PDmin: 20, T: 0, H: 0, eH: 0, M0: 0, windUplift: false, stick: 0, layers: lib.acipParseLayers('0,40,sand,30,110'), dw: 5,
  zEx: 0, zSwell: 0, fUp: 0, latIgnore: 0, alphaMode: 'gec10', alphaFix: 0.55, excl1D: true, Ksand: 0.5, NqF: 1 / 3, FSs: 2, FSb: 3, FSup: 3, kD: 0.6, FSlat: 2.5,
  fc: 4000, tol: 0.03, cover: 3, gc: 140, misloc: 3, mislocTo: 'cap', diams: [12, 14, 16, 18, 20, 24], Lmin: 10, Lmax: 60, Lstep: 1, spacing: 0, adjK: 4, adjHrs: 12,
  LDmax: 30, objective: 'cost', cGrout: 250, cDrill: 1.5, cSteel: 1.5, cSetup: 150, cSleeve: 60, nPiles: 1, cMob: 10000, groutFactor: 1.15 });

t('layer parser: clay/sand lines, sorted, bad lines skipped', () => {
  const L = lib.acipParseLayers('10,20,sand,32,115\n0,10,clay,1500,120\njunk\n5,4,clay,1,1');
  assert.strictEqual(L.length, 2); assert.strictEqual(L[0].type, 'clay'); assert.strictEqual(L[0].su, 1500); assert.strictEqual(L[1].phi, 32);
});
t('compression-only sand pile: optimum passes every check, no full-length steel, grout >= 115%', () => {
  const r = lib.acipOptimize(base()); const b = r.best; assert.ok(b && b.ok);
  Object.values(b.ratios).forEach(x => assert.ok(x <= 1 + 1e-9));
  assert.strictEqual(b.rf.kind, 'none'); assert.ok(Math.abs(b.VminCy / b.Vcy - 1.15) < 1e-9);
});
t('clay capacity hand check: 16" x 30 ft, su 1.5 ksf, alpha 0.55, Nc 9, D_eff = 0.97D, bottom 1D excluded', () => {
  const o = Object.assign(base(), { layers: lib.acipParseLayers('0,60,clay,1500,120') });
  const rf = lib.acipReinfOptions(o, 16)[0], c = lib.acipCheck(o, 16, 30, rf);
  const D = 16 * 0.97 / 12, Qs = 0.55 * 1.5 * Math.PI * D * (30 - D), Qb = 9 * 1.5 * Math.PI * D * D / 4;
  assert.ok(Math.abs(c.Qs - Qs) / Qs < 0.01, `${c.Qs} vs ${Qs}`); assert.ok(Math.abs(c.Qb - Qb) / Qb < 1e-6, `${c.Qb} vs ${Qb}`);
  assert.ok(Math.abs(c.Qa - (Qs / 2 + Qb / 3)) < 0.1);
});
t('uplift needs full-length steel; IBC FS 3 (analysis) vs FS 2 for wind uplift', () => {
  const o = Object.assign(base(), { P: 20, PDmin: 2, T: 15, layers: lib.acipParseLayers('0,60,clay,1500,120') });
  const b = lib.acipOptimize(o).best; assert.ok(b.rf.kind !== 'none'); assert.strictEqual(b.FSup, 3); assert.ok(b.Tcap >= b.Treq);
  const bw = lib.acipOptimize(Object.assign({}, o, { windUplift: true })).best; assert.strictEqual(bw.FSup, 2); assert.ok(bw.L <= b.L);
});
t('expansive clay: swell grip over Za adds uplift demand and no uplift credit above Za', () => {
  const o = Object.assign(base(), { P: 10, PDmin: 2, layers: lib.acipParseLayers('0,60,clay,1500,120'), zEx: 10, zSwell: 10, fUp: 1000 });
  const b = lib.acipOptimize(o).best; assert.ok(b.U > 0 && b.Dup === b.U); assert.ok(b.L > 10 + 2); assert.ok(b.Rup >= b.Dup);
});
t('lateral load + moment needs a cage (strain-compatibility phiMn) and passes Broms', () => {
  const o = Object.assign(base(), { H: 3, eH: 3, layers: lib.acipParseLayers('0,60,clay,1000,115') });
  const b = lib.acipOptimize(o).best; assert.strictEqual(b.rf.kind, 'cage'); assert.ok(b.ratios.lateral <= 1 && b.ratios.flexure <= 1);
  const m4 = lib.acipMn(18, 4000, 4, 4.8, 0.44, 60), m8 = lib.acipMn(18, 4000, 8, 4.8, 0.44, 60);
  assert.ok(m8.Mn > m4.Mn && m4.Mn > 0 && m4.phi >= 0.65 && m4.phi <= 0.9);
  // hand bound: 4-#6 on an 18" pile, Mn between 0.5*As*fy*r and As*fy*(2r) per DFI 3" cover ring
  assert.ok(m4.Mn * 12 > 0.5 * 4 * 0.44 * 60 * 4.8 && m4.Mn * 12 < 4 * 0.44 * 60 * 9.6);
});
t('IBC 1810.3.5.2.2: D < 12" rejected; L/D > 30 flagged', () => {
  const o = Object.assign(base(), { diams: [10, 12, 18], P: 20, layers: lib.acipParseLayers('0,80,clay,600,110'), Lmax: 80 });
  const r = lib.acipOptimize(o); assert.ok(/12"/.test(r.perD[0].why));
  assert.ok(r.best && r.best.LD <= 30);
  const r60 = lib.acipOptimize(Object.assign({}, o, { LDmax: 60 })); assert.ok(r60.best.LD > 30 && r60.notes.some(n => /L\/D/.test(n)));
});
t('DFI notes: sleeve >= 18" when cut-off above grade, 3D-4D sequencing, 3x test load, f\'c >= 4000 mix demo', () => {
  const o = Object.assign(base(), { stick: 1.6, spacing: 3 }); const r = lib.acipOptimize(o), s = r.notes.join(' ');
  assert.ok(/18"/.test(s) && /§3\.7/.test(s)); assert.ok(/§3\.2/.test(s) && /sequence/.test(s)); assert.ok(/3 × design/.test(s)); assert.ok(/demonstrates the mix/.test(s));
  assert.ok(r.best.sleeve >= 1.5);
});
t('objective volume picks the smallest grout volume', () => {
  const o = Object.assign(base(), { objective: 'volume' }); const r = lib.acipOptimize(o);
  const vols = r.perD.filter(p => p.best).map(p => p.best.VminCy); assert.ok(Math.abs(r.best.VminCy - Math.min(...vols)) < 1e-9);
});
t('diagram uses closed filled arrowheads', () => {
  const r = lib.acipOptimize(Object.assign(base(), { H: 1, eH: 2, stick: 1 })); const svg = lib.acipSVG(r.best, r.o);
  assert.ok(/<marker[^>]*>.*<path d="M0,0 L10,5 L0,10 z" fill="#000"\/>/.test(svg)); assert.ok(/marker-end="url\(#acipArr\)"/.test(svg));
});
t('installation "acip": round grout column, D_eff = 0.97 d, label on calc sheet; ACIP section + DFI reference printed', () => {
  const inp = Object.assign({}, fishFace, { pileType: 'concrete', shape: 'round', d: 16, instMethod: 'acip', instTol: 3 });
  const res = lib.pileDesign(inp); assert.ok(/ACIP/.test(res.inst.label)); assert.ok(Math.abs(res.inst.holeD - 15.52) < 1e-9); assert.strictEqual(res.inst.warn.length, 0);
  const wr = lib.pileDesign(Object.assign({}, inp, { shape: 'square' })); assert.ok(wr.inst.warn.some(w => /round/.test(w)));
  lib.setLast(lib.acipOptimize(base()));
  const sheet = lib.renderCalcSheet(inp, res, null);
  assert.ok(/Installation method<\/td><td[^>]*><strong>Augered cast-in-place \(ACIP\)/.test(sheet));
  assert.ok(/Auger-Cast \(ACIP\) Pile Optimizer — method/.test(sheet)); assert.ok(/Deep Foundations Institute, Augered Cast-in-Place Piles Manual/.test(sheet));
  lib.setLast(null);
});
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
