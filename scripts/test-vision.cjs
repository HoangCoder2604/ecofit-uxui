const {test}=require('node:test');
const assert=require('node:assert/strict');
const {once}=require('node:events');
const {createVisionServer}=require('../vision/server.cjs');
const groups=require('../src/data/visionGroups.json');
const catalog=require('../src/data/foods.json');
const load=require('./load-typescript.cjs');
const {visionOptions}=load('src/services/vision.ts',{'./auth':{auth:{currentUser:{uid:'test-user',emailVerified:true,isAnonymous:false,getIdToken:async()=> 'test-token'}}},'../data/visionGroups.json':groups});
const {journalFood}=load('src/services/foodCatalog.ts');
const {draftFromSelection,mealFromDrafts}=load('src/services/mealDraft.ts');
const prediction={status:'match',ranked:['com_ga','xoi']};
const jpeg=Buffer.concat([Buffer.from([255,216,255]),Buffer.alloc(50),Buffer.from([255,217])]).toString('base64');
function output(value=prediction){
  return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(value)}]}}]});
}
async function fixture(t,send){
  const server=createVisionServer({key:'test-only',projectId:'demo-ecofit',verifyIdentity:async token=>{if(token!=='test-token')throw Object.assign(Error('denied'),{code:'AUTH_INVALID_TOKEN'});return{uid:'test-user'};},send,wait:async()=>{}});
  server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(()=>server.close());
  return (body=jpeg,headers={})=>fetch('http://127.0.0.1:'+server.address().port+'/recognize',{
    method:'POST',body,headers:{Authorization:'Bearer test-token','Content-Type':'text/plain',...headers}});
}
test('vision group IDs stay aligned with the evaluated prompt',()=>{
  const spec=require('../vision/gemini-spec.json');
  assert.deepEqual(groups.map(g=>g.key),spec.config.responseJsonSchema.properties.ranked.items.enum);
  assert.equal(new Set(groups.flatMap(g=>g.ids)).size,63);
  const result=visionOptions(prediction,catalog.foods);
  assert.deepEqual(result.map(g=>g.label),['Cơm gà','Xôi']);
  assert.deepEqual(visionOptions(prediction,[])[0].items,[]);
  const food=journalFood(catalog,result[0].items[0]);
  const row=draftFromSelection({food,quantityGrams:food.servingGrams},'vision');
  assert.equal(row.amount,String(result[0].items[0].grams));
  const meal=mealFromDrafts('Test','lunch',[{...row,amount:'350'}]);
  assert.equal(meal.quantityGrams,350);
  assert.ok(Math.abs(meal.calories-food.per100g.calories*3.5)<0.001);
});
test('invalid and abstained predictions cannot create a selection',()=>{
  for(const ranked of [[],['bad'],['xoi','xoi'],['xoi','com_ga','mien','nui']])
    assert.throws(()=>visionOptions({status:'match',ranked},catalog.foods));
  for(const status of ['nonfood','outside','unclear','unexpected'])
    assert.throws(()=>visionOptions({status,ranked:[]},catalog.foods));
});
test('QA endpoint refuses missing authentication, browser requests and invalid data before sending',async t=>{
  let count=0;const post=await fixture(t,async()=>{count++;return output();});
  assert.equal((await post(jpeg,{Authorization:''})).status,401);
  assert.equal((await post(jpeg,{Origin:'http://example.test'})).status,404);
  assert.equal((await post('not an image')).status,400);
  assert.equal((await post('a'.repeat(2000001))).status,413);
  assert.equal(count,0);
});
test('retries network failure and 503, strips unsolicited fields and limits submissions',async t=>{
  const calls=[];
  const post=await fixture(t,async(url,options)=>{
    calls.push({url,options});
    if(calls.length===1)throw Error('network');
    if(calls.length===2)return new Response(null,{status:503});
    return output({...prediction,grams:1,calories:2});
  });
  const result=await post();
  assert.deepEqual(await result.json(),prediction);
  assert.equal(calls.length,3);
  assert.ok(!calls[0].url.includes('test-only'));
  assert.equal(JSON.parse(calls[0].options.body).contents[0].parts[1].inlineData.data,jpeg);
  assert.equal((await post()).status,429);
});
for(const [status,expected,attempts] of [[429,429,1],[503,503,3],[200,502,1]]){
  test('bounded provider failure '+status,async t=>{
    let n=0;
    const post=await fixture(t,async()=>{n++;return status===200?output({status:'match',ranked:['bad']}):new Response(null,{status});});
    assert.equal((await post()).status,expected);assert.equal(n,attempts);
  });
}
