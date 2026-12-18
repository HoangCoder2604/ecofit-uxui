import {useCallback,useEffect,useRef,useState} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {emptyData,readData,storeKey,type LocalData} from './model';
export function useLocalData(uid:string){
 const key=storeKey(uid),mounted=useRef(true),current=useRef<LocalData>(emptyData()),locked=useRef(false);
 const [data,setData]=useState<LocalData>(current.current),[ready,setReady]=useState(false),[error,setError]=useState(''),[busy,setBusy]=useState(false),[retry,setRetry]=useState(0);
 useEffect(()=>{mounted.current=true;let active=true;setReady(false);setError('');void AsyncStorage.getItem(key).then(raw=>{if(!active)return;const next=readData(raw);current.current=next;setData(next);setReady(true);}).catch(e=>{if(active)setError(e instanceof Error?e.message:'Không đọc được dữ liệu trên máy.');});return()=>{active=false;mounted.current=false;};},[key,retry]);
 const commit=useCallback(async(change:(d:LocalData)=>LocalData)=>{if(locked.current)throw Error('Đang lưu dữ liệu.');if(!ready||!mounted.current)throw Error('Chưa tải xong dữ liệu.');locked.current=true;setBusy(true);try{const next=change(current.current);const raw=JSON.stringify(next);if(raw.length>1500000)throw Error('Dữ liệu quá lớn. Xuất và xóa bớt trước khi lưu.');await AsyncStorage.setItem(key,raw);current.current=next;if(mounted.current)setData(next);}finally{locked.current=false;if(mounted.current)setBusy(false);}},[key,ready]);
 return {data,ready,error,busy,commit,reload:()=>setRetry(n=>n+1)};
}
