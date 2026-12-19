import React,{useRef,useState} from 'react';
import {KeyboardAvoidingView,Modal,Platform,Pressable,ScrollView,Text,TextInput,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useTheme} from '../design/theme';
import {FoodPicker,Vision,type FoodSelection} from './FoodPicker';
import {useRecentMeals} from '../services/useRecentMeals';
import {calculatePortion,MAX_MEAL_ITEMS,MEAL_TYPE_LABELS,FOOD_STATE_LABELS,parseNutritionNumber,type Food,type MealInput,type MealType} from '../services/foodCalculations';
import {draftFromSelection,ingredientFromDraft,mealFromDrafts,type IngredientDraft} from '../services/mealDraft';
import {formatDiaryNumber as n} from '../services/mealDiaryModel';

type Props={uid?:string;today:string;dateKey:string;initialMealType:MealType;suggestion?:FoodSelection&{mealType:MealType};
  busy:boolean;readOnly:boolean;error:string;onOpenV3?:(route:string)=>void;onSave:(input:MealInput)=>void;onClose:()=>void};
const tabs=[['all','Tất cả'],['ai','AI món ăn'],['mine','Món của tôi'],['recipes','Công thức']] as const;
type Tab=typeof tabs[number][0];
export function AddMealScreen(p:Props){
  const {colors:c}=useTheme(),insets=useSafeAreaInsets(),next=useRef(0),committed=useRef(false);
  const [mealType,setMealType]=useState<MealType>(p.suggestion?.mealType??p.initialMealType),[mealMenu,setMealMenu]=useState(false);
  const [tab,setTab]=useState<Tab>('all'),[query,setQuery]=useState(''),[picking,setPicking]=useState<false|'camera'|'library'>(false);
  const [drafts,setDrafts]=useState<IngredientDraft[]>(()=>p.suggestion?[draftFromSelection(p.suggestion,'suggested')]:[]);
  const [expanded,setExpanded]=useState(true),[limit,setLimit]=useState(20),[error,setError]=useState('');
  const [selection,setSelection]=useState<{food:Food;editKey?:string}|null>(null),[amount,setAmount]=useState('');
  const recent=useRecentMeals(p.uid,p.today),locked=p.busy||p.readOnly;
  let preview:MealInput|null=null;try{preview=mealFromDrafts('',mealType,drafts);}catch{}
  const grams=parseNutritionNumber(amount);let portion:ReturnType<typeof calculatePortion>|null=null;
  if(selection)try{portion=calculatePortion(selection.food.per100g,grams);}catch{}
  const button=(label:string,action:()=>void,primary=false,disabled=false)=><Pressable accessibilityRole="button" accessibilityLabel={label}
    disabled={locked||disabled} onPress={action} style={{padding:12,minHeight:44,borderRadius:14,backgroundColor:primary?c.primary:c.secondary,opacity:(locked||disabled) ? .45 : 1}}>
    <Text style={{color:primary?c.onAccent:c.onSecondary,fontFamily:'Manrope_700Bold',textAlign:'center'}}>{label}</Text></Pressable>;
  function accept(value:FoodSelection,editKey?:string){
    if(committed.current||locked)return;
    if(!editKey&&drafts.length>=MAX_MEAL_ITEMS){setError(`Mỗi lần lưu tối đa ${MAX_MEAL_ITEMS} món.`);return;}
    committed.current=true;
    const draft=draftFromSelection(value,editKey??'picked-'+next.current++);
    setDrafts(rows=>editKey?rows.map(r=>r.key===editKey?draft:r):[...rows,draft]);
    setSelection(null);setPicking(false);setQuery('');setTab('all');setExpanded(true);setError('');
  }
  function selectFood(food:Food,grams:number,editKey?:string){committed.current=false;setSelection({food,editKey});setAmount(String(grams));setError('');}
  function save(){if(locked)return;try{setError('');p.onSave(mealFromDrafts('',mealType,drafts));}catch(e){setError(e instanceof Error?e.message:'Chưa thể lưu bữa ăn.');}}
  function close(){if(p.busy)return;if(selection)setSelection(null);else if(picking)setPicking(false);else p.onClose();}
  return <Modal visible animationType="slide" onRequestClose={close}>
    <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={{flex:1,backgroundColor:c.background,paddingTop:insets.top,paddingBottom:insets.bottom}}>
      <View style={{paddingHorizontal:16,paddingVertical:10,flexDirection:'row',alignItems:'center',gap:12}}>
        <Pressable accessibilityRole="button" accessibilityLabel="Đóng thêm món" disabled={p.busy} onPress={close} style={{padding:8,minWidth:40}}><Text style={{fontSize:28,color:c.accent}}>‹</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Chọn bữa ăn" accessibilityState={{expanded:mealMenu}} disabled={locked}
          onPress={()=>setMealMenu(v=>!v)} style={{flex:1,padding:8,alignItems:'center'}}>
          <Text style={{fontFamily:'Manrope_800ExtraBold',fontSize:22,color:c.accent}}>{MEAL_TYPE_LABELS[mealType]} ⌄</Text>
        </Pressable>
        <View style={{width:40}}/>
      </View>
      {mealMenu&&<View style={{marginHorizontal:20,backgroundColor:c.surface,borderRadius:16,padding:6,borderWidth:1,borderColor:c.border}}>
        {(Object.keys(MEAL_TYPE_LABELS) as MealType[]).map(type=><Pressable key={type} accessibilityRole="menuitem" disabled={locked} onPress={()=>{setMealType(type);setMealMenu(false);}}
          style={{padding:12,backgroundColor:mealType===type?c.secondary:'transparent',borderRadius:12}}>
          <Text style={{color:c.text,fontFamily:'Manrope_700Bold'}}>{MEAL_TYPE_LABELS[type]}{mealType===type?'  ✓':''}</Text>
        </Pressable>)}
      </View>}
      <Text style={{color:c.muted,fontSize:12,textAlign:'center',marginBottom:10}}>{p.dateKey.split('-').reverse().join('/')}</Text>
      <View style={{marginHorizontal:16,marginBottom:12,borderWidth:1,borderColor:c.accent,borderRadius:28,flexDirection:'row',alignItems:'center',paddingHorizontal:16,gap:10}}>
        <Text style={{color:c.muted,fontSize:23}}>⌕</Text>
        <TextInput accessibilityLabel="Tìm món ăn" placeholder="Tìm món ăn hoặc thực phẩm" placeholderTextColor={c.muted} editable={!locked&&!picking}
          value={query} onChangeText={v=>{setQuery(v);setTab('all');committed.current=false;}} style={{flex:1,minHeight:50,color:c.text,fontSize:16}}/>
        {!!query&&<Pressable accessibilityRole="button" accessibilityLabel="Xóa tìm kiếm món" disabled={locked} onPress={()=>setQuery('')} style={{padding:8}}><Text style={{color:c.muted,fontSize:20}}>×</Text></Pressable>}
      </View>
      <View style={{borderBottomWidth:1,borderColor:c.border}}><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{paddingHorizontal:12,gap:8}}>
        {tabs.map(([key,label])=><Pressable key={key} accessibilityRole="tab" accessibilityState={{selected:tab===key}} disabled={locked||!!picking}
          onPress={()=>{setTab(key);setMealMenu(false);}} style={{paddingHorizontal:10,paddingVertical:13,borderBottomWidth:3,borderBottomColor:tab===key?c.accent:'transparent'}}>
          <Text style={{color:tab===key?c.accent:c.muted,fontFamily:tab===key?'Manrope_700Bold':'Manrope_500Medium',fontSize:14}}>{label}</Text>
        </Pressable>)}
      </ScrollView></View>
      <View style={{flex:1}}>
        {picking&&Vision&&p.uid?<View style={{padding:16,flex:1}}><Vision uid={p.uid} initial={picking} onClose={()=>setPicking(false)} onManual={()=>{setPicking(false);setTab('all');}}
          onPick={value=>accept(value)}/></View>
        :tab==='all'&&query.trim()?<FoodPicker uid={p.uid} embedded searchQuery={query} onCancel={()=>setQuery('')} onPick={value=>accept(value)}/>
        :<ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:16,gap:12,paddingBottom:24}}>
          {tab==='all'?<>
            <Text style={{fontFamily:'Manrope_700Bold',fontSize:19,color:c.text}}>Đã ăn trước đây</Text>
            {!recent.loaded?<Text style={{color:c.muted}}>Đang tải lịch sử món ăn...</Text>:recent.error?<View style={{gap:8}}>
              <Text accessibilityRole="alert" style={{color:c.text}}>{recent.error}</Text>{button('Thử tải lại món đã ăn',recent.retry)}
            </View>:!recent.foods.length?<Text style={{color:c.muted,lineHeight:21}}>Chưa có món từ những ngày trước. Tìm thực phẩm bằng thanh tìm kiếm hoặc chọn AI món ăn.</Text>:<>
              {recent.foods.slice(0,limit).map(item=><View key={item.key} style={{padding:14,borderRadius:18,backgroundColor:c.surface,flexDirection:'row',alignItems:'center',gap:10}}>
                <View style={{flex:1,gap:5}}><Text style={{fontFamily:'Manrope_700Bold',color:c.text,fontSize:16}}>{item.name}</Text>
                  <Text style={{fontSize:12,color:c.muted}}>{n(item.calories)} kcal{item.grams==null?'':' · '+n(item.grams)+' g'}</Text></View>
                <Pressable accessibilityRole="button" accessibilityLabel={'Chọn khẩu phần '+item.name} disabled={locked||drafts.length>=MAX_MEAL_ITEMS}
                  onPress={()=>{if(item.food)selectFood(item.food,item.grams??100);else{setQuery(item.name);committed.current=false;}}}
                  style={{width:44,height:44,borderRadius:22,backgroundColor:c.secondary,alignItems:'center',justifyContent:'center'}}><Text style={{fontSize:28,color:c.accent}}>+</Text></Pressable>
              </View>)}
              {recent.foods.length>limit&&button('Xem thêm món đã ăn',()=>setLimit(v=>v+20))}
            </>}
          </>:tab==='ai'?<>
            <Text style={{fontFamily:'Manrope_700Bold',fontSize:19,color:c.text}}>AI nhận diện món ăn</Text>
            <Text style={{color:c.muted,lineHeight:21}}>Sau lần đồng ý đầu tiên, ảnh đã chọn sẽ tự gửi đến Gemini. Kiểm tra món và khẩu phần trước khi thêm.</Text>
            <View style={{flexDirection:'row',gap:12}}>
              <View style={{flex:1}}>{button('Chụp món',()=>{committed.current=false;setPicking('camera');},true,!Vision||!p.uid||drafts.length>=MAX_MEAL_ITEMS)}</View>
              <View style={{flex:1}}>{button('Chọn ảnh',()=>{committed.current=false;setPicking('library');},false,!Vision||!p.uid||drafts.length>=MAX_MEAL_ITEMS)}</View>
            </View>
            {!Vision&&<Text style={{color:c.muted,fontSize:13}}>Nhận diện ảnh khả dụng trong bản Android QA đã bật gateway.</Text>}
          </>:<View style={{paddingVertical:36,gap:12,alignItems:'center'}}>
            <Text style={{fontFamily:'Manrope_800ExtraBold',fontSize:22,color:c.text}}>{tab==='mine'?'Món của tôi':'Công thức của tôi'}</Text>
            <Text style={{fontFamily:'Manrope_700Bold',fontSize:17,color:c.accent}}>Quản lý trên thiết bị</Text>
            <Text style={{color:c.muted,textAlign:'center'}}>Tạo và lưu {tab==='mine'?'món cá nhân từ nhãn thực phẩm':'công thức từ các nguyên liệu'}. Có thể ghi riêng vào nhật ký hôm nay.</Text>
            {p.onOpenV3&&button(tab==='mine'?'Mở món của tôi':'Mở công thức',()=>p.onOpenV3?.(tab==='mine'?'v3_food_custom':'v3_recipe_list'),true,drafts.length>0||p.dateKey!==p.today)}
            {(drafts.length>0||p.dateKey!==p.today)&&<Text style={{color:c.muted,textAlign:'center'}}>Lưu hoặc hủy bữa đang soạn trước. Công cụ mở rộng hiện ghi vào ngày hôm nay.</Text>}
            {button('Về Tất cả',()=>setTab('all'))}
          </View>}
        </ScrollView>}
      </View>
      {!picking&&<View style={{padding:14,gap:9,borderTopWidth:1,borderColor:c.border,backgroundColor:c.surface}}>
        <Pressable accessibilityRole="button" accessibilityLabel="Xem món đang chọn" onPress={()=>setExpanded(v=>!v)} style={{flexDirection:'row',justifyContent:'space-between'}}>
          <Text style={{color:c.text,fontFamily:'Manrope_700Bold'}}>Bữa đang soạn · {drafts.length}/{MAX_MEAL_ITEMS} món</Text><Text style={{color:c.accent}}>{expanded?'⌃':'⌄'}</Text>
        </Pressable>
        {expanded&&drafts.length>0&&<ScrollView style={{maxHeight:132}} keyboardShouldPersistTaps="handled">
          {drafts.map(row=>{const item=ingredientFromDraft(row);return <View key={row.key} style={{flexDirection:'row',alignItems:'center',gap:8,paddingVertical:7}}>
            <Pressable accessibilityRole="button" accessibilityLabel={'Sửa khẩu phần '+row.name} disabled={locked} onPress={()=>selectFood({id:row.basis.foodId,name:row.name,state:row.basis.state,source:row.basis.source,per100g:row.basis.per100g},item.quantityGrams,row.key)} style={{flex:1}}>
              <Text numberOfLines={1} style={{color:c.text}}>{row.name}</Text><Text style={{color:c.muted,fontSize:12}}>{n(item.quantityGrams)} g</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={'Bỏ món đang chọn '+row.name} disabled={locked} onPress={()=>setDrafts(rows=>rows.filter(r=>r.key!==row.key))} style={{padding:10}}><Text style={{color:c.muted,fontSize:20}}>×</Text></Pressable>
          </View>;})}
        </ScrollView>}
        <Text style={{color:c.muted,fontSize:12}}>{preview?`${n(preview.calories)} kcal · C ${n(preview.carbsGrams)}g · F ${n(preview.fatGrams)}g · P ${n(preview.proteinGrams)}g`:'Chọn món và khẩu phần để tính dinh dưỡng.'}</Text>
        {!!(error||p.error)&&<Text accessibilityRole="alert" style={{color:c.text}}>{error||p.error}</Text>}
        {p.readOnly&&<Text style={{color:c.muted}}>Cần kết nối mạng để lưu bữa ăn.</Text>}
        {button(p.busy?'Đang lưu...':'Lưu bữa ăn',save,true,!preview)}
      </View>}
      {!!selection&&<Modal visible transparent animationType="slide" onRequestClose={()=>setSelection(null)}>
        <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={{flex:1,justifyContent:'center',padding:22,backgroundColor:c.scrim}}>
          <View style={{padding:20,borderRadius:24,backgroundColor:c.surface,gap:14}}>
            <Text style={{fontFamily:'Manrope_800ExtraBold',fontSize:20,color:c.text}}>{selection.food.name}</Text>
            <Text style={{color:c.muted}}>{FOOD_STATE_LABELS[selection.food.state]} · Khối lượng ăn được (g)</Text>
            <TextInput accessibilityLabel="Khẩu phần món đã ăn (g)" autoFocus editable={!locked} value={amount} onChangeText={setAmount} keyboardType="decimal-pad"
              style={{padding:13,borderRadius:12,borderWidth:1,borderColor:c.border,backgroundColor:c.input,color:c.text,fontSize:18}}/>
            <Text style={{color:c.text}}>{portion?`${n(portion.calories)} kcal · C ${n(portion.carbsGrams)}g · F ${n(portion.fatGrams)}g · P ${n(portion.proteinGrams)}g`:'Nhập khẩu phần lớn hơn 0 và không quá 10.000 g.'}</Text>
            <Text style={{color:c.muted,fontSize:11}}>{selection.food.source.title}</Text>
            <View style={{flexDirection:'row',gap:10}}><View style={{flex:1}}>{button('Hủy khẩu phần',()=>setSelection(null))}</View>
              <View style={{flex:1}}>{button('Đưa vào bữa',()=>accept({food:selection.food,quantityGrams:grams},selection.editKey),true,!portion)}</View></View>
          </View>
        </KeyboardAvoidingView>
      </Modal>}
    </KeyboardAvoidingView>
  </Modal>;
}
