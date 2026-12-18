import React, { memo } from 'react';
import { Animated, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { DesignNode, DesignScreen, LayoutStyle } from '../design/types';
import { assets } from '../design/assets';
import { DesignImage } from './DesignImage';
import { useNodeMotion } from './SplashMotion';
import motionAssetVariants from '../design/motion-assets.json';
import { DesignLabel } from './DesignLabel';
import { mvpTree } from '../design/mvpScope';
import { initialChoice } from '../design/sceneState';
import { colorContext, themeStyle, useTheme, type ColorContext } from '../design/theme';

export type SceneActions = {
  weightGoal?: React.ReactNode;
  extensionSlot?: React.ReactNode;
  homeMealJournal?: React.ReactNode;
  homeMacroProgress?: React.ReactNode;
  homeEnergyRing?: React.ReactNode;
  nutritionAddMeal?: React.ReactNode;
  busy?: boolean;
  onPress: (node: DesignNode) => void;
  onDirectory: () => void;
  onField: (key: string, value: string) => void;
  onSubmit: (key: string) => void;
  text: (node: DesignNode, text: string) => string;
  choices: Record<string, boolean>;
  reminders: Record<string, boolean>;
  fields: Record<string, string>;
  scrollPositions: Record<string, number>;
  inputBindings: Record<string, { key: string; placeholder?: string; initial?: string; password?: boolean; numeric?: boolean }>;
  inputRoots: Record<string, boolean>;
  waterProgress?: number;
  topInset: number;
  bottomInset: number;
};
const textKeys = ['fontFamily','fontWeight','fontSize','lineHeight','color','textAlign','letterSpacing'];
const fontNames: Record<string,string> = {400:'Manrope_400Regular',500:'Manrope_500Medium',600:'Manrope_600SemiBold',700:'Manrope_700Bold',800:'Manrope_800ExtraBold'};
const fieldLabels:Record<string,string>={email:'Email',password:'Mật khẩu',height:'Chiều cao',weight:'Cân nặng',bodyFat:'Tỷ lệ mỡ',chat:'Câu hỏi của bạn'};
function actionLabel(node:DesignNode,text:string){
  if(text.trim())return text;
  const name=node.name||'';
  if(name.includes('Context'))return 'Mở menu';
  if(name.includes('Write to'))return 'Viết câu hỏi';
  if(name.includes('EcoFit AI'))return 'Mở AI Coach';
  if(name.startsWith('Info /')){
    const term=/BMI/i.test(name)?'BMI':/TDEE/i.test(name)?'TDEE':/BMR/i.test(name)?'BMR':/Macro/i.test(name)?'dinh dưỡng đa lượng':/Body fat/i.test(name)?'tỷ lệ mỡ':'mục tiêu năng lượng';
    return 'Giải thích '+term;
  }
  return name==='Frame'||/Back/i.test(name)?'Quay lại':'Mở chi tiết';
}
export function fontStyle(style: LayoutStyle) {
  const {fontWeight,fontFamily,...rest}=style;
  return {...rest,fontFamily:fontFamily==='Inter'?'Inter_400Regular':fontNames[fontWeight||500]||'Manrope_500Medium'};
}
function readText(node: DesignNode,render?:SceneActions['text']): string {
  if(render && node.tag==='p')return render(node,node.children.filter(c=>typeof c==='string').join(''));
  return node.children.map(c=>typeof c==='string'?c:readText(c,render)).join(' ');
}
function gradientParts(value: string, width:number,height:number) {
  const colors=value.match(/#[0-9a-f]{6}|rgba?\([^)]+\)/gi)||['#145b46','#26765d'];
  const angle=+(value.match(/([\d.]+)deg/)?.[1]||140)*Math.PI/180;
  const x=Math.sin(angle),y=-Math.cos(angle),length=Math.abs(width*x)+Math.abs(height*y);
  const dx=x*length/Math.max(width,1)/2,dy=y*length/Math.max(height,1)/2;
  const locations=[...value.matchAll(/(?:#[0-9a-f]{6}|rgba?\([^)]+\))\s+([\d.]+)%/gi)].map(m=>+m[1]/100);
  return {colors:colors as [string,string,...string[]],locations:locations.length===colors.length?locations as [number,number,...number[]]:undefined,start:{x:.5-dx,y:.5-dy},end:{x:.5+dx,y:.5+dy}};
}
function DesignGradient({value,radius}:{value:string;radius?:number}){
  const [size,setSize]=React.useState({width:350,height:180});
  return <LinearGradient pointerEvents="none" {...gradientParts(value,size.width,size.height)} onLayout={e=>{
    const {width,height}=e.nativeEvent.layout;setSize(old=>old.width===width&&old.height===height?old:{width,height});
  }} style={{position:'absolute',inset:0,borderRadius:radius}}/>;
}
function NativeNode({node,actions,inherited={},selected,parentContext='normal',assetIcon=false,insideButton=false}: {node:DesignNode; actions:SceneActions; inherited?:LayoutStyle; selected?:boolean; parentContext?:ColorContext; assetIcon?:boolean; insideButton?:boolean}) {
  const {isDark,colors}=useTheme();
  const context=colorContext(node,parentContext);
  const icon=assetIcon||/\bicon\b|^Radio$/i.test(node.name||'');
  const own=themeStyle(node.style||{},isDark,context);
  const motion=useNodeMotion(node.id);
  const splashAnimating=Boolean(useNodeMotion('79:14'));
  const movingStyle=motion?{opacity:motion.opacity,transform:[...(own.transform||[]),...(motion.y?[{translateY:motion.y}]:[])]}:undefined;
  const typeStyle={...inherited};
  for(const k of textKeys)if(own[k]!==undefined)typeStyle[k]=own[k];
  if(node.id==='244:4492')Object.assign(typeStyle,{fontSize:14,lineHeight:20});
  const style={...own};for(const k of textKeys)delete style[k];
  if(node.id==='244:4616'&&actions.nutritionAddMeal)return <View testID="nutrition-add-meal-slot" style={{width:'100%'}}>{actions.nutritionAddMeal}</View>;
  if(node.id==='244:4496'&&actions.homeEnergyRing)return <View testID={node.id} style={style}>{actions.homeEnergyRing}</View>;
  // Let both metrics share the available width, including on narrow screens.
  if(node.id==='148:3547')delete style.height;
  if(node.id==='504:8409'){
    delete style.height;
    Object.assign(style,{width:'100%',flexDirection:'row',gap:12});
  }
  if(node.id==='501:8427')Object.assign(style,{position:'relative',width:'100%',flex:1});
  if(node.id==='501:8430'){delete style.left;style.right=7;}
  if(node.id==='192:3392')style.width=((actions.waterProgress??0)*100)+'%';
  const text=readText(node);
  if(Platform.OS!=='web'){
    if(node.name==='V4 / System / Home indicator')return null;
    if(node.tag==='p'&&(text==='9:41'||/●\s+◢/.test(text)))return null;
    if(node.name==='Layout / responsive shell'){
      style.top=Math.max(48,actions.topInset+4);style.bottom=Math.max(34,actions.bottomInset);
    }
  }
  if(node.tag==='img') {
    const variants=motionAssetVariants as Record<string,string>;
    const key=node.asset&&(splashAnimating?variants[node.asset]||node.asset:node.asset);
    const asset=key&&assets[key];
    return asset?<DesignImage testID={'asset-'+key} asset={asset} style={style} fit={node.fit} colorContext={context} icon={icon}/>:null;
  }
  const input=node.id&&actions.inputBindings[node.id];
  if(node.tag==='p'){
    const isProfileValue = ['148:3550', '148:3553', 'I148:3555;143:3249', 'I148:3558;143:3249', 'I501:8427;143:3249'].includes(node.id || '');
    const s=fontStyle({...style,...typeStyle,includeFontPadding:false});
    if(isProfileValue)Object.assign(s,{color:colors.text,fontFamily:'Manrope_500Medium'});
    if(input){
      const unit = input.key === 'height' ? 'cm' : input.key === 'weight' ? 'kg' : null;
      const inputValue = actions.fields[input.key] ?? input.initial ?? '';
      const numericValue = unit ? inputValue.replace(/[^0-9.,]/g, '') : inputValue;
      const placeholderColor = isProfileValue ? colors.muted : (typeStyle.color || colors.muted);
      // The unit is a separate label: the numeric keyboard can never remove it.
      const field = <TextInput testID={'input-'+input.key} accessibilityLabel={fieldLabels[input.key]||'Nhập giá trị'}
        editable={!actions.busy} value={numericValue} placeholder={unit ? (unit === 'cm' ? '178' : '76') : input.placeholder}
        placeholderTextColor={placeholderColor} secureTextEntry={input.password} keyboardAppearance={isDark?'dark':'light'} selectionColor={colors.accent}
        autoCapitalize="none" autoCorrect={false} keyboardType={input.numeric?'decimal-pad':input.key==='email'?'email-address':'default'}
        returnKeyType={input.key==='chat'?'send':'done'}
        onChangeText={v=>actions.onField(input.key,unit ? v.replace(/[^0-9.,]/g,'') : v)}
        onSubmitEditing={()=>actions.onSubmit(input.key)}
        style={[s,{padding:0,margin:0,minHeight:own.lineHeight||20,borderWidth:0,outlineWidth:0},unit?{width:undefined,flexGrow:0,flexShrink:1,minWidth:48}:{}] as any}/>;
      if(!unit)return field;
      return <View style={{flexDirection:'row',alignItems:'baseline',width:'100%',minHeight:own.lineHeight||20}}>
        {field}
        <Text accessibilityLabel={'Đơn vị '+unit} style={[s,{width:undefined,marginLeft:3,flexShrink:0}]}>{unit}</Text>
      </View>;
    }
    const content=actions.text(node,node.children.filter(c=>typeof c==='string').join(''));
    const onLongPress=!insideButton && ((own.fontSize||0)>=20||/EcoFit|^Eco$|^Fit\.$/.test(content))?actions.onDirectory:undefined;
    // Render both splash labels inside their button so the entire surface receives taps.
    if(node.id==='79:18'||node.id==='79:19')return null;
    return <DesignLabel animated={Boolean(motion)} testID={node.id} style={motion?[s,movingStyle]:s} onLongPress={onLongPress}>{content}</DesignLabel>;
  }
  const editableCard = ['148:3548','148:3551','202:4002'].includes(node.id||'');
  const interactive=(editableCard||node.tag==='a'||node.tag==='button'||node.name?.startsWith('Info /'))&&!actions.inputRoots[node.id||''];
  const changed=node.id?actions.choices[node.id]:undefined;
  const isChoice=node.name?.startsWith('Choose');
  const choiceSelected=changed??initialChoice(node);
  const active=isChoice?choiceSelected:Boolean(selected);
  if(isChoice&&changed!==undefined){style.backgroundColor=changed?colors.secondary:colors.surface;style.borderWidth=1.5;style.borderColor=changed?colors.accent:'transparent';}
  const appearance=node.id==='202:3787'||node.id==='202:3790';
  if(appearance&&changed){style.borderColor=colors.accent;style.borderWidth=1.5;}
  if(node.name==='Radio'&&!active)return <View style={[style,{borderWidth:1.5,borderColor:colors.muted,borderRadius:20}]}/>;
  if(node.name==='Radio'&&active)return <View style={[style,{borderWidth:1.5,borderColor:colors.accent,borderRadius:20,alignItems:'center',justifyContent:'center'}]}><View style={{width:10,height:10,borderRadius:5,backgroundColor:colors.accent}}/></View>;
  if(node.name?.startsWith('Reminder switch')&&node.id&&actions.reminders[node.id]!==undefined){
    const on=actions.reminders[node.id];
    return <Pressable testID={node.id} accessibilityRole="switch" accessibilityState={{checked:on}} aria-checked={on} accessibilityLabel={text} onPress={()=>actions.onPress(node)} style={style}>
      <NativeNode insideButton node={node.children[0] as DesignNode} inherited={typeStyle} actions={actions} parentContext={context}/>
      <View style={{width:50,height:30,borderRadius:15,backgroundColor:on?colors.primary:colors.border,padding:3,alignItems:on?'flex-end':'flex-start'}}><View style={{width:24,height:24,borderRadius:12,backgroundColor:on?colors.onAccent:'#ffffff'}}/></View>
    </Pressable>;
  }
  // Reuse the exported check icon for every day. Static checks in the source
  // frame describe its initial state; they must follow the current selection.
  const isDay=node.name?.startsWith('Choose day /');
  const childNodes=isDay?node.children.filter(child=>typeof child==='string'||child.name!=='V4 / Icon / check'):node.children;
  const children=childNodes.map((child,i)=>typeof child==='string'?<Text key={i} style={fontStyle(typeStyle)}>{child}</Text>:<NativeNode key={child.id||i} node={child} inherited={typeStyle} actions={actions} selected={isChoice?choiceSelected:active} parentContext={context} assetIcon={icon} insideButton={insideButton||!!interactive}/>);
  if(node.id==='244:4469' && actions.homeMealJournal){
    const index=childNodes.findIndex(child=>typeof child!=='string'&&child.id==='244:4538');
    if(index>=0)children.splice(index,0,<View key="home-meal-journal-slot" style={{width:'100%'}}>{actions.homeMealJournal}</View>);
  }
  if(node.id==='244:4469' && actions.homeMacroProgress){
    const index=childNodes.findIndex(child=>typeof child!=='string'&&child.id==='244:4489');
    if(index>=0)children.splice(index+1,0,<View key="home-macro-progress-slot" style={{width:'100%'}}>{actions.homeMacroProgress}</View>);
  }
  if(actions.extensionSlot && ['244:4469','244:4595','202:4001'].includes(node.id||''))children.push(<View key="v3-extension-slot" style={{width:'100%'}}>{actions.extensionSlot}</View>);
  if(isDay&&choiceSelected)children.push(<DesignImage key="day-check" testID={'check-'+node.id} asset={assets['8edf14315bdfbf9d92bc']} style={{position:'relative',flexShrink:0,width:20,height:20}} icon/>);
  const gradient=node.gradient&&<DesignGradient value={node.gradient} radius={style.borderRadius}/>;
  if(node.id==='504:8409')return <View style={style}>
    <View style={{flex:1}}>{children}</View>
    <View style={{flex:1}}>{actions.weightGoal}</View>
  </View>;
  if(node.scroll){
    const {alignItems,justifyContent,flexDirection,gap,...outer}=style;
    return <ScrollView testID={node.id} style={outer} contentContainerStyle={{alignItems,justifyContent,flexDirection,gap}} showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled" scrollEventThrottle={100} contentOffset={{x:0,y:actions.scrollPositions[node.id||'']||0}}
      onScroll={e=>{if(node.id)actions.scrollPositions[node.id]=e.nativeEvent.contentOffset.y;}}>
      {children}
    </ScrollView>;
  }
  const reminder=node.name?.startsWith('Reminder switch');
  // Extend small controls into available spacing without changing layout.
  const inset=(size:unknown)=>typeof size==='number'?Math.max(0,Math.ceil((48-size)/2)):4;
  const x=inset(style.width), y=inset(style.height);
  if(node.id==='79:17')return <Pressable testID={node.id} accessibilityRole="button" accessibilityLabel="Khám phá EcoFit"
    onPress={()=>actions.onPress(node)} style={({pressed})=>[style,{flexDirection:'row',paddingHorizontal:20,alignItems:'center',justifyContent:'space-between'},pressed&&{opacity:.78}]}>
    <Text style={{color:'white',fontFamily:'Manrope_700Bold',fontSize:14}}>Khám phá EcoFit</Text>
    <Text style={{color:'white',fontFamily:'Manrope_700Bold',fontSize:21}}>→</Text>
  </Pressable>;
  if(interactive)return <Pressable disabled={actions.busy} hitSlop={{left:x,right:x,top:y,bottom:y}} testID={node.id} accessibilityLabel={actionLabel(node,readText(node,actions.text))}
    accessibilityRole={reminder?'switch':isChoice?'checkbox':node.name?.startsWith('Tab /')?'tab':'button'}
    aria-checked={reminder?(actions.reminders[node.id||'']??true):isChoice?active:undefined}
    accessibilityState={reminder?{checked:actions.reminders[node.id||'']??true}:isChoice?{checked:active}:appearance?{selected:Boolean(changed)}:undefined} onPress={()=>actions.onPress(node)} onLongPress={node.name==='Frame'&&!text?actions.onDirectory:undefined}
    style={({pressed})=>[style,pressed&&{opacity:.78}]}>
    {gradient}{children}
  </Pressable>;
  if(motion)return <View style={style}><Animated.View testID={node.id} style={{width:'100%',height:'100%',opacity:motion.opacity,transform:motion.y?[{translateY:motion.y}]:[]}}>{gradient}{children}</Animated.View></View>;
  return <View pointerEvents="box-none" testID={node.id} style={style}>{gradient}{children}</View>;
}
// Custom dashboards keep their own scroll area but use the same Figma tabs and actions.
export function SceneNavigation({screen,actions}:{screen:DesignScreen;actions:SceneActions}){
  const tree=mvpTree(screen);
  const shell=tree?.children.find((n):n is DesignNode=>typeof n!=='string' && n.name==='Layout / responsive shell');
  const bar=shell?.children.find((n):n is DesignNode=>typeof n!=='string' && n.name==='Navigation / shared');
  if(!shell || !bar)return null;
  const {left,right,bottom,gap}=shell.style;
  return <View style={{marginLeft:left,marginRight:right,marginTop:gap,
    marginBottom:Platform.OS==='web'?bottom:Math.max(bottom,actions.bottomInset)}}>
    <NativeNode node={bar} actions={actions}/>
  </View>;
}

export const NativeScene=memo(function NativeScene({screen,actions}:{screen:DesignScreen;actions:SceneActions}){
  const tree=mvpTree(screen);
  return tree?<NativeNode node={tree} actions={actions}/>:null;
});
