import React,{useState} from 'react';
import {Linking,Modal,Pressable,ScrollView,Text,useWindowDimensions,View} from 'react-native';
import Svg,{Circle} from 'react-native-svg';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useTheme} from '../design/theme';
import {foodNutritionDetails} from '../services/foodNutritionDetails';
import {formatDiaryNumber as n,type DiaryFood} from '../services/mealDiaryModel';

export function FoodNutritionDetails({food,onClose,loading=false,error}:{food:DiaryFood|null;onClose:()=>void;loading?:boolean;error?:string}){
  const {colors:c,isDark}=useTheme(),insets=useSafeAreaInsets(),{width}=useWindowDimensions(),[linkError,setLinkError]=useState('');
  const data=food?foodNutritionDetails(food):null,compact=width<360;
  const radius=48,length=2*Math.PI*radius;let offset=0;
  const segments=data?.macros.map(m=>{const start=offset;offset+=m.ratio??0;return {...m,start};})??[];
  async function source(){
    if(!data?.source||!/^https:\/\/[^\s]+$/.test(data.source.url))return;
    try{setLinkError('');await Linking.openURL(data.source.url);}catch{setLinkError('Chưa mở được nguồn dữ liệu. Hãy thử lại.');}
  }
  return <Modal visible animationType="slide" onRequestClose={onClose}>
    <View testID="food-nutrition-details" style={{flex:1,backgroundColor:c.background,paddingTop:insets.top,paddingBottom:insets.bottom}}>
      <View style={{flexDirection:'row',alignItems:'center',padding:12,gap:10}}>
        <Pressable accessibilityRole="button" accessibilityLabel="Đóng chi tiết dinh dưỡng" onPress={onClose} style={{width:42,height:44,justifyContent:'center',alignItems:'center'}}>
          <Text style={{fontSize:30,color:c.accent}}>‹</Text>
        </Pressable>
        <Text accessibilityRole="header" style={{flex:1,fontFamily:'Manrope_800ExtraBold',fontSize:21,color:c.text}}>Chi tiết dinh dưỡng</Text>
      </View>
      {!data?<View style={{padding:22,gap:16}}>
        <Text accessibilityRole={loading?undefined:"alert"} style={{color:c.text,lineHeight:23}}>{loading?'Đang tải dinh dưỡng của món ăn...':error?'Chưa tải được món ăn. Đóng và thử tải lại nhật ký.':'Món này đã thay đổi hoặc không còn trong nhật ký. Đóng và mở lại món để xem dữ liệu mới.'}</Text>
        <Pressable accessibilityRole="button" onPress={onClose} style={{padding:14,borderRadius:16,backgroundColor:c.secondary}}><Text style={{color:c.accent,textAlign:'center'}}>Về nhật ký</Text></Pressable>
      </View>:<ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{padding:16,paddingTop:4,gap:16,paddingBottom:28}}>
        <View style={{gap:7}}>
          <Text testID="food-detail-name" style={{fontFamily:'Manrope_800ExtraBold',fontSize:25,lineHeight:33,color:c.text}}>{data.name}</Text>
          <Text style={{color:c.muted,fontSize:13}}>{data.mealLabel} · {data.dateKey.split('-').reverse().join('/')}</Text>
        </View>
        <View style={{padding:18,borderRadius:24,backgroundColor:c.surface,gap:18}}>
          <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:12}}>
            <Text style={{fontFamily:'Manrope_700Bold',color:c.text,fontSize:15}}>Khẩu phần đã ghi</Text>
            <Text testID="food-detail-grams" style={{color:c.accent,fontFamily:'Manrope_700Bold',fontSize:16}}>{data.grams==null?'Chưa ghi khối lượng':n(data.grams)+' g'}</Text>
          </View>
          <View testID="food-detail-summary" style={{flexDirection:compact?'column':'row',alignItems:'center',gap:compact?20:12}}>
            <View accessible accessibilityLabel={data.calories==null?'Chưa có năng lượng':n(data.calories)+' kcal'}
              style={{width:116,height:116,alignItems:'center',justifyContent:'center'}}>
              <Svg width={116} height={116} viewBox="0 0 116 116" style={{position:'absolute'}}>
                <Circle cx={58} cy={58} r={radius} fill="none" stroke={c.border} strokeWidth={9}/>
                {segments.filter(m=>m.ratio!=null&&m.ratio>0).map(m=><Circle key={m.key} testID={'food-detail-arc-'+m.key} cx={58} cy={58} r={radius}
                  fill="none" stroke={m.color} strokeWidth={9} strokeDasharray={`${Math.max(0,m.ratio!*length-2)} ${length}`}
                  strokeDashoffset={-m.start*length} rotation={-90} origin="58,58"/>)}
              </Svg>
              <Text testID="food-detail-kcal" style={{fontFamily:'Manrope_800ExtraBold',fontSize:27,lineHeight:36,color:c.text}}>{data.calories==null?'—':Math.round(data.calories).toLocaleString('vi-VN')}</Text>
              <Text style={{fontSize:13,color:c.muted}}>kcal</Text>
            </View>
            <View style={{flexDirection:'row',gap:8,flex:compact?undefined:1,width:compact?'100%':undefined}}>
              {data.macros.map(m=><View key={m.key} testID={'food-detail-macro-'+m.key} style={{flex:1,minWidth:0,alignItems:'center',gap:5}}>
                <Text style={{color:isDark?m.color:({carbsGrams:'#147d70',fatGrams:'#8752b3',proteinGrams:'#946000'}[m.key]),fontFamily:'Manrope_700Bold',fontSize:14}}>{m.percent==null?'—':m.percent+'%'}</Text>
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={.7} style={{color:c.text,fontFamily:'Manrope_800ExtraBold',fontSize:19}}>{m.value==null?'—':n(m.value)+'g'}</Text>
                <Text style={{color:c.muted,fontSize:12}}>{m.label}</Text>
              </View>)}
            </View>
          </View>
          <Text style={{color:c.muted,fontSize:11,lineHeight:17}}>Tỷ trọng năng lượng từ Carbs, Fat và Protein.</Text>
        </View>
        <View style={{padding:18,borderRadius:24,backgroundColor:c.surface,gap:14}}>
          <Text style={{fontFamily:'Manrope_700Bold',fontSize:18,color:c.text}}>Giá trị dinh dưỡng</Text>
          <View style={{flexDirection:'row',gap:8,alignItems:'center'}}>
            <Text style={{flex:1,color:c.muted,fontSize:11}}>Chỉ số</Text>
            <Text style={{width:80,textAlign:'right',color:c.muted,fontSize:11}}>Khẩu phần</Text>
            {data.hasBasis&&<Text style={{width:72,textAlign:'right',color:c.muted,fontSize:11}}>Trên 100 g</Text>}
          </View>
          {data.rows.map(row=><View key={row.key} testID={'food-detail-value-'+row.key} style={{flexDirection:'row',gap:8,paddingVertical:12,borderTopWidth:1,borderColor:c.border,alignItems:'center'}}>
            <Text style={{flex:1,color:c.text,fontFamily:'Manrope_500Medium',fontSize:14}}>{row.label}</Text>
            <Text style={{width:80,textAlign:'right',color:c.text,fontFamily:'Manrope_700Bold',fontSize:13}}>{n(row.value)} {row.unit}</Text>
            {data.hasBasis&&<Text style={{width:72,textAlign:'right',color:c.muted,fontSize:12}}>{row.per100g==null?'—':n(row.per100g)+' '+row.unit}</Text>}
          </View>)}
          {!data.rows.length&&<Text style={{color:c.muted}}>Chưa có dữ liệu dinh dưỡng cho món này.</Text>}
        </View>
        <View style={{padding:18,borderRadius:24,backgroundColor:c.surface,gap:9}}>
          <Text style={{fontFamily:'Manrope_700Bold',fontSize:16,color:c.text}}>Thông tin dữ liệu</Text>
          {!!data.state&&<Text style={{color:c.muted,fontSize:13}}>Trạng thái: {data.state}</Text>}
          <Text style={{color:c.muted,fontSize:12,lineHeight:19}}>Dinh dưỡng theo khẩu phần đã lưu trong nhật ký.</Text>
          {data.source?<>
            <Text style={{color:c.text,fontSize:13,lineHeight:20}}>{data.source.title}</Text>
            {!!data.source.accessedAt&&<Text style={{color:c.muted,fontSize:12}}>Đối chiếu: {data.source.accessedAt.split('-').reverse().join('/')}</Text>}
            {/^https:\/\/[^\s]+$/.test(data.source.url)&&<Pressable accessibilityRole="link" accessibilityLabel="Xem nguồn dinh dưỡng" onPress={()=>void source()} style={{paddingVertical:10}}>
              <Text style={{color:c.accent,fontFamily:'Manrope_700Bold'}}>Xem nguồn ↗</Text>
            </Pressable>}
          </>:<Text style={{color:c.muted,fontSize:12}}>Bản ghi nhập thủ công, chưa có nguồn dinh dưỡng trên 100 g.</Text>}
          {!!linkError&&<Text accessibilityRole="alert" style={{color:c.text}}>{linkError}</Text>}
        </View>
      </ScrollView>}
    </View>
  </Modal>;
}
