import React,{useRef,useState} from 'react';
import {Modal,Pressable,ScrollView,Text,View} from 'react-native';
import {useTheme} from '../design/theme';
import {useMealDay} from '../services/useMealDay';
import {groupMealDiary,diaryTotals,formatDiaryNumber as n} from '../services/mealDiaryModel';
import {shiftVietnamDateKey} from '../services/vietnamDate';
import type {MealEntry} from '../services/nutritionService';
import {DiaryDatePicker} from './DiaryDatePicker';

export type CopyMealAction=(source:string,target:string,entries:MealEntry[],operationId:string)=>Promise<void>;
type Props={uid?:string;today:string;selected:string;readOnly:boolean;onCopy:CopyMealAction;onClose:()=>void;onDone:(day:string)=>void};
export function CopyMealDayDialog(p:Props){
  const {colors:c}=useTheme();
  const [source,setSource]=useState(p.selected<p.today?p.selected:shiftVietnamDateKey(p.today,-1));
  const [target,setTarget]=useState(p.selected<p.today?p.today:p.selected);
  const [busy,setBusy]=useState(false),[error,setError]=useState('');const pending=useRef(false);
  const operation=useRef({pair:'',id:''});
  const data=useMealDay(p.uid,source,true,p.readOnly),groups=groupMealDiary(data.entries,source),total=diaryTotals(groups);
  const foodCount=groups.reduce((sum,g)=>sum+g.rows.length,0);
  async function copy(){
    if(pending.current||!data.loaded||data.error||!foodCount||source===target||target<p.today||p.readOnly)return;
    pending.current=true;setBusy(true);setError('');
    const pair=source+'>'+target;
    if(operation.current.pair!==pair)operation.current={pair,id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)};
    try{await p.onCopy(source,target,data.entries,operation.current.id);p.onDone(target);}
    catch(e){setError(e instanceof Error?e.message:'Chưa xác nhận sao chép. Kiểm tra ngày đích trước khi thử lại.');}
    finally{pending.current=false;setBusy(false);}
  }
  return <Modal visible transparent animationType="slide" onRequestClose={()=>{if(!pending.current)p.onClose();}}>
    <View style={{flex:1,justifyContent:'center',padding:16,backgroundColor:c.scrim}}>
      <View style={{maxHeight:'92%',borderRadius:24,padding:18,gap:14,backgroundColor:c.surface}}>
        <Text style={{fontFamily:'Manrope_800ExtraBold',fontSize:21,color:c.text}}>Sao chép bữa ăn</Text>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:14}}>
          <DiaryDatePicker label="Ngày nguồn" value={source} today={p.today} maxDate={p.today} disabled={busy} onChange={d=>{setSource(d);setError('');}}/>
          <DiaryDatePicker label="Ngày đích" value={target} today={p.today} minDate={p.today} disabled={busy} onChange={d=>{setTarget(d);setError('');}}/>
          <Text style={{color:c.muted,fontSize:12}}>Các món đã có ở ngày đích được giữ nguyên. Món sao chép sẽ được thêm vào đúng loại bữa.</Text>
          {!data.loaded?<Text style={{color:c.muted}}>Đang tải ngày nguồn...</Text>:data.error?<>
            <Text accessibilityRole="alert" style={{color:c.text}}>{data.error}</Text>
            <Pressable accessibilityRole="button" onPress={data.retry}><Text style={{color:c.accent}}>Thử tải lại</Text></Pressable>
          </>:<>
            <Text style={{fontFamily:'Manrope_700Bold',color:c.text}}>Xem trước · {foodCount} món · {n(total.calories)} kcal</Text>
            {groups.map(g=><View key={g.mealType} style={{gap:4,paddingVertical:8,borderBottomWidth:1,borderColor:c.border}}>
              <Text style={{fontFamily:'Manrope_700Bold',color:c.text}}>{g.label}</Text>
              <Text style={{color:c.muted,fontSize:12}}>{g.rows.length?g.rows.map(r=>r.name).join(' · '):'Chưa có món'}</Text>
            </View>)}
          </>}
          {source===target&&<Text style={{color:c.muted}}>Chọn ngày đích khác ngày nguồn.</Text>}
          {!!error&&<Text accessibilityRole="alert" style={{color:'#ff8d88'}}>{error}</Text>}
        </ScrollView>
        <View style={{flexDirection:'row',gap:10}}>
          <Pressable accessibilityRole="button" disabled={busy} onPress={p.onClose} style={{padding:13,borderRadius:14,backgroundColor:c.input}}><Text style={{color:c.text}}>Hủy</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Xác nhận sao chép bữa ăn" onPress={()=>void copy()}
            disabled={busy||!data.loaded||!!data.error||!foodCount||source===target||target<p.today||p.readOnly}
            style={{flex:1,padding:13,borderRadius:14,alignItems:'center',backgroundColor:c.primary,
              opacity:busy||!data.loaded||!!data.error||!foodCount||source===target||target<p.today||p.readOnly?0.5:1}}>
            <Text style={{fontFamily:'Manrope_700Bold',color:c.onAccent}}>{busy?'Đang sao chép...':'Sao chép vào ngày đích'}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  </Modal>;
}
