import React, { useState } from 'react';
import { KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useTheme } from '../design/theme';
import {FoodPicker,type FoodSelection} from './FoodPicker';
import { FOOD_CATALOG } from '../services/foodCatalog';
import { calculatePortion, FOOD_STATE_LABELS, parseNutritionNumber, quantityInGrams, validateMealInput,
  type MealInput, type MealType, type Nutrients } from '../services/foodCalculations';

const labels: Record<keyof Nutrients,string> = {calories:'Năng lượng (kcal)',proteinGrams:'Protein (g)',carbsGrams:'Carb (g)',fatGrams:'Fat (g)'};
type Props = { uid?:string; suggestion?:FoodSelection & {mealType:MealType}; initial?: MealInput; busy: boolean; error: string; onSave:(input:MealInput)=>void; onClose:()=>void };
export function MealEditor({uid,suggestion,initial,busy,error,onSave,onClose}:Props) {
  const {colors} = useTheme();
  const [name,setName] = useState(initial?.name ?? suggestion?.food.name ?? '');
  const [mealType,setMealType] = useState<MealType>(initial?.mealType ?? suggestion?.mealType ?? 'breakfast');
  const [picking,setPicking]=useState(false);
  const [selection,setSelection]=useState<FoodSelection|undefined>(suggestion);
  const [catalogMode,setCatalogMode] = useState(Boolean(initial?.basis||suggestion));
  const [amount,setAmount] = useState(String(initial?.quantityGrams??suggestion?.quantityGrams??''));
  const [unit,setUnit] = useState<'g'|'serving'>('g');
  const [values,setValues] = useState({calories:String(initial?.calories ?? ''),proteinGrams:String(initial?.proteinGrams ?? ''),carbsGrams:String(initial?.carbsGrams ?? ''),fatGrams:String(initial?.fatGrams ?? '')});
  const [localError,setLocalError] = useState('');
  const food = selection?.food ?? FOOD_CATALOG.find(f=>f.id===initial?.basis?.foodId);
  // Keep the historical snapshot unless the user explicitly picks a replacement.
  const basis = selection && food ? {
    foodId:food.id,state:food.state,source:food.source,per100g:food.per100g,
    ...(food.servingGrams?{servingGrams:food.servingGrams}:{}),
  } : initial?.basis;
  const servingGrams=basis?.servingGrams??food?.servingGrams;
  const grams = (()=>{try{return quantityInGrams(parseNutritionNumber(amount),unit,servingGrams);}catch{return NaN;}})();
  const nutrients = (()=>{try{return catalogMode && basis ? calculatePortion(basis.per100g,grams) : null;}catch{return null;}})();
  const fieldStyle = {padding:12,borderRadius:10,backgroundColor:colors.input,color:colors.text};
  const button = (label:string,action:()=>void,selected=false) => <Pressable accessibilityRole="button" disabled={busy} onPress={action}
    style={{padding:11,borderRadius:10,backgroundColor:selected?colors.primary:colors.input}}>
    <Text style={{color:selected?colors.onAccent:colors.text}}>{label}</Text></Pressable>;
  const save = () => {
    try {
      if (catalogMode && (!basis || !nutrients)) throw new Error('Chọn thực phẩm và nhập lượng ăn hợp lệ.');
      const manual = Object.fromEntries(Object.entries(values).map(([key,value])=>[key,parseNutritionNumber(value)])) as Nutrients;
      const input = validateMealInput({name,mealType,...(catalogMode?nutrients!:manual),
        ...(catalogMode?{quantityGrams:grams,basis}:amount.trim()?{quantityGrams:grams}:{})});
      setLocalError(''); onSave(input);
    } catch(err) {setLocalError(err instanceof Error?err.message:'Dữ liệu không hợp lệ.');}
  };
  return <Modal visible transparent animationType="slide" onRequestClose={()=>{if(picking)setPicking(false);else if(!busy)onClose();}}>
    <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={{flex:1,justifyContent:'center',backgroundColor:colors.scrim,padding:20}}>
      {picking?<FoodPicker uid={uid} onCancel={()=>setPicking(false)} onPick={next=>{
        setSelection(next);setName(next.food.name);setAmount(String(next.quantityGrams));
        setUnit('g');setCatalogMode(true);setPicking(false);setLocalError('');
      }}/> : <View style={{backgroundColor:colors.surface,padding:20,borderRadius:22,maxHeight:'90%'}}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:12}}>
          <Text style={{fontSize:21,fontFamily:'Manrope_800ExtraBold',color:colors.text}}>{initial?'Sửa bữa ăn':'Thêm bữa ăn hôm nay'}</Text>
          <View style={{flexDirection:'row',gap:8}}>{button('Nhập từ nhãn',()=>{if(catalogMode&&nutrients){
              setValues({calories:String(nutrients.calories),proteinGrams:String(nutrients.proteinGrams),carbsGrams:String(nutrients.carbsGrams),fatGrams:String(nutrients.fatGrams)});
              setAmount(String(grams));
            }
            setCatalogMode(false);setUnit('g');},!catalogMode)}{button('Tra cứu thực phẩm',()=>setPicking(true),catalogMode)}</View>
          {catalogMode && <>
            {basis && <>
              <Text style={{color:colors.muted}}>Dữ liệu trên 100 g · {FOOD_STATE_LABELS[basis.state]}</Text>
              <Pressable onPress={()=>void Linking.openURL(basis.source.url)}><Text style={{color:colors.accent,fontSize:12}}>{basis.source.title} · Đối chiếu {basis.source.accessedAt}</Text></Pressable>
            </>}
          </>}
          <TextInput editable={!busy} accessibilityLabel="Tên món ăn" placeholder="Tên món ăn" placeholderTextColor={colors.muted} value={name} onChangeText={setName} style={fieldStyle}/>
          <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{(['breakfast','lunch','dinner','snack'] as MealType[]).map(type=><View key={type}>{button(({breakfast:'Sáng',lunch:'Trưa',dinner:'Tối',snack:'Phụ'})[type],()=>setMealType(type),mealType===type)}</View>)}</View>
          <Text style={{color:colors.text}}>{catalogMode?'Lượng thực phẩm':'Khối lượng khẩu phần (g, tùy chọn)'}</Text>
          <TextInput editable={!busy} accessibilityLabel="Lượng ăn" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} style={fieldStyle}/>
          {catalogMode && <View style={{flexDirection:'row',gap:8}}>{button('Gram',()=>{if(unit!=='g'){setAmount(Number.isFinite(grams)?String(grams):'');setUnit('g');}},unit==='g')}{servingGrams && button(food?.servingLabel ?? `1 suất (${servingGrams} g)`,()=>{if(unit!=='serving'){setAmount(Number.isFinite(grams)?String(grams/servingGrams):'');setUnit('serving');}},unit==='serving')}</View>}
          {catalogMode ? <Text style={{color:colors.text}}>{nutrients ? `${grams.toLocaleString('vi-VN')} g → ${nutrients.calories.toLocaleString('vi-VN',{maximumFractionDigits:1})} kcal · P ${nutrients.proteinGrams.toFixed(1)} · C ${nutrients.carbsGrams.toFixed(1)} · F ${nutrients.fatGrams.toFixed(1)} g` : 'Nhập lượng ăn để tính dinh dưỡng.'}</Text>
            : (Object.keys(labels) as (keyof Nutrients)[]).map(key=><View key={key} style={{gap:5}}><Text style={{color:colors.muted}}>{labels[key]} cho toàn bộ khẩu phần</Text><TextInput editable={!busy} accessibilityLabel={labels[key]} keyboardType="decimal-pad" value={values[key]} onChangeText={value=>setValues(prev=>({...prev,[key]:value}))} style={fieldStyle}/></View>)}
          {!catalogMode && <Text style={{color:colors.muted,fontSize:12}}>Nhập số trên nhãn hoặc nguồn bạn đã kiểm tra cho lượng ăn này. Màn quét hiện chưa nhận diện được món.</Text>}
          {!!(localError||error) && <Text accessibilityRole="alert" style={{color:'#ff8d88'}}>{localError||error}</Text>}
          {button(busy?'Đang lưu...':'Lưu bữa ăn',save,true)}{button('Hủy',onClose)}
        </ScrollView>
      </View>}
    </KeyboardAvoidingView>
  </Modal>;
}
