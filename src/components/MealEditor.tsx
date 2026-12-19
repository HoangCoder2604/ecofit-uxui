import React, {useRef,useState} from 'react';
import {KeyboardAvoidingView,Linking,Modal,Platform,Pressable,ScrollView,Text,TextInput,View} from 'react-native';
import {useTheme} from '../design/theme';
import {FoodPicker,Vision,type FoodSelection} from './FoodPicker';
import {FOOD_CATALOG} from '../services/foodCatalog';
import {calculatePortion,FOOD_STATE_LABELS,MAX_MEAL_ITEMS,MEAL_TYPE_LABELS,parseNutritionNumber,validateMealInput,
  type Food,type MealInput,type MealType,type Nutrients} from '../services/foodCalculations';
import {draftFromFood,draftFromSelection,ingredientFromDraft,mealFromDrafts,restoreIngredientDrafts,type IngredientDraft} from '../services/mealDraft';

const labels:Record<keyof Nutrients,string>={calories:'Năng lượng (kcal)',proteinGrams:'Protein (g)',carbsGrams:'Carb (g)',fatGrams:'Fat (g)'};
type Props={uid?:string;suggestion?:FoodSelection & {mealType:MealType};initial?:MealInput;initialMealType?:MealType;dateKey?:string;onDelete?:()=>void;busy:boolean;error:string;onSave:(input:MealInput)=>void;onClose:()=>void};
const format=(value:number)=>value.toLocaleString('vi-VN',{maximumFractionDigits:1});
const nutrientText=(n:Nutrients)=>`${format(n.calories)} kcal · P ${format(n.proteinGrams)} · C ${format(n.carbsGrams)} · F ${format(n.fatGrams)} g`;
export function MealEditor({uid,suggestion,initial,initialMealType,dateKey,onDelete,busy,error,onSave,onClose}:Props) {
  const {colors}=useTheme();const nextKey=useRef(0);
  const [name,setName]=useState(initial?.name??suggestion?.food.name??'');
  const [mealType,setMealType]=useState<MealType>(initial?.mealType??suggestion?.mealType??initialMealType??'breakfast');
  const [mode,setMode]=useState<'foods'|'manual'>(initial && !initial.items && !initial.basis?'manual':'foods');
  const [drafts,setDrafts]=useState(()=>initial?restoreIngredientDrafts(initial,FOOD_CATALOG):suggestion?[draftFromSelection(suggestion,'suggested')]:[]);
  const [picking,setPicking]=useState<false|'lookup'|'camera'|'library'>(false);const [localError,setLocalError]=useState('');
  const [manual,setManual]=useState({calories:String(initial?.calories??''),proteinGrams:String(initial?.proteinGrams??''),carbsGrams:String(initial?.carbsGrams??''),fatGrams:String(initial?.fatGrams??'')});
  const [manualGrams,setManualGrams]=useState(initial?.quantityGrams==null?'':String(initial.quantityGrams));
  let preview:MealInput|null=null;let previewError='';
  if(mode==='foods')try{preview=mealFromDrafts(name,mealType,drafts);}catch(err){previewError=err instanceof Error?err.message:'Khẩu phần chưa hợp lệ.';}
  const fieldStyle={padding:12,borderRadius:10,backgroundColor:colors.input,color:colors.text};
  const button=(title:string,fn:()=>void,selected=false,disabled=false,accessibilityLabel=title)=><Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel}
    disabled={busy||disabled} onPress={fn} style={{padding:11,borderRadius:10,backgroundColor:selected?colors.primary:colors.input,opacity:busy||disabled?0.5:1}}>
    <Text style={{color:selected?colors.onAccent:colors.text}}>{title}</Text></Pressable>;
  const update=(key:string,patch:Partial<IngredientDraft>)=>{setLocalError('');setDrafts(rows=>rows.map(row=>row.key===key?{...row,...patch}:row));};
  const add=(food:Food)=>{
    if(drafts.length>=MAX_MEAL_ITEMS)return;
    const row=draftFromFood(food,`new-${nextKey.current++}`); setDrafts(rows=>rows.length>=MAX_MEAL_ITEMS?rows:[...rows,row]);setLocalError('');
  };
  const changeUnit=(row:IngredientDraft,unit:'g'|'serving')=>{
    if(row.unit===unit)return;
    try{const grams=ingredientFromDraft(row).quantityGrams;update(row.key,{unit,amount:String(unit==='g'?grams:grams/row.servingGrams!)});}
    catch{update(row.key,{unit});}
  };
  const save=()=>{
    try {
      const value=mode==='foods'?mealFromDrafts(name,mealType,drafts):validateMealInput({name:name.trim()||MEAL_TYPE_LABELS[mealType],mealType,
        ...Object.fromEntries(Object.entries(manual).map(([key,value])=>[key,parseNutritionNumber(value)])) as Nutrients,
        ...(manualGrams.trim()?{quantityGrams:parseNutritionNumber(manualGrams)}:{})});
      setLocalError('');onSave(value);
    }catch(err){setLocalError(err instanceof Error?err.message:'Không thể lưu bữa ăn.');}
  };
  const acceptFood=(selection:FoodSelection)=>{
    const row=draftFromSelection(selection,`picked-${nextKey.current++}`);
    setDrafts(rows=>rows.length>=MAX_MEAL_ITEMS?rows:[...rows,row]);setMode('foods');setPicking(false);setLocalError('');
  };
  return <Modal visible transparent animationType="slide" onRequestClose={()=>{if(picking)setPicking(false);else if(!busy)onClose();}}>
    <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={{flex:1,justifyContent:'center',backgroundColor:colors.scrim,padding:16}}>
      {Vision && uid && (picking==='camera'||picking==='library') ?
        <Vision key={uid} uid={uid} initial={picking} onPick={acceptFood} onClose={()=>setPicking(false)} onManual={()=>setPicking('lookup')}/> :
      picking ? <FoodPicker uid={uid} onCancel={()=>setPicking(false)} onPick={acceptFood}/> : <View style={{backgroundColor:colors.surface,padding:18,borderRadius:22,maxHeight:'92%',gap:12}}>
        <Text style={{fontSize:21,fontFamily:'Manrope_800ExtraBold',color:colors.text}}>{initial?'Sửa bữa ăn':'Thêm bữa ăn'}</Text>
        {!!dateKey&&<Text style={{fontSize:12,color:colors.muted}}>Ngày ghi nhận: {dateKey.split('-').reverse().join('/')}</Text>}
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:12}}>
          <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{(['breakfast','lunch','dinner','snack'] as MealType[]).map(type=><View key={type}>{button(MEAL_TYPE_LABELS[type],()=>setMealType(type),mealType===type)}</View>)}</View>
          <TextInput editable={!busy} accessibilityLabel="Tên bữa ăn" placeholder="Tên bữa ăn (tùy chọn)" placeholderTextColor={colors.muted} value={name} onChangeText={setName} style={fieldStyle}/>
          <View style={{flexDirection:'row',gap:8}}>{button('Chọn thực phẩm',()=>{setMode('foods');setLocalError('');},mode==='foods')}{button('Nhập tổng từ nhãn',()=>{if(mode==='foods'&&preview){
            setManual({calories:String(preview.calories),proteinGrams:String(preview.proteinGrams),carbsGrams:String(preview.carbsGrams),fatGrams:String(preview.fatGrams)});
            setManualGrams(String(preview.quantityGrams));
          }setMode('manual');setLocalError('');},mode==='manual',Boolean(initial?.items))}</View>
          {initial?.items && <Text style={{color:colors.muted,fontSize:12}}>Bữa đã lưu có danh sách thực phẩm. Hãy sửa từng khẩu phần để giữ đầy đủ thành phần.</Text>}
          {mode==='foods'?<>
            {Vision && uid && drafts.length<MAX_MEAL_ITEMS && <View style={{padding:12,gap:10,borderRadius:16,backgroundColor:colors.sage}}>
              <Text style={{fontWeight:'700',color:colors.onSecondary}}>Nhận diện món qua ảnh · 18+</Text>
              <Text style={{color:colors.onSecondary}}>Sau lần đồng ý đầu tiên, ảnh được chọn sẽ tự gửi đến Gemini.</Text>
              <View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}>
                {button('Chụp món ăn',()=>setPicking('camera'),true)}
                {button('Chọn từ thư viện',()=>setPicking('library'))}
              </View>
            </View>}
            <Text style={{fontSize:17,color:colors.text}}>Thực phẩm trong bữa · {drafts.length}/{MAX_MEAL_ITEMS}</Text>
            {drafts.length===0 && <Text style={{color:colors.muted}}>Chọn thực phẩm ở dưới. App sẽ cộng dinh dưỡng của từng khẩu phần.</Text>}
            {drafts.map((row,index)=>{
              let portion:Nutrients|null=null;let grams:number|null=null;
              try{const item=ingredientFromDraft(row);grams=item.quantityGrams;portion=calculatePortion(item.basis.per100g,item.quantityGrams);}catch{}
              return <View key={row.key} style={{padding:12,gap:8,borderWidth:1,borderColor:colors.border,borderRadius:12}}>
                <Text style={{color:colors.text,fontFamily:'Manrope_700Bold'}}>{index+1}. {row.name}</Text>
                <Text style={{color:colors.muted,fontSize:12}}>{FOOD_STATE_LABELS[row.basis.state]} · nguồn trên 100 g</Text>
                <View style={{flexDirection:'row',gap:8,alignItems:'center'}}>
                  <TextInput editable={!busy} accessibilityLabel={`Khẩu phần thực phẩm ${index+1}`} keyboardType="decimal-pad" value={row.amount} onChangeText={amount=>update(row.key,{amount})} style={{...fieldStyle,flex:1}}/>
                  {button('g',()=>changeUnit(row,'g'),row.unit==='g',false,`Dùng gram thực phẩm ${index+1}`)}
                  {row.servingGrams!=null && button('phần',()=>changeUnit(row,'serving'),row.unit==='serving',false,`Dùng phần thực phẩm ${index+1}`)}
                </View>
                {row.unit==='serving' && <Text style={{color:colors.muted,fontSize:12}}>1 phần = {row.servingGrams} g · {row.servingLabel}</Text>}
                <Text style={{color:portion?colors.text:'#ff8d88'}}>{portion?`${format(grams!)} g → ${nutrientText(portion)}`:'Nhập khẩu phần hợp lệ, lớn hơn 0.'}</Text>
                <Pressable disabled={busy} onPress={()=>void Linking.openURL(row.basis.source.url)}><Text style={{color:colors.accent,fontSize:11}}>{row.basis.source.title}</Text></Pressable>
                {button('Bỏ thực phẩm',()=>setDrafts(rows=>rows.filter(r=>r.key!==row.key)),false,false,`Bỏ thực phẩm ${index+1}`)}
              </View>;
            })}
            {button('Tra cứu thực phẩm',()=>setPicking('lookup'),false,drafts.length>=MAX_MEAL_ITEMS)}
            <Text style={{fontSize:17,color:colors.text}}>Thêm nhanh thực phẩm cơ bản</Text>
            {FOOD_CATALOG.map(food=><View key={food.id} style={{padding:10,gap:7,borderRadius:10,backgroundColor:colors.input}}>
              <Text style={{color:colors.text}}>{food.name} · {FOOD_STATE_LABELS[food.state]}</Text>
              <Text style={{color:colors.muted,fontSize:12}}>{nutrientText(food.per100g)} / 100 g</Text>
              {button('Thêm vào bữa',()=>add(food),false,drafts.length>=MAX_MEAL_ITEMS,`Thêm ${food.name}`)}
            </View>)}
            <Text style={{color:colors.muted,fontSize:12}}>Chọn đúng trạng thái sống/chín. Có thể thêm tối đa {MAX_MEAL_ITEMS} thực phẩm trong một bữa.</Text>
          </>:<>
            <Text style={{color:colors.muted}}>Dùng cho khẩu phần có nhãn đã biết hoặc bản ghi cũ chưa có thành phần. Số nhập là tổng cả bữa.</Text>
            {(Object.keys(labels) as (keyof Nutrients)[]).map(key=><View key={key} style={{gap:5}}><Text style={{color:colors.text}}>{labels[key]}</Text>
              <TextInput editable={!busy} accessibilityLabel={labels[key]} keyboardType="decimal-pad" value={manual[key]} onChangeText={value=>setManual(v=>({...v,[key]:value}))} style={fieldStyle}/></View>)}
            <TextInput editable={!busy} accessibilityLabel="Khối lượng cả bữa" placeholder="Khối lượng cả bữa (g, tùy chọn)" placeholderTextColor={colors.muted} keyboardType="decimal-pad" value={manualGrams} onChangeText={setManualGrams} style={fieldStyle}/>
          </>}
        </ScrollView>
        {mode==='foods' && <View accessibilityLiveRegion="polite" style={{padding:12,backgroundColor:colors.input,borderRadius:12,gap:5}}>
          <Text style={{fontFamily:'Manrope_700Bold',color:colors.text}}>Tổng cả bữa</Text>
          <Text style={{color:colors.text}}>{preview?nutrientText(preview):'Chưa tính được tổng'}</Text>
          <Text style={{color:colors.muted,fontSize:12}}>{preview?`${drafts.length} thực phẩm · ${format(preview.quantityGrams!)} g`:previewError}</Text>
        </View>}
        {!!(localError||error) && <Text accessibilityRole="alert" style={{color:'#ff8d88'}}>{localError||error}</Text>}
        {!!initial&&!!onDelete&&<View style={{gap:4}}>
          {button('Xóa bản ghi bữa ăn',onDelete,false,false,'Xóa bản ghi bữa ăn đang sửa')}
          {!!initial.items?.length&&<Text style={{fontSize:11,color:colors.muted}}>Xóa toàn bộ {initial.items.length} thực phẩm trong bản ghi này. Để bỏ một món, dùng nút Bỏ thực phẩm ở trên rồi lưu.</Text>}
        </View>}
        <View style={{flexDirection:'row',justifyContent:'space-between',gap:10}}>
          {button('Hủy',onClose)}{button(busy?'Đang lưu...':'Lưu bữa ăn',save,true,mode==='foods'&&!preview)}
        </View>
      </View>}
    </KeyboardAvoidingView>
  </Modal>;
}
