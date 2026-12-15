import React,{useEffect,useRef,useState} from 'react';
import {Image,Pressable,Text,TextInput,View} from 'react-native';
import * as Picker from 'expo-image-picker';
import {manipulateAsync,SaveFormat} from 'expo-image-manipulator';
import {useTheme} from '../design/theme';
import type {Food} from '../services/foodCatalog';
import {recognize,visionOptions} from '../services/vision';

export function VisionPicker({foods,choose}:{foods:Food[];choose:(food:Food)=>void}){
  const {colors:c}=useTheme();
  const [open,setOpen]=useState(false);
  const [pin,setPin]=useState('');
  const [photo,setPhoto]=useState<{uri:string;data:string}>();
  const [message,setMessage]=useState('');
  const [result,setResult]=useState<ReturnType<typeof visionOptions>>([]);
  const [busy,setBusy]=useState(false);
  const active=useRef<AbortController|null>(null);
  useEffect(()=>()=>active.current?.abort(),[]);
  function close(){
    active.current?.abort();active.current=null;
    setOpen(false);setBusy(false);setMessage('');setResult([]);setPhoto(undefined);setPin('');
  }
  async function run(task:(signal:AbortSignal)=>Promise<void>){
    if(active.current)return;
    const request=new AbortController();
    active.current=request;setBusy(true);setMessage('');setResult([]);
    try {await task(request.signal);}
    catch(error){if(!request.signal.aborted)setMessage(error instanceof Error?error.message:'Hãy thử lại.');}
    finally{if(active.current===request){active.current=null;setBusy(false);}}
  }
  function pick(camera:boolean){
    void run(async signal=>{
      setPhoto(undefined);
      if(camera && !(await Picker.requestCameraPermissionsAsync()).granted)
        throw Error('Cần quyền camera để chụp. Bạn có thể chọn ảnh từ máy.');
      if(signal.aborted)return;
      const selected=await (camera?Picker.launchCameraAsync:Picker.launchImageLibraryAsync)({mediaTypes:['images'],exif:false});
      if(selected.canceled || signal.aborted)return;
      const {uri,width,height}=selected.assets[0];
      const actions=Math.max(width,height)>1024?[{resize:width>=height?{width:1024}:{height:1024}}]:[];
      const jpeg=await manipulateAsync(uri,actions,{compress:0.78,format:SaveFormat.JPEG,base64:true});
      if(!jpeg.base64)throw Error('Không đọc được ảnh.');
      if(!signal.aborted)setPhoto({uri:jpeg.uri,data:jpeg.base64});
    });
  }
  function submit(){
    if(!photo)return;
    void run(async signal=>{
      const value=await recognize(photo.data,pin,signal);
      if(!signal.aborted)setResult(visionOptions(value,foods));
    });
  }
  const button=(label:string,action:()=>void,primary=false,disabled=busy)=>
    <Pressable accessibilityRole="button" disabled={disabled} onPress={action}
      style={({pressed})=>({padding:14,minHeight:48,borderRadius:12,backgroundColor:primary?c.primary:c.secondary,opacity:disabled||pressed?0.55:1})}>
      <Text style={{color:primary?c.onAccent:c.onSecondary,fontWeight:'700',textAlign:'center'}}>{label}</Text>
    </Pressable>;
  if(!open)return button('Nhận diện món qua ảnh · QA',()=>setOpen(true));
  return <View style={{gap:10,padding:12,borderRadius:16,borderWidth:1,borderColor:c.border}}>
    <Text style={{color:c.text,fontWeight:'700',fontSize:17}}>Một ảnh · Một món chính</Text>
    <Text style={{color:c.muted}}>Thử nội bộ 18+. Chỉ chọn ảnh món ăn được phép chia sẻ, không có người hay thông tin riêng tư. Google có thể dùng ảnh để cải thiện dịch vụ miễn phí.</Text>
    {button('Chụp món ăn',()=>pick(true))}
    {button('Chọn từ thư viện',()=>pick(false))}
    {photo && <Image source={{uri:photo.uri}} resizeMode="contain" style={{height:160,borderRadius:12}}/>}
    {photo && !result.length && <>
      <TextInput accessibilityLabel="Mã ghép nối" secureTextEntry keyboardType="number-pad" maxLength={8}
        placeholder="Mã 8 số trên máy thử" placeholderTextColor={c.muted} editable={!busy}
        style={{padding:12,borderRadius:10,color:c.text,backgroundColor:c.input}} value={pin} onChangeText={setPin}/>
      {button('Tôi đủ 18 tuổi và đồng ý gửi ảnh tới Gemini',submit,true,busy||pin.length!==8)}
    </>}
    {(busy||message!=='')&&<Text accessibilityLiveRegion="polite" style={{color:c.text}}>{busy?'Đang xử lý ảnh…':message}</Text>}
    {!!result.length&&<Text style={{color:c.text}}>Kiểm tra món và khẩu phần trước khi thêm. Khối lượng gợi ý lấy từ danh mục EcoFit.</Text>}
    {result.map(group=><View key={group.label} style={{gap:8}}>
      <Text style={{color:c.text,fontWeight:'700'}}>{group.label}</Text>
      {!group.items.length&&<Text style={{color:c.muted}}>Danh mục trên máy chưa có món thuộc nhóm này.</Text>}
      {group.items.map(item=><View key={item.id}>{button(item.name+' · '+item.grams+' g',()=>choose(item))}</View>)}
    </View>)}
    {button('Đóng và tra cứu thủ công',close,false,false)}
  </View>;
}
