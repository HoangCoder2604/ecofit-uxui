import React, {useEffect, useMemo, useState} from 'react';
import {Keyboard, Platform, Pressable, ScrollView, Text, TextInput, View} from 'react-native';
import {useTheme} from '../design/theme';
import type {Firestore} from 'firebase/firestore';
import {useFoodPrices} from '../services/useFoodPrices';
import {conversionNote,priceNotice,priceUnit,reviewPrices,sourceLabel} from '../services/budget';
import {vietnamDateKey} from '../services/vietnamDate';
import {PriceEditor} from './PriceEditor';
import {allergenDetails, formatPriceInput, readPriceRange, journalFood, portion, priceDates, searchFoods, roles, states, type Food} from '../services/foodCatalog';

export const Vision = __DEV__ && Platform.OS==='android' && process.env.EXPO_PUBLIC_VISION_QA==='1'
  ? (require('./VisionPicker') as typeof import('./VisionPicker')).VisionPicker : null;

function price(f:Food) {
  const p=f.price;
  if (!p) return 'Chưa có giá Đà Nẵng';
  return sourceLabel(f)+' · '+p.vnd.toLocaleString('vi-VN')+' đ / '+priceUnit(f);
}
export type FoodSelection = {food:ReturnType<typeof journalFood>;quantityGrams:number};
export function FoodPicker({onPick,onCancel,emulator,uid,embedded=false,searchQuery}:{uid?:string;emulator?:Firestore;embedded?:boolean;searchQuery?:string;onPick?:(meal:FoodSelection)=>void;onCancel:()=>void}) {
  const {colors:c}=useTheme();
  const [localQuery,setQuery]=useState('');
  const query=searchQuery??localQuery;
  const [scanning,setScanning]=useState(false);
  const [expanded,setExpanded]=useState(false);
  const [low,setLow]=useState('');
  const [high,setHigh]=useState('');
  const {range,warning}=useMemo(()=>readPriceRange(low,high),[low,high]);
  const [limit,setLimit]=useState(20);
  const [id,select]=useState<string|null>(null);
  const [amount,setAmount]=useState('');
  useEffect(()=>{if(searchQuery!==undefined){select(null);setLimit(20);}},[searchQuery]);
  const {catalog,status,save,ready,error}=useFoodPrices(uid,emulator);
  const item=catalog.foods.find(f=>f.id===id);
  const allergy=useMemo(()=>item?allergenDetails(item,catalog):null,[item,catalog]);
  const today=vietnamDateKey();
  const reviews=useMemo(()=>reviewPrices(catalog,today),[catalog,today]);
  const notice=item?priceNotice(reviews.get(item.id)!):'';
  const results=useMemo(()=>warning?[]:searchFoods(catalog,query,range),[catalog,query,range,warning]);
  const grams=/^\d+([.,]\d+)?$/.test(amount)?Number(amount.replace(',','.')):0;
  const totals=item && grams>0 && grams<=10000 ? portion(item,grams) : null;
  const input={padding:12,borderRadius:10,backgroundColor:c.input,color:c.text,borderWidth:1,borderColor:c.border};
  const button=(title:string,press:()=>void,primary=false)=>(
    <Pressable accessibilityRole="button" onPress={press} style={({pressed})=>({
      padding:14,borderRadius:12,backgroundColor:primary?c.primary:c.secondary,opacity:pressed?0.7:1})}>
      <Text style={{textAlign:'center',color:primary?c.onAccent:c.onSecondary,fontWeight:'700'}}>{title}</Text>
    </Pressable>
  );
  if(scanning && Vision && uid && typeof onPick==='function') return <Vision key={uid} uid={uid} onPick={onPick}
    onManual={()=>setScanning(false)} onClose={onCancel}/>;
  return <ScrollView key={item?.id??'list'} keyboardShouldPersistTaps="handled" style={{height:item?undefined:"100%",flexGrow:0,backgroundColor:c.surface,borderRadius:22}}
      contentContainerStyle={{padding:18,gap:12}}>
    {(!embedded||item)&&<Text style={{fontSize:20,fontWeight:'700',color:c.text}}>{item?.name ?? 'Tra cứu thực phẩm'}</Text>}
    {!item ? <>
      <Text style={{color:c.muted}}>Đà Nẵng · v{catalog.version} · {status}</Text>
      {!embedded && Vision && uid && typeof onPick==='function' && button('Nhận diện món qua ảnh',()=>setScanning(true))}
      {!embedded&&<TextInput accessibilityLabel="Tìm thực phẩm" placeholder="Thử “mi quang”, “ức gà”, “cơm”…"
        placeholderTextColor={c.muted} value={query} onChangeText={v=>{setQuery(v);setLimit(20);}} style={input}/>}
      <View style={{borderWidth:1,borderColor:range?c.accent:c.border,borderRadius:14,paddingHorizontal:12}}>
        <Pressable accessibilityRole="button" accessibilityState={{expanded:expanded}}
          onPress={()=>{Keyboard.dismiss();setExpanded(!expanded);}}
          style={{minHeight:48,flexDirection:'row',alignItems:'center',gap:8}}>
          <Text style={{fontWeight:'600',color:c.text}}>Bộ lọc giá</Text>
          <Text style={{flex:1,textAlign:'right',color:range?c.accent:c.muted}}>
            {warning?'Kiểm tra giá':range?low+' – '+high+' đ':'Tất cả'}
          </Text>
          <Text style={{color:c.muted}}>{expanded?'▲':'▼'}</Text>
        </Pressable>
        {expanded&&<>
          <View style={{flexDirection:'row',gap:10}}>
            {(['Giá tối thiểu','Giá tối đa'] as const).map((label,i)=>
              <View key={label} style={{flex:1,gap:6}}>
                <Text style={{color:c.text,fontSize:13}}>{label} (đ)</Text>
                <TextInput accessibilityLabel={label} keyboardType="number-pad" selectTextOnFocus
                  placeholder={i?'50.000':'0'} placeholderTextColor={c.muted} style={input}
                  value={i?high:low} onChangeText={v=>{
                    const next=formatPriceInput(v);
                    (i?setHigh:setLow)(next);
                    setLimit(20);
                  }}/>
              </View>)}
          </View>
          <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
            <Text style={{flex:1,color:c.muted,fontSize:12}}>Theo giá mỗi suất, gói hoặc khối lượng hiển thị.</Text>
            <Pressable accessibilityRole="button" disabled={!low&&!high}
              onPress={()=>{Keyboard.dismiss();setLow('');setHigh('');setLimit(20);}}
              style={{minHeight:48,justifyContent:'center',paddingHorizontal:4}}>
              <Text style={{color:low||high?c.accent:c.muted,fontWeight:'600'}}>Xóa bộ lọc</Text>
            </Pressable>
          </View>
        </>}
      </View>
      {warning&&<Text accessibilityLiveRegion="polite" style={{color:c.text}}>{warning}</Text>}
      {!embedded&&button(onPick?'Trở lại bữa ăn':'Đóng tra cứu',onCancel)}
      {!warning&&<Text accessibilityLiveRegion="polite" style={{color:c.muted}}>{results.length} kết quả · Giá tham khảo tại Đà Nẵng</Text>}
      {results.slice(0,limit).map(f=><Pressable key={f.id} accessibilityRole="button"
        onPress={()=>{select(f.id);setAmount(String(f.grams));}}
        style={({pressed})=>({borderBottomWidth:1,borderColor:c.border,paddingVertical:10,gap:4,opacity:pressed?0.6:1})}>
        <Text style={{color:c.text,fontSize:16,fontWeight:'600'}}>{f.name}</Text>
        <Text style={{color:c.muted}}>{f.parts?roles[f.role]:states[f.state]} · {Math.round(f.calories)} kcal / {f.grams} g</Text>
        <Text style={{color:f.price?c.accent:c.muted}}>{price(f)}</Text>
      </Pressable>)}
      {!warning && !results.length && <Text style={{color:c.text}}>Thử từ khóa khác hoặc điều chỉnh khoảng giá.</Text>}
      {results.length>limit && button('Xem thêm',()=>setLimit(limit+20))}
    </> : <>
      {button('Chọn món khác',()=>select(null))}
      <Text style={{color:c.text}}>{states[item.state]} · Mốc tính {item.grams} g</Text>
      <Text style={{color:c.muted}}>{item.parts
        ? 'Công thức EcoFit ước tính, không phải số đo của quán. '+item.parts.map(p=>catalog.foods.find(f=>f.id===p.id)?.name+' '+p.grams+' g').join(', ')
        : 'USDA SR28 · '+item.id+' · '+item.source}</Text>
      <Text style={{color:c.muted}}>{price(item)}</Text>
      {item.price?.product && !item.price.kind && <Text style={{color:c.muted}}>Sản phẩm tham khảo · {item.price.product} · Ghi nhận {item.price.observed}</Text>}
      {item.id==='bm-cha-bong' && <Text style={{color:c.muted}}>Dùng thịt heo quay và đường để ước tính phần chà bông.</Text>}
      {!!notice && <Text style={{color:c.text}}>{notice}</Text>}
      {item.price && !item.price.kind && <Text style={{color:c.muted,fontSize:13}}>{priceDates(item)}</Text>}
      {item.price?.kind==='estimate'&&<Text style={{color:c.muted}}>{item.parts?'Chi phí nguyên liệu dùng cho một suất, chưa tính điện, gas và hao hụt.':conversionNote(item,catalog)||'Mức dự trù cho 100 g, chưa có báo giá trực tiếp.'}</Text>}
      {ready&&<PriceEditor food={item} save={save}/>}
      {!!error&&<Text style={{color:c.text}}>{error}</Text>}
      {allergy&&<View style={{borderWidth:1,borderColor:c.border,borderRadius:14,padding:12,gap:6}}>
        <Text style={{color:c.text,fontWeight:'700'}}>Lưu ý dị ứng · Chưa xác minh</Text>
        {allergy.warnings.length ? allergy.warnings.map(w=>
          <Text key={w.label} style={{color:c.text}}>• {w.label}{item.parts?' — '+w.ingredients.join(', '):''}</Text>
        ) : <Text style={{color:c.text}}>Chưa ghi nhận nhóm gây dị ứng trong dữ liệu hiện có. Vẫn có thể có thành phần chưa rõ.</Text>}
        {!!allergy.check.length&&<Text style={{color:c.muted}}>Cần kiểm tra nhãn hoặc cách làm của {allergy.check.join(', ')}.</Text>}
        <Text style={{color:c.muted}}>{allergy.scope==='menu'
          ? 'Thành phần theo công thức ước tính. Hãy hỏi quán về nguyên liệu, gia vị và nguy cơ tiếp xúc chéo.'
          : 'Kiểm tra thành phần thực tế và nguy cơ tiếp xúc chéo trước khi dùng.'}</Text>
        {allergy.checkedAt&&<Text style={{color:c.muted,fontSize:13}}>EcoFit rà soát dữ liệu ngày {allergy.checkedAt}</Text>}
      </View>}
      <Text style={{color:c.text}}>Khối lượng ăn được (g)</Text>
      <TextInput accessibilityLabel="Khối lượng ăn được theo gam" value={amount} onChangeText={setAmount}
        keyboardType="decimal-pad" selectTextOnFocus style={input}/>
      {totals ? <>
        <View style={{backgroundColor:c.secondary,borderRadius:12,padding:14,gap:6}}>
          {Vision && item.price?.unit==='portion' && <Text style={{color:c.onSecondary}}>
            Ước tính theo khối lượng · {Math.round(item.price.vnd*grams/item.grams).toLocaleString('vi-VN')} đ
          </Text>}
          <Text style={{color:c.onSecondary,fontSize:21,fontWeight:'700'}}>{totals.calories} kcal</Text>
          <Text style={{color:c.onSecondary}}>Đạm {totals.proteinGrams} g · Carb {totals.carbsGrams} g · Béo {totals.fatGrams} g</Text>
        </View>
        {onPick&&button('Điền vào nhật ký',()=>onPick({food:journalFood(catalog,item),quantityGrams:grams}),true)}
      </> : <Text style={{color:c.text}}>Nhập lượng lớn hơn 0 và không quá 10.000 g.</Text>}
    </>}
  </ScrollView>;
}
