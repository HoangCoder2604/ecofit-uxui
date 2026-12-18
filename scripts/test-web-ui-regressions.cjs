const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),ts=require('typescript'),vm=require('node:vm');
const load=require('./load-typescript.cjs');
const screens=require('../src/design/screens.json'),overlays=require('../src/design/overlays.json');
const navigation=require('../src/design/navigation.json');
const scope=load('src/design/mvpScope.ts',{'./screens.json':screens,'./navigation.json':navigation});
const health=load('src/services/healthCalculations.ts'),dates=load('src/services/vietnamDate.ts');
const sceneState=load('src/design/sceneState.ts');
const file=ts.createSourceFile('App.tsx',fs.readFileSync('App.tsx','utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
const body=file.statements.find(n=>n.name?.text==='Frontend').body;
const declarations=body.statements.filter(ts.isVariableStatement).flatMap(n=>[...n.declarationList.declarations]);
const text=declarations.find(n=>n.name.getText(file)==='actions').initializer.properties.find(n=>n.name?.getText(file)==='text').initializer;
const helpers=['visit','formatGrams','measurement','withUnit'].map(name=>file.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text===name).getText(file)).join('\n');
function evaluate(source,context){context.module={exports:null};vm.runInNewContext(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React}}).outputText,context);return context.module.exports;}
const react={memo:f=>f,useState:v=>[v,()=>{}],createElement:(type,props,...children)=>({type,props:props||{},children})};
const api=load('src/components/NativeScene.tsx',{'react':react,
 'react-native':{Animated:{View:'AnimatedView'},Platform:{OS:'web'},Pressable:'Pressable',ScrollView:'ScrollView',Text:'Text',TextInput:'TextInput',View:'View'},
 'expo-linear-gradient':{LinearGradient:'Gradient'},'../design/assets':{assets:{}},'./DesignImage':{DesignImage:'Image'},
 './SplashMotion':{useNodeMotion:()=>null},'../design/motion-assets.json':{},'./DesignLabel':{DesignLabel:'Label'},'../design/mvpScope':scope,
 '../design/sceneState':sceneState,'../design/theme':{useTheme:()=>({isDark:false,colors:{}}),colorContext:()=> 'normal',themeStyle:s=>s}});
const meal={id:'qa-meal',name:'Bữa kiểm thử đã lưu',dateKey:'2026-12-15',mealType:'breakfast',calories:790.01,proteinGrams:22.08,carbsGrams:136.96,fatGrams:17.27,
 items:[{name:'Xôi kiểm thử',quantityGrams:348},{name:'Cơm chín',quantityGrams:200}]};
function render(current,options={}){
 const metrics={sexLabel:'Nam',age:21,heightCm:178,weightKg:76,bmi:24,bmrKcal:1773,tdeeKcal:2748,targetKcal:2748,bodyFatEstimatePercent:17.4,macroTargets:health.calculateMacroTargets(2748)};
 const context={...health,...dates,...sceneState,screens,current,getMetrics:()=>metrics,visit:()=>{},
 data:{fields:{sex:'male',birthDate:'2005-06-30',height:'178',weight:'76',goal:'maintain',activityFactor:'1.55',dailyBudgetVnd:'70000',allergyStatus:'none',avoidedFoods:''},choices:{},appearance:'dark'},
 energyTarget:2748,macroTargetP:metrics.macroTargets.proteinGrams,macroTargetC:metrics.macroTargets.carbsGrams,macroTargetF:metrics.macroTargets.fatGrams,
 readOnly:false,journalLoaded:true,journalReadError:'',displayName:'QA Person',authUser:null,bindings:{values:{}},
 selectedMeal:null,overlay:null,meals:[],waterEntries:[],drankMl:250,waterGoalMl:2000,totals:{calories:0,proteinGrams:0,carbsGrams:0,fatGrams:0},...options};
 const text=evaluate(helpers+'\nmodule.exports='+textSource(),context);
 const actions={nutritionAddMeal:options.nutritionAddMeal,homeEnergyRing:options.homeEnergyRing,homeMacroProgress:options.homeMacroProgress,homeMealJournal:options.homeMealJournal,choices:{},inputBindings:{},inputRoots:{},fields:context.data.fields,reminders:{},text,scrollPositions:{},topInset:0,bottomInset:0};
 const leaves=[];function expand(value){if(!value||typeof value!=='object')return value;if(Array.isArray(value))return value.map(expand);
  if(typeof value.type==='function')return expand(value.type({...value.props,children:value.children}));
  const result={...value,children:value.children.map(expand)};leaves.push(result);return result;}
 const tree=expand(api.NativeScene({screen:options.screen||screens[current-1],actions}));
 return {tree,leaves,button:id=>leaves.find(n=>n.type==='Pressable'&&n.props.testID===id),text};
}
function textSource(){return text.getText(file);}
function visible(value){if(typeof value==='string'||typeof value==='number')return String(value);if(Array.isArray(value))return value.map(visible).join(' ');return value?.children?visible(value.children):'';}
function matchesDisplayed(node){assert.ok(node);assert.equal(node.props.accessibilityLabel.replace(/\s+/g,' ').trim(),visible(node).replace(/\s+/g,' ').trim());}

test('web a11y: Home calorie and water labels follow live totals including zero and loading states',()=>{
 for(const calories of [0,790.01]){const page=render(1,{totals:{calories}});for(const id of ['244:4489','244:4547'])matchesDisplayed(page.button(id));assert.match(page.button('244:4489').props.accessibilityLabel,/2\.748/);assert.ok(!page.button('244:4489').props.accessibilityLabel.includes('1.480'));}
 const loading=render(1,{journalLoaded:false});matchesDisplayed(loading.button('244:4489'));assert.match(loading.button('244:4489').props.accessibilityLabel,/Đang tải/);
});
test('web a11y: profile date, body fat, macros and display name announce current values',()=>{
 for(const current of [13,18,96]){const page=render(current);for(const node of page.leaves.filter(n=>n.type==='Pressable'&&/30\/06\/2005|17\.4|171,8|343,5|76,3|QA Person/.test(visible(n))))matchesDisplayed(node);
 if(current===13)assert.ok(page.leaves.some(n=>n.type==='Pressable'&&n.props.accessibilityLabel.includes('30/06/2005')));
 if(current===18)assert.ok(page.leaves.some(n=>n.type==='Pressable'&&n.props.accessibilityLabel.includes('171,8 g')));
 if(current===96)assert.ok(page.leaves.some(n=>n.type==='Pressable'&&n.props.accessibilityLabel.includes('QA Person')));}
});
test('web a11y: meal cards never announce prototype food for real or empty journal entries',()=>{
 for(const meals of [[],[meal]]){const page=render(21,{meals});for(const id of ['152:3490','152:3494','152:3498']){const node=page.button(id);matchesDisplayed(node);assert.ok(!node.props.accessibilityLabel.includes('Yến mạch chuối'));}
 if(meals.length)assert.match(page.button('152:3490').props.accessibilityLabel,/Bữa kiểm thử đã lưu/);else assert.match(page.button('152:3490').props.accessibilityLabel,/Chưa có bữa ăn/);}
});
test('saved meal remains live underneath its ingredient popup and popup retains actual quantities',()=>{
 const page=render(27,{selectedMeal:meal,overlay:'195:4419'});assert.match(visible(page.tree),/Bữa kiểm thử đã lưu/);assert.match(visible(page.tree),/790,01/);assert.ok(!visible(page.tree).includes('Yến mạch trái cây'));
 matchesDisplayed(page.button('209:4178'));assert.match(page.button('209:4178').props.accessibilityLabel,/22,08/);
 const popup=render(27,{selectedMeal:meal,overlay:'195:4419',screen:overlays.find(s=>s.id==='195:4419')});assert.match(visible(popup.tree),/Xôi kiểm thử: 348 g/);assert.match(visible(popup.tree),/Cơm chín: 200 g/);assert.ok(!visible(popup.tree).includes('Yến mạch'));
});
const jsxExpressions=[];function walk(n){if(ts.isJsxExpression(n)&&n.expression)jsxExpressions.push(n.expression);ts.forEachChild(n,walk);}walk(body);
function feedback(kind,options={}){const node=jsxExpressions.find(n=>n.getText(file).startsWith(kind==='journal'?'!readOnly && [1,2,5':'(profileLoading ||'));
 assert.ok(node,'feedback conditional must be found');return evaluate('module.exports='+node.getText(file),{React:react,View:'View',Text:'Text',Pressable:'Pressable',readOnly:false,current:kind==='journal'?1:13,journalLoaded:true,journalReadError:'',profileLoading:false,profileSaveError:'',authUser:{emailVerified:true},insets:{top:0},colors:{},...options});}
test('web View children: settled journal and idle profile return false, never an empty text node',()=>{
 assert.equal(feedback('journal'),false);assert.equal(feedback('profile'),false);assert.equal(feedback('journal',{readOnly:true}),false);
});
test('loading and error feedback still renders actionable messages after boolean guard correction',()=>{
 assert.match(visible(feedback('journal',{journalLoaded:false})),/Đang tải/);assert.match(visible(feedback('journal',{journalReadError:'Lỗi mạng'})),/Lỗi mạng/);
 assert.match(visible(feedback('profile',{profileLoading:true})),/Đang lưu/);assert.match(visible(feedback('profile',{profileSaveError:'Lưu thất bại'})),/Lưu thất bại/);
});
test('ingredient modal hides the underlying scene from assistive technology without hiding modal content',()=>{
 let root;function find(n){if(!root&&ts.isJsxOpeningElement(n)&&n.tagName.getText(file)==='KeyboardAvoidingView')root=n;ts.forEachChild(n,find);}find(body);assert.ok(root);
 const attr=root.attributes.properties.find(a=>a.name?.getText(file)==='aria-hidden');assert.ok(attr);
 assert.equal(evaluate('module.exports='+attr.initializer.expression.getText(file),{activeOverlay:null}),false);
 assert.equal(evaluate('module.exports='+attr.initializer.expression.getText(file),{activeOverlay:{id:'195:4419'}}),true);
});


test('Home inserts live meal journal before health section, leaving water and navigation present',()=>{
 const slot=react.createElement('Text',{},'LIVE-HOME-MEALS');
 const page=render(1,{homeMealJournal:slot});const output=visible(page.tree);
 assert.ok(output.indexOf('LIVE-HOME-MEALS')>=0);assert.ok(output.indexOf('LIVE-HOME-MEALS')<output.indexOf('Bức tranh sức khỏe'));
 assert.ok(page.button('244:4547'));assert.match(output,/Uống nước/);
 assert.ok(!visible(render(21,{homeMealJournal:slot}).tree).includes('LIVE-HOME-MEALS'));
});

test('Home macro card follows energy and precedes meal cards and health section',()=>{
 const page=render(1,{homeMacroProgress:react.createElement('Text',{},'LIVE-MACROS'),homeMealJournal:react.createElement('Text',{},'LIVE-MEALS')});
 const output=visible(page.tree);assert.ok(output.indexOf('LIVE-MACROS')>output.indexOf('CALORIES HÔM NAY'));
 assert.ok(output.indexOf('LIVE-MACROS')<output.indexOf('LIVE-MEALS'));assert.ok(output.indexOf('LIVE-MEALS')<output.indexOf('Bức tranh sức khỏe'));
});

test('Home energy replaces the static ring with the live ring and uses a 14px title',()=>{
 const ring=react.createElement('Text',{},'LIVE-ENERGY-RING');
 const page=render(1,{homeEnergyRing:ring});assert.match(visible(page.tree),/LIVE-ENERGY-RING/);
 const wrapper=page.leaves.find(n=>n.props.testID==='244:4496');assert.ok(wrapper);
 assert.ok(!page.leaves.some(n=>n.props.testID==='244:4513'));
 const title=page.leaves.find(n=>n.props.testID==='244:4492');assert.ok(title);
 assert.equal(visible(title),'CALORIES HÔM NAY');assert.equal(title.props.style.fontSize,14);assert.equal(title.props.style.lineHeight,20);
});

test('App passes live daily kcal and current profile target to the Home energy ring',()=>{
 const expr=declarations.find(n=>n.name.getText(file)==='actions').initializer.properties.find(n=>n.name?.getText(file)==='homeEnergyRing').initializer.getText(file);
 for(const [calories,target]of [[0,2000],[750,2000],[750,1500]]){
  const el=evaluate('module.exports='+expr,{React:react,HomeEnergyProgress:'LiveRing',current:1,totals:{calories},health:{targetKcal:target},journalLoaded:true,readOnly:false,journalReadError:''});
  assert.equal(el.props.calories,calories);assert.equal(el.props.targetKcal,target);assert.equal(el.props.loaded,true);
 }
 const el=evaluate('module.exports='+expr,{React:react,HomeEnergyProgress:'LiveRing',current:1,totals:{calories:750},health:null,journalLoaded:true,readOnly:true,journalReadError:''});
 assert.equal(el.props.targetKcal,null);assert.equal(el.props.error,'Ngoại tuyến');
});

test('Nutrition mounts the add-meal card and puts budget suggestions below today journal',()=>{
 const page=render(2,{nutritionAddMeal:react.createElement('Text',{},'LIVE-ADD-MEAL')});const output=visible(page.tree);
 assert.match(output,/LIVE-ADD-MEAL/);assert.ok(!page.button('244:4620'));assert.ok(!page.button('244:4616'));
 assert.ok(output.indexOf('LIVE-ADD-MEAL')<output.indexOf('Nhật ký hôm nay'));
 assert.ok(output.indexOf('Nhật ký hôm nay')<output.indexOf('Gợi ý theo mục tiêu và ngân sách'));
 assert.ok(page.button('244:4658'));assert.ok(page.button('244:4655'));
});
