import {useEffect,useMemo,useRef,useState} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import type {Firestore} from 'firebase/firestore';
import {loadCatalog,offlineCatalog} from './catalogStore';
import {applyPrices,priceKey,validPrice,type Prices} from './budget';
import type {Food} from './foodCatalog';

export function useFoodPrices(uid?:string,emulator?:Firestore,paused=false){
  const key='food-prices:VN-DN:'+(emulator?'demo:':'')+(uid||'guest');
  const activeKey=useRef(key);activeKey.current=key;
  const [base,setBase]=useState(offlineCatalog);
  const [local,setLocal]=useState<{key:string;prices:Prices}>();
  const [status,setStatus]=useState('Đang kiểm tra cập nhật…');
  const [error,setError]=useState('');
  useEffect(()=>{
    if(paused) return;
    let active=true;
    setError('');
    void AsyncStorage.getItem(key).then(raw=>{
      const data=JSON.parse(raw||'{}');
      if(!data||typeof data!=='object'||Array.isArray(data)) throw Error();
      if(active) setLocal({key,prices:data});
    }).catch(()=>{if(active){setLocal({key,prices:{}});setError('Không đọc được giá cá nhân trên máy. Bạn có thể nhập lại giá.');}});
    return ()=>{active=false;};
  },[key,emulator,paused]);
  useEffect(()=>{
    if(paused)return;
    let request=0,connected:boolean|undefined;
    function refresh(online:boolean){
      if(connected===online)return;
      connected=online;
      const n=++request;
      setStatus(online?'Đang kiểm tra cập nhật…':'Dùng dữ liệu trên máy');
      void loadCatalog(next=>{
        if(n===request)setBase(prev=>next.version>prev.version?next:prev);
      },emulator,online).then(result=>{
        if(n!==request)return;
        setStatus(result==='updated'||result==='unchanged'?'Đã đồng bộ':
          result==='conflict'?'Cùng phiên bản nhưng khác dữ liệu · Dùng bản trên máy':
          result==='cache-error'?'Không lưu được bản mới · Dùng bản trên máy':
          result==='invalid'?'Bỏ qua bản cập nhật lỗi':'Dùng dữ liệu trên máy');
      });
    }
    const stop=NetInfo.addEventListener(s=>refresh(s.isConnected!==false&&s.isInternetReachable!==false));
    return ()=>{request++;stop();};
  },[key,emulator,paused]);
  const ready=local?.key===key;
  const catalog=useMemo(()=>applyPrices(base,local?.key===key?local.prices:{}),[base,key,local]);
  async function save(f:Food,value:number|null){
    if(!local||local.key!==key||!f.price||(value!==null&&!validPrice(value))) return false;
    const prices={...local.prices};
    if(value===null) delete prices[priceKey(f)];
    else prices[priceKey(f)]=value;
    try{
      await AsyncStorage.setItem(key,JSON.stringify(prices));
      if(activeKey.current!==key)return false;
      setLocal({key,prices});
      setError('');
      return true;
    }catch{if(activeKey.current===key)setError('Không lưu được giá trên máy. Vui lòng thử lại.');return false;}
  }
  return {catalog,ready,status,save,error};
}
