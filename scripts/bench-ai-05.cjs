const {performance} = require('node:perf_hooks');
const load = require('./load-typescript.cjs');
const seed = require('../src/data/foods.json');
const {recommendPlans} = load('src/services/mealPlanner.ts');

const TODAY = '2026-12-15';
const CASES = [
  {id: 'SC-02', budget: 34000, target: 1600, buyOnly: false},
  {id: 'SC-05', budget: 50000, target: 1800, buyOnly: true},
  {id: 'SC-06', budget: 55000, target: 1400, buyOnly: false},
  {id: 'SC-08', budget: 60000, target: 1850, buyOnly: false},
  {id: 'SC-10', budget: 85000, target: 2300, buyOnly: false},
  {id: 'SC-12', budget: 150000, target: 2000, buyOnly: false},
  {id: 'SC-17', budget: 99999999, target: 2000, buyOnly: false},
];

// Warm-up JIT
recommendPlans(seed, {today: TODAY, budget: 60000, target: 1800, buyOnly: false, unrestricted: true});

const latencies = [];
const deviations = [];
for (const c of CASES) {
  const t0 = performance.now();
  const res = recommendPlans(seed, {today: TODAY, budget: c.budget, target: c.target, buyOnly: c.buyOnly, unrestricted: true});
  const dt = performance.now() - t0;
  latencies.push(dt);
  const dev = Math.abs(res.plans[0].kcal - c.target) / c.target * 100;
  deviations.push(dev);
  console.log(`${c.id.padEnd(6)} | budget=${String(c.budget).padEnd(9)} | plans=${String(res.plans.length).padEnd(2)} | dev=${dev.toFixed(2)}% | latency=${dt.toFixed(2)} ms`);
}

const avgLat = latencies.reduce((a, b) => a + b, 0) / latencies.length;
const maxLat = Math.max(...latencies);
const avgDev = deviations.reduce((a, b) => a + b, 0) / deviations.length;
console.log('---');
console.log(`Avg Calorie Deviation : ${avgDev.toFixed(2)}%`);
console.log(`Avg / Max Latency     : ${avgLat.toFixed(2)} ms / ${maxLat.toFixed(2)} ms (Node ${process.version}, ${process.platform}/${process.arch})`);