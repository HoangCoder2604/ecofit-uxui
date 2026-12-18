import React,{useRef,useState} from 'react';
import {Modal,PanResponder,Pressable,ScrollView,Text,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useTheme} from '../design/theme';
import {MEAL_TYPE_LABELS,type MealType} from '../services/foodCalculations';
import type {MealEntry} from '../services/nutritionService';
import {DIARY_MEAL_TYPES,formatDiaryNumber as n} from '../services/mealDiaryModel';
import {initialOrganization,moveOrganizedFood,organizationFoods,type OrganizedFood} from '../services/diaryOrganization';

export type OrganizeAction=(day:string,entries:MealEntry[],rows:OrganizedFood[],operationId:string)=>Promise<void>;
type Props={dateKey:string;entries:MealEntry[];readOnly:boolean;busy:boolean;onSave:OrganizeAction;onClose:()=>void};
type Bounds={top:number;height:number};
function DragHandle({label,disabled,onStart,onMove,onDrop,onCancel,onStep}:{label:string;disabled:boolean;onStart:(y:number)=>void;onMove:(y:number)=>void;
  onDrop:(y:number)=>void;onCancel:()=>void;onStep:(delta:number)=>void}){
  const {colors:c}=useTheme();const latest=useRef({disabled,onStart,onMove,onDrop,onCancel});latest.current={disabled,onStart,onMove,onDrop,onCancel};
  const responder=useRef(PanResponder.create({
    onStartShouldSetPanResponder:()=>!latest.current.disabled,onMoveShouldSetPanResponder:()=>!latest.current.disabled,
    onPanResponderGrant:event=>latest.current.onStart(event.nativeEvent.pageY),
    onPanResponderMove:(_,gesture)=>latest.current.onMove(gesture.moveY),
    onPanResponderRelease:(_,gesture)=>latest.current.onDrop(gesture.moveY||gesture.y0),
    onPanResponderTerminate:()=>latest.current.onCancel(),onPanResponderTerminationRequest:()=>false,
  })).current;
  return <View {...responder.panHandlers} accessible accessibilityRole="adjustable" accessibilityLabel={'Kéo '+label+' để đổi thứ tự hoặc chuyển bữa'}
    accessibilityActions={[{name:'increment',label:'Di chuyển xuống'},{name:'decrement',label:'Di chuyển lên'}]}
    onAccessibilityAction={event=>{if(!disabled)onStep(event.nativeEvent.actionName==='increment'?1:-1);}}
    style={{width:44,minHeight:48,justifyContent:'center',alignItems:'center'}}><Text style={{fontSize:28,color:disabled?c.border:c.muted}}>≡</Text></View>;
}
export function DiaryOrganizeScreen(p:Props){
  const {colors:c}=useTheme(),insets=useSafeAreaInsets();
  const base=useRef(p.entries.map(e=>({...e}))).current;
  const initial=useRef(initialOrganization(base,p.dateKey)).current;
  const foods=useRef(new Map(organizationFoods(base,p.dateKey).map(row=>[row.key,row]))).current;
  const [rows,setRows]=useState(initial),[selected,setSelected]=useState<string[]>([]),[destination,setDestination]=useState(false);
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[drag,setDrag]=useState<{key:string;pageY:number;hover:MealType|null}|null>(null);
  const pending=useRef(false),undo=useRef<OrganizedFood[][]>([]),operation=useRef({content:'',id:''});
  const scroll=useRef<React.ComponentRef<typeof ScrollView>>(null),scrollY=useRef(0),viewport=useRef({top:0,height:0,content:0});
  const root=useRef<React.ComponentRef<typeof View>>(null),rootY=useRef(0);
  const cards=useRef<Partial<Record<MealType,Bounds>>>({}),bounds=useRef<Record<string,Bounds>>({}),dragged=useRef<string|null>(null);
  const locked=p.readOnly||p.busy||busy,dirty=JSON.stringify(rows)!==JSON.stringify(initial);
  function apply(next:OrganizedFood[]){if(locked||JSON.stringify(next)===JSON.stringify(rows))return;undo.current.push(rows);setRows(next);setError('');}
  function toggle(keys:string[]){if(locked)return;setSelected(old=>keys.every(k=>old.includes(k))?old.filter(k=>!keys.includes(k)):[...new Set([...old,...keys])]);}
  function target(pageY:number){
    const y=pageY-viewport.current.top+scrollY.current;
    return DIARY_MEAL_TYPES.find(type=>{const b=cards.current[type];return b&&y>=b.top&&y<=b.top+b.height;})??null;
  }
  function moveDrag(pageY:number){
    if(!dragged.current)return;setDrag({key:dragged.current,pageY,hover:target(pageY)});
    const view=viewport.current;
    const step=pageY<view.top+56?-20:pageY>view.top+view.height-56?20:0;
    if(step){const y=Math.max(0,Math.min(Math.max(0,view.content-view.height),scrollY.current+step));scrollY.current=y;scroll.current?.scrollTo({y,animated:false});}
  }
  function drop(pageY:number){
    const key=dragged.current,type=target(pageY);dragged.current=null;setDrag(null);if(!key||!type||locked)return;
    const y=pageY-viewport.current.top+scrollY.current,card=cards.current[type];
    const before=rows.filter(r=>r.mealType===type&&r.key!==key).find(r=>{const b=bounds.current[r.key];return b&&card&&y<card.top+b.top+b.height/2;});
    apply(moveOrganizedFood(rows,key,type,before?.key));
  }
  function step(key:string,delta:number){
    const row=rows.find(r=>r.key===key);if(!row)return;
    const group=rows.filter(r=>r.mealType===row.mealType),index=group.findIndex(r=>r.key===key),other=group[index+delta];if(!other)return;
    apply(moveOrganizedFood(rows,key,row.mealType,delta<0?other.key:group[index+2]?.key));
  }
  function transfer(type:MealType){let next=rows;for(const row of rows.filter(r=>selected.includes(r.key)&&r.mealType!==type))next=moveOrganizedFood(next,row.key,type);
    apply(next);setDestination(false);setSelected([]);}
  async function save(){
    if(locked||pending.current)return;if(!dirty){p.onClose();return;}
    pending.current=true;setBusy(true);setError('');const content=JSON.stringify(rows);
    if(operation.current.content!==content)operation.current={content,id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)};
    try{await p.onSave(p.dateKey,base,rows,operation.current.id);p.onClose();}
    catch(e){setError(e instanceof Error?e.message:'Chưa lưu được. Các thay đổi vẫn được giữ trên màn hình.');}
    finally{pending.current=false;setBusy(false);}
  }
  return <Modal visible animationType="slide" onRequestClose={()=>{if(!pending.current&&!p.busy)p.onClose();}}>
    <View ref={root} onLayout={()=>root.current?.measureInWindow((x,y)=>{rootY.current=y;})}
      style={{flex:1,paddingTop:insets.top,paddingBottom:insets.bottom,backgroundColor:c.background}}>
      <View style={{flexDirection:'row',alignItems:'center',padding:12,gap:10}}>
        <Pressable accessibilityRole="button" accessibilityLabel="Hủy chỉnh sửa nhật ký" disabled={busy||p.busy} onPress={p.onClose} style={{padding:8}}><Text style={{fontSize:28,color:c.accent}}>‹</Text></Pressable>
        <Text style={{flex:1,fontFamily:'Manrope_800ExtraBold',fontSize:20,color:c.text}}>Chỉnh sửa bữa ăn</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Lưu chỉnh sửa nhật ký" disabled={locked} onPress={()=>void save()} style={{backgroundColor:c.primary,borderRadius:22,paddingVertical:12,paddingHorizontal:18,opacity:locked ? .5 : 1}}>
          <Text style={{fontFamily:'Manrope_700Bold',color:c.onAccent}}>{busy?'Đang lưu...':'Xong'}</Text>
        </Pressable>
      </View>
      <View style={{paddingHorizontal:18,paddingBottom:12,flexDirection:'row',gap:10,alignItems:'center'}}>
        <Text style={{flex:1,color:c.muted,fontSize:12}}>{p.dateKey.split('-').reverse().join('/')} · Kéo ≡ để đổi thứ tự hoặc chuyển bữa</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Hoàn tác chỉnh sửa" disabled={locked||!undo.current.length} onPress={()=>{const prior=undo.current.pop();if(prior){setRows(prior);setSelected([]);}}} style={{padding:8,opacity:undo.current.length?1:.4}}><Text style={{color:c.accent,fontSize:12}}>Hoàn tác</Text></Pressable>
      </View>
      {!!error&&<Text accessibilityRole="alert" style={{marginHorizontal:16,padding:12,backgroundColor:c.secondary,borderRadius:12,color:c.text}}>{error}</Text>}
      <ScrollView ref={scroll} showsVerticalScrollIndicator={false} scrollEnabled={!drag} onScroll={e=>{scrollY.current=e.nativeEvent.contentOffset.y;}} scrollEventThrottle={16}
        onContentSizeChange={(_,height)=>{viewport.current.content=height;}}
        onLayout={e=>{viewport.current.height=e.nativeEvent.layout.height;scroll.current?.measureInWindow((x,y)=>{viewport.current.top=y;});}}
        contentContainerStyle={{padding:16,gap:14,paddingBottom:26}}>
        {DIARY_MEAL_TYPES.map(type=>{const list=rows.filter(r=>r.mealType===type),kcal=list.reduce((sum,r)=>sum+foods.get(r.key)!.nutrients.calories,0);
          return <View key={type} testID={'organize-'+type} onLayout={e=>{cards.current[type]={top:e.nativeEvent.layout.y,height:e.nativeEvent.layout.height};}}
            style={{padding:14,borderRadius:22,backgroundColor:c.surface,borderWidth:1,borderColor:drag?.hover===type?c.accent:c.surface,gap:10}}>
            <View style={{flexDirection:'row',alignItems:'center',gap:10}}>
              <Pressable accessibilityRole="checkbox" accessibilityLabel={'Chọn cả '+MEAL_TYPE_LABELS[type]} accessibilityState={{checked:!!list.length&&list.every(r=>selected.includes(r.key))}}
                disabled={locked||!list.length} onPress={()=>toggle(list.map(r=>r.key))} style={{padding:6}}><Text style={{fontSize:25,color:c.accent}}>{list.length&&list.every(r=>selected.includes(r.key))?'☑':'☐'}</Text></Pressable>
              <Text style={{flex:1,fontFamily:'Manrope_700Bold',fontSize:18,color:c.text}}>{MEAL_TYPE_LABELS[type]}</Text>
              <Text style={{fontFamily:'Manrope_800ExtraBold',fontSize:20,color:c.text}}>{Math.round(kcal).toLocaleString('vi-VN')} <Text style={{fontSize:11}}>kcal</Text></Text>
            </View>
            {!list.length&&<Text style={{color:c.muted,fontSize:12,padding:8}}>Chưa có món · có thể thả món vào đây</Text>}
            {list.map(row=>{const food=foods.get(row.key)!;return <View key={row.key} testID={'organize-food-'+row.key}
              onLayout={e=>{bounds.current[row.key]={top:e.nativeEvent.layout.y,height:e.nativeEvent.layout.height};}}
              style={{flexDirection:'row',alignItems:'center',gap:8,paddingVertical:8,borderTopWidth:1,borderColor:c.border,opacity:drag?.key===row.key ? .45 : 1}}>
              <Pressable accessibilityRole="checkbox" accessibilityLabel={'Chọn món '+food.name} accessibilityState={{checked:selected.includes(row.key)}} disabled={locked} onPress={()=>toggle([row.key])} style={{padding:6}}>
                <Text style={{fontSize:25,color:c.accent}}>{selected.includes(row.key)?'☑':'☐'}</Text>
              </Pressable>
              <View style={{flex:1,minWidth:0,gap:4}}><Text style={{color:c.text,fontSize:16,fontFamily:'Manrope_500Medium'}}>{food.name}</Text>
                <Text style={{color:c.muted,fontSize:12}}>{food.grams==null?'Chưa ghi khối lượng':n(food.grams)+' g'}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel={'Chuyển món '+food.name} disabled={locked} onPress={()=>{setSelected([row.key]);setDestination(true);}} style={{alignSelf:'flex-start',paddingVertical:4}}><Text style={{color:c.accent,fontSize:11}}>Chuyển bữa</Text></Pressable>
              </View>
              <Text style={{color:c.text,fontSize:17,fontFamily:'Manrope_700Bold'}}>{Math.round(food.nutrients.calories)}</Text>
              <DragHandle label={food.name} disabled={locked} onStart={pageY=>{dragged.current=row.key;setDrag({key:row.key,pageY,hover:type});}}
                onMove={moveDrag} onDrop={drop} onCancel={()=>{dragged.current=null;setDrag(null);}} onStep={delta=>step(row.key,delta)}/>
            </View>;})}
          </View>;})}
      </ScrollView>
      {!!drag&&<View pointerEvents="none" style={{position:'absolute',top:Math.max(insets.top+65,drag.pageY-rootY.current-28),left:24,right:24,zIndex:1000,
        padding:16,borderRadius:16,backgroundColor:c.secondary,borderWidth:1,borderColor:c.accent}}><Text style={{fontFamily:'Manrope_700Bold',color:c.text}}>{foods.get(drag.key)?.name}</Text></View>}
      <View style={{padding:14,gap:9,borderTopWidth:1,borderColor:c.border,backgroundColor:c.surface}}>
        <Text style={{color:c.muted,fontSize:12}}>{selected.length?`Đã chọn ${selected.length} món`:'Thay đổi chỉ được lưu khi bấm Xong.'}</Text>
        {!!selected.length&&<View style={{flexDirection:'row',gap:12}}>
          <Pressable accessibilityRole="button" accessibilityLabel="Chuyển các món đã chọn" disabled={locked} onPress={()=>setDestination(true)} style={{flex:1,padding:12,borderRadius:14,backgroundColor:c.secondary}}><Text style={{textAlign:'center',color:c.accent,fontFamily:'Manrope_700Bold'}}>Chuyển bữa</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Xóa các món đã chọn" disabled={locked} onPress={()=>{apply(rows.filter(r=>!selected.includes(r.key)));setSelected([]);}} style={{flex:1,padding:12,borderRadius:14,backgroundColor:c.secondary}}><Text style={{textAlign:'center',color:c.text,fontFamily:'Manrope_700Bold'}}>Xóa món</Text></Pressable>
        </View>}
      </View>
      {destination&&<Modal visible transparent animationType="fade" onRequestClose={()=>setDestination(false)}>
        <View style={{flex:1,justifyContent:'center',padding:28,backgroundColor:c.scrim}}><View style={{padding:18,borderRadius:22,gap:8,backgroundColor:c.surface}}>
          <Text style={{color:c.text,fontFamily:'Manrope_800ExtraBold',fontSize:20}}>Chuyển {selected.length} món sang</Text>
          {DIARY_MEAL_TYPES.map(type=><Pressable key={type} accessibilityRole="button" disabled={locked} onPress={()=>transfer(type)} style={{padding:15,borderRadius:12,backgroundColor:c.secondary}}><Text style={{color:c.accent,fontFamily:'Manrope_700Bold'}}>{MEAL_TYPE_LABELS[type]}</Text></Pressable>)}
          <Pressable accessibilityRole="button" onPress={()=>setDestination(false)} style={{padding:12}}><Text style={{color:c.muted,textAlign:'center'}}>Hủy chuyển</Text></Pressable>
        </View></View>
      </Modal>}
    </View>
  </Modal>;
}
