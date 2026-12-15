const { it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const ts = require(path.join(root, 'node_modules/typescript'));
const health = require(path.join(root, 'src/services/healthCalculations.ts'));
const file = path.join(root, 'App.tsx');
const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const frontend = source.statements.find(n => ts.isFunctionDeclaration(n) && n.name?.text === 'Frontend');
assert(frontend?.body);
const declarations = frontend.body.statements.filter(ts.isVariableStatement).flatMap(n => [...n.declarationList.declarations]);
const actions = declarations.find(n => n.name.getText(source) === 'actions');
const text = actions.initializer.properties.find(n => n.name?.getText(source) === 'text').initializer;
const helperNames = ['formatGrams', 'measurement', 'withUnit'];
const helpers = helperNames.map(name => {
  const node = source.statements.find(n => ts.isFunctionDeclaration(n) && n.name?.text === name);
  assert(node, 'Missing display helper ' + name);
  return node.getText(source);
}).join('\n');
const compiled = ts.transpileModule(helpers + '\nmodule.exports = ' + text.getText(source), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function render(screen, nodeId, options = {}) {
  const targetKcal = options.targetKcal ?? 2400;
  const metrics = options.missing ? null : {
    age:26,sexLabel:'Nam',heightCm:175,weightKg:70,bmi:22.9,
    bmrKcal:1600,tdeeKcal:2400,targetKcal,goal:'maintain',
    macroTargets:health.calculateMacroTargets(targetKcal),
  };
  const macros = metrics?.macroTargets;
  const context = {
    module:{exports:null},current:screen,
    data:{fields:options.fields ?? {height:'175',weight:'70',goal:'maintain',activityFactor:'1.55'},appearance:'dark'},
    getMetrics:() => metrics,
    calculateBmi:health.calculateBmi,isHealthGoal:health.isHealthGoal,GOAL_LABELS:health.GOAL_LABELS,
    energyTarget:metrics?.targetKcal ?? 0,
    macroTargetP:macros?.proteinGrams ?? 0,macroTargetC:macros?.carbsGrams ?? 0,macroTargetF:macros?.fatGrams ?? 0,
    totals:options.totals ?? {calories:1480,proteinGrams:105,carbsGrams:175,fatGrams:40,count:3},
    readOnly:options.readOnly ?? false,journalLoaded:options.loaded ?? true,journalReadError:options.readError ?? '',selectedMeal:null,overlay:null,
    bindings:{values:{}},displayName:'Test',authUser:null,
  };
  vm.runInNewContext(compiled,context,{timeout:1000,filename:'macro-screen-under-test.cjs'});
  return context.module.exports({id:nodeId},'FIGMA_SAMPLE');
}

for (const [nodeId,expected] of [
  ['I493:8425;143:3249','150 g'],['I501:8442;143:3249','300 g'],['I501:8445;143:3249','66,7 g'],
]) it('setup renders live macro '+nodeId, () => assert.equal(render(18,nodeId),expected));

for (const [nodeId,expected] of [
  ['207:3959','105 / 150 g'],['207:3964','175 / 300 g'],['207:3969','40 / 66,7 g'],
]) it('daily macro screen uses the same target '+nodeId, () => assert.equal(render(34,nodeId),expected));

for (const nodeId of ['I493:8416;143:3249','I493:8419;143:3249','I493:8422;143:3249','I493:8425;143:3249','I501:8442;143:3249','I501:8445;143:3249']) {
  it('missing profile never falls back to a Figma value '+nodeId, () => assert.equal(render(18,nodeId,{missing:true}),'Chưa thể tính'));
}
it('shows loading instead of zero consumed grams', () => assert.equal(render(34,'207:3959',{loaded:false}),'Đang tải...'));
it('keeps the target visible while the journal loads', () => assert.equal(render(34,'I207:3953;143:3249',{loaded:false}),'2.400 kcal'));
it('subtracts raw grams before formatting remaining protein', () => assert.equal(render(34,'207:3960',{
  targetKcal:2001,totals:{calories:0,proteinGrams:124.96,carbsGrams:0,fatGrams:0,count:1},
}),'4 kcal / g · còn khoảng 0,1 g'));
it('does not show negative remaining grams when over target', () => assert.equal(render(34,'207:3960',{
  totals:{calories:0,proteinGrams:200,carbsGrams:0,fatGrams:0,count:1},
}),'4 kcal / g · còn khoảng 0 g'));
it('BMI can render valid measurements without a nutrition goal', () => assert.equal(render(62,'244:5057',{
  missing:true,fields:{height:'175',weight:'70'},
}),'22,9'));
it('BMI does not invent height or weight when missing', () => assert.equal(render(62,'244:5057',{
  missing:true,fields:{},
}),'Chưa đủ số đo'));
it('BMI rejects invalid measurements in the display', () => assert.equal(render(62,'244:5057',{
  missing:true,fields:{height:'0',weight:'70'},
}),'Chưa đủ số đo'));
it('energy explanation renders live target', () => assert.equal(render(63,'207:4640'),'2.400 kcal'));
it('energy explanation renders live BMR', () => assert.equal(render(63,'207:4644'),'BMR ước tính: 1.600 kcal/ngày.'));
it('energy explanation does not claim a target when missing', () => assert.equal(render(63,'207:4640',{missing:true}),'Chưa thể tính'));

for(const [screen,id] of [[1,'244:4493'],[2,'I244:4658;121:2603'],[21,'I152:3484;143:3249'],[34,'207:3959'],[35,'I157:3532;143:3249'],[36,'192:3390']])
  it('journal failure never displays zero or endless loading on screen '+screen,()=>assert.equal(render(screen,id,{loaded:false,readError:'denied'}),'Chưa tải được'));

it('offline home distinguishes missing journal data from zero',()=>assert.equal(render(1,'244:4493',{loaded:false,readOnly:true}),'Ngoại tuyến'));
