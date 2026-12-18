import React,{useEffect,useState} from 'react';
import {Pressable,Text,TextInput,View} from 'react-native';
import {MealEditor} from './MealEditor';
import {auth} from '../services/auth';
import {observeAuth,loginUser,logoutUser} from '../services/authService';
import type {MealInput} from '../services/foodCalculations';

// QA only: a verified Firebase account is required, but meals are never persisted.
export function VisionSandbox(){
  const [user,setUser]=useState(auth.currentUser),[open,setOpen]=useState(false),[meal,setMeal]=useState<MealInput>();
  const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
  useEffect(()=>observeAuth(next=>{setUser(next);setOpen(false);setMeal(undefined);}),[]);
  async function login(){
    if(busy)return;setBusy(true);setError('');
    try{await loginUser(email,password);setPassword('');}
    catch{setError('Chưa đăng nhập được. Kiểm tra email, mật khẩu và xác minh email trước khi thử lại.');}
    finally{setBusy(false);}
  }
  const field={padding:14,borderRadius:12,backgroundColor:'#fff',color:'#10261f'};
  return <View style={{flex:1,padding:24,gap:20,justifyContent:'center',backgroundColor:'#10261f'}}>
    <Text style={{fontSize:24,color:'white',fontWeight:'700'}}>EcoFit · Thử nhận diện 18+</Text>
    <Text style={{color:'white'}}>Đăng nhập bằng tài khoản thử đã xác minh email. Nút lưu chỉ hiển thị kết quả tạm trên máy, không ghi vào nhật ký Firebase.</Text>
    {!user?.emailVerified?<>
      <TextInput accessibilityLabel="Email tài khoản thử" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="Email" style={field}/>
      <TextInput accessibilityLabel="Mật khẩu tài khoản thử" value={password} onChangeText={setPassword} secureTextEntry placeholder="Mật khẩu" style={field}/>
      {!!error&&<Text accessibilityRole="alert" style={{color:'white'}}>{error}</Text>}
      <Pressable accessibilityRole="button" disabled={busy} onPress={()=>void login()} style={{padding:16,borderRadius:12,backgroundColor:'#b5f4c1'}}>
        <Text style={{textAlign:'center',fontWeight:'700'}}>{busy?'Đang đăng nhập...':'Đăng nhập tài khoản thử'}</Text>
      </Pressable>
    </>:<>
      {meal&&<Text accessibilityLiveRegion="polite" style={{color:'white'}}>{meal.items?.map(item=>item.name).join(', ')||meal.name} · {meal.quantityGrams} g · {Math.round(meal.calories)} kcal</Text>}
      <Pressable accessibilityRole="button" onPress={()=>setOpen(true)} style={{padding:16,borderRadius:12,backgroundColor:'#b5f4c1'}}><Text style={{textAlign:'center',fontWeight:'700'}}>Thử thêm bữa ăn</Text></Pressable>
      <Pressable accessibilityRole="button" onPress={()=>void logoutUser().catch(()=>setError('Chưa đăng xuất được. Hãy thử lại.'))} style={{padding:12}}><Text style={{color:'white',textAlign:'center'}}>Đăng xuất tài khoản thử</Text></Pressable>
      {open&&<MealEditor key={user.uid} uid={user.uid} busy={false} error="" onClose={()=>setOpen(false)} onSave={value=>{setMeal(value);setOpen(false);}}/>}
    </>}
  </View>;
}
