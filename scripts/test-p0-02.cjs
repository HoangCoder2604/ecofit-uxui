const { it } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { calculateMacroTargets, calculateBmi, calculateHealth } = require(
  path.resolve(process.env.ECOFIT_HEALTH_TEST_MODULE || 'src/services/healthCalculations.ts')
);
const near = (actual,expected) => assert(Math.abs(actual-expected)<1e-8,`${actual} != ${expected}`);

it('2000 kcal gives 125 g protein, 250 g carbs and 500/9 g fat', () => {
  const m=calculateMacroTargets(2000);
  assert(m);
  near(m.proteinGrams,125);
  near(m.carbsGrams,250);
  near(m.fatGrams,500/9);
});
it('2400 kcal replaces the static Figma macro values', () => {
  const m=calculateMacroTargets(2400);
  assert(m);
  near(m.proteinGrams,150);
  near(m.carbsGrams,300);
  near(m.fatGrams,600/9);
});
for(const kcal of [1200,1530,1700,2000,2100,2400,2700,3500]) {
  it(`unrounded macro energy equals target ${kcal}`, () => {
    const m=calculateMacroTargets(kcal);
    assert(m);
    near(4*m.proteinGrams+4*m.carbsGrams+9*m.fatGrams,kcal);
  });
}
for(const kcal of [0,-1,NaN,Infinity,-Infinity]) {
  it('rejects invalid target '+kcal, () => assert.equal(calculateMacroTargets(kcal),null));
}
it('retains fractional grams until display', () => {
  const m=calculateMacroTargets(2001);
  near(m.proteinGrams,125.0625);
  near(m.carbsGrams,250.125);
  assert.notEqual(m.fatGrams,Math.round(m.fatGrams));
});
it('BMI uses the same cm/kg formula without early rounding', () => near(calculateBmi(175,70),70/(1.75**2)));
for(const [height,weight]of[[79.9,70],[250.1,70],[175,19.9],[175,350.1],[NaN,70],[175,Infinity]]) {
  it(`rejects BMI input ${height}/${weight}`, () => assert.equal(calculateBmi(height,weight),null));
}
for(const goal of ['maintain','lose_weight','gain_weight']) {
  it(`calculateHealth exposes macros for ${goal}`, () => {
    const result=calculateHealth({sex:'male',birthDate:'2000-01-01',heightCm:175,weightKg:70,activityFactor:1.55,goal});
    assert(result?.macroTargets);
    const m=result.macroTargets;
    near(4*m.proteinGrams+4*m.carbsGrams+9*m.fatGrams,result.targetKcal);
    near(m.proteinGrams,result.targetKcal*0.25/4);
    near(m.carbsGrams,result.targetKcal*0.5/4);
    near(m.fatGrams,result.targetKcal*0.25/9);
  });
}
it('invalid profile returns null instead of zero macro targets', () => assert.equal(calculateHealth({sex:'male',birthDate:'2000-01-01',heightCm:0,weightKg:70}),null));
