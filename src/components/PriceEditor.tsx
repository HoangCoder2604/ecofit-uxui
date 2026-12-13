import React,{useState} from 'react';
import {Modal,View,Text,TextInput,Pressable} from 'react-native';
import {useTheme} from '../design/theme';
import type {Food} from '../services/foodCatalog';
import {validPrice} from '../services/budget';

export function PriceEditor({food,save}:{food:Food;save:(food:Food,value:number|null)=>Promise<boolean>}){
  const {colors:c}=useTheme();
  const [draft,setDraft]=useState<string>();
  const [failed,setFailed]=useState(false);
  const [busy,setBusy]=useState(false);
  const p=food.price;
  if(!p) return null;
  const valid=validPrice(Number(draft));
  async function commit(value:number|null){
    if(busy) return;
    setBusy(true);
    if(await save(food,value)) setDraft(undefined);
    else setFailed(true);
    setBusy(false);
  }
  const button=(label:string,action:()=>void,disabled=false)=>
    <Pressable accessibilityRole="button" disabled={busy||disabled} onPress={action}
      style={{minHeight:44,justifyContent:'center',paddingHorizontal:12,borderRadius:12,backgroundColor:c.secondary,opacity:disabled?0.45:1}}>
      <Text style={{color:c.onSecondary,fontWeight:'600'}}>{label}</Text>
    </Pressable>;
  return <View style={{gap:8}}>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
      {button('Sửa giá',()=>{setFailed(false);setDraft(String(p.vnd));})}
      {p.kind==='personal'&&button('Khôi phục giá',()=>void commit(null))}
    </View>
    {draft!==undefined&&<Modal transparent animationType="fade" onRequestClose={()=>{if(!busy)setDraft(undefined);}}>
      <View style={{flex:1,paddingHorizontal:18,paddingTop:55,backgroundColor:'rgba(0,0,0,0.55)'}}>
        <View style={{backgroundColor:c.surface,padding:18,gap:10,borderRadius:18}}>
        <Text style={{fontSize:18,fontWeight:'700',color:c.text}}>{food.name}</Text>
      <Text style={{color:c.text}}>Giá trên máy (đ / {p.unit==='portion'?'suất':p.packageGrams+' g'})</Text>
      <TextInput accessibilityLabel="Giá cá nhân" keyboardType="number-pad" selectTextOnFocus autoFocus
        value={draft} onChangeText={v=>{if(/^\d{0,8}$/.test(v))setDraft(v);}}
        style={{padding:12,borderRadius:10,backgroundColor:c.input,color:c.text}}/>
      {!valid&&<Text style={{color:c.muted}}>Nhập từ 1 đến 99.999.999 đồng.</Text>}
        {failed&&<Text style={{color:c.text}}>Chưa lưu được giá trên máy.</Text>}
        <View style={{flexDirection:'row',gap:8}}>
          {button('Lưu giá',()=>void commit(Number(draft)),!valid)}
          {button('Hủy',()=>setDraft(undefined))}
        </View>
        </View>
      </View>
    </Modal>}
  </View>;
}
