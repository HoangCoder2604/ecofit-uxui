const {test}=require('node:test');
const assert=require('node:assert/strict');
const React=require('react');
const load=require('./load-typescript.cjs');
const catalog=require('../src/data/foods.json');
const vision=load('src/services/vision.ts',{'./auth':{auth:{currentUser:{uid:'test-user',emailVerified:true,isAnonymous:false,getIdToken:async()=> 'test-token'}}},'../data/visionGroups.json':require('../src/data/visionGroups.json')});
const match={status:'match',ranked:['banh_mi']};
const tick=()=>new Promise(r=>setImmediate(r));

async function preview(recognize,remembered=false,scanOnly=false){
  const slots=[],added=[];let index=0,manual=0;
  const state=initial=>{
    const i=index++;
    if(!(i in slots))slots[i]=initial;
    return [slots[i],value=>slots[i]=value];
  };
  const hooks={...React,useState:state,useRef:value=>state({current:value})[0],useEffect:()=>{}};
  const native=Object.fromEntries(['View','Pressable','Text','ScrollView','Image','TextInput'].map(k=>[k,k]));
  const {VisionPicker}=load('src/components/VisionPicker.tsx',{
    '@react-native-async-storage/async-storage':{
      getItem:async key=>remembered&&key.endsWith(':test')?'yes':null,
      setItem:async()=>{remembered=true;},removeItem:async()=>{remembered=false;}
    },
    react:hooks,'react-native':{...native,Keyboard:{dismiss(){}}},
    'expo-image-picker':{launchImageLibraryAsync:async()=>({assets:[{uri:'sample',width:500,height:400}]})},
    'expo-image-manipulator':{SaveFormat:{JPEG:'jpeg'},manipulateAsync:async()=>({uri:'local',base64:'jpeg'})},
    '../services/vision':{...vision,recognize},'../services/useFoodPrices':{useFoodPrices:()=>({catalog})},
    '../design/theme':{useTheme:()=>({colors:{}})}
  });
  function render(){
    index=0;
    const nodes=[];
    function visit(node){
      if(Array.isArray(node))return node.forEach(visit);
      if(!node?.props)return;
      nodes.push(node);visit(node.props.children);
    }
    visit(VisionPicker({uid:'test',onManual:()=>manual++,onPick:scanOnly?undefined:item=>added.push(item)}));
    return nodes;
  }
  function text(node){
    if(Array.isArray(node))return node.map(text).join('');
    if(node?.props)return text(node.props.children);
    return typeof node==='string'||typeof node==='number'?String(node):'';
  }
  function button(label){
    const node=render().find(n=>n.type==='Pressable'&&text(n).includes(label));
    assert.ok(node,'Missing '+label);
    return node.props;
  }
  const change=value=>render().find(n=>n.type==='TextInput').props.onChangeText(value);
  button('Chọn từ thư viện').onPress();await tick();
  if(!remembered)assert.ok(!button('đồng ý gửi').disabled);assert.ok(!render().some(n=>n.props.accessibilityLabel==='Mã ghép nối'));
  return {button,change,added,manual:()=>manual,text:()=>text(render()[0])};
}
test('photo preview retries with same JPEG, adjusts serving and adds exactly once',async()=>{
  let sent=0;
  const ui=await preview(async(data,uid)=>{
    assert.equal(data,'jpeg');assert.equal(uid,'test');
    if(++sent===1)throw Error('Lỗi mạng');
    return match;
  });
  const submit=ui.button('đồng ý gửi').onPress;
  submit();submit();await tick();
  assert.equal(sent,1);assert.match(ui.text(),/Lỗi mạng/);
  ui.button('thử lại').onPress();await tick();
  ui.button('Bánh mì trứng').onPress();
  ui.change('0');assert.ok(ui.button('Thêm vào bữa ăn').disabled);
  ui.button('0,5 suất').onPress();
  const item=catalog.foods.find(f=>f.id==='bm-trung');
  assert.ok(ui.text().includes((Math.round(item.calories*50)/100).toLocaleString('vi-VN')+' kcal'));
  ui.button('Chọn món khác').onPress();ui.button('Bánh mì trứng').onPress();
  ui.change('78,5');
  const confirm=ui.button('Thêm vào bữa ăn').onPress;confirm();confirm();
  assert.equal(ui.added.length,1);assert.equal(ui.added[0].quantityGrams,78.5);
});
test('cancel keeps the preview and ignores a late response',async()=>{
  let done,signal;
  const ui=await preview((data,uid,s)=>{signal=s;return new Promise(r=>done=r);});
  ui.button('đồng ý gửi').onPress();await tick();ui.button('Hủy xử lý').onPress();
  assert.ok(signal.aborted);done(match);await tick();
  assert.ok(!ui.button('Gửi thử lại').disabled);
  assert.doesNotMatch(ui.text(),/Bánh mì trứng/);
  ui.button('Tra cứu thủ công').onPress();assert.equal(ui.manual(),1);
  assert.equal(ui.added.length,0);
});

test('remembered consent scans once and revocation restores preview',async()=>{
  let sent=0;
  const ui=await preview(async()=>{sent++;return match;},true);
  assert.equal(sent,1);
  ui.button('Tắt gửi ảnh').onPress();await tick();
  ui.button('Chọn từ thư viện').onPress();await tick();
  assert.equal(sent,1);assert.ok(ui.button('đồng ý gửi'));
});

test('Scan-only preview shows portions without an action to add a meal',async()=>{
  const ui=await preview(async()=>match,true,true);
  ui.button('Bánh mì trứng').onPress();
  assert.match(ui.text(),/Xác minh email để lưu/);
  assert.doesNotMatch(ui.text(),/Thêm vào bữa ăn/);
});
