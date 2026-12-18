import React from 'react';
import {Text,View} from 'react-native';
import Svg,{Circle} from 'react-native-svg';
import {LinearGradient} from 'expo-linear-gradient';
import {useTheme} from '../design/theme';
import type {Nutrients} from '../services/foodCalculations';
import type {MacroTargets} from '../services/healthCalculations';
import {formatDiaryNumber as n,progressRatio} from '../services/mealDiaryModel';

const macros=[{key:'carbsGrams',label:'Carbs',color:'#2dd4bf'},{key:'fatGrams',label:'Fat',color:'#d8a6ff'},
  {key:'proteinGrams',label:'Protein',color:'#ffc15c'}] as const;
type Props={totals:Nutrients;targets:MacroTargets|null;loaded:boolean;error?:string;targetKcal?:number|null};
function MacroBars({totals,targets,loaded,error,strong=false,column=false}:Props&{strong?:boolean;column?:boolean}){
  const {colors}=useTheme();const ready=loaded&&!error;
  return <View style={{flexDirection:column?'column':'row',gap:column?12:10,width:'100%'}}>
    {macros.map(m=>{const target=targets?.[m.key],value=totals[m.key],ratio=ready?progressRatio(value,target):0;
      return <View key={m.key} style={{flex:column?undefined:1,minWidth:0,gap:7}}>
        <View style={{flexDirection:column?'row':'column',justifyContent:'space-between',gap:5}}>
          <Text style={{fontFamily:'Manrope_700Bold',fontSize:14,color:strong?'#fff':colors.text}}>{m.label}</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={.8}
            style={{fontFamily:'Manrope_500Medium',fontSize:column?12:13,color:strong?'#e4f4eb':colors.muted}}>
            {ready?`${n(value)}g / ${target!=null?n(target)+'g':'—'}`:'— / —'}
          </Text>
        </View>
        <View accessibilityRole="progressbar" accessibilityLabel={m.label+' đã ghi nhận'}
          accessibilityValue={ready?(target!=null?{min:0,max:100,now:Math.round(ratio*100),text:`${n(value)} g trên ${n(target)} g`}:{text:'Chưa có mục tiêu'}):{text:error?'Chưa tải được':'Đang tải'}}
          style={{height:8,borderRadius:8,overflow:'hidden',backgroundColor:strong?'rgba(255,255,255,.16)':colors.border}}>
          <View testID={'macro-progress-'+m.key} style={{height:'100%',width:`${ratio*100}%`,borderRadius:8,backgroundColor:m.color}}/>
        </View>
      </View>;
    })}
  </View>;
}
export function HomeMacroProgress(p:Props){
  return <LinearGradient colors={['#145b46','#26765d']} start={{x:0,y:0}} end={{x:1,y:1}}
    style={{width:'100%',minHeight:140,padding:16,borderRadius:24,justifyContent:'center',gap:20}}
    testID="home-macro-progress">
    <Text style={{fontFamily:'Manrope_700Bold',fontSize:14,lineHeight:17,color:'#fff'}}>MACRO HÔM NAY</Text>
    <MacroBars {...p} strong/>
    {!!(!p.loaded||p.error)&&<Text style={{color:'#e4f4eb',fontSize:12}}>{p.error?'Chưa tải được dinh dưỡng hôm nay':'Đang tải dinh dưỡng...'}</Text>}
  </LinearGradient>;
}
export function DiaryNutritionProgress(p:Props){
  const {colors}=useTheme();const ready=p.loaded&&!p.error,ratio=ready?progressRatio(p.totals.calories,p.targetKcal):0;
  const r=47,length=2*Math.PI*r;
  return <View testID="diary-nutrition-progress" style={{backgroundColor:colors.surface,padding:16,borderRadius:24,gap:12}}>
    <Text style={{fontFamily:'Manrope_700Bold',color:colors.text,fontSize:16}}>Tiến độ dinh dưỡng</Text>
    <View style={{flexDirection:'row',alignItems:'center',gap:16}}>
      <View accessible accessibilityLabel={ready?`${n(p.totals.calories)} kcal trên ${p.targetKcal==null?'chưa có mục tiêu':n(p.targetKcal)+' kcal'}`:'Chưa có dữ liệu dinh dưỡng'}
        style={{width:112,height:112,alignItems:'center',justifyContent:'center'}}>
        <Svg width={112} height={112} viewBox="0 0 112 112" style={{position:'absolute'}}>
          <Circle cx={56} cy={56} r={r} fill="none" stroke={colors.border} strokeWidth={8}/>
          {ratio>0&&<Circle cx={56} cy={56} r={r} fill="none" stroke={colors.accent} strokeWidth={8} strokeLinecap="round"
            strokeDasharray={`${length} ${length}`} strokeDashoffset={length*(1-ratio)} rotation={-90} origin="56,56"/>}
        </Svg>
        <Text style={{fontFamily:'Manrope_800ExtraBold',fontSize:25,color:colors.text}}>{ready?Math.round(p.totals.calories).toLocaleString('vi-VN'):'—'}</Text>
        <Text style={{fontSize:12,color:colors.muted}}>kcal</Text>
      </View>
      <View style={{flex:1,minWidth:0}}><MacroBars {...p} column/></View>
    </View>
    <Text style={{fontSize:12,color:colors.muted}}>Mục tiêu từ hồ sơ hiện tại{p.targetKcal!=null?`: ${Math.round(p.targetKcal).toLocaleString('vi-VN')} kcal`:': chưa thiết lập'}.</Text>
  </View>;
}

/** Home ring uses live journal calories; the original design ring is a static image. */
export function HomeEnergyProgress({calories,targetKcal,loaded,error}:{calories:number;targetKcal:number|null;loaded:boolean;error?:string}){
  const ready=loaded&&!error;
  const hasTarget=targetKcal!=null&&Number.isFinite(targetKcal)&&targetKcal>0;
  const known=ready&&hasTarget&&Number.isFinite(calories);
  const percent=known?Math.round(Math.max(0,calories)/targetKcal*100):null;
  const ratio=known?progressRatio(calories,targetKcal):0;
  const radius=58,circumference=2*Math.PI*radius;
  const status=error?(error==='Ngoại tuyến'?'Ngoại tuyến':'Chưa tải được'):!loaded?'Đang tải':!hasTarget?'Chưa có mục tiêu':'mục tiêu';
  return <View testID="home-energy-progress" accessible accessibilityRole="progressbar" accessibilityLabel="Tiến độ năng lượng hôm nay"
    accessibilityValue={percent==null?{text:status}:{min:0,max:100,now:Math.round(ratio*100),text:`${percent}% mục tiêu · ${n(calories)} trên ${n(targetKcal!)} kcal`}}
    style={{width:'100%',height:'100%',alignItems:'center',justifyContent:'center'}}>
    <Svg width="100%" height="100%" viewBox="0 0 140 140" style={{position:'absolute'}}>
      <Circle cx={70} cy={70} r={radius} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth={10}/>
      {ratio>0&&<Circle testID="home-energy-arc" cx={70} cy={70} r={radius} fill="none" stroke="#e7b959" strokeWidth={10}
        strokeLinecap="round" strokeDasharray={`${circumference} ${circumference}`} strokeDashoffset={circumference*(1-ratio)} rotation={-90} origin="70,70"/>}
    </Svg>
    <Text testID="home-energy-percent" style={{fontFamily:'Manrope_800ExtraBold',fontSize:28,lineHeight:37,color:'#e7b959'}}>{percent==null?'—':`${percent}%`}</Text>
    <Text style={{fontFamily:'Manrope_500Medium',fontSize:12,lineHeight:18,color:'#fff',textAlign:'center',maxWidth:'80%'}}>{status}</Text>
  </View>;
}
