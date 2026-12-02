# Auger-cast (ACIP) piles — DFI manual items added to the calculator

Source: DFI *Augered Cast-in-Place Piles Manual*. It is a model specification with commentary and gives **no capacity equations**. The tool computes capacity with FHWA GEC-10 (clay α, Nc; sand β = K·tanφ limited per API, ⅓·Nq end bearing) and checks it against the IBC 2024 §1810 limits. The DFI items below set inputs, ratios or printed notes. Nothing beyond what the manual says has been added.

| DFI § | Consideration | How the tool uses it |
|---|---|---|
| 1.2 | Contractor and supervisor need 3 years of experience with the method | Printed note |
| 1.3 | Typical sizes and loads: 12" up to 50 t, 14" up to 75 t, 16" up to 100 t, 18" up to 125 t; 20–24" increasingly common; L/D > 50 is common, > 90 has been done but needs experienced designers | Typical-capacity note per diameter; L/D printed (the IBC 30D limit is a separate, adjustable ratio) |
| 1.3 | Grout volume is the most important installation control | Theoretical and minimum grout volume per pile |
| 1.5 | Submittals: equipment, grout mix (a mix ≥ 4,000 psi must be demonstrated before production), numbered pile layout, load-test frame, installation records within 3 days | Printed note; mix note triggered by f'c ≥ 4,000 |
| 2.1.2 / 2.1.6 / 2.1.8 | Fly ash per ASTM C618; rebar per A615 Gr 60; high-strength bars per A722; detailing per ACI 315 | Reinforcing options: dowel, center bar #6–#11, A722 bar, 4/5/6/8-bar cages |
| 2.1.7 | Grout f'c is set by the designer. Mix ≥ 1 min. Hold ≤ 2.5 h below 70 °F, ≤ 2 h up to 100 °F; no grout above 100 °F. Six 2" cubes per day (ASTM C109/C942). Flow cone 10–25 s | f'c input; printed QA note |
| 2.1.8 | Cage cover 3" clear; single bars set with centralizers or through the hollow stem; place steel right after grouting | Cover input (default 3"); used in the flexure check |
| 2.2.1 | Auger diameter may be up to 3% under the specified size (6% area). Grout outlet below the teeth. Augers over 40 ft need a middle guide. Leads marked every foot | Capacity and grout stress use D_eff = D(1 − tol); installation option "acip" has the same tolerance |
| 2.2.2 | Positive-displacement pump ≥ 350 psi with a calibrated stroke counter | Printed note |
| 3.1 | Location ±3", plumb 2%, batter 4%, cutoff ±3" | Mislocation input (default 3") applied to the cap or the pile |
| 3.2 | No drilling within 3–4D of a pile placed within the last 4/12/24 h, or before initial set | Spacing, k·D and wait-hours inputs → printed sequencing note |
| 3.4 | Load test per ASTM D1143 to failure or 3× design. The test pile's reinforcing must carry the test load. Uplift test per D3689, lateral per D3966. Test piles are not production piles | `testPile` ratio = 3P / structural capacity |
| 3.5 | Refusal < 1 ft/min. Lift 6–12" and re-drill at the start. Keep ≥ 5 ft grout head. Total grout ≥ 115%, and ≥ 115% in every 5-ft increment, or re-drill 10 ft. Re-drill ≥ 5 ft after any interruption | Grout factor input (1.15); per-5-ft minimum volume printed |
| 3.7 | Use a sleeve ≥ 18" where the cutoff is near or above grade | Sleeve length/cost added when stick-up > 0 |

Optimizer: searches all diameters × lengths × reinforcing options and picks the one with the lowest cost (or volume) that passes every check:
- compression and uplift (FS)
- grout and steel stress (IBC 1810.3.2.6)
- uplift by analysis, FS 3 (2 for wind or seismic) (IBC 1810.3.3.1.5)
- D ≥ 12" and L ≤ 30D (IBC 1810.3.5.2.2)
- Broms lateral load
- ACI 318 flexure with mislocation and lateral moment
- swell-zone uplift grip
- test-pile reinforcing

Piles are round only.
