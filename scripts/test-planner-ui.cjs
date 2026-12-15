const {test}=require('node:test');const assert=require('node:assert/strict');const load=require('./load-typescript.cjs');
const seed=require('../src/data/foods.json'),real=load('src/services/mealPlanner.ts');
function mount(overrides={}){
  const slots=[];let cursor=0;const picked=[];let wentToProfile=0;
  let props={uid:'alice',fields:{dailyBudgetVnd:'70000',allergyStatus:'none',avoidedFoods:''},target:2000,paused:false,back:()=>{},onProfile:()=>wentToProfile++,onPick:(f,index)=>picked.push({f,index}),...overrides};
  const prices={catalog:seed,status:'local',ready:true,error:'',save:async()=>true,...overrides.prices};
  let proposal;
  const planner=overrides.tamper?{recommendPlans:(...args)=>{proposal=real.recommendPlans(...args);return proposal;}}:real;
  const react={createElement:(type,props,...children)=>({type,...props,children}),useMemo:f=>f(),useState:initial=>{const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return[slots[i],v=>slots[i]=typeof v==='function'?v(slots[i]):v];}};
  const api=load('src/components/BudgetPlanner.tsx',{'react':react,'react-native':new Proxy({},{get:(o,k)=>k}),
    'react-native-safe-area-context':{useSafeAreaInsets:()=>({top:0,bottom:0})},'../design/theme':{useTheme:()=>({colors:{}})},
    '../services/useFoodPrices':{useFoodPrices:()=>prices},'../services/mealPlanner':planner,'../services/vietnamDate':{vietnamDateKey:()=> '2026-12-15'},'./PriceEditor':{PriceEditor:'PriceEditor'}});
  let tree;function render(){cursor=0;tree=api.BudgetPlanner(props);return tree;}
  function nodes(value=tree){if(Array.isArray(value))return value.flatMap(v=>nodes(v));if(!value||typeof value!=='object')return[];return[value,...nodes(value.children)];}
  const text=value=>typeof value==='string'||typeof value==='number'?String(value):Array.isArray(value)?value.map(text).join(''):value?.children?text(value.children):'';
  const buttons=label=>nodes().filter(n=>n.type==='Pressable'&&text(n)===label);
  render();return {render,picked,prices,props,proposal:()=>proposal,text:()=>text(tree),buttons,
    press:(label,index=0)=>{const n=buttons(label)[index];assert.ok(n,'Missing '+label);assert.ok(!n.disabled,'Disabled '+label);n.onPress();render();},
    update:patch=>{props={...props,...patch};render();},get wentToProfile(){return wentToProfile;}};
}
test('planner UI exposes verified macros and passes only canonical food/grams to the confirmation form',()=>{
  const ui=mount();assert.match(ui.text(),/Đã kiểm tra tổng dinh dưỡng và giá/);assert.match(ui.text(),/Mục tiêu macro/);
  assert.equal(ui.picked.length,0);ui.press('Điền vào nhật ký',0);assert.equal(ui.picked.length,1);
  const {f,index}=ui.picked[0];assert.equal(index,0);assert.ok(seed.foods.some(food=>food.id===f.food.id));assert.ok(f.quantityGrams>0);
});
test('planner UI revalidates a changed proposal and refuses to send it to the journal',()=>{
  const ui=mount({tamper:true});ui.proposal().plans[0].total++;
  const button=ui.buttons('Điền vào nhật ký')[0];button.onPress();ui.render();assert.equal(ui.picked.length,0);assert.match(ui.text(),/không khớp/);
});
test('planner UI keeps plans unavailable until personal prices are ready',()=>{
  const ui=mount({prices:{ready:false}});assert.match(ui.text(),/Đang tải giá cá nhân/);assert.equal(ui.buttons('Điền vào nhật ký').length,0);
  ui.prices.ready=true;ui.render();assert.equal(ui.buttons('Điền vào nhật ký').length,3);
});
test('planner UI changes preference and preserves the three-meal flow',()=>{
  const ui=mount();ui.press('Ưu tiên tiết kiệm');assert.match(ui.text(),/Ưu tiên tiết kiệm, vẫn xét/);assert.equal(ui.buttons('Điền vào nhật ký').length,3);
  ui.press('Cân bằng dinh dưỡng');assert.match(ui.text(),/Ưu tiên cân bằng năng lượng/);
});
test('planner UI handles insufficient budget and missing target with explicit next steps',()=>{
  const poor=mount({fields:{dailyBudgetVnd:'1000',allergyStatus:'none',avoidedFoods:''}});assert.match(poor.text(),/Cần ít nhất/);assert.equal(poor.buttons('Điền vào nhật ký').length,0);
  const missing=mount({target:0});assert.match(missing.text(),/Hoàn thiện hồ sơ/);missing.press('Hoàn thiện hồ sơ');assert.equal(missing.wentToProfile,1);
});
test('planner UI does not use a previous confirmation after account or allergy changes',()=>{
  const ui=mount({fields:{dailyBudgetVnd:'70000',allergyStatus:'unspecified',avoidedFoods:''}});assert.equal(ui.buttons('Điền vào nhật ký').length,0);
  ui.press('Tôi không cần tránh thực phẩm nào');assert.equal(ui.buttons('Điền vào nhật ký').length,3);
  ui.update({uid:'bob'});assert.equal(ui.buttons('Điền vào nhật ký').length,0);
  ui.update({fields:{dailyBudgetVnd:'70000',allergyStatus:'avoid',avoidedFoods:'milk'}});assert.match(ui.text(),/Chưa có món được xác minh/);assert.equal(ui.buttons('Điền vào nhật ký').length,0);
});
