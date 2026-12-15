const {test} = require('node:test');
const assert = require('node:assert/strict');
const {performance} = require('node:perf_hooks');
const {suggest, applyPrices, validPrice, priceKey, sourceLabel} = require('../src/services/budget.ts');
const {restrictionStatus} = require('../src/services/foodCatalog.ts');
const {calculateBmi, calculateHealth} = require('../src/services/healthCalculations.ts');
const seed = require('../src/data/foods.json');

const TODAY = '2026-12-15';
const getFood = (c, id) => c.foods.find((f) => f.id === id);

// 1. 17 tÃ¬nh huá»‘ng thá»±c táº¿ (SC-01 -> SC-17)
const SCENARIOS = [
  {id: 'SC-01', name: 'Sinh viÃªn tiáº¿t kiá»‡m (tá»± náº¥u, 35k, 1700 kcal)', budget: 35000, target: 1700, buyOnly: false, unrestricted: true, expectPlans: true},
  {id: 'SC-02', name: 'Sinh viÃªn má»©c tá»‘i thiá»ƒu tá»± náº¥u (31k, 1600 kcal)', budget: 31000, target: 1600, buyOnly: false, unrestricted: true, expectPlans: true},
  {id: 'SC-03', name: 'Sinh viÃªn dÆ°á»›i ngÆ°á»¡ng tá»± náº¥u (30.999Ä‘)', budget: 30999, target: 1600, buyOnly: false, unrestricted: true, expectPlans: false, expectMin: 31000},
  {id: 'SC-04', name: 'Chá»‰ mua ngoÃ i má»©c máº·c Ä‘á»‹nh (50k) -> thiáº¿u 2k', budget: 50000, target: 1800, buyOnly: true, unrestricted: true, expectPlans: false, expectMin: 52000},
  {id: 'SC-05', name: 'Chá»‰ mua ngoÃ i má»©c tá»‘i thiá»ƒu (52k, 1800 kcal)', budget: 52000, target: 1800, buyOnly: true, unrestricted: true, expectPlans: true},
  {id: 'SC-06', name: 'Giáº£m cÃ¢n ná»¯ vÄƒn phÃ²ng (tá»± náº¥u, 55k, 1400 kcal)', budget: 55000, target: 1400, buyOnly: false, unrestricted: true, expectPlans: true},
  {id: 'SC-07', name: 'Giáº£m cÃ¢n chá»‰ mua ngoÃ i (65k, 1450 kcal)', budget: 65000, target: 1450, buyOnly: true, unrestricted: true, expectPlans: true},
  {id: 'SC-08', name: 'Duy trÃ¬ cÃ¢n náº·ng chuáº©n (tá»± náº¥u, 60k, 1850 kcal)', budget: 60000, target: 1850, buyOnly: false, unrestricted: true, expectPlans: true},
  {id: 'SC-09', name: 'Duy trÃ¬ cÃ¢n náº·ng mua ngoÃ i (75k, 1900 kcal)', budget: 75000, target: 1900, buyOnly: true, unrestricted: true, expectPlans: true},
  {id: 'SC-10', name: 'TÄƒng cÃ¢n/táº­p gym (tá»± náº¥u, 85k, 2300 kcal, thÃªm pháº§n)', budget: 85000, target: 2300, buyOnly: false, unrestricted: true, expectPlans: true},
  {id: 'SC-11', name: 'TÄƒng cÃ¢n mua ngoÃ i (110k, 2400 kcal, thÃªm pháº§n)', budget: 110000, target: 2400, buyOnly: true, unrestricted: true, expectPlans: true},
  {id: 'SC-12', name: 'NgÃ¢n sÃ¡ch thoáº£i mÃ¡i (150k, 2000 kcal) -> tá»‘i Ä‘a 20 phÆ°Æ¡ng Ã¡n', budget: 150000, target: 2000, buyOnly: false, unrestricted: true, expectPlans: true},
  {id: 'SC-13', name: 'ChÆ°a xÃ¡c nháº­n target kcal (target = 0, 60k)', budget: 60000, target: 0, buyOnly: false, unrestricted: true, expectPlans: true},
  {id: 'SC-14', name: 'Dá»‹ á»©ng Ä‘áº­u phá»™ng (fail-safe cháº·n gá»£i Ã½)', budget: 80000, target: 1800, buyOnly: false, unrestricted: false, expectPlans: false, expectMin: Infinity},
  {id: 'SC-15', name: 'Dá»‹ á»©ng sá»¯a (fail-safe cháº·n gá»£i Ã½)', budget: 80000, target: 1800, buyOnly: false, unrestricted: false, expectPlans: false, expectMin: Infinity},
  {id: 'SC-16', name: 'ChÆ°a xÃ¡c nháº­n háº¡n cháº¿ Äƒn uá»‘ng (unspecified)', budget: 70000, target: 1750, buyOnly: false, unrestricted: false, expectPlans: false, expectMin: Infinity},
  {id: 'SC-17', name: 'NgÃ¢n sÃ¡ch biÃªn tá»‘i Ä‘a há»£p lá»‡ (99.999.999Ä‘)', budget: 99999999, target: 2000, buyOnly: false, unrestricted: true, expectPlans: true},
];

// 2. 12 ca sá»­a sai & phá»¥c há»“i (FIX-01 -> FIX-12)
const CORRECTION_CASES = [
  {
    id: 'FIX-01',
    name: 'Má»Ÿ rá»™ng cháº¿ Ä‘á»™ tá»« Chá»‰ mua ngoÃ i (50k) sang Tá»± náº¥u -> ghÃ©p thÃ nh cÃ´ng',
    run: () => {
      const r1 = suggest(seed, {today: TODAY, budget: 50000, target: 1750, buyOnly: true, unrestricted: true});
      assert.equal(r1.plans.length, 0);
      const r2 = suggest(seed, {today: TODAY, budget: 50000, target: 1750, buyOnly: false, unrestricted: true});
      assert.ok(r2.plans.length > 0 && r2.plans[0].total <= 50000);
    },
  },
  {
    id: 'FIX-02',
    name: 'TÄƒng ngÃ¢n sÃ¡ch mua ngoÃ i tá»« 50k lÃªn 52k (+2k thiáº¿u) -> ghÃ©p thÃ nh cÃ´ng',
    run: () => {
      const r1 = suggest(seed, {today: TODAY, budget: 50000, target: 1750, buyOnly: true, unrestricted: true});
      const r2 = suggest(seed, {today: TODAY, budget: r1.minimum, target: 1750, buyOnly: true, unrestricted: true});
      assert.ok(r2.plans.length > 0 && r2.plans[0].total === 52000);
    },
  },
  {
    id: 'FIX-03',
    name: 'NgÆ°á»i dÃ¹ng xÃ¡c nháº­n "KhÃ´ng dá»‹ á»©ng" tá»« tráº¡ng thÃ¡i unspecified -> má»Ÿ khÃ³a thá»±c Ä‘Æ¡n',
    run: () => {
      const r1 = suggest(seed, {today: TODAY, budget: 60000, target: 1750, buyOnly: false, unrestricted: false});
      assert.equal(r1.plans.length, 0);
      const r2 = suggest(seed, {today: TODAY, budget: 60000, target: 1750, buyOnly: false, unrestricted: true});
      assert.ok(r2.plans.length > 0);
    },
  },
  {
    id: 'FIX-04',
    name: 'Sá»­a ngÃ¢n sÃ¡ch Ã¢m/0/tháº­p phÃ¢n vá» má»©c há»£p lá»‡ -> khÃ´i phá»¥c gá»£i Ã½',
    run: () => {
      for (const bad of [-10000, 0, 45000.5, NaN]) {
        assert.equal(suggest(seed, {today: TODAY, budget: bad, target: 1700, buyOnly: false, unrestricted: true}).plans.length, 0);
      }
      const fixed = suggest(seed, {today: TODAY, budget: 45000, target: 1700, buyOnly: false, unrestricted: true});
      assert.ok(fixed.plans.length > 0);
    },
  },
  {
    id: 'FIX-05',
    name: 'Cáº­p nháº­t giÃ¡ cÃ¡ nhÃ¢n cho mÃ³n háº¿t háº¡n >90 ngÃ y -> tá»± Ä‘á»™ng má»Ÿ khÃ³a láº¡i mÃ³n',
    run: () => {
      const futureDay = '2027-04-01';
      assert.equal(suggest(seed, {today: futureDay, budget: 65000, target: 1700, buyOnly: false, unrestricted: true}).plans.length, 0);
      const patched = applyPrices(seed, {'bm-ga:portion': 15000, 'com-ga:portion': 25000, 'com-trung:portion': 25000});
      const res = suggest(patched, {today: futureDay, budget: 65000, target: 1700, buyOnly: false, unrestricted: true});
      assert.ok(res.plans.length > 0 && res.plans[0].total === 65000);
    },
  },
  {
    id: 'FIX-06',
    name: 'Sá»­a giÃ¡ nguyÃªn liá»‡u cá»‘t lÃµi -> tá»± Ä‘á»™ng tÃ­nh láº¡i vÃ  lÃ m trÃ²n 500Ä‘ cho mÃ³n tá»± náº¥u',
    run: () => {
      const baseDish = getFood(seed, 'com-dau');
      assert.ok(baseDish && baseDish.price);
      const rice = getFood(seed, '20445');
      const patched = applyPrices(seed, {[priceKey(rice)]: (rice.price?.vnd ?? 20000) + 5000});
      const updatedDish = getFood(patched, 'com-dau');
      assert.ok(updatedDish.price && updatedDish.price.vnd >= baseDish.price.vnd);
      assert.equal(updatedDish.price.vnd % 500, 0);
    },
  },
  {
    id: 'FIX-07',
    name: 'Bá» qua giÃ¡ cÃ¡ nhÃ¢n khÃ´ng há»£p lá»‡ (<=0 hoáº·c >99.999.999Ä‘), giá»¯ nguyÃªn giÃ¡ gá»‘c',
    run: () => {
      const orig = getFood(seed, 'com-ga');
      const patched = applyPrices(seed, {[priceKey(orig)]: -5000});
      const after = getFood(patched, 'com-ga');
      assert.equal(after.price.vnd, orig.price.vnd);
      assert.notEqual(sourceLabel(after), 'GiÃ¡ cá»§a báº¡n');
    },
  },
  {
    id: 'FIX-08',
    name: 'KhÃ´i phá»¥c nguyÃªn liá»‡u bá»‹ thiáº¿u giÃ¡ -> mÃ³n tá»± náº¥u trá»Ÿ láº¡i danh sÃ¡ch eligible',
    run: () => {
      const broken = structuredClone(seed);
      getFood(broken, '20445').price = null;
      assert.equal(getFood(applyPrices(broken, {}), 'com-dau').price, null);
      const restored = applyPrices(seed, {});
      assert.ok(validPrice(getFood(restored, 'com-dau').price?.vnd));
    },
  },
  {
    id: 'FIX-09',
    name: 'Pháº¡t trÃ¹ng mÃ³n/nguyÃªn liá»‡u chÃ­nh >=40g giá»¯a trÆ°a vÃ  tá»‘i (+0.06 score)',
    run: () => {
      const res = suggest(seed, {today: TODAY, budget: 90000, target: 1900, buyOnly: false, unrestricted: true});
      assert.ok(res.plans.length >= 2);
      const top = res.plans[0];
      assert.notEqual(top.meals[1].food.id, top.meals[2].food.id);
    },
  },
  {
    id: 'FIX-10',
    name: 'Tá»± Ä‘á»™ng thÃªm 1 pháº§n Äƒn cho bá»¯a trÆ°a/tá»‘i khi target kcal cao (2300 kcal)',
    run: () => {
      const res = suggest(seed, {today: TODAY, budget: 100000, target: 2300, buyOnly: false, unrestricted: true});
      assert.ok(res.plans.length > 0);
      assert.ok(res.plans[0].meals.some((m) => m.count === 2));
    },
  },
  {
    id: 'FIX-11',
    name: 'Đổi mục tiêu từ Giảm cân sang Duy trì -> cập nhật target kcal chuẩn từ BMR/TDEE',
    run: () => {
      const lose = calculateHealth({sex: 'male', birthDate: '2005-04-26', heightCm: 172, weightKg: 68, activityFactor: 1.55, goal: 'lose_weight'});
      const maintain = calculateHealth({sex: 'male', birthDate: '2005-04-26', heightCm: 172, weightKg: 68, activityFactor: 1.55, goal: 'maintain'});
      assert.ok(lose && maintain);
      assert.equal(lose.bmrKcal, maintain.bmrKcal);
      assert.equal(lose.tdeeKcal, maintain.tdeeKcal);
      assert.ok(maintain.targetKcal > lose.targetKcal);
      const res = suggest(seed, {today: TODAY, budget: 80000, target: maintain.targetKcal, buyOnly: false, unrestricted: true});
      assert.ok(res.plans.length > 0);
    },
  },
  {
    id: 'FIX-12',
    name: 'Kiá»ƒm tra nhÃ£n dá»‹ á»©ng chÃ©o: khÃ´ng bao giá» gÃ¡n nhÃ£n safe khi chÆ°a xÃ¡c minh',
    run: () => {
      const sample = seed.foods.find((f) => f.role === 'main' && !f.allergens.includes('Ä‘áº­u phá»™ng'));
      assert.ok(sample);
      assert.equal(restrictionStatus(sample, ['Ä‘áº­u phá»™ng']), 'unverified');
      assert.notEqual(restrictionStatus(sample, ['Ä‘áº­u phá»™ng']), 'safe');
    },
  },
];

test('AI-05 Evaluation: 17 scenarios, 12 correction cases, KPI thresholds & latency report', () => {
  const latencies = [];
  let scenarioPass = 0;
  let budgetComplianceCount = 0;
  let planScenarioCount = 0;
  const calorieErrors = [];

  for (const sc of SCENARIOS) {
    const t0 = performance.now();
    const res = suggest(seed, {
      today: TODAY,
      budget: sc.budget,
      target: sc.target,
      buyOnly: sc.buyOnly,
      unrestricted: sc.unrestricted,
    });
    const dt = performance.now() - t0;
    latencies.push(dt);

    if (sc.expectPlans) {
      assert.ok(res.plans.length > 0, `${sc.id} expected plans`);
      assert.ok(res.plans.length <= 20, `${sc.id} max 20 plans`);
      planScenarioCount++;
      const top = res.plans[0];
      assert.ok(top.total <= sc.budget, `${sc.id} exceeded budget`);
      assert.equal(top.meals.length, 3, `${sc.id} must have 3 meals`);
      budgetComplianceCount++;
      if (sc.target > 0) {
        calorieErrors.push(Math.abs(top.kcal - sc.target) / sc.target);
      }
    } else {
      assert.equal(res.plans.length, 0, `${sc.id} expected 0 plans`);
      if (sc.expectMin !== undefined) {
        assert.equal(res.minimum, sc.expectMin, `${sc.id} minimum mismatch`);
      }
    }
    scenarioPass++;
  }

  let correctionPass = 0;
  for (const fx of CORRECTION_CASES) {
    fx.run();
    correctionPass++;
  }

  const avgLatencyMs = latencies.reduce((a, b) => a + b, 0) / latencies.length;
  const maxLatencyMs = Math.max(...latencies);
  const budgetCompliancePct = (budgetComplianceCount / planScenarioCount) * 100;
  const avgCalorieDeviationPct = (calorieErrors.reduce((a, b) => a + b, 0) / calorieErrors.length) * 100;
  const bmiCheck = calculateBmi(170, 65);

  // KPI Threshold assertions
  assert.equal(scenarioPass, 17);
  assert.equal(correctionPass, 12);
  assert.equal(budgetCompliancePct, 100);
  assert.ok(avgCalorieDeviationPct <= 20, `Calorie deviation too high: ${avgCalorieDeviationPct.toFixed(2)}%`);
  assert.ok(maxLatencyMs < 150, `Max latency exceeded 150ms: ${maxLatencyMs.toFixed(2)}ms`);
  assert.ok(typeof bmiCheck === 'number' && bmiCheck > 22 && bmiCheck < 23);

  console.log('\n=== AI-05 EVALUATION SUMMARY ===');
  console.log(`Scenarios Passed      : ${scenarioPass}/17 (100%)`);
  console.log(`Corrections Passed    : ${correctionPass}/12 (100%)`);
  console.log(`Budget Compliance     : ${budgetCompliancePct.toFixed(1)}% (Threshold: 100%)`);
  console.log(`Avg Calorie Deviation : ${avgCalorieDeviationPct.toFixed(2)}% (Threshold: <= 20.0%)`);
  console.log(`Avg / Max Latency     : ${avgLatencyMs.toFixed(2)} ms / ${maxLatencyMs.toFixed(2)} ms (Threshold: < 150 ms)`);
});




