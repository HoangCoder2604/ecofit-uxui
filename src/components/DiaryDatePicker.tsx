import React,{useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import {useTheme} from '../design/theme';
import {monthGrid,shiftCalendarMonth} from '../services/mealDiaryModel';
import {shiftVietnamDateKey} from '../services/vietnamDate';

type Props={value:string;today:string;onChange:(day:string)=>void;minDate?:string;maxDate?:string;disabled?:boolean;label?:string};
export function DiaryDatePicker({value,today,onChange,minDate,maxDate,disabled,label}:Props){
  const {colors:c}=useTheme(),[open,setOpen]=useState(false),[month,setMonth]=useState(value);
  const allowed=(d:string)=>!disabled&&(!minDate||d>=minDate)&&(!maxDate||d<=maxDate);
  const pick=(d:string)=>{if(allowed(d)){onChange(d);setOpen(false);}};
  const button=(text:string,name:string,press:()=>void,off=false)=><Pressable accessibilityRole="button" accessibilityLabel={name}
    disabled={disabled||off} onPress={press} style={{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center',opacity:disabled||off?0.35:1}}>
    <Text style={{fontFamily:'Manrope_700Bold',color:c.accent,fontSize:23}}>{text}</Text>
  </Pressable>;
  const previous=shiftVietnamDateKey(value,-1),next=shiftVietnamDateKey(value,1);
  const title=value===today?'Hôm nay':value===shiftVietnamDateKey(today,1)?'Ngày mai':value.split('-').reverse().join('/');
  return <View style={{gap:8}}>
    {!!label&&<Text style={{fontFamily:'Manrope_700Bold',color:c.text}}>{label}</Text>}
    <View style={{flexDirection:'row',alignItems:'center',backgroundColor:c.surface,borderRadius:16}}>
      {button('‹','Ngày trước '+(label??''),()=>pick(previous),!allowed(previous))}
      <Pressable accessibilityRole="button" accessibilityLabel={'Chọn ngày '+(label??'nhật ký')} accessibilityState={{expanded:open}}
        disabled={disabled} onPress={()=>{setMonth(value);setOpen(v=>!v);}} style={{flex:1,minHeight:48,alignItems:'center',justifyContent:'center'}}>
        <Text style={{fontFamily:'Manrope_700Bold',fontSize:18,color:c.text}}>{title} <Text style={{fontSize:13}}>⌄</Text></Text>
      </Pressable>
      {button('›','Ngày sau '+(label??''),()=>pick(next),!allowed(next))}
    </View>
    {value!==today&&allowed(today)&&<Pressable accessibilityRole="button" onPress={()=>pick(today)} style={{alignSelf:'center',padding:6}}><Text style={{color:c.accent,fontSize:12}}>Về hôm nay</Text></Pressable>}
    {open&&<View style={{padding:10,gap:6,borderRadius:16,backgroundColor:c.surface,borderWidth:1,borderColor:c.border}}>
      <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
        {button('‹','Tháng trước '+(label??''),()=>setMonth(v=>shiftCalendarMonth(v,-1)),!!minDate&&shiftVietnamDateKey(month.slice(0,7)+'-01',-1)<minDate)}
        <Text style={{color:c.text,fontFamily:'Manrope_700Bold'}}>Tháng {Number(month.slice(5,7))}/{month.slice(0,4)}</Text>
        {button('›','Tháng sau '+(label??''),()=>setMonth(v=>shiftCalendarMonth(v,1)),!!maxDate&&shiftCalendarMonth(month,1)>maxDate)}
      </View>
      <View style={{flexDirection:'row'}}>{['T2','T3','T4','T5','T6','T7','CN'].map(d=><Text key={d} style={{flex:1,textAlign:'center',fontSize:12,color:c.muted}}>{d}</Text>)}</View>
      {Array.from({length:6},(_,week)=><View key={week} style={{flexDirection:'row'}}>{monthGrid(month).slice(week*7,week*7+7).map(day=>
        <Pressable key={day} accessibilityRole="button" accessibilityLabel={'Chọn '+day} accessibilityState={{selected:day===value}}
          disabled={!allowed(day)} onPress={()=>pick(day)} style={{flex:1,minHeight:36,alignItems:'center',justifyContent:'center',borderRadius:10,
            backgroundColor:day===value?c.primary:'transparent',opacity:allowed(day)?1:.3}}>
          <Text style={{color:day===value?c.onAccent:day.slice(0,7)===month.slice(0,7)?c.text:c.muted}}>{Number(day.slice(8))}</Text>
        </Pressable>)}</View>)}
    </View>}
  </View>;
}
