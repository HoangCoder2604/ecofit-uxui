import React, {useRef, useState} from 'react';
import {Modal, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useTheme} from '../design/theme';
import {GOAL_LABELS, isHealthGoal, type HealthGoal} from '../services/healthCalculations';

const labels = {...GOAL_LABELS, maintain:'Duy trì'};
const choices: HealthGoal[] = ['maintain','gain_weight','lose_weight'];

export function WeightGoalSelect({value,disabled,onChange}:{
  value?:string; disabled:boolean; onChange:(goal:HealthGoal)=>void;
}){
  const {colors}=useTheme();
  const trigger=useRef<React.ComponentRef<typeof Pressable>>(null);
  const {width,height,fontScale}=useWindowDimensions();
  const insets=useSafeAreaInsets();
  const [anchor,setAnchor]=useState<{x:number;y:number;w:number;h:number}|null>(null);
  const label=isHealthGoal(value)?labels[value]:'Chọn mục tiêu';
  const close=()=>setAnchor(null);
  // Android measures below the status bar. The translucent modal spans the entire window.
  const open=()=>trigger.current?.measureInWindow((x,y,w,h)=>
    setAnchor({x,y:y+(Platform.OS==='android'?insets.top:0),w,h}));
  const menuWidth=Math.min(width-24,Math.max(anchor?.w??0,162));
  const below=(anchor?.y??0)+(anchor?.h??0)+6;
  const room=height-insets.bottom-below-8;
  const above=(anchor?.y??0)-insets.top-14;
  const upwards=room<160*Math.max(1,fontScale) && above>room;
  return <>
    <Pressable ref={trigger} testID="weight-goal" accessibilityRole="combobox"
      accessibilityLabel={'Mục tiêu cân nặng, '+label} accessibilityState={{expanded:!!anchor,disabled}}
      disabled={disabled} onPress={open} style={({pressed})=>({flex:1,minHeight:96,borderRadius:20,
        paddingHorizontal:14,paddingVertical:14,gap:6,backgroundColor:colors.surface,opacity:pressed?0.8:1})}>
      <Text style={{fontFamily:'Manrope_500Medium',fontSize:12,lineHeight:18,color:colors.muted}}>Mục tiêu cân nặng</Text>
      <View style={{flexDirection:'row',alignItems:'center',gap:4}}>
        <Text style={{flex:1,fontFamily:'Manrope_800ExtraBold',fontSize:17,lineHeight:28,color:colors.text}}>{label}</Text>
        <Text style={{color:colors.accent,fontSize:16}}>▾</Text>
      </View>
    </Pressable>
    {anchor && <Modal transparent visible statusBarTranslucent onRequestClose={close}>
      <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Đóng danh sách mục tiêu" onPress={close}/>
      <View style={{position:'absolute',left:Math.max(12,Math.min(anchor.x+anchor.w-menuWidth,width-menuWidth-12)),
        ...(upwards?{bottom:height-anchor.y+6}:{top:below}),width:menuWidth,maxHeight:Math.max(60,upwards?above:room),
        backgroundColor:colors.surface,borderRadius:16,borderWidth:1,borderColor:colors.border,padding:5,elevation:8}}>
        <ScrollView keyboardShouldPersistTaps="handled">
          {choices.map(goal=><Pressable key={goal} testID={'weight-goal-'+goal} accessibilityRole="radio"
            accessibilityState={{checked:value===goal}} disabled={disabled}
            onPress={()=>{close();if(goal!==value)onChange(goal);}}
            style={({pressed})=>({minHeight:48,flexDirection:'row',alignItems:'center',paddingHorizontal:12,
              borderRadius:11,backgroundColor:pressed||value===goal?colors.secondary:'transparent'})}>
            <Text style={{flex:1,fontFamily:'Manrope_700Bold',color:value===goal?colors.accent:colors.text}}>{labels[goal]}</Text>
            {value===goal && <Text style={{color:colors.accent}}>✓</Text>}
          </Pressable>)}
        </ScrollView>
      </View>
    </Modal>}
  </>;
}
