const {test}=require('node:test'),assert=require('node:assert/strict');
const {evaluate}=require('./evaluate-ai05.cjs'),{inspect}=require('./analyze-planner-feasibility.cjs');
let cached;const report=()=>cached??(cached=evaluate());
test('AI-05 keeps benchmark, ready scenarios and separate fixture suite denominators explicit',()=>{
 const r=report();assert.equal(r.statusesPassed,17);assert.equal(r.totalScenarios,17);assert.equal(r.metrics.top.cases,11);
 assert.equal(r.benchmarkSubset.cases,7);assert.equal(r.deterministicFixtureSuite.softMetrics.evaluableCases,6);
 assert.ok(Math.abs(r.metrics.top.meanEnergyError-.10784117600191881)<1e-10);
 assert.ok(Math.abs(r.benchmarkSubset.meanEnergyError-.07681223364002873)<1e-10);
 assert.equal(r.checkedPlanViolations.length,0);assert.equal(r.deterministicFixtureSuite.hardGates.tamperRejectionRate,1);
});
test('AI-05 baseline comparison preserves constraints and does not disguise large errors as accuracy',()=>{
 const r=report();assert.ok(r.metrics.top.meanEnergyError<r.metrics.cheapest.meanEnergyError);
 assert.ok(r.metrics.top.meanMacroError<r.metrics.seededRandom.meanMacroError);
 const edge=r.rows.find(r=>r.id==='SC-05');assert.ok(edge.top.energy>.47);assert.ok(edge.top.warnings.length>0);
 assert.ok(r.deterministicFixtureSuite.softMetrics.meanTopRelativeEnergyError>.2);
});
test('exhaustive feasibility proves 50k buy-only cannot hide a higher-calorie legal plan in this catalog',()=>{
 const result=inspect({budget:50000,target:1800,buyOnly:true,unrestricted:true,today:'2026-12-17'});
 assert.equal(result.eligible,50);assert.equal(result.feasiblePortionCombinations,5);
 assert.equal(result.selected.kcal,944.29);assert.equal(result.maxKcal.kcal,result.selected.kcal);
 assert.equal(result.closestKcal.kcal,result.selected.kcal);assert.equal(result.minimumCostWithin20Percent.total,76000);
 assert.equal(result.minimumCostWithin5Percent.total,94000);
});
test('AI evaluation CLI writes a complete report and exits successfully',()=>{
 const {spawnSync}=require('node:child_process'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ecofit-ai05-cli-')),out=path.join(dir,'evaluation.json');
 try{const result=spawnSync(process.execPath,['scripts/evaluate-ai05.cjs',out],{encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);const data=JSON.parse(fs.readFileSync(out,'utf8'));
  assert.equal(data.metrics.top.cases,11);assert.ok(data.meanTopMacroRelativeErrors.proteinGrams>0);
 }finally{if(fs.existsSync(out))fs.unlinkSync(out);fs.rmdirSync(dir);}
});
