import React, {useEffect, useMemo, useState} from 'react';
import {Pressable, ScrollView, Text, TextInput, View} from 'react-native';
import {useTheme} from '../design/theme';
import type {Firestore} from 'firebase/firestore';
import {loadCatalog, offlineCatalog} from '../services/catalogStore';
import {portion, searchFoods, states, type Food, type Macros} from '../services/foodCatalog';

const vendors:Record<string,string> = {
  daHuong:'Cơm Dạ Hương', bich:'Mì Quảng Bích', ly:'Cơm Gà 9 Ly',
  choux:'Xôi Mẹ Choux', tuyloan:'HTX Túy Loan',
};
function price(f:Food) {
  const p=f.price;
  if (!p) return 'Chưa có giá Đà Nẵng';
  return p.vnd.toLocaleString('vi-VN')+' đ / '+(p.unit==='portion'?'suất':p.packageGrams+' g');
}
type Pick = Macros & {name:string;quantityGrams:number};
export function FoodPicker({onPick,onCancel,emulator}:{emulator?:Firestore;onPick:(meal:Pick)=>void;onCancel:()=>void}) {
  const {colors:c}=useTheme();
  const [query,setQuery]=useState('');
  const [limit,setLimit]=useState(20);
  const [item,select]=useState<Food|null>(null);
  const [amount,setAmount]=useState('');
  const [catalog,setCatalog]=useState(offlineCatalog);
  useEffect(()=>{
    let active=true;
    void loadCatalog(next=>{if (active) setCatalog(next);},emulator);
    return ()=>{active=false;};
  },[emulator]);
  const results=useMemo(()=>searchFoods(catalog,query),[catalog,query]);
  const grams=/^\d+([.,]\d+)?$/.test(amount)?Number(amount.replace(',','.')):0;
  const totals=item && grams>0 && grams<=10000 ? portion(item,grams) : null;
  const input={padding:12,borderRadius:10,backgroundColor:c.input,color:c.text,borderWidth:1,borderColor:c.border};
  const button=(title:string,press:()=>void,primary=false)=>(
    <Pressable accessibilityRole="button" onPress={press} style={({pressed})=>({
      padding:14,borderRadius:12,backgroundColor:primary?c.primary:c.secondary,opacity:pressed?0.7:1})}>
      <Text style={{textAlign:'center',color:primary?c.onAccent:c.onSecondary,fontWeight:'700'}}>{title}</Text>
    </Pressable>
  );
  return <ScrollView keyboardShouldPersistTaps="handled" style={{flexGrow:0,backgroundColor:c.surface,borderRadius:22}}
      contentContainerStyle={{padding:18,gap:12}}>
    <Text style={{fontSize:20,fontWeight:'700',color:c.text}}>{item?.name ?? 'Tra cứu thực phẩm'}</Text>
    {!item ? <>
      <TextInput accessibilityLabel="Tìm thực phẩm" placeholder="Thử “mi quang”, “ức gà”, “cơm”…"
        placeholderTextColor={c.muted} value={query} onChangeText={v=>{setQuery(v);setLimit(20);}} style={input}/>
      {button('Trở lại nhập tay',onCancel)}
      <Text style={{color:c.muted}}>{results.length} kết quả · Giá tham khảo tại Đà Nẵng</Text>
      {results.slice(0,limit).map(f=><Pressable key={f.id} accessibilityRole="button"
        onPress={()=>{select(f);setAmount(String(f.grams));}}
        style={({pressed})=>({borderBottomWidth:1,borderColor:c.border,paddingVertical:10,gap:4,opacity:pressed?0.6:1})}>
        <Text style={{color:c.text,fontSize:16,fontWeight:'600'}}>{f.name}</Text>
        <Text style={{color:c.muted}}>{states[f.state]} · {Math.round(f.calories)} kcal / {f.grams} g</Text>
        <Text style={{color:f.price?c.accent:c.muted}}>{price(f)}</Text>
      </Pressable>)}
      {!results.length && <Text style={{color:c.text}}>Thử từ khóa khác hoặc nhập món thủ công.</Text>}
      {results.length>limit && button('Xem thêm',()=>setLimit(limit+20))}
    </> : <>
      {button('Chọn món khác',()=>select(null))}
      <Text style={{color:c.text}}>{states[item.state]} · Mốc tính {item.grams} g</Text>
      <Text style={{color:c.muted}}>{item.parts
        ? 'Công thức EcoFit ước tính, không phải số đo của quán. '+item.parts.map(p=>catalog.foods.find(f=>f.id===p.id)?.name+' '+p.grams+' g').join(', ')
        : 'USDA SR28 · '+item.id+' · '+item.source}</Text>
      <Text style={{color:c.muted}}>{price(item)}{item.price && (' · '+(vendors[item.price.seller] ?? item.price.seller)+' · '+
        (item.price.observed ?? 'tra cứu '+item.price.checked))}</Text>
      <Text style={{color:c.muted}}>Dị ứng cần kiểm tra thêm{item.allergens.length ? ' · '+item.allergens.join(', ') : ''}</Text>
      <Text style={{color:c.text}}>Khối lượng ăn được (g)</Text>
      <TextInput accessibilityLabel="Khối lượng ăn được theo gam" value={amount} onChangeText={setAmount}
        keyboardType="decimal-pad" selectTextOnFocus style={input}/>
      {totals ? <>
        <View style={{backgroundColor:c.secondary,borderRadius:12,padding:14,gap:6}}>
          <Text style={{color:c.onSecondary,fontSize:21,fontWeight:'700'}}>{totals.calories} kcal</Text>
          <Text style={{color:c.onSecondary}}>Đạm {totals.proteinGrams} g · Carb {totals.carbsGrams} g · Béo {totals.fatGrams} g</Text>
        </View>
        {button('Điền vào nhật ký',()=>onPick({...totals,name:item.name,quantityGrams:grams}),true)}
      </> : <Text style={{color:c.text}}>Nhập lượng lớn hơn 0 và không quá 10.000 g.</Text>}
    </>}
  </ScrollView>;
}
