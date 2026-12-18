import React from 'react';
import {Pressable,Text,View} from 'react-native';
import Svg,{Circle,Path} from 'react-native-svg';
import {useTheme} from '../design/theme';
import type {MealEntry} from '../services/nutritionService';
import type {MealType} from '../services/foodCalculations';
import {summarizeHomeMeals} from '../services/homeMealJournal';

export function MealIcon({type,color}:{type:MealType;color:string}){
  const paths={
    breakfast:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5',
    lunch:'M3 12h18c0 5-3 8-9 8s-9-3-9-8Zm3 10h12M8 8V4m4 4V2m4 6V4',
    dinner:'M20.5 14A8.8 8.8 0 0 1 10 3.5 9 9 0 1 0 20.5 14Z',
    snack:'M12 7c-4-3-8-1-8 4 0 5 4 10 8 8 4 2 8-3 8-8 0-5-4-7-8-4Zm0 0V3m0 2c3 0 5-2 5-4-3 0-5 2-5 4Z',
  };
  return <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.7}
    strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    {type==='breakfast'&&<Circle cx={12} cy={12} r={5}/>}
    <Path d={paths[type]}/>
  </Svg>;
}

type Props={meals:readonly MealEntry[];dateKey:string;loaded:boolean;error?:string;onOpen?:(mealType:MealType)=>void};
export function HomeMealJournal({meals,dateKey,loaded,error,onOpen}:Props){
  const {colors}=useTheme();
  const status=error?(error==='Ngoại tuyến'?'Ngoại tuyến':'Chưa tải được'):!loaded?'Đang tải...':null;
  const cards=summarizeHomeMeals(status?[]:meals,dateKey);
  return <View testID="home-meal-journal" style={{width:'100%',gap:12}}>
    <Text style={{fontFamily:'Manrope_700Bold',fontSize:18,lineHeight:24,color:colors.text}}>Nhật ký bữa ăn hôm nay</Text>
    {cards.map(card=><Pressable key={card.mealType} accessibilityRole={onOpen?'button':undefined} onPress={()=>onOpen?.(card.mealType)} testID={'home-meal-'+card.mealType} accessible
      accessibilityLabel={`${card.label}. ${status??card.summary}`}
      style={{
        position:'relative',
        width:'100%',
        minHeight:90,
        padding:18,
        gap:6,
        borderRadius:24,
        backgroundColor:colors.surface,
        boxShadow:'0px 6px 18px 0px rgba(26,43,59,0.05)'}}>
      <View style={{flexDirection:'row',alignItems:'center',gap:10}}>
      <MealIcon type={card.mealType} color={colors.accent}/>
      <Text style={{flex:1,fontFamily:'Manrope_700Bold',fontSize:18,lineHeight:24,color:colors.text}}>{card.label}</Text>
      </View>
      {status?<Text style={{fontFamily:'Manrope_500Medium',fontSize:12,lineHeight:18,color:colors.muted}}>{status}</Text>
      :<View style={{flexDirection:'row',gap:4,alignItems:'center',minWidth:0}}>
        <Text numberOfLines={1} ellipsizeMode="tail" style={{fontFamily:'Manrope_500Medium',fontSize:12,lineHeight:18,
          color:colors.muted,flexShrink:1,minWidth:0}}>{card.firstName||'Chưa thêm món'}</Text>
        {!!card.suffix&&<Text numberOfLines={1} style={{fontFamily:'Manrope_500Medium',fontSize:12,lineHeight:18,
          color:colors.muted,flexShrink:0}}>{card.suffix}</Text>}
      </View>}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          right: 20, // Tăng số này để mũi tên thụt vào thêm
          top: 0,
          bottom: 8,
          justifyContent: 'center',
        }}
      >
        <Text style={{
          fontSize: 28,
          lineHeight: 32,
          color: colors.accent,
        }}>
          ›
        </Text>
      </View>
    </Pressable>)}
  </View>;
}
