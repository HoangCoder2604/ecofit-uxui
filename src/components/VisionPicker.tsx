import React,{useEffect,useRef,useState} from 'react';
import {AccessibilityInfo,ActivityIndicator,Animated,Image,Keyboard,Pressable,ScrollView,Text,TextInput,View} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Picker from 'expo-image-picker';
import {manipulateAsync,SaveFormat} from 'expo-image-manipulator';
import {useTheme} from '../design/theme';
import {journalFood,portion,type Food} from '../services/foodCatalog';
import {useFoodPrices} from '../services/useFoodPrices';
import {recognize,visionOptions} from '../services/vision';
import type {FoodSelection} from './FoodPicker';

type Source='camera'|'library';
type Props={uid:string;initial?:Source;onClose:()=>void;onManual:()=>void;onPick?:(value:FoodSelection)=>void};
const number=(value:number)=>value.toLocaleString('vi-VN',{maximumFractionDigits:2});
function price(food:Food,grams=food.grams){
  return food.price?.unit==='portion'?number(Math.round(food.price.vnd*grams/food.grams))+' đ':'Chưa có giá';
}

function Scan(){
  const {colors:c}=useTheme();
  const position=useRef(new Animated.Value(0)).current;
  const [slow,setSlow]=useState(false);
  useEffect(()=>{
    const timer=setTimeout(()=>setSlow(true),10000);
    const animation=Animated.loop(Animated.sequence([1,0].map(toValue=>
      Animated.timing(position,{toValue,duration:1550,useNativeDriver:true}))));
    let mounted=true;
    void AccessibilityInfo.isReduceMotionEnabled().then(reduced=>{
      if(mounted&&!reduced)animation.start();
    });
    return ()=>{mounted=false;animation.stop();clearTimeout(timer);};
  },[position]);
  return <>
    <Animated.View style={{position:'absolute',top:2,left:6,right:6,height:3,backgroundColor:'#8cffbf',
      transform:[{translateY:position.interpolate({inputRange:[0,1],outputRange:[0,168]})}]}}/>
    <View style={{position:'absolute',bottom:8,left:8,right:8,borderRadius:14,padding:10,flexDirection:'row',gap:8,backgroundColor:c.toast}}>
      <ActivityIndicator color={c.onToast}/>
      <Text accessibilityLiveRegion="polite" style={{flex:1,color:c.onToast}}>{slow?'Vẫn đang chờ Gemini. Bạn có thể hủy và tra cứu.':'Đang nhận diện món…'}</Text>
    </View>
  </>;
}

export function VisionPicker({uid,initial,onClose,onManual,onPick}:Props){
  const {colors:c}=useTheme();
  const {catalog}=useFoodPrices(uid);
  const consentKey='ecofit:vision:gemini:v1:'+uid;
  const [consented,setConsented]=useState(false);
  const [photo,setPhoto]=useState<{uri:string;data:string}>();
  const [failure,setFailure]=useState('');
  const [prediction,setPrediction]=useState<unknown>();
  const [selected,setSelected]=useState('');
  const [amount,setAmount]=useState('');
  const [busy,setBusy]=useState<'pick'|'scan'>();
  const active=useRef<AbortController|null>(null);
  const scroll=useRef<React.ComponentRef<typeof ScrollView>>(null);
  const committed=useRef(false);
  function cancel(){
    active.current?.abort();active.current=null;setBusy(undefined);
  }
  useEffect(()=>{
    let live=true;
    const timer=setTimeout(async()=>{
      const yes=await AsyncStorage.getItem(consentKey).catch(()=>null)==='yes';
      if(!live)return;
      setConsented(yes);
      if(initial)void pick(initial);
    },0);
    return ()=>{live=false;clearTimeout(timer);active.current?.abort();active.current=null;};
  },[uid]);
  const results=prediction?visionOptions(prediction,catalog.foods):[];
  const food=results.flatMap(group=>group.items).find(item=>item.id===selected);
  const grams=/^\d+([.,]\d+)?$/.test(amount)?Number(amount.replace(',','.')):0;
  const totals=food&&grams>0&&grams<=10000?portion(food,grams):null;
  function top(){Keyboard.dismiss();scroll.current?.scrollTo({y:0,animated:false});}
  async function run(kind:'pick'|'scan',task:(signal:AbortSignal)=>Promise<void>){
    if(active.current)return;
    const request=new AbortController();
    active.current=request;setBusy(kind);setFailure('');top();
    const timer=kind==='scan'?setTimeout(()=>{
      if(active.current===request){cancel();setFailure('Chờ quá lâu. Kiểm tra mạng rồi thử lại.');}
    },80000):undefined;
    try{await task(request.signal);}
    catch(error){
      if(!request.signal.aborted)setFailure(error instanceof Error?error.message:'Không xử lý được ảnh.');
    }finally{
      clearTimeout(timer);
      if(active.current===request){active.current=null;setBusy(undefined);}
    }
  }
  async function pick(source:Source){
    let next='';
    await run('pick',async signal=>{
      const camera=source==='camera';
      if(camera && !(await Picker.requestCameraPermissionsAsync()).granted)
        throw Error('Chưa có quyền camera. Hãy cấp quyền trong cài đặt hoặc chọn ảnh từ máy.');
      if(signal.aborted)return;
      const selected=await (camera?Picker.launchCameraAsync:Picker.launchImageLibraryAsync)({mediaTypes:['images'],exif:false});
      if(selected.canceled||signal.aborted)return;
      const {uri,width,height}=selected.assets[0];
      const actions=Math.max(width,height)>1024?[{resize:width>=height?{width:1024}:{height:1024}}]:[];
      const jpeg=await manipulateAsync(uri,actions,{compress:0.78,format:SaveFormat.JPEG,base64:true});
      if(!jpeg.base64||jpeg.base64.length>2000000)throw Error('Không đọc được ảnh hoặc ảnh quá lớn. Chọn ảnh khác.');
      if(signal.aborted)return;
      const yes=await AsyncStorage.getItem(consentKey).catch(()=>null)==='yes';
      if(signal.aborted)return;
      setConsented(yes);
      if(yes)next=jpeg.base64;
      setPrediction(undefined);setSelected('');setPhoto({uri:jpeg.uri,data:jpeg.base64});
    });
    if(next)submit(next,false);
  }
  function submit(data:string,remember:boolean){
    void run('scan',async signal=>{
      if(remember){
        await AsyncStorage.setItem(consentKey,'yes');
        if(signal.aborted)return;
        setConsented(true);
      }
      const value=await recognize(data,uid,signal);
      if(signal.aborted)return;
      visionOptions(value,catalog.foods);
      setPrediction(value);
    });
  }
  const button=(label:string,action:()=>void,primary=false,disabled=false)=>
    <Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={action}
      style={({pressed})=>({minHeight:48,justifyContent:'center',paddingHorizontal:14,paddingVertical:10,borderRadius:14,
        backgroundColor:primary?c.primary:c.secondary,opacity:disabled?0.45:pressed?0.68:1})}>
      <Text style={{color:primary?c.onAccent:c.onSecondary,fontWeight:'700',textAlign:'center'}}>{label}</Text>
    </Pressable>;
  const row={flexDirection:'row',alignItems:'center',gap:8,flexWrap:'wrap'} as const;
  const input={padding:12,minHeight:48,borderRadius:12,borderWidth:1,borderColor:c.border,backgroundColor:c.input,color:c.text};
  return <View style={{maxHeight:'95%',borderRadius:22,backgroundColor:c.surface,overflow:'hidden'}}>
    <View style={{...row,paddingHorizontal:16,paddingVertical:8,borderBottomWidth:1,borderColor:c.border}}>
      <Text style={{flex:1,fontSize:19,fontWeight:'700',color:c.text}}>{food?'Xác nhận khẩu phần':results.length?'Chọn món của bạn':'Nhận diện món'}</Text>
      <Pressable accessibilityRole="button" onPress={()=>{cancel();onClose();}} style={{padding:12,minHeight:48}}>
        <Text style={{color:c.accent,fontWeight:'700'}}>Đóng</Text>
      </Pressable>
    </View>
    <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:16,gap:12}}>
      {photo && <View style={{height:results.length?116:176,borderRadius:16,overflow:'hidden',backgroundColor:c.canvas}}>
        <Image accessibilityLabel="Ảnh món đã chọn" source={{uri:photo.uri}} resizeMode="contain" style={{flex:1}}/>
        {busy==='scan'&&<Scan/>}
      </View>}
      {busy ? <>
        {busy==='pick'&&<Text style={{color:c.muted}}>Đang chuẩn bị ảnh…</Text>}
        {button('Hủy xử lý',cancel)}
      </> : <>
        {!!failure&&<Text accessibilityRole="alert" accessibilityLiveRegion="assertive" style={{color:c.text,backgroundColor:c.sage,borderRadius:12,padding:12}}>{failure}</Text>}
        {!results.length && <>
          <Text style={{color:c.text,fontWeight:'700'}}>Thử nghiệm nội bộ · 18+</Text>
          <Text style={{color:c.muted,lineHeight:20}}>Sau khi đồng ý, mỗi ảnh bạn chụp hoặc chọn ở đây sẽ tự động gửi đến Gemini. Chỉ chọn ảnh món ăn được phép chia sẻ, không có người hoặc thông tin riêng tư. Google có thể dùng ảnh để cải thiện dịch vụ miễn phí.</Text>
          {photo && button(consented?'Gửi thử lại':'Tôi đủ 18 tuổi và đồng ý gửi ảnh tự động',()=>submit(photo.data,!consented),true,!uid)}
        </>}
        {!food && results.length>0 && <>
          <Text style={{color:c.muted}}>Chọn đúng biến thể và kiểm tra khẩu phần. Giá và dinh dưỡng tính theo danh mục EcoFit.</Text>
          {results.map(group=><View key={group.label} style={{gap:8}}>
            <Text style={{color:c.accent,fontSize:17,fontWeight:'700'}}>{group.label}</Text>
            {!group.items.length&&<Text style={{color:c.muted}}>Chưa có món thuộc nhóm này trên máy.</Text>}
            {group.items.map(item=><Pressable key={item.id} accessibilityRole="button"
              onPress={()=>{setSelected(item.id);setAmount(String(item.grams));top();}}
              style={({pressed})=>({...row,padding:14,borderRadius:16,backgroundColor:pressed?c.sage:c.canvas})}>
              <View style={{flex:1,gap:5}}>
                <Text style={{color:c.text,fontWeight:'700',fontSize:16}}>{item.name}</Text>
                <Text style={{color:c.muted}}>{item.grams} g · {number(item.calories)} kcal</Text>
              </View>
              <Text style={{color:c.accent,fontWeight:'700'}}>{price(item)}  ›</Text>
            </Pressable>)}
          </View>)}
        </>}
        {food && <>
          <Text style={{color:c.text,fontSize:19,fontWeight:'700'}}>{food.name}</Text>
          <Text style={{color:c.muted}}>Một suất theo danh mục · {food.grams} g</Text>
          <View style={row}>{[0.5,1,1.5,2].map(factor=><View key={factor}>
            {button(number(factor)+' suất',()=>setAmount(String(food.grams*factor)),grams===food.grams*factor)}
          </View>)}</View>
          <View style={row}>
            <Text style={{color:c.text}}>Khối lượng (g)</Text>
            <TextInput style={{...input,flex:1}} accessibilityLabel="Khối lượng ăn được theo gam" selectTextOnFocus keyboardType="decimal-pad" value={amount} onChangeText={setAmount}/>
          </View>
          {totals?<View accessibilityLiveRegion="polite" style={{backgroundColor:c.sage,borderRadius:16,padding:14,gap:7}}>
            <Text style={{color:c.onSecondary,fontWeight:'700',fontSize:18}}>{number(totals.calories)} kcal · {price(food,grams)}</Text>
            <Text style={{color:c.onSecondary}}>Đạm {number(totals.proteinGrams)} g · Carb {number(totals.carbsGrams)} g · Béo {number(totals.fatGrams)} g</Text>
          </View>:<Text accessibilityRole="alert" style={{color:c.text}}>Nhập khối lượng lớn hơn 0 và không quá 10.000 g.</Text>}
          <Text style={{color:c.muted}}>Giá ước tính theo gram. Kiểm tra thành phần thực tế và dị ứng trước khi ăn. {food.allergens.length?'Lưu ý · '+food.allergens.join(', '):''}</Text>
          {onPick?button('Thêm vào bữa ăn',()=>{
            if(!totals||committed.current)return;
            committed.current=true;
            onPick({food:journalFood(catalog,food),quantityGrams:grams});
          },true,!totals):<Text style={{color:c.muted}}>Xác minh email để lưu món vào nhật ký.</Text>}
          {button('Chọn món khác',()=>{setSelected('');top();})}
        </>}
        {consented&&button('Tắt gửi ảnh tự động',()=>void run('pick',async signal=>{
          await AsyncStorage.removeItem(consentKey);
          if(!signal.aborted)setConsented(false);
        }))}
        {!food&&<View style={row}>
          {button(photo?'Chụp lại':'Chụp món ăn',()=>void pick('camera'),!photo)}
          {button('Chọn từ thư viện',()=>void pick('library'))}
        </View>}
      </>}
      <Pressable accessibilityRole="button" onPress={()=>{cancel();onManual();}} style={{minHeight:48,justifyContent:'center'}}>
        <Text style={{color:c.accent,textAlign:'center',fontWeight:'700'}}>Tra cứu thủ công</Text>
      </Pressable>
    </ScrollView>
  </View>;
}
