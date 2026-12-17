const { it } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { calculateEnergyTarget, calculateHealth, isHealthGoal } = require(
  path.resolve(process.env.ECOFIT_HEALTH_TEST_MODULE || 'src/services/healthCalculations.ts')
);

for (const [goal, expected] of [['maintain',2400],['lose_weight',2100],['gain_weight',2700]]) {
  it('TDEE 2400: ' + goal, () => assert.equal(calculateEnergyTarget(2400,goal,'male',23),expected));
}
it('caps the deficit at 15% for lower TDEE', () => assert.equal(calculateEnergyTarget(1800,'lose_weight','male',23),1530));
it('caps the deficit at 300 kcal for higher TDEE', () => assert.equal(calculateEnergyTarget(3500,'lose_weight','male',23),3200));
it('blocks a loss target below the male review threshold', () => assert.equal(calculateEnergyTarget(1700,'lose_weight','male',23),null));
it('blocks a loss target below the female review threshold', () => assert.equal(calculateEnergyTarget(1400,'lose_weight','female',23),null));
it('accepts a loss target exactly at the review threshold', () => assert.equal(calculateEnergyTarget(1500/0.85,'lose_weight','male',23),1500));
it('blocks weight loss with BMI below 18.5', () => assert.equal(calculateEnergyTarget(2400,'lose_weight','male',18.49),null));
it('accepts BMI exactly 18.5 when other checks pass', () => assert.equal(calculateEnergyTarget(2400,'lose_weight','male',18.5),2100));
for (const tdee of [0,-1,NaN,Infinity]) {
  it('rejects invalid TDEE ' + tdee, () => assert.equal(calculateEnergyTarget(tdee,'maintain','male',23),null));
}
it('rejects an unknown goal', () => assert.equal(calculateEnergyTarget(2400,'unknown','male',23),null));
it('rejects invalid BMI', () => assert.equal(calculateEnergyTarget(2400,'lose_weight','male',NaN),null));
it('recognizes only the three stored goal identifiers', () => {
  for (const goal of ['maintain','lose_weight','gain_weight']) assert(isHealthGoal(goal));
  for (const value of [null,undefined,'','Giảm cân','other']) assert.equal(isHealthGoal(value),false);
});
it('calculateHealth applies the selected goal without changing BMR/TDEE', () => {
  const input = {sex:'male',birthDate:'2000-01-01',heightCm:175,weightKg:70,activityFactor:1.55};
  const maintain = calculateHealth({...input,goal:'maintain'});
  const lose = calculateHealth({...input,goal:'lose_weight'});
  const gain = calculateHealth({...input,goal:'gain_weight'});
  assert(maintain && lose && gain);
  assert.equal(maintain.bmrKcal,lose.bmrKcal);
  assert.equal(maintain.tdeeKcal,gain.tdeeKcal);
  assert.equal(lose.targetKcal,maintain.tdeeKcal-300);
  assert.equal(gain.targetKcal,maintain.tdeeKcal+300);
  assert.equal(calculateHealth({...input,goal:'unknown'}),null);
  assert.equal(calculateHealth(input).targetKcal,maintain.targetKcal);
});

// Check App.tsx integration without starting React Native or connecting Firebase.
it('weight goal menu opens on tap, preserves selection on dismissal and emits only changed goals',()=>{
  let anchor=null;
  const changes=[];
  const {WeightGoalSelect}=require('./load-typescript.cjs')('src/components/WeightGoalSelect.tsx',{
    react:{...require('react'),useState:()=>[anchor,next=>anchor=next],
      useRef:()=>({current:{measureInWindow:cb=>cb(190,400,169,96)}})},
    'react-native':{View:'View',Pressable:'Pressable',Modal:'Modal',Text:'Text',ScrollView:'ScrollView',
      Platform:{OS:'android'},StyleSheet:{},useWindowDimensions:()=>({width:390,height:844,fontScale:1})},
    'react-native-safe-area-context':{useSafeAreaInsets:()=>({top:32,bottom:20})},
    '../design/theme':{useTheme:()=>({colors:{}})}
  });
  function render(value){
    const nodes={};
    function visit(el){
      if(Array.isArray(el))return el.forEach(visit);
      if(!el?.props)return;
      if(el.props.testID)nodes[el.props.testID]=el.props;
      if(el.type==='Modal')nodes.modal=el.props;
      visit(el.props.children);
    }
    visit(WeightGoalSelect({value,disabled:false,onChange:g=>changes.push(g)}));
    return nodes;
  }
  for(const goal of ['maintain','gain_weight','lose_weight']){
    const card=render(goal);
    assert(!card.modal);
    card['weight-goal'].onPress();
    const menu=render(goal);
    assert(menu['weight-goal-'+goal].accessibilityState.checked);
    menu.modal.onRequestClose();
    assert(!render(goal).modal);
    card['weight-goal'].onPress();
    render(goal)['weight-goal-'+goal].onPress();
    assert(!render(goal).modal);
  }
  assert.deepEqual(changes,[]);
  render('maintain')['weight-goal'].onPress();
  render('maintain')['weight-goal-gain_weight'].onPress();
  assert.deepEqual(changes,['gain_weight']);
  assert(!render('gain_weight').modal);
});
const fs = require('node:fs');
const vm = require('node:vm');
const projectRoot = path.resolve(__dirname, '..');
const ts = require(path.join(projectRoot, 'node_modules/typescript'));
const appPath = path.join(projectRoot, 'App.tsx');
const appSource = ts.createSourceFile(appPath, fs.readFileSync(appPath, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const frontend = appSource.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === 'Frontend');
assert(frontend?.body, 'Frontend function must exist');

it('profile keeps its saved goal without opening a picker on entry', () => {
  const loadingGuard = frontend.body.statements.find(node =>
    ts.isIfStatement(node) && /!loaded|!fontsLoaded/.test(node.expression.getText(appSource))
  );
  const effect = frontend.body.statements.find(node =>
    ts.isExpressionStatement(node) && ts.isCallExpression(node.expression) &&
    node.expression.expression.getText(appSource) === 'useEffect' &&
    node.expression.arguments[0]?.getText(appSource).includes('setGoalPickerOpen(true)')
  );
  assert(loadingGuard);
  assert.equal(effect,undefined);
  assert.match(frontend.getText(appSource), /WeightGoalSelect value=\{data.fields.goal\}/);
  assert.match(frontend.getText(appSource), /onChange=\{goal=>setField\("goal",goal\)\}/);
  for (const statement of frontend.body.statements) {
    if (statement.getStart(appSource) > loadingGuard.getStart(appSource))
      assert.doesNotMatch(statement.getText(appSource), /\buse(?:Effect|State|Memo|Ref|Callback)\(/);
  }
});

it('screen 19 text renderer shows the selected goal instead of the Figma sample', () => {
  let actions;
  for (const statement of frontend.body.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    actions = statement.declarationList.declarations.find(node => node.name.getText(appSource) === 'actions') || actions;
  }
  assert(actions && ts.isObjectLiteralExpression(actions.initializer), 'actions must be an object');
  const textProperty = actions.initializer.properties.find(node => node.name?.getText(appSource) === 'text');
  assert(textProperty && ts.isPropertyAssignment(textProperty), 'actions.text must be present');
  const compiled = ts.transpileModule('module.exports = ' + textProperty.initializer.getText(appSource), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const { GOAL_LABELS } = require(path.resolve('src/services/healthCalculations.ts'));
  const sandbox = {
    module: { exports: null },
    current: 19,
    data: { fields: { goal: 'maintain', activityFactor: '1.55' }, appearance: 'dark' },
    selectedMeal: null,
    overlay: null,
    bindings: { values: {} },
    getMetrics: () => ({ targetKcal: 2400, tdeeKcal: 2400, bmi: 23 }),
    isHealthGoal,
    GOAL_LABELS,
  };
  vm.runInNewContext(compiled, sandbox, { timeout: 1000, filename: 'goal-label-under-test.cjs' });
  const actual = sandbox.module.exports({ id: '151:3448' }, 'Giảm mỡ · Hoạt động vừa');
  assert.equal(actual, 'Duy trì cân nặng · Hoạt động vừa');
});
