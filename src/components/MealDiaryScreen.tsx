import React,{useEffect,useRef,useState} from 'react';
import {Pressable,ScrollView,Text,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useTheme} from '../design/theme';
import {useMealDay} from '../services/useMealDay';
import {groupMealDiary,diaryTotals,formatDiaryNumber as n} from '../services/mealDiaryModel';
import type {MealEntry,MealType} from '../services/nutritionService';
import type {MacroTargets} from '../services/healthCalculations';
import {DiaryDatePicker} from './DiaryDatePicker';
import {DiaryNutritionProgress} from './MacroProgress';
import {CopyMealDayDialog,type CopyMealAction} from './CopyMealDayDialog';
import {DiaryOrganizeScreen,type OrganizeAction} from './DiaryOrganizeScreen';
import {FoodNutritionDetails} from './FoodNutritionDetails';
import {foodDetailIdentity} from '../services/foodNutritionDetails';
import {MealIcon} from './HomeMealJournal';

type Props={uid?:string;today:string;todayEntries:MealEntry[];todayLoaded:boolean;todayError:string;readOnly:boolean;busy:boolean;
  targets:MacroTargets|null;targetKcal:number|null;navigation:React.ReactNode;onBack:()=>void;onRetryToday:()=>void;
  onAdd:(mealType:MealType,dateKey:string)=>void;onCopy:CopyMealAction;onOrganize:OrganizeAction};
export function MealDiaryScreen(p:Props){
  const {colors:c}=useTheme(),insets=useSafeAreaInsets(),[selected,setSelected]=useState(p.today),[copying,setCopying]=useState(false),[organizing,setOrganizing]=useState(false);
  const [foodSelection,setFoodSelection]=useState<{uid?:string;day:string;key:string;identity:string}|null>(null);
  const priorToday=useRef(p.today);
  useEffect(()=>{const old=priorToday.current;priorToday.current=p.today;setSelected(day=>day===old&&!foodSelection?p.today:day);},[p.today]);
  const past=selected<p.today,isToday=selected===p.today;
  const history=useMealDay(p.uid,selected,!isToday,p.readOnly);
  const entries=isToday?p.todayEntries:history.entries,loaded=isToday?p.todayLoaded:history.loaded,error=isToday?p.todayError:history.error;
  const groups=groupMealDiary(!loaded||error?[]:entries,selected),totals=diaryTotals(groups),ready=loaded&&!error;
  const canWrite=ready&&!p.readOnly&&!p.busy&&!!p.uid;
  const detailFood=foodSelection?.uid===p.uid&&foodSelection?.day===selected
    ?groups.flatMap(g=>g.rows).find(row=>row.key===foodSelection.key&&foodDetailIdentity(row)===foodSelection.identity)??null:null;
  return <View testID="meal-diary-screen" style={{flex:1,backgroundColor:c.background,paddingTop:insets.top+8}}>
    <View style={{flexDirection:'row',alignItems:'center',paddingHorizontal:16,gap:8,paddingBottom:8}}>
      <Pressable accessibilityRole="button" accessibilityLabel="Quay lại" onPress={p.onBack} style={{width:40,height:44,justifyContent:'center'}}><Text style={{fontSize:28,color:c.accent}}>‹</Text></Pressable>
      <Text style={{flex:1,fontFamily:'Manrope_800ExtraBold',fontSize:20,lineHeight:27,color:c.text}}>{isToday?'Nhật ký bữa ăn hôm nay':'Nhật ký bữa ăn'}</Text>
    </View>
    <ScrollView contentContainerStyle={{padding:16,paddingTop:0,gap:14,paddingBottom:24}}>
      <DiaryDatePicker value={selected} today={p.today} disabled={p.busy} onChange={setSelected}/>
      {past?<Text style={{fontSize:12,color:c.muted}}>Ngày đã qua · có thể sửa hoặc sao chép sang ngày khác.</Text>
        :selected>p.today?<Text style={{fontSize:12,color:c.muted}}>Bữa ăn đã lên kế hoạch cho ngày này.</Text>:null}
      <DiaryNutritionProgress totals={totals} targets={p.targets} targetKcal={p.targetKcal} loaded={loaded} error={error}/>
      <View style={{flexDirection:'row',gap:10}}>
      <Pressable accessibilityRole="button" accessibilityLabel="Sao chép bữa ăn từ ngày khác" disabled={p.readOnly||p.busy||!p.uid}
        onPress={()=>setCopying(true)} style={{flex:1,minHeight:54,justifyContent:'center',padding:12,borderRadius:16,backgroundColor:c.secondary,alignItems:'center',opacity:p.readOnly||p.busy?0.5:1}}>
        <Text style={{fontFamily:'Manrope_700Bold',color:c.onSecondary}}>Sao chép bữa ăn</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Chỉnh sửa bữa ăn" disabled={!canWrite}
        onPress={()=>setOrganizing(true)} style={{flex:1,minHeight:54,justifyContent:'center',padding:12,borderRadius:16,backgroundColor:c.secondary,alignItems:'center',opacity:canWrite?1:.5}}>
        <Text style={{fontFamily:'Manrope_700Bold',color:c.onSecondary,textAlign:'center'}}>Chỉnh sửa bữa ăn</Text>
      </Pressable>
      </View>
      {!!error&&<View style={{gap:8,padding:12,borderRadius:14,backgroundColor:c.surface}}>
        <Text accessibilityRole="alert" style={{color:c.text}}>{error}</Text>
        <Pressable accessibilityRole="button" onPress={isToday?p.onRetryToday:history.retry}><Text style={{color:c.accent}}>Thử tải lại nhật ký</Text></Pressable>
      </View>}
      {groups.map(g=><View key={g.mealType} testID={'diary-meal-'+g.mealType} style={{borderRadius:24,backgroundColor:c.surface,padding:16,gap:12}}>
        <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8}}>
          <View style={{flexDirection:'row',alignItems:'center',gap:9,flex:1}}><MealIcon type={g.mealType} color={c.accent}/><Text style={{fontFamily:'Manrope_700Bold',fontSize:18,color:c.text}}>{g.label}</Text></View>
          <Text style={{fontFamily:'Manrope_800ExtraBold',fontSize:22,color:c.text}}>{ready?Math.round(g.totals.calories).toLocaleString('vi-VN'):'—'} <Text style={{fontSize:12}}>kcal</Text></Text>
        </View>
        <Text style={{fontSize:12,color:c.muted}}>{ready?`C ${n(g.totals.carbsGrams)}g · F ${n(g.totals.fatGrams)}g · P ${n(g.totals.proteinGrams)}g`:loaded?'Chưa tải được':'Đang tải...'}</Text>
        {g.rows.length?g.rows.map(row=><Pressable key={row.key} testID={'diary-food-'+row.key} accessibilityRole="button" accessibilityLabel={'Xem dinh dưỡng '+row.name+(row.grams==null?'':'. '+n(row.grams)+' g')}
          disabled={!ready||p.busy} onPress={()=>setFoodSelection({uid:p.uid,day:selected,key:row.key,identity:foodDetailIdentity(row)})} style={{paddingVertical:10,borderTopWidth:1,borderColor:c.border,flexDirection:'row',gap:12,alignItems:'center'}}>
          <View style={{flex:1,gap:4}}><Text style={{fontSize:16,fontFamily:'Manrope_500Medium',color:c.text}}>{row.name}</Text>
            <Text style={{fontSize:12,color:c.muted}}>{row.grams==null?'Chưa ghi khối lượng':n(row.grams)+' g'}</Text></View>
          <Text style={{fontFamily:'Manrope_700Bold',fontSize:17,color:c.text}}>{Math.round(row.nutrients.calories).toLocaleString('vi-VN')} <Text style={{fontSize:11,color:c.muted}}>kcal</Text></Text>
        </Pressable>):<Text style={{color:c.muted,fontSize:13}}>{ready?'Chưa thêm món':error?'Chưa tải được':'Đang tải...'}</Text>}
        <View style={{borderTopWidth:1,borderColor:c.border,paddingTop:12,alignItems:'flex-end'}}>
          <Pressable accessibilityRole="button" accessibilityLabel={'Thêm món cho '+g.label} disabled={past||!canWrite}
            onPress={()=>p.onAdd(g.mealType,selected)} style={{paddingVertical:11,paddingHorizontal:18,borderRadius:22,backgroundColor:c.primary,opacity:past||!canWrite?0.4:1}}>
            <Text style={{fontFamily:'Manrope_700Bold',color:c.onAccent}}>+ Thêm món</Text>
          </Pressable>
        </View>
      </View>)}
    </ScrollView>
    {p.navigation}
    {!!foodSelection&&<FoodNutritionDetails food={detailFood} loading={foodSelection?.uid===p.uid&&!loaded&&!error} error={foodSelection?.uid===p.uid?error:undefined} onClose={()=>setFoodSelection(null)}/>}
    {organizing&&<DiaryOrganizeScreen dateKey={selected} entries={entries} readOnly={p.readOnly} busy={p.busy}
      onSave={async(...args)=>{await p.onOrganize(...args);if(selected===p.today)p.onRetryToday();else history.retry();}}
      onClose={()=>setOrganizing(false)}/>}
    {copying&&<CopyMealDayDialog uid={p.uid} today={p.today} selected={selected} readOnly={p.readOnly} onCopy={p.onCopy}
      onClose={()=>setCopying(false)} onDone={day=>{setCopying(false);setSelected(day);if(day===p.today)p.onRetryToday();else history.retry();}}/>}
  </View>;
}
