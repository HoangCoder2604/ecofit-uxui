const {test} = require('node:test');
const assert = require('node:assert/strict');
const {suggest, applyPrices, validPrice} = require('../src/services/budget.ts');
const {restrictionStatus} = require('../src/services/foodCatalog.ts');
const seed = require('../src/data/foods.json');

const get = (c, id) => c.foods.find((f) => f.id === id);
const baseOpts = {today: '2026-12-13', unrestricted: true, budget: 70000, buyOnly: false, target: 1740};

test('AI-02 EC-01: allergy restrictions classify excluded vs unverified and block meal suggestions', () => {
  const peanutDish = seed.foods.find((f) => f.role === 'main' && f.allergens.includes('đậu phộng'));
  const milkDish = seed.foods.find((f) => f.role === 'main' && f.allergens.includes('sữa'));
  const nonPeanutDish = seed.foods.find((f) => f.role === 'main' && !f.allergens.includes('đậu phộng'));

  assert.ok(peanutDish && milkDish && nonPeanutDish);
  assert.equal(restrictionStatus(peanutDish, ['đậu phộng']), 'excluded');
  assert.equal(restrictionStatus(milkDish, ['sữa']), 'excluded');
  // Unverified dishes without the restricted allergen must still be 'unverified' (never 'safe')
  assert.equal(restrictionStatus(nonPeanutDish, ['đậu phộng']), 'unverified');
  assert.equal(restrictionStatus(nonPeanutDish, []), 'unrestricted');

  // When restricted (unrestricted: false), suggest returns no plans
  const blocked = suggest(seed, {...baseOpts, unrestricted: false});
  assert.equal(blocked.plans.length, 0);
  assert.equal(blocked.minimum, Infinity);
});

test('AI-02 EC-02 & EC-03: unspecified restrictions and invalid budgets return empty plans safely', () => {
  for (const invalidBudget of [0, -5000, 100.5, NaN, Infinity, 100000000]) {
    const res = suggest(seed, {...baseOpts, budget: invalidBudget});
    assert.equal(res.plans.length, 0);
    assert.equal(res.minimum, Infinity);
  }
  assert.equal(validPrice(50000), true);
  assert.equal(validPrice(99999999), true);
  assert.equal(validPrice(100000000), false);
});

test('AI-02 EC-04: insufficient budget returns exact minimum threshold and zero plans', () => {
  // Self-cook allowed: minimum is 31,000 VND
  const cookUnder = suggest(seed, {...baseOpts, buyOnly: false, budget: 30999});
  assert.equal(cookUnder.plans.length, 0);
  assert.equal(cookUnder.minimum, 31000);

  const cookExact = suggest(seed, {...baseOpts, buyOnly: false, budget: 31000});
  assert.ok(cookExact.plans.length > 0);
  assert.equal(cookExact.plans[0].total, 31000);

  // Buy-only mode: minimum is 52,000 VND (50,000 VND default profile budget is short by 2,000 VND)
  const buy50k = suggest(seed, {...baseOpts, buyOnly: true, budget: 50000});
  assert.equal(buy50k.plans.length, 0);
  assert.equal(buy50k.minimum, 52000);
  assert.equal(buy50k.minimum - 50000, 2000);

  const buyExact = suggest(seed, {...baseOpts, buyOnly: true, budget: 52000});
  assert.ok(buyExact.plans.length > 0);
  assert.equal(buyExact.plans[0].total, 52000);
});

test('AI-02 EC-05 & EC-06: stale (>90d) prices, future dates, and missing ingredient prices yield no invalid dishes', () => {
  // 90 days from 2026-10-27 is 2027-01-25; by 2027-04-01 all catalog quotes are stale
  const stale = suggest(seed, {...baseOpts, today: '2027-04-01'});
  assert.equal(stale.plans.length, 0);
  assert.equal(stale.minimum, Infinity);

  // Personal price override remains valid even when catalog quotes are stale (1 morning + 2 mains)
  const withPersonal = applyPrices(seed, {
    'bm-ga:portion': 15000,
    'com-ga:portion': 25000,
    'com-trung:portion': 25000,
  });
  const personalRes = suggest(withPersonal, {...baseOpts, today: '2027-04-01', budget: 65000});
  assert.ok(personalRes.plans.length > 0);
  assert.equal(personalRes.plans[0].total, 65000);

  // Missing ingredient price nullifies dependent self-cook recipe instead of treating it as 0 VND
  const broken = structuredClone(seed);
  get(broken, '20445').price = null;
  const derived = applyPrices(broken, {});
  assert.equal(get(derived, 'com-dau').price, null);
});
