import React, {useEffect, useMemo, useState} from 'react';
import {Pressable, ScrollView, Text, TextInput, View} from 'react-native';
import {useTheme} from '../design/theme';
import type {Firestore} from 'firebase/firestore';
import {loadCatalog, offlineCatalog} from '../services/catalogStore';
import {portion, searchFoods, roles, states, type Food, type Macros} from '../services/foodCatalog';

const vendors:Record<string,string> = {
  hanh:'Hạnh Vegan', cuon203:'Bánh Cuốn Nóng 203', sen:'Bếp Mẹ Sen',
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
  const [budget,setBudget]=useState<number>();
  const [limit,setLimit]=useState(20);
  const [item,select]=useState<Food|null>(null);
  const [amount,setAmount]=useState('');
  const [catalog,setCatalog]=useState(offlineCatalog);
  const [status,setStatus]=useState('Đang kiểm tra cập nhật…');
  useEffect(()=>{
    let active=true;
    void loadCatalog(next=>{if (active) setCatalog(next);},emulator).then(result=>{
      if (!active) return;
      setStatus(result==='updated' || result==='unchanged' ? 'Đã đồng bộ' :
        result==='invalid' ? 'Bỏ qua bản cập nhật lỗi' : 'Dùng dữ liệu trên máy');
    });
    return ()=>{active=false;};
  },[emulator]);
  const results=useMemo(()=>searchFoods(catalog,query,budget),[catalog,query,budget]);
  const grams=/^\d+([.,]\d+)?$/.test(amount)?Number(amount.replace(',','.')):0;
  const totals=item && grams>0 && grams<=10000 ? portion(item,grams) : null;
  const input={padding:12,borderRadius:10,backgroundColor:c.input,color:c.text,borderWidth:1,borderColor:c.border};
  const button=(title:string,press:()=>void,primary=false)=>(
    <Pressable accessibilityRole="button" onPress={press} style={({pressed})=>({
      padding:14,borderRadius:12,backgroundColor:primary?c.primary:c.secondary,opacity:pressed?0.7:1})}>
      <Text style={{textAlign:'center',color:primary?c.onAccent:c.onSecondary,fontWeight:'700'}}>{title}</Text>
    </Pressable>
  );
  return <ScrollView key={item?.id??'list'} keyboardShouldPersistTaps="handled" style={{height:item?undefined:"100%",flexGrow:0,backgroundColor:c.surface,borderRadius:22}}
      contentContainerStyle={{padding:18,gap:12}}>
    <Text style={{fontSize:20,fontWeight:'700',color:c.text}}>{item?.name ?? 'Tra cứu thực phẩm'}</Text>
    {!item ? <>
      <Text style={{color:c.muted}}>Đà Nẵng · v{catalog.version} · {status}</Text>
      <TextInput accessibilityLabel="Tìm thực phẩm" placeholder="Thử “mi quang”, “ức gà”, “cơm”…"
        placeholderTextColor={c.muted} value={query} onChangeText={v=>{setQuery(v);setLimit(20);}} style={input}/>
      <Text style={{color:c.text}}>Giá một suất món chính</Text>
      <View style={{flexDirection:'row',gap:6}}>
        {[0,20000,25000,30000].map(v=>{
          const active=(budget??0)===v;
          return <Pressable key={v} accessibilityRole="button" accessibilityState={{selected:active}}
            onPress={()=>{setBudget(v||undefined);setLimit(20);}}
            style={{flex:1,minHeight:44,alignItems:'center',justifyContent:'center',borderRadius:12,
              backgroundColor:active?c.primary:c.secondary}}>
            <Text style={{fontWeight:'600',color:active?c.onAccent:c.onSecondary}}>{v?'≤ '+v/1000+'k':'Tất cả'}</Text>
          </Pressable>;
        })}
      </View>
      {button('Trở lại nhập tay',onCancel)}
      <Text style={{color:c.muted}}>{results.length} kết quả · Giá tham khảo tại Đà Nẵng</Text>
      {results.slice(0,limit).map(f=><Pressable key={f.id} accessibilityRole="button"
        onPress={()=>{select(f);setAmount(String(f.grams));}}
        style={({pressed})=>({borderBottomWidth:1,borderColor:c.border,paddingVertical:10,gap:4,opacity:pressed?0.6:1})}>
        <Text style={{color:c.text,fontSize:16,fontWeight:'600'}}>{f.name}</Text>
        <Text style={{color:c.muted}}>{f.parts?roles[f.role]:states[f.state]} · {Math.round(f.calories)} kcal / {f.grams} g</Text>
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
        (item.price.observed ?? 'chưa rõ ngày báo giá, cần kiểm tra lại'))}</Text>
      <Text style={{color:c.muted}}>Chưa xác minh dị ứng với nơi bán. Thành phần cần lưu ý{item.allergens.length ? ' · '+item.allergens.join(', ') : ' chưa rõ'}</Text>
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
