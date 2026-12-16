import React, {useState} from 'react';
import {Pressable, Text, View} from 'react-native';
import {MealEditor} from './MealEditor';
import type {MealInput} from '../services/foodCalculations';

// QA only. No user account, no journal service and no persistent meal storage.
export function VisionSandbox(){
  const [open,setOpen]=useState(false);
  const [meal,setMeal]=useState<MealInput>();
  return <View style={{flex:1,padding:24,gap:20,justifyContent:'center',backgroundColor:'#10261f'}}>
    <Text style={{fontSize:24,color:'white',fontWeight:'700'}}>EcoFit · Thử nhận diện 18+</Text>
    <Text style={{color:'white'}}>Bản thử riêng. Nút lưu chỉ hiển thị kết quả tạm trên máy. Không ghi vào nhật ký Firebase.</Text>
    {meal && <Text accessibilityLiveRegion="polite" style={{color:'white'}}>
      {meal.items?.map(item=>item.name).join(', ') || meal.name} · {meal.quantityGrams} g · {Math.round(meal.calories)} kcal
    </Text>}
    <Pressable accessibilityRole="button" onPress={()=>setOpen(true)} style={{padding:16,borderRadius:12,backgroundColor:'#b5f4c1'}}>
      <Text style={{textAlign:'center',fontWeight:'700'}}>Thử thêm bữa ăn</Text>
    </Pressable>
    {open && <MealEditor uid="vision-sandbox" busy={false} error="" onClose={()=>setOpen(false)}
      onSave={value=>{setMeal(value);setOpen(false);}}/>}
  </View>;
}
