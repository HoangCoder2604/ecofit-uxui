import React, { useState } from 'react';
import { KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useTheme } from '../design/theme';
import { FOOD_CATALOG } from '../services/foodCatalog';
import { calculatePortion, FOOD_STATE_LABELS, parseNutritionNumber, quantityInGrams, validateMealInput,
  type MealInput, type MealType, type Nutrients } from '../services/foodCalculations';

const labels: Record<keyof Nutrients,string> = {calories:'Năng lượng (kcal)',proteinGrams:'Protein (g)',carbsGrams:'Carb (g)',fatGrams:'Fat (g)'};
type Props = { initial?: MealInput; busy: boolean; error: string; onSave:(input:MealInput)=>void; onClose:()=>void };
export function MealEditor({initial,busy,error,onSave,onClose}:Props) {
  const {colors} = useTheme();
  const [name,setName] = useState(initial?.name ?? '');
  const [mealType,setMealType] = useState<MealType>(initial?.mealType ?? 'breakfast');
  const [foodId,setFoodId] = useState(initial?.basis?.foodId ?? '');
  const [catalogMode,setCatalogMode] = useState(Boolean(initial?.basis));
  const [amount,setAmount] = useState(initial?.quantityGrams==null?'':String(initial.quantityGrams));
  const [unit,setUnit] = useState<'g'|'serving'>('g');
  const [values,setValues] = useState({calories:String(initial?.calories ?? ''),proteinGrams:String(initial?.proteinGrams ?? ''),carbsGrams:String(initial?.carbsGrams ?? ''),fatGrams:String(initial?.fatGrams ?? '')});
  const [localError,setLocalError] = useState('');
  const food = FOOD_CATALOG.find(f=>f.id===foodId);
  // Edits use the saved basis, so a future catalog revision cannot rewrite history.
  const basis = initial?.basis?.foodId===foodId ? initial.basis : food ? {foodId:food.id,state:food.state,source:food.source,per100g:food.per100g} : undefined;
  const grams = (()=>{try{return quantityInGrams(parseNutritionNumber(amount),unit,food?.servingGrams);}catch{return NaN;}})();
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
  return <Modal visible transparent animationType="slide" onRequestClose={()=>{if(!busy)onClose();}}>
    <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={{flex:1,justifyContent:'center',backgroundColor:colors.scrim,padding:20}}>
      <View style={{backgroundColor:colors.surface,padding:20,borderRadius:22,maxHeight:'90%'}}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:12}}>
          <Text style={{fontSize:21,fontFamily:'Manrope_800ExtraBold',color:colors.text}}>{initial?'Sửa bữa ăn':'Thêm bữa ăn hôm nay'}</Text>
          <View style={{flexDirection:'row',gap:8}}>{button('Nhập từ nhãn',()=>{setCatalogMode(false);setAmount(initial?.quantityGrams?String(initial.quantityGrams):'');setUnit('g');},!catalogMode)}{button('Chọn thực phẩm',()=>setCatalogMode(true),catalogMode)}</View>
          {catalogMode && <>
            {FOOD_CATALOG.map(item=><View key={item.id}>{button(`${item.name} · ${FOOD_STATE_LABELS[item.state]}`,()=>{setFoodId(item.id);setName(item.name);setAmount('100');setUnit('g');},foodId===item.id)}</View>)}
            {basis && <>
              <Text style={{color:colors.muted}}>Dữ liệu trên 100 g · {FOOD_STATE_LABELS[basis.state]}</Text>
              <Pressable onPress={()=>void Linking.openURL(basis.source.url)}><Text style={{color:colors.accent,fontSize:12}}>{basis.source.title} · Đối chiếu {basis.source.accessedAt}</Text></Pressable>
            </>}
          </>}
          <TextInput editable={!busy} accessibilityLabel="Tên món ăn" placeholder="Tên món ăn" placeholderTextColor={colors.muted} value={name} onChangeText={setName} style={fieldStyle}/>
          <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{(['breakfast','lunch','dinner','snack'] as MealType[]).map(type=><View key={type}>{button(({breakfast:'Sáng',lunch:'Trưa',dinner:'Tối',snack:'Phụ'})[type],()=>setMealType(type),mealType===type)}</View>)}</View>
          <Text style={{color:colors.text}}>{catalogMode?'Lượng thực phẩm':'Khối lượng khẩu phần (g, tùy chọn)'}</Text>
          <TextInput editable={!busy} accessibilityLabel="Lượng ăn" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} style={fieldStyle}/>
          {catalogMode && <View style={{flexDirection:'row',gap:8}}>{button('Gram',()=>setUnit('g'),unit==='g')}{food?.servingGrams && button(food.servingLabel ?? `Phần ${food.servingGrams} g`,()=>setUnit('serving'),unit==='serving')}</View>}
          {catalogMode ? <Text style={{color:colors.text}}>{nutrients ? `${grams.toLocaleString('vi-VN')} g → ${nutrients.calories.toLocaleString('vi-VN',{maximumFractionDigits:1})} kcal · P ${nutrients.proteinGrams.toFixed(1)} · C ${nutrients.carbsGrams.toFixed(1)} · F ${nutrients.fatGrams.toFixed(1)} g` : 'Nhập lượng ăn để tính dinh dưỡng.'}</Text>
            : (Object.keys(labels) as (keyof Nutrients)[]).map(key=><View key={key} style={{gap:5}}><Text style={{color:colors.muted}}>{labels[key]} cho toàn bộ khẩu phần</Text><TextInput editable={!busy} accessibilityLabel={labels[key]} keyboardType="decimal-pad" value={values[key]} onChangeText={value=>setValues(prev=>({...prev,[key]:value}))} style={fieldStyle}/></View>)}
          {!catalogMode && <Text style={{color:colors.muted,fontSize:12}}>Nhập số trên nhãn hoặc nguồn bạn đã kiểm tra cho lượng ăn này. Màn quét hiện chưa nhận diện được món.</Text>}
          {!!(localError||error) && <Text accessibilityRole="alert" style={{color:'#ff8d88'}}>{localError||error}</Text>}
          {button(busy?'Đang lưu...':'Lưu bữa ăn',save,true)}{button('Hủy',onClose)}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}
