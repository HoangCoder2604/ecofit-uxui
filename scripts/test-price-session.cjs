const {it}=require('node:test');const assert=require('node:assert/strict');const load=require('./load-typescript.cjs');
const seed=require('../src/data/foods.json');const {priceKey}=require('../src/services/budget.ts');
const tick=()=>new Promise(setImmediate);
function priceHook(storage,network,loadCatalog=async show=>{show(seed);return 'local';}){
  const slots=[];let cursor=0;let effects=[];
  const react={
    useState(init){const i=cursor++;if(!(i in slots))slots[i]=typeof init==='function'?init():init;return [slots[i],v=>{slots[i]=typeof v==='function'?v(slots[i]):v;}];},
    useRef(init){const i=cursor++;if(!(i in slots))slots[i]={current:init};return slots[i];},
    useMemo(fn){return fn();},
    useEffect(fn,deps){const i=cursor++;const old=slots[i];if(!old||deps.some((v,j)=>v!==old.deps[j])){
      effects.push(()=>{old?.cleanup?.();slots[i]={deps,cleanup:fn()};});
    }},
  };
  const hook=load('src/services/useFoodPrices.ts',{'react':react,'@react-native-async-storage/async-storage':storage,
    '@react-native-community/netinfo':network??{addEventListener:fn=>{fn({isConnected:true});return ()=>{};}},
    './catalogStore':{offlineCatalog:seed,loadCatalog}}).useFoodPrices;
  return uid=>{cursor=0;effects=[];const value=hook(uid);effects.forEach(fn=>fn());return value;};
}
it('reconnecting refreshes the shared catalog once and keeps local prices',async()=>{
  let change;const calls=[];
  const render=priceHook({getItem:async()=>'{"20445:100":2300}'},
    {addEventListener:fn=>{change=fn;fn({isConnected:false});return ()=>{};}},
    async(show,_,online)=>{
      calls.push(online);
      if(online)show({...seed,version:seed.version+1});
      return online?'updated':'local';
    });
  render('alice');await tick();
  assert.equal(render('alice').status,'Dùng dữ liệu trên máy');
  change({isConnected:true});change({isConnected:true});await tick();
  const next=render('alice');
  assert.deepEqual(calls,[false,true]);
  assert.equal(next.catalog.version,seed.version+1);
  assert.equal(next.catalog.foods.find(f=>f.id==='20445').price.vnd,2300);
  assert.equal(next.status,'Đã đồng bộ');
});
it('late price save from account A cannot replace account B ready state or prices',async()=>{
  let finish;const writes=[];
  const storage={getItem:async()=> '{}',setItem:(key,data)=>{writes.push({key,data});return new Promise(resolve=>finish=resolve);}};
  const render=priceHook(storage);render('alice');await tick();const alice=render('alice');assert.equal(alice.ready,true);
  const f=seed.foods.find(f=>f.price);const pending=alice.save(f,12345);
  render('bob');await tick();assert.equal(render('bob').ready,true);
  finish();await pending;const bob=render('bob');assert.equal(bob.ready,true);assert.notEqual(bob.catalog.foods.find(x=>x.id===f.id).price.kind,'personal');
  assert.match(writes[0].key,/alice$/);assert.equal(JSON.parse(writes[0].data)[priceKey(f)],12345);
});
it('corrupt personal-price cache remains recoverable and permits a fresh saved price',async()=>{
  const values=new Map();const storage={getItem:async()=> 'invalid json',setItem:async(key,data)=>values.set(key,data)};
  const render=priceHook(storage);render('alice');await tick();const current=render('alice');
  assert.equal(current.ready,true);assert.match(current.error,/giá/);
  const f=seed.foods.find(f=>f.price);assert.equal(await current.save(f,12345),true);
  const updated=render('alice');assert.equal(updated.catalog.foods.find(x=>x.id===f.id).price.vnd,12345);
});
