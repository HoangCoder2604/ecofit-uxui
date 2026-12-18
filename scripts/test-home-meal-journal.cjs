const {test}=require('node:test'),assert=require('node:assert/strict'),React=require('react');
const load=require('./load-typescript.cjs');
const {summarizeHomeMeals}=load('src/services/homeMealJournal.ts');
const day='2026-12-17';
const meal=(type,name,items,dateKey=day)=>({id:name,dateKey,mealType:type,name,...(items?{items:items.map(name=>({name}))}:{})});
test('Home shows four meal groups and empty text only for today, including snack',()=>{
 const groups=summarizeHomeMeals([meal('breakfast','Yesterday',null,'2026-12-16')],day);
 assert.deepEqual(groups.map(g=>g.label),['Bữa sáng','Bữa trưa','Bữa tối','Bữa phụ']);
 assert.ok(groups.every(g=>g.summary==='Chưa thêm món'));
});
test('Home reads food items instead of the meal title and counts remaining foods across saved records',()=>{
 const rows=[meal('breakfast','Breakfast title',['Bánh mì trứng','Sữa']),meal('breakfast','Chuối'),meal('lunch','Cơm gà')];
 const before=JSON.stringify(rows),groups=summarizeHomeMeals(rows,day);
 assert.equal(groups[0].summary,'Bánh mì trứng và 2 món khác');assert.equal(groups[1].summary,'Cơm gà');
 assert.equal(groups[1].additional,0);assert.equal(JSON.stringify(rows),before);
 assert.equal(summarizeHomeMeals(rows.slice(0,1),day)[0].summary,'Bánh mì trứng và 1 món khác');
});
test('Home summaries reflect edits, deletion and Vietnam date changes without cached or demo names',()=>{
 const original=[meal('snack','Bữa phụ',['Táo','Sữa'])];assert.equal(summarizeHomeMeals(original,day)[3].summary,'Táo và 1 món khác');
 assert.equal(summarizeHomeMeals([meal('snack','Bữa phụ',['Sữa'])],day)[3].summary,'Sữa');
 assert.equal(summarizeHomeMeals([],day)[3].summary,'Chưa thêm món');
 assert.equal(summarizeHomeMeals(original,'2026-12-18')[3].summary,'Chưa thêm món');
});
const {HomeMealJournal}=load('src/components/HomeMealJournal.tsx',{
 react:React,'react-native':{Text:'Text',View:'View',Pressable:'Pressable'},'react-native-svg':{default:'Svg',Circle:'Circle',Path:'Path'},
 '../design/theme':{useTheme:()=>({colors:{surface:'#fff',text:'#123',muted:'#456',accent:'#165b43'}})},
});
function all(value,out=[]){if(Array.isArray(value))value.forEach(n=>all(n,out));else if(React.isValidElement(value)){out.push(value);all(value.props.children,out);}return out;}
test('Home cards render actual summaries and never label a failed or loading journal as empty',()=>{
 const meals=[meal('breakfast','Title',['Bánh mì','Sữa'])];
 const ready=all(HomeMealJournal({meals,dateKey:day,loaded:true}));
 assert.equal(ready.find(n=>n.props.testID==='home-meal-breakfast').props.accessibilityLabel,'Bữa sáng. Bánh mì và 1 món khác');
 assert.equal(ready.filter(n=>/^home-meal-(breakfast|lunch|dinner|snack)$/.test(n.props.testID)).length,4);
 for(const [extra,label] of [[{loaded:false},'Đang tải...'],[{loaded:true,error:'Permission denied'},'Chưa tải được'],[{loaded:true,error:'Ngoại tuyến'},'Ngoại tuyến']]){
  const nodes=all(HomeMealJournal({meals,dateKey:day,...extra}));
  for(const card of nodes.filter(n=>/^home-meal-(breakfast|lunch|dinner|snack)$/.test(n.props.testID)))assert.ok(card.props.accessibilityLabel.endsWith(label));
 }
});

test('Home meal title shares its icon row and each card opens the diary',()=>{
 const calls=[],tree=HomeMealJournal({meals:[],dateKey:day,loaded:true,onOpen:type=>calls.push(type)});
 const cards=all(tree).filter(n=>/^home-meal-(breakfast|lunch|dinner|snack)$/.test(n.props.testID));
 for(const card of cards){assert.equal(card.type,'Pressable');assert.equal(card.props.accessibilityRole,'button');card.props.onPress();
 const header=card.props.children[0];assert.equal(header.props.style.flexDirection,'row');assert.equal(header.props.children[1].type,'Text');}
 assert.deepEqual(calls,['breakfast','lunch','dinner','snack']);
});
