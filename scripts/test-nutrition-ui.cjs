const {test}=require('node:test'),assert=require('node:assert/strict'),React=require('react'),fs=require('node:fs'),ts=require('typescript'),vm=require('node:vm');
const load=require('./load-typescript.cjs'),catalog=require('../src/data/foods.json');
function hooks(){let pos=0,slots=[],effects=[];return{api:{...React,useRef(initial){const i=pos++;return slots[i]??(slots[i]={current:initial});},useState(initial){const i=pos++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return[slots[i],v=>{slots[i]=typeof v==='function'?v(slots[i]):v;}];},useEffect(fn,deps){const i=pos++,old=slots[i];if(!old||deps.some((v,j)=>!Object.is(v,old.deps[j])))effects.push(()=>{old?.cleanup?.();slots[i]={deps,cleanup:fn()};});}},render(fn){pos=0;effects=[];const r=fn();effects.forEach(f=>f());return r;},unmount(){slots.forEach(s=>s?.cleanup?.());}};}
function nodes(v,out=[]){if(Array.isArray(v))v.forEach(n=>nodes(n,out));else if(React.isValidElement(v)){out.push(v);nodes(v.props.children,out);}return out;}
function fixture(react=React){
 const motions=[],subscriptions=[],animation=[],values=[];let resolvePreference;
 const native={Text:'Text',View:'View',Pressable:'Pressable',ScrollView:'ScrollView',Platform:{OS:'android'},Easing:{linear:'linear'},
  AppState:{currentState:'active',addEventListener:(event,fn)=>{const sub={event,fn,removed:false,remove(){this.removed=true;}};subscriptions.push(sub);return sub;}},
  AccessibilityInfo:{isReduceMotionEnabled:()=>new Promise(r=>resolvePreference=r),addEventListener:(event,fn)=>{const sub={event,fn,removed:false,remove(){this.removed=true;}};subscriptions.push(sub);return sub;}},
  Animated:{View:'AnimatedView',Value:class{constructor(v){this.value=v;values.push(this);}stopAnimation(){}setValue(v){this.value=v;}},
   timing:(offset,options)=>{motions.push(options);return{offset,options};},loop:timing=>{const a={timing,started:false,stopped:false,start(){this.started=true;},stop(){this.stopped=true;}};animation.push(a);return a;}}};
 const api=load('src/components/NutritionAddMealCard.tsx',{react,'react-native':native,'react-native-svg':{__esModule:true,default:'Svg',Path:'Path'},
  '../design/theme':{useTheme:()=>({colors:{surface:'#fff',accent:'#165b43'}})},'../data/foods.json':catalog});
 return{...api,native,motions,subscriptions,animation,values,preference:value=>resolvePreference(value)};
}
test('Add-meal card uses real catalog dish names and kcal without ingredients, missing nutrition or out-of-stock examples',()=>{
 const {mealTeaserText}=fixture();const valid={name:'Món thật',role:'main',calories:123.45,parts:[{}]};
 assert.equal(mealTeaserText([valid,{...valid,name:'Nguyên liệu',role:'ingredient'},{...valid,name:'Hết hàng',price:{outOfStock:true}},{...valid,name:'Lỗi kcal',calories:NaN}]),'Khám phá: Món thật · 123 kcal');
 assert.equal(mealTeaserText([]),'Chọn thực phẩm và khẩu phần cho bữa ăn');
 const before=JSON.stringify(catalog),text=mealTeaserText(catalog.foods);assert.match(text,/Cơm chiên trứng · 399 kcal/);assert.equal(text.split('    •    ').length,6);assert.equal(JSON.stringify(catalog),before);
});
test('Add-meal card matches diary geometry and contains meal icon, plus, marquee under title and chevron',()=>{
 const {NutritionAddMealCard}=fixture();let opened=0;const tree=NutritionAddMealCard({onPress:()=>opened++}),ns=nodes(tree);
 assert.equal(tree.props.accessibilityRole,'button');assert.equal(tree.props.style({pressed:false}).minHeight,78);assert.equal(tree.props.style({pressed:false}).borderRadius,24);
 assert.ok(ns.some(n=>n.props.testID==='add-meal-plus'));assert.ok(ns.some(n=>n.props.testID==='add-meal-chevron'));
 const content=tree.props.children[1];assert.equal(content.props.children[0].props.children,'Thêm bữa ăn');assert.equal(content.props.children[1].type.name,'FoodSuggestionsMarquee');
 assert.match(tree.props.accessibilityLabel,/Cơm chiên trứng/);tree.props.onPress();assert.equal(opened,1);
 assert.equal(NutritionAddMealCard({onPress(){},disabled:true}).props.disabled,true);
});
test('Marquee measures overflow, scrolls linearly, stops for reduced motion/background and cleans up',async()=>{
 const h=hooks(),f=fixture(h.api),text='Real dish · 399 kcal';const render=()=>nodes(h.render(()=>f.FoodSuggestionsMarquee({text})));
 let ns=render();assert.equal(f.animation.length,0);f.preference(false);await new Promise(setImmediate);
 ns.find(n=>n.props.testID==='meal-teasers-viewport').props.onLayout({nativeEvent:{layout:{width:180}}});
 ns.find(n=>n.props.testID==='meal-teasers-text').props.onLayout({nativeEvent:{layout:{width:600}}});ns=render();
 assert.equal(f.animation.length,1);assert.equal(f.animation[0].started,true);assert.equal(f.motions[0].toValue,-628);assert.equal(f.motions[0].easing,'linear');
 assert.equal(ns.filter(n=>n.type==='Text').length,2);
 f.subscriptions.find(s=>s.event==='reduceMotionChanged').fn(true);ns=render();assert.equal(f.animation[0].stopped,true);assert.equal(ns.filter(n=>n.type==='Text').length,1);
 f.subscriptions.find(s=>s.event==='reduceMotionChanged').fn(false);render();assert.equal(f.animation.length,2);
 f.subscriptions.find(s=>s.event==='change').fn('background');render();assert.equal(f.animation[1].stopped,true);
 f.subscriptions.find(s=>s.event==='change').fn('active');render();assert.equal(f.animation.length,3);h.unmount();
 assert.equal(f.animation[2].stopped,true);assert.ok(f.subscriptions.every(s=>s.removed));
});
test('Marquee stays static when content fits, and a late preference read cannot override a newer setting',async()=>{
 const h=hooks(),f=fixture(h.api);const render=()=>nodes(h.render(()=>f.FoodSuggestionsMarquee({text:'Món ngắn'})));
 let ns=render();f.subscriptions.find(s=>s.event==='reduceMotionChanged').fn(true);f.preference(false);await new Promise(setImmediate);
 ns.find(n=>n.props.testID==='meal-teasers-viewport').props.onLayout({nativeEvent:{layout:{width:180}}});
 ns.find(n=>n.props.testID==='meal-teasers-text').props.onLayout({nativeEvent:{layout:{width:600}}});render();assert.equal(f.animation.length,0);
 f.subscriptions.find(s=>s.event==='reduceMotionChanged').fn(false);render();assert.equal(f.animation.length,1);
 ns=render();ns.find(n=>n.props.testID==='meal-teasers-text').props.onLayout({nativeEvent:{layout:{width:100}}});render();assert.equal(f.animation[0].stopped,true);assert.equal(f.animation.length,1);h.unmount();
});
test('Actual nutrition slot opens the existing editor without writing a meal',()=>{
 const file=ts.createSourceFile('App.tsx',fs.readFileSync('App.tsx','utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const body=file.statements.find(n=>n.name?.text==='Frontend').body;
 const actions=body.statements.filter(ts.isVariableStatement).flatMap(n=>[...n.declarationList.declarations]).find(n=>n.name.getText(file)==='actions').initializer;
 const expr=actions.properties.find(n=>n.name?.getText(file)==='nutritionAddMeal').initializer.getText(file);let opens=0;
 const ctx={module:{exports:null},React,NutritionAddMealCard:'Card',current:2,profileLoading:false,openMealEditor:()=>opens++};
 const code=ts.transpileModule('module.exports='+expr,{compilerOptions:{jsx:ts.JsxEmit.React,module:ts.ModuleKind.CommonJS}}).outputText;
 vm.runInNewContext(code,ctx);assert.equal(ctx.module.exports.type,'Card');ctx.module.exports.props.onPress();assert.equal(opens,1);assert.equal(ctx.module.exports.props.disabled,false);
});
