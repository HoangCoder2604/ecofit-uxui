import React,{useEffect,useRef,useState} from 'react';
import {AccessibilityInfo,Animated,AppState,Easing,Platform,Pressable,ScrollView,Text,View} from 'react-native';
import Svg,{Path} from 'react-native-svg';
import {useTheme} from '../design/theme';
import seed from '../data/foods.json';

/** Catalog examples only: personalized budget suggestions remain in the planner. */
export function mealTeaserText(foods:readonly {name:string;role:string;calories:number;parts?:readonly unknown[];price?:{outOfStock?:boolean}|null}[]){
  const dishes=foods.filter(f=>f.role==='main'&&f.parts?.length&&Number.isFinite(f.calories)&&f.calories>0&&!f.price?.outOfStock).slice(0,6);
  return dishes.length?'Khám phá: '+dishes.map(f=>`${f.name} · ${Math.round(f.calories).toLocaleString('vi-VN')} kcal`).join('    •    '):'Chọn thực phẩm và khẩu phần cho bữa ăn';
}
const catalogTeasers=mealTeaserText(seed.foods);

export function FoodSuggestionsMarquee({text}:{text:string}){
  const {colors}=useTheme(),offset=useRef(new Animated.Value(0)).current;
  const [viewport,setViewport]=useState(0),[textWidth,setTextWidth]=useState(0);
  const [reduced,setReduced]=useState(true);
  const [active,setActive]=useState(AppState.currentState!=='background'&&AppState.currentState!=='inactive');
  const preferenceRevision=useRef(0);
  useEffect(()=>{
    let live=true;const revision=preferenceRevision.current;
    void AccessibilityInfo.isReduceMotionEnabled().then(value=>{if(live&&preferenceRevision.current===revision)setReduced(value);}).catch(()=>{});
    const motion=AccessibilityInfo.addEventListener('reduceMotionChanged',value=>{preferenceRevision.current++;if(live)setReduced(value);});
    const app=AppState.addEventListener('change',state=>{if(live)setActive(state==='active');});
    return()=>{live=false;motion.remove();app.remove();};
  },[]);
  const moving=!reduced&&active&&viewport>0&&textWidth>viewport;
  useEffect(()=>{
    offset.stopAnimation();offset.setValue(0);
    if(!moving)return;
    const distance=textWidth+28;
    const animation=Animated.loop(Animated.timing(offset,{toValue:-distance,duration:Math.max(6000,Math.round(distance/28*1000)),
      easing:Easing.linear,useNativeDriver:Platform.OS!=='web',isInteraction:false}));
    animation.start();return()=>{animation.stop();offset.stopAnimation();};
  },[moving,text,textWidth,offset]);
  return <View testID="meal-teasers-viewport" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    onLayout={e=>setViewport(e.nativeEvent.layout.width)} style={{width:'100%',height:18,overflow:'hidden'}}>
    <ScrollView horizontal scrollEnabled={false} showsHorizontalScrollIndicator={false} removeClippedSubviews={false}
      contentContainerStyle={{flexDirection:'row'}} style={{width:'100%',height:18}}>
    <Animated.View style={{flexDirection:'row',alignItems:'center',gap:28,transform:[{translateX:offset}]}}>
      <Text testID="meal-teasers-text" numberOfLines={1} onLayout={e=>setTextWidth(e.nativeEvent.layout.width)}
        style={{fontFamily:'Manrope_500Medium',fontSize:12,lineHeight:18,color:colors.muted,flexShrink:0}}>{text}</Text>
      {moving&&<Text numberOfLines={1} style={{fontFamily:'Manrope_500Medium',fontSize:12,lineHeight:18,color:colors.muted,flexShrink:0}}>{text}</Text>}
    </Animated.View>
    </ScrollView>
  </View>;
}

export function NutritionAddMealCard({onPress,disabled=false}:{onPress:()=>void;disabled?:boolean}){
  const {colors:c}=useTheme();
  return <Pressable testID="nutrition-add-meal" accessibilityRole="button" accessible accessibilityLabel={'Thêm bữa ăn. '+catalogTeasers}
    disabled={disabled} onPress={onPress} style={({pressed})=>({width:'100%',minHeight:78,paddingHorizontal:14,paddingVertical:10,
      borderRadius:24,backgroundColor:c.surface,flexDirection:'row',alignItems:'center',gap:12,
      boxShadow:'0px 6px 18px rgba(26,43,59,0.05)',opacity:disabled ? .5 : pressed ? .78 : 1})}>
    <View style={{width:44,height:44,borderRadius:16,backgroundColor:c.secondary,alignItems:'center',justifyContent:'center'}}>
      <Svg width={25} height={25} viewBox="0 0 24 24" fill="none" stroke={c.accent} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M3 12h18c0 5-3 8-9 8s-9-3-9-8ZM6 22h12M8 8V4m4 4V2m4 6V4"/>
      </Svg>
      <View testID="add-meal-plus" style={{position:'absolute',right:-3,bottom:-3,width:18,height:18,borderRadius:9,
        backgroundColor:c.accent,alignItems:'center',justifyContent:'center',borderWidth:2,borderColor:c.surface}}>
        <Text style={{color:c.onAccent,fontSize:13,lineHeight:14,fontFamily:'Manrope_700Bold'}}>+</Text>
      </View>
    </View>
    <View style={{flex:1,minWidth:0,gap:4}}>
      <Text style={{fontFamily:'Manrope_700Bold',fontSize:14,lineHeight:20,color:c.text}}>Thêm bữa ăn</Text>
      <FoodSuggestionsMarquee text={catalogTeasers}/>
    </View>
    <Svg testID="add-meal-chevron" width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={c.muted} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="m9 6 6 6-6 6"/>
    </Svg>
  </Pressable>;
}
