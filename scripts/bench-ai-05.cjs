const {performance}=require('node:perf_hooks');
const fs=require('node:fs'),os=require('node:os'),crypto=require('node:crypto');
const load=require('./load-typescript.cjs'),seed=require('../src/data/foods.json');
const fixture=require('../docs/fixtures/ai05-scenarios.json');
const {recommendPlans}=load('src/services/mealPlanner.ts');
const cases=fixture.cases.filter(c=>fixture.benchmarkIds.includes(c.id)),runs=3;
const options=c=>({...c,today:fixture.referenceDate});
recommendPlans(seed,options(cases[0]));
const samples=[];
for(let run=1;run<=runs;run++)for(const c of cases){
 const start=performance.now(),result=recommendPlans(seed,options(c)),ms=performance.now()-start;
 if(!result.plans[0])throw Error('Benchmark has no valid plan: '+c.id);
 samples.push({run,id:c.id,ms,kcal:result.plans[0].kcal,energyError:result.plans[0].components.energy});
}
const times=samples.map(s=>s.ms),sorted=[...times].sort((a,b)=>a-b);
const mean=v=>v.reduce((s,x)=>s+x,0)/v.length;
const report={schemaVersion:1,measuredAt:new Date().toISOString(),referenceDate:fixture.referenceDate,
 catalogVersion:seed.version,catalogHash:crypto.createHash('sha256').update(JSON.stringify(seed)).digest('hex'),
 node:process.version,platform:process.platform,arch:process.arch,cpu:os.cpus()[0]?.model,
 runs,caseIds:cases.map(c=>c.id),sampleCount:samples.length,warmupCalls:1,
 meanMs:mean(times),maxMs:Math.max(...times),p95Ms:sorted[Math.ceil(.95*sorted.length)-1],
 meanEnergyError:mean(samples.map(s=>s.energyError)),samples,
 limitations:['Small local benchmark; not device latency or an SLA.','Run without concurrent tests/exports for the report; record environment and raw samples.','Latency is descriptive, not a functional pass/fail gate; do not reuse historical times without their environment.']};
fs.writeFileSync('docs/reports/ai05-benchmark.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
