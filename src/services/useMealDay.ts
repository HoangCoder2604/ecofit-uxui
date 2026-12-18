import {useEffect,useRef,useState} from 'react';
import {subscribeMeals,type MealEntry} from './nutritionService';
import {watchLoad,loadErrorMessage} from './loadState';

/** Scope-tagged state hides old-day/account results even before React effect cleanup. */
export function useMealDay(uid:string|undefined,dateKey:string,enabled:boolean,readOnly:boolean){
  const scope=(uid??'')+':'+dateKey,active=useRef(scope);active.current=scope;
  const [retry,setRetry]=useState(0);
  const [state,setState]=useState<{scope:string;entries:MealEntry[];loaded:boolean;error:string}>({scope:'',entries:[],loaded:false,error:''});
  useEffect(()=>{
    if(!enabled)return;
    setState({scope,entries:[],loaded:false,error:''});
    if(!uid||readOnly){setState({scope,entries:[],loaded:true,error:readOnly?'Cần kết nối mạng để tải nhật ký.':'Hãy đăng nhập và xác minh email.'});return;}
    let live=true;const current=()=>live&&active.current===scope;
    const stop=watchLoad<MealEntry[]>((data,error)=>subscribeMeals(uid,dateKey,data,error),
      entries=>setState({scope,entries,loaded:true,error:''}),
      error=>setState({scope,entries:[],loaded:true,error:loadErrorMessage(error,'nhật ký ngày đã chọn')}),current);
    return()=>{live=false;stop();};
  },[uid,dateKey,scope,enabled,readOnly,retry]);
  return {...(state.scope===scope?state:{scope,entries:[],loaded:false,error:''}),retry:()=>setRetry(n=>n+1)};
}
