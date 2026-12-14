import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Svg, {Circle, Polyline, Text as SvgText} from 'react-native-svg';
import { useTheme } from '../design/theme';
import { weightSeries, type Measurement } from '../services/progressModel';

type Props={entries:Measurement[];loading:boolean;error:string;onRetry:()=>void;onUpdate:()=>void;onNavigate:(screen:number)=>void;
  detail:boolean;calories:number;waterMl:number;journalLoaded:boolean;journalError?:string;targetKcal:number|null};
export function ProgressDashboard(p:Props) {
  const {colors}=useTheme();const rows=weightSeries(p.entries);const latest=rows.at(-1);const chart=rows.slice(-14);
  const low=Math.min(...chart.map(e=>e.weightKg));const high=Math.max(...chart.map(e=>e.weightKg));
  const point=(e:Measurement,i:number)=>({x:30+i*260/Math.max(1,chart.length-1),y:150-(e.weightKg-low)*110/Math.max(1,high-low)});
  const button=(title:string,fn:()=>void)=><Pressable accessibilityRole="button" onPress={fn} style={{backgroundColor:colors.input,padding:13,borderRadius:12}}><Text style={{color:colors.text}}>{title}</Text></Pressable>;
  return <View style={{flex:1,backgroundColor:colors.background,paddingTop:48}}>
    <ScrollView contentContainerStyle={{padding:20,gap:18}}>
      <Text style={{fontFamily:'Manrope_800ExtraBold',fontSize:26,color:colors.text}}>{p.detail?'Lịch sử cân nặng':'Tiến độ của bạn'}</Text>
      <Text style={{color:colors.muted}}>Số đo đã lưu theo ngày Việt Nam · tối đa 90 ngày ghi gần nhất.</Text>
      {p.loading?<Text style={{color:colors.text}}>Đang tải số đo...</Text>:p.error?<><Text accessibilityRole="alert" style={{color:colors.text}}>{p.error}</Text>{button('Thử tải lại',p.onRetry)}</>:
        !latest?<Text style={{color:colors.text}}>Chưa có số đo đã lưu. Ghi cân nặng đầu tiên để bắt đầu theo dõi.</Text>:<>
          <Text style={{fontSize:24,color:colors.text}}>{latest.weightKg.toLocaleString('vi-VN')} kg</Text>
          <Text style={{color:colors.muted}}>Lần ghi gần nhất: {latest.dateKey.split('-').reverse().join('/')}</Text>
          {chart.length===1?<Text style={{color:colors.muted}}>Cần ít nhất hai ngày đo để xem xu hướng.</Text>:<>
            <Svg width="100%" height={200} viewBox="0 0 320 200" accessibilityLabel="Biểu đồ cân nặng từ số đo đã lưu">
              <Polyline fill="none" stroke={colors.accent} strokeWidth="3" points={chart.map((e,i)=>{const a=point(e,i);return `${a.x},${a.y}`;}).join(' ')}/>
              {chart.map((e,i)=>{const a=point(e,i);return <Circle key={e.dateKey} cx={a.x} cy={a.y} r={4} fill={colors.accent}/>;})}
              <SvgText x={15} y={18} fill={colors.text} fontSize={12}>{high.toLocaleString('vi-VN')} kg</SvgText>
              <SvgText x={15} y={178} fill={colors.text} fontSize={12}>{low.toLocaleString('vi-VN')} kg</SvgText>
              <SvgText x={15} y={197} fill={colors.muted} fontSize={10}>{chart[0].dateKey}</SvgText>
              <SvgText x={230} y={197} fill={colors.muted} fontSize={10}>{latest.dateKey}</SvgText>
            </Svg>
            <Text style={{color:colors.muted}}>Biểu đồ 14 lần ghi gần nhất; các điểm cách đều theo lần đo.</Text>
          </>}
          <Text style={{color:colors.text}}>Thay đổi từ lần đầu trong danh sách: {(latest.weightKg-rows[0].weightKg).toLocaleString('vi-VN',{maximumFractionDigits:2})} kg</Text>
          {p.detail && [...rows].reverse().map(e=><View key={e.dateKey} style={{borderBottomWidth:1,borderColor:colors.border,paddingVertical:10}}>
            <Text style={{color:colors.text}}>{e.dateKey} · {e.weightKg.toLocaleString('vi-VN')} kg</Text>
            <Text style={{color:colors.muted}}>{e.heightCm==null?'Chưa ghi chiều cao':`${e.heightCm} cm`}{e.bodyFatMeasuredPercent==null?'':` · Mỡ đã đo ${e.bodyFatMeasuredPercent}%`}</Text>
          </View>)}
        </>}
      {button('Ghi / cập nhật số đo hôm nay',p.onUpdate)}
      {!p.detail && <>
        {button('Xem toàn bộ số đo',()=>p.onNavigate(61))}
        <Text style={{fontSize:19,color:colors.text}}>Nhật ký hôm nay</Text>
        <Text style={{color:colors.text}}>{p.journalError?'Nhật ký chưa tải được. Hãy thử tải lại.':p.journalLoaded?`${Math.round(p.calories).toLocaleString('vi-VN')} kcal đã ăn · ${p.waterMl.toLocaleString('vi-VN')} ml nước`:'Đang tải nhật ký...'}</Text>
        <Text style={{color:colors.muted}}>{p.targetKcal==null?'Hoàn thiện hồ sơ để có mục tiêu năng lượng.':`Mục tiêu: ${p.targetKcal.toLocaleString('vi-VN')} kcal`}</Text>
      </>}
    </ScrollView>
    <View style={{padding:14,paddingBottom:28,flexDirection:'row',justifyContent:'space-around',gap:8}}>
      {button('Trang chủ',()=>p.onNavigate(1))}{button('Ăn uống',()=>p.onNavigate(21))}{button(p.detail?'Tiến độ':'Cá nhân',()=>p.onNavigate(p.detail?5:96))}
    </View>
  </View>;
}
