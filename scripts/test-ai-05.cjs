const {test} = require('node:test');
const assert = require('node:assert/strict');
const load = require('./load-typescript.cjs');

const seed = require('../src/data/foods.json');
const {suggest, rankPlan, SCORE_WEIGHTS} = load('src/services/budget.ts');
const {recommendPlans} = load('src/services/mealPlanner.ts');
const {validatePlan} = load('src/services/planValidation.ts');
const {restrictionStatus} = load('src/services/foodCatalog.ts');
const {calculateHealth, calculateBmi} = load('src/services/healthCalculations.ts');

const TODAY = '2026-12-15';

// 1. 17 tình huống thực tế (SC-01 -> SC-17)
const SCENARIOS = [
  {id: 'SC-01', name: 'Sinh viên tiết kiệm (tự nấu, 35k, 1700 kcal)', budget: 35000, target: 1700, buyOnly: false, unrestricted: true, expectStatus: 'ready'},
  {id: 'SC-02', name: 'Sinh viên mức tối thiểu tự nấu (34k, 1600 kcal)', budget: 34000, target: 1600, buyOnly: false, unrestricted: true, expectStatus: 'ready'},
  {id: 'SC-03', name: 'Sinh viên dưới ngưỡng tự nấu (33.999đ)', budget: 33999, target: 1600, buyOnly: false, unrestricted: true, expectStatus: 'insufficient-budget', expectMin: 34000},
  {id: 'SC-04', name: 'Chỉ mua ngoài dưới ngưỡng (49.999đ -> thiếu 1đ)', budget: 49999, target: 1800, buyOnly: true, unrestricted: true, expectStatus: 'insufficient-budget', expectMin: 50000},
  {id: 'SC-05', name: 'Chỉ mua ngoài mức tối thiểu (50k, 1800 kcal)', budget: 50000, target: 1800, buyOnly: true, unrestricted: true, expectStatus: 'ready'},
  {id: 'SC-06', name: 'Giảm cân nữ văn phòng (tự nấu, 55k, 1400 kcal)', budget: 55000, target: 1400, buyOnly: false, unrestricted: true, expectStatus: 'ready'},
  {id: 'SC-07', name: 'Giảm cân chỉ mua ngoài (65k, 1450 kcal)', budget: 65000, target: 1450, buyOnly: true, unrestricted: true, expectStatus: 'ready'},
  {id: 'SC-08', name: 'Duy trì cân nặng chuẩn (tự nấu, 60k, 1850 kcal)', budget: 60000, target: 1850, buyOnly: false, unrestricted: true, expectStatus: 'ready'},
  {id: 'SC-09', name: 'Duy trì cân nặng mua ngoài (75k, 1900 kcal)', budget: 75000, target: 1900, buyOnly: true, unrestricted: true, expectStatus: 'ready'},
  {id: 'SC-10', name: 'Tăng cân/tập gym (tự nấu, 85k, 2300 kcal, thêm phần)', budget: 85000, target: 2300, buyOnly: false, unrestricted: true, expectStatus: 'ready'},
  {id: 'SC-11', name: 'Tăng cân mua ngoài (110k, 2400 kcal, thêm phần)', budget: 110000, target: 2400, buyOnly: true, unrestricted: true, expectStatus: 'ready'},
  {id: 'SC-12', name: 'Ngân sách thoải mái (150k, 2000 kcal) -> tối đa 20 phương án', budget: 150000, target: 2000, buyOnly: false, unrestricted: true, expectStatus: 'ready'},
  {id: 'SC-13', name: 'Chưa xác nhận target kcal (target = 0, 60k) -> missing-target trên UI', budget: 60000, target: 0, buyOnly: false, unrestricted: true, expectStatus: 'missing-target'},
  {id: 'SC-14', name: 'Dị ứng đậu phộng (fail-safe chặn gợi ý)', budget: 80000, target: 1800, buyOnly: false, unrestricted: false, avoid: ['đậu phộng'], expectStatus: 'restrictions-unverified', expectMin: Infinity},
  {id: 'SC-15', name: 'Dị ứng sữa (fail-safe chặn gợi ý)', budget: 80000, target: 1800, buyOnly: false, unrestricted: false, avoid: ['sữa'], expectStatus: 'restrictions-unverified', expectMin: Infinity},
  {id: 'SC-16', name: 'Chưa xác nhận hạn chế ăn uống (unspecified)', budget: 70000, target: 1750, buyOnly: false, unrestricted: false, expectStatus: 'restrictions-unverified', expectMin: Infinity},
  {id: 'SC-17', name: 'Ngân sách biên tối đa hợp lệ (99.999.999đ)', budget: 99999999, target: 2000, buyOnly: false, unrestricted: true, expectStatus: 'ready'},
];

// 2. 12 ca sửa sai & phục hồi (FIX-01 -> FIX-12)
const CORRECTION_CASES = [
  {
    id: 'FIX-01',
    name: 'Mở rộng chế độ từ Chỉ mua ngoài (49.999đ) sang Tự nấu -> ghép thành công',
    run: () => {
      const r1 = recommendPlans(seed, {today: TODAY, budget: 49999, target: 1750, buyOnly: true, unrestricted: true});
      assert.equal(r1.status, 'insufficient-budget');
      assert.equal(r1.plans.length, 0);
      const r2 = recommendPlans(seed, {today: TODAY, budget: 49999, target: 1750, buyOnly: false, unrestricted: true});
      assert.equal(r2.status, 'ready');
      assert.ok(r2.plans.length > 0 && r2.plans[0].total <= 49999);
    },
  },
  {
    id: 'FIX-02',
    name: 'Tăng ngân sách mua ngoài từ 49.999đ lên 50.000đ -> ghép thành công',
    run: () => {
      const r1 = recommendPlans(seed, {today: TODAY, budget: 49999, target: 1750, buyOnly: true, unrestricted: true});
      assert.equal(r1.minimum, 50000);
      const r2 = recommendPlans(seed, {today: TODAY, budget: r1.minimum, target: 1750, buyOnly: true, unrestricted: true});
      assert.equal(r2.status, 'ready');
      assert.ok(r2.plans.length > 0 && r2.plans[0].total === 50000);
    },
  },
  {
    id: 'FIX-03',
    name: 'Hoàn tất xác nhận không dị ứng từ trạng thái unspecified -> mở khóa gợi ý',
    run: () => {
      const r1 = recommendPlans(seed, {today: TODAY, budget: 60000, target: 1800, buyOnly: false, unrestricted: false});
      assert.equal(r1.status, 'restrictions-unverified');
      const r2 = recommendPlans(seed, {today: TODAY, budget: 60000, target: 1800, buyOnly: false, unrestricted: true});
      assert.equal(r2.status, 'ready');
      assert.ok(r2.plans.length > 0);
    },
  },
  {
    id: 'FIX-04',
    name: 'Từ chối ngân sách âm / 0 / NaN / vượt trần -> phục hồi khi nhập lại hợp lệ',
    run: () => {
      for (const bad of [-5000, 0, NaN, 100000000]) {
        const res = recommendPlans(seed, {today: TODAY, budget: bad, target: 1800, buyOnly: false, unrestricted: true});
        assert.equal(res.status, 'invalid-input');
        assert.equal(res.plans.length, 0);
      }
      const ok = recommendPlans(seed, {today: TODAY, budget: 60000, target: 1800, buyOnly: false, unrestricted: true});
      assert.equal(ok.status, 'ready');
    },
  },
  {
    id: 'FIX-05',
    name: 'Từ chối ngày dữ liệu sai định dạng / không tồn tại -> phục hồi với ngày hợp lệ',
    run: () => {
      for (const badDay of ['2026-02-30', '15/12/2026', '']) {
        const res = recommendPlans(seed, {today: badDay, budget: 60000, target: 1800, buyOnly: false, unrestricted: true});
        assert.equal(res.status, 'invalid-input');
      }
      const ok = recommendPlans(seed, {today: TODAY, budget: 60000, target: 1800, buyOnly: false, unrestricted: true});
      assert.equal(ok.status, 'ready');
    },
  },
  {
    id: 'FIX-06',
    name: 'Loại bỏ giá quá hạn (>90 ngày) & ngày giá ở tương lai khỏi phương án',
    run: () => {
      const stale = structuredClone(seed);
      stale.foods[0].price.observed = '2020-01-01';
      stale.foods[0].price.checked = '2020-01-01';
      const future = structuredClone(seed);
      future.foods[0].price.observed = '2099-01-01';
      future.foods[0].price.checked = '2099-01-01';
      const excludedId = seed.foods[0].id;
      for (const cat of [stale, future]) {
        const res = recommendPlans(cat, {today: TODAY, budget: 120000, target: 2000, buyOnly: false, unrestricted: true});
        assert.ok(res.plans.every(p => p.meals.every(m => m.food.id !== excludedId)));
      }
    },
  },
  {
    id: 'FIX-07',
    name: 'Chặn toàn bộ danh mục khi updatedAt > today (dữ liệu tương lai)',
    run: () => {
      const futureCat = {...seed, updatedAt: '2099-01-01'};
      const res = recommendPlans(futureCat, {today: TODAY, budget: 100000, target: 1800, buyOnly: false, unrestricted: true});
      assert.equal(res.status, 'invalid-catalog');
      assert.equal(res.plans.length, 0);
    },
  },
  {
    id: 'FIX-08',
    name: 'Tự động nâng khẩu phần 2x cho bữa trưa/tối khi mục tiêu 2400 kcal',
    run: () => {
      const res = recommendPlans(seed, {today: TODAY, budget: 120000, target: 2400, buyOnly: false, unrestricted: true});
      assert.equal(res.status, 'ready');
      assert.ok(res.plans.some(p => p.meals.some(m => m.count === 2)));
      assert.ok(res.plans.every(p => p.meals[0].count === 1));
    },
  },
  {
    id: 'FIX-09',
    name: 'Phạt điểm đa dạng (variety = 1) khi trưa và tối trùng nguyên liệu chính >= 40g',
    run: () => {
      const opts = {today: TODAY, budget: 120000, target: 2000, buyOnly: false, unrestricted: true};
      const res = recommendPlans(seed, opts);
      assert.equal(res.status, 'ready');
      const [bf, m1, m2] = res.plans[0].meals;
      // Tạo món trùng nguyên liệu chính >= 40g với m1 để kiểm tra trực tiếp components.variety và score
      const duplicateMain = {
        ...m1.food,
        id: m1.food.id + '-variant',
        name: m1.food.name + ' (biến thể)',
      };
      const sameIngredientRank = rankPlan([bf, m1, {food: duplicateMain, count: 1, cost: duplicateMain.price.vnd}], opts);
      assert.equal(sameIngredientRank.components.variety, 1);

      const distinctParts = m1.food.parts.map((p, idx) => ({...p, id: 'distinct-part-' + idx}));
      const distinctMain = {...duplicateMain, id: 'distinct-group-dish', parts: distinctParts};
      const distinctRank = rankPlan([bf, m1, {food: distinctMain, count: 1, cost: distinctMain.price.vnd}], opts);
      assert.equal(distinctRank.components.variety, 0);
      assert.ok(sameIngredientRank.score > distinctRank.score);
    },
  },
  {
    id: 'FIX-10',
    name: 'Bảo vệ an toàn BMI < 18.5 & sàn calo tối thiểu khi chọn mục tiêu Giảm cân',
    run: () => {
      const underweightLoss = calculateHealth({
        sex: 'female', birthDate: '2004-05-15', heightCm: 165, weightKg: 48, activityFactor: 1.375, goal: 'lose_weight',
      });
      assert.equal(underweightLoss, null);
      const underweightMaintain = calculateHealth({
        sex: 'female', birthDate: '2004-05-15', heightCm: 165, weightKg: 48, activityFactor: 1.375, goal: 'maintain',
      });
      assert.ok(underweightMaintain && underweightMaintain.targetKcal === underweightMaintain.tdeeKcal);

      const lowTdeeFemaleLoss = calculateHealth({
        sex: 'female', birthDate: '2001-05-15', heightCm: 150, weightKg: 45, activityFactor: 1.2, goal: 'lose_weight',
      });
      assert.equal(lowTdeeFemaleLoss, null);
      const lowTdeeFemaleMaintain = calculateHealth({
        sex: 'female', birthDate: '2001-05-15', heightCm: 150, weightKg: 45, activityFactor: 1.2, goal: 'maintain',
      });
      assert.ok(lowTdeeFemaleMaintain && lowTdeeFemaleMaintain.targetKcal === lowTdeeFemaleMaintain.tdeeKcal);
    },
  },
  {
    id: 'FIX-11',
    name: 'Xác thực công thức BMI và làm tròn nhất quán theo chuẩn chỉ số sức khỏe',
    run: () => {
      const bmi = calculateBmi(169, 84);
      assert.ok(Math.abs(bmi - 29.41) < 0.01);
      assert.equal(calculateBmi(0, 70), null);
      assert.equal(calculateBmi(170, -5), null);
    },
  },
  {
    id: 'FIX-12',
    name: 'Kiểm tra trạng thái hạn chế thực phẩm (restrictionStatus) với nhãn UTF-8 đậu phộng & sữa',
    run: () => {
      const peanutFood = seed.foods.find(f => f.allergens.includes('đậu phộng'));
      const milkFood = seed.foods.find(f => f.allergens.includes('sữa'));
      assert.ok(peanutFood, 'Catalog phải có món chứa nhãn dị ứng đậu phộng');
      assert.ok(milkFood, 'Catalog phải có món chứa nhãn dị ứng sữa');
      assert.equal(restrictionStatus(peanutFood, ['đậu phộng']), 'excluded');
      assert.equal(restrictionStatus(milkFood, ['sữa']), 'excluded');
      const safeFood = seed.foods.find(f => f.allergens.length === 0);
      assert.equal(restrictionStatus(safeFood, ['đậu phộng']), 'unverified');
      assert.equal(restrictionStatus(safeFood, []), 'unrestricted');
    },
  },
];

test('AI-05 Functional Suite: 17 scenarios, 12 correction cases & UI contract compliance', () => {
  let budgetViolations = 0;
  const deviations = [];

  for (const sc of SCENARIOS) {
    const opts = {
      today: TODAY,
      budget: sc.budget,
      target: sc.target,
      buyOnly: sc.buyOnly,
      unrestricted: sc.unrestricted,
      avoid: sc.avoid,
    };
    const res = recommendPlans(seed, opts);
    assert.equal(res.status, sc.expectStatus, `${sc.id} expected status ${sc.expectStatus}, got ${res.status}`);

    if (sc.expectStatus === 'ready') {
      assert.ok(res.plans.length > 0 && res.plans.length <= 20, `${sc.id} invalid plan count`);
      for (const p of res.plans) {
        assert.equal(p.meals.length, 3, `${sc.id} must have 3 meals`);
        assert.equal(new Set(p.meals.map(m => m.food.id)).size, 3, `${sc.id} meals must be distinct`);
        assert.ok(validatePlan(seed, p, opts).ok, `${sc.id} plan must pass validatePlan`);
        if (p.total > sc.budget) budgetViolations++;
      }
      if (sc.target > 0) {
        const best = res.plans[0];
        deviations.push(Math.abs(best.kcal - sc.target) / sc.target);
      }
    } else {
      assert.equal(res.plans.length, 0, `${sc.id} expected 0 plans`);
      if (sc.expectMin !== undefined) {
        assert.equal(res.minimum, sc.expectMin, `${sc.id} minimum mismatch`);
      }
    }
  }

  // SC-13: Xác nhận engine suggest() vẫn xử lý target=0 trong khi recommendPlans() chặn với missing-target
  const rawSc13 = suggest(seed, {today: TODAY, budget: 60000, target: 0, buyOnly: false, unrestricted: true});
  assert.ok(rawSc13.plans.length > 0);

  for (const fix of CORRECTION_CASES) {
    fix.run();
  }

  const avgDeviationPct = (deviations.reduce((a, b) => a + b, 0) / deviations.length) * 100;
  assert.equal(budgetViolations, 0, 'Budget compliance must be 100%');
  assert.ok(avgDeviationPct <= 20, `Avg calorie deviation ${avgDeviationPct.toFixed(2)}% exceeds 20%`);
  assert.ok(Math.abs(Object.values(SCORE_WEIGHTS.balanced).reduce((a, b) => a + b, 0) - 1) < 1e-9);
});