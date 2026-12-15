import React,{useMemo,useState} from 'react';
import {Pressable,ScrollView,Text,TextInput,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useTheme} from '../design/theme';
import {money,priceNotice,reviewPrices,sourceLabel,validPrice,type PlanOptions,type PlanPreference} from '../services/budget';
import {useFoodPrices} from '../services/useFoodPrices';
import {vietnamDateKey} from '../services/vietnamDate';
import {journalFood} from '../services/foodCatalog';
import type {FoodSelection} from './FoodPicker';
import {recommendPlans} from '../services/mealPlanner';
import {validatePlan} from '../services/planValidation';
import {calculateMacroTargets} from '../services/healthCalculations';
import {PriceEditor} from './PriceEditor';

type Props={uid?:string;fields:Record<string,string>;target:number;paused:boolean;
  back:()=>void;onProfile?:()=>void;onPick?:(meal:FoodSelection,index:number)=>void};
export function BudgetPlanner({uid,fields,target,paused,back,onProfile,onPick}:Props){
  const {colors:c}=useTheme();
  const insets=useSafeAreaInsets();
  const {catalog,status,save,ready,error}=useFoodPrices(uid,undefined,paused);
  const [input,setInput]=useState(fields.dailyBudgetVnd||'70000');
  const [buyOnly,setBuy]=useState(false);
  const dietKey=(uid??'guest')+':'+(fields.allergyStatus??'unspecified')+':'+(fields.avoidedFoods??'');
  const [acknowledgement,setAcknowledgement]=useState({key:dietKey,confirmed:fields.allergyStatus==='none'});
  const confirmed=acknowledgement.key===dietKey?acknowledgement.confirmed:fields.allergyStatus==='none';
  const setConfirmed=(value:boolean)=>setAcknowledgement({key:dietKey,confirmed:value});
  const [index,setIndex]=useState(0);
  const [preference,setPreference]=useState<PlanPreference>('balanced');
  const [selectionError,setSelectionError]=useState('');
  const avoid=(fields.avoidedFoods||'').split(',').filter(Boolean);
  const restricted=fields.allergyStatus==='avoid'||avoid.length>0||!['none','unspecified','',undefined].includes(fields.allergyStatus);
  const budget=Number(input);
  const today=vietnamDateKey();
  const reviews=useMemo(()=>reviewPrices(catalog,today),[catalog,today]);
  const options=useMemo<PlanOptions>(()=>({budget,target,buyOnly,today,preference,
    unrestricted:confirmed&&!restricted,avoid:avoid.map(v=>v==='milk'?'sữa':v==='peanut'?'đậu phộng':v)}),
    [budget,target,buyOnly,today,preference,confirmed,restricted,fields.avoidedFoods]);
  const result=useMemo(()=>recommendPlans(catalog,options),[catalog,options]);
  const {plans,minimum}=result;
  const plan=plans.length?plans[index%plans.length]:undefined;
  const macroTargets=calculateMacroTargets(target);
  const pick=(i:number)=>{
    if(!ready||!plan||!onPick)return;
    const checked=validatePlan(catalog,plan,options);
    if(!checked.ok){setSelectionError(checked.message);return;}
    const {food,count}=checked.plan.meals[i];
    setSelectionError('');onPick({food:journalFood(catalog,food),quantityGrams:food.grams*count},i);
  };
  const small={color:c.muted,fontSize:13,lineHeight:19};
  const title={color:c.text,fontSize:17,fontWeight:'700' as const};
  const card={padding:15,gap:9,backgroundColor:c.surface,borderRadius:18,borderWidth:1,borderColor:c.border};
  const row={flexDirection:'row' as const,gap:8,alignItems:'center' as const};
  const button=(label:string,press:()=>void,active=false,stretch=false,disabled=false)=>
    <Pressable accessibilityRole="button" key={label} disabled={disabled} onPress={press}
      style={({pressed})=>({flex:stretch?1:undefined,minHeight:46,borderRadius:13,paddingHorizontal:10,
        alignItems:'center',justifyContent:'center',opacity:disabled?0.45:pressed?0.65:1,backgroundColor:active?c.primary:c.secondary})}>
      <Text style={{color:active?c.onAccent:c.onSecondary,fontWeight:'700',textAlign:'center'}}>{label}</Text>
    </Pressable>;
  const change=(v:string)=>{if(/^\d{0,8}$/.test(v)){setInput(v);setIndex(0);setSelectionError('');}};
  return <View style={{flex:1,backgroundColor:c.background,paddingTop:insets.top+8}}>
    <View style={{...row,paddingHorizontal:16,paddingBottom:10}}>
      {button('‹  Quay lại',back)}
      <Text style={title}>Thực đơn sinh viên</Text>
    </View>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:16,paddingTop:4,gap:12,paddingBottom:insets.bottom+32}}>
      <View style={card}>
        <Text style={small}>ĐÀ NẴNG  ·  3 BỮA  ·  v{catalog.version}  ·  {status}</Text>
        <Text style={title}>Ngân sách mỗi ngày</Text>
        <View style={{...row,backgroundColor:c.input,borderRadius:12,paddingHorizontal:12}}>
          <TextInput accessibilityLabel="Ngân sách ngày bằng đồng" value={input} selectTextOnFocus
            keyboardType="number-pad" onChangeText={change} style={{flex:1,minHeight:50,color:c.text,fontSize:23,fontWeight:'700'}}/>
          <Text style={small}>đồng</Text>
        </View>
        <View style={row}>{[50000,70000,100000].map(n=>button(money(n),()=>change(String(n)),budget===n,true))}</View>
        <View style={row}>{button('Có thể tự nấu',()=>{setBuy(false);setIndex(0);},!buyOnly,true)}
          {button('Chỉ mua ngoài',()=>{setBuy(true);setIndex(0);},buyOnly,true)}</View>
      </View>
      <View style={card}>
        <Text style={title}>Ưu tiên khi chọn thực đơn</Text>
        <View style={row}>{button('Cân bằng dinh dưỡng',()=>{setPreference('balanced');setIndex(0);},preference==='balanced',true)}
          {button('Ưu tiên tiết kiệm',()=>{setPreference('economy');setIndex(0);},preference==='economy',true)}</View>
        <Text style={small}>Xét mục tiêu kcal, P/C/F, giá và mức trùng nguyên liệu. Ngân sách và hạn chế thực phẩm luôn được kiểm tra trước.</Text>
      </View>
      {!!error&&<Text style={small}>{error}</Text>}
      {!!selectionError&&<Text accessibilityRole="alert" style={small}>{selectionError}</Text>}
      {restricted?<Text style={title}>Bạn đã chọn tránh { [avoid.includes('peanut')?'đậu phộng':'',avoid.includes('milk')?'sữa':''].filter(Boolean).join(' và ') }. Chưa có món được xác minh phù hợp.</Text>
      :!confirmed?<View style={card}>
        <Text style={title}>Bạn có cần tránh thực phẩm nào?</Text>
        <Text style={small}>Thành phần và nguy cơ lẫn dị nguyên chưa được xác minh. Nếu có dị ứng hoặc cần kiêng món, EcoFit chưa thể gợi ý thực đơn phù hợp.</Text>
        {button('Tôi không cần tránh thực phẩm nào',()=>setConfirmed(true),true)}
        {button('Tôi có thực phẩm cần tránh',back)}
      </View>:!validPrice(budget)?<Text style={title}>Nhập ngân sách từ 1 đến 99.999.999 đồng.</Text>
      :target<=0?<View style={card}><Text style={title}>{result.message}</Text>{onProfile&&button('Hoàn thiện hồ sơ',onProfile,true)}</View>
      :!ready?<Text accessibilityLiveRegion="polite" style={small}>Đang tải giá cá nhân...</Text>
      :!plan?<View style={card}><Text style={title}>Chưa ghép được 3 bữa</Text>
        <Text style={small}>{result.status==='insufficient-budget'&&Number.isFinite(minimum)?'Cần ít nhất '+money(minimum)+' theo giá hiện có. Còn thiếu '+money(minimum-budget)+'.':result.message}</Text>
      </View>:<>
        <View style={{...card,backgroundColor:c.secondary}}>
          <Text style={{color:c.onSecondary,fontWeight:'700'}}>DỰ TOÁN  ·  CÒN {money(budget-plan.total)}</Text>
          <Text style={{color:c.onSecondary,fontWeight:'800',fontSize:27}}>{money(plan.total)} / {money(budget)}</Text>
          <View style={{height:7,borderRadius:4,backgroundColor:c.surface,overflow:'hidden'}}>
            <View style={{height:7,width:`${100*plan.total/budget}%`,backgroundColor:c.primary}}/>
          </View>
          <Text style={{color:c.onSecondary}}>{Math.round(plan.kcal)}{target>0?' / '+Math.round(target):''} kcal · Đạm {Math.round(plan.macros.proteinGrams)} g · Carb {Math.round(plan.macros.carbsGrams)} g · Béo {Math.round(plan.macros.fatGrams)} g</Text>
          <Text style={{color:c.onSecondary}}>{preference==='economy'?'Ưu tiên tiết kiệm, vẫn xét độ lệch năng lượng và macro.':'Ưu tiên cân bằng năng lượng, macro và đa dạng món.'}</Text>
          <Text style={{color:c.onSecondary}}>Mục tiêu macro: P {Math.round(macroTargets!.proteinGrams)} g · C {Math.round(macroTargets!.carbsGrams)} g · F {Math.round(macroTargets!.fatGrams)} g.</Text>
          <Text style={{color:c.onSecondary}}>Đã kiểm tra tổng dinh dưỡng và giá. {plan.kcal>target?'Vượt ':'Còn thiếu '}{Math.round(Math.abs(plan.kcal-target))} kcal so với mục tiêu.</Text>
          {plan.warnings.map(warning=><Text key={warning} style={{color:c.onSecondary}}>{warning}</Text>)}
          {plans.length>1&&button('Đổi thực đơn',()=>setIndex((index+1)%plans.length),true)}
        </View>
        {plan.meals.map(({food:f,count,cost},i)=><View key={f.id} style={card}>
          <View style={row}>
            <Text style={{...small,flex:1}}>{['BỮA SÁNG','BỮA TRƯA','BỮA TỐI'][i]} · {count} suất{count>1?' × '+money(f.price!.vnd):''}</Text>
            <Text style={{...title,color:c.accent}}>{money(cost)}</Text>
          </View>
          <Text style={title}>{f.name}</Text>
          <Text style={small}>{sourceLabel(f)}{f.price?.observed&&!f.price.kind?' · Giá tham khảo '+f.price.observed:''} · {Math.round(f.calories*count)} kcal · {f.grams*count} g</Text>
          {!!priceNotice(reviews.get(f.id)!) && <Text style={small}>{priceNotice(reviews.get(f.id)!)}</Text>}
          {f.parts&&f.price?.seller==='ecofit'&&<Text style={small}>{f.parts.map(p=>catalog.foods.find(x=>x.id===p.id)?.name+' '+p.grams*count+' g').join(', ')}</Text>}
          {ready&&<PriceEditor food={f} save={save}/>}
          {onPick&&button('Điền vào nhật ký',()=>pick(i),false,false,!ready)}
        </View>)}
        <Text style={small}>Giá theo lần ghi nhận trong 90 ngày hoặc giá bạn nhập. Tự nấu tính lượng nguyên liệu sử dụng, chưa tính mua nguyên gói, điện, gas, hao hụt hay phí giao hàng. Dinh dưỡng ước tính theo công thức. Hãy kiểm tra lại với nơi bán.</Text>
        {button('Xem lại hạn chế ăn uống',()=>setConfirmed(false))}
      </>}
    </ScrollView>
  </View>;
}
