import {useEffect,useRef,useState} from 'react';
import {subscribeRecentMeals,type MealEntry} from './nutritionService';
import {watchLoad,loadErrorMessage} from './loadState';
import {recentMealFoods} from './diaryOrganization';

export function useRecentMeals(uid:string|undefined,today:string){
  const scope=(uid??'')+':'+today,active=useRef(scope);active.current=scope;
  const [retry,setRetry]=useState(0),[state,setState]=useState({scope:'',entries:[] as MealEntry[],loaded:false,error:''});
  useEffect(()=>{
    if(!uid){setState({scope,entries:[],loaded:true,error:'Hãy đăng nhập và xác minh email.'});return;}
    setState({scope,entries:[],loaded:false,error:''});let live=true;
    const stop=watchLoad<MealEntry[]>((data,error)=>subscribeRecentMeals(uid,today,data,error),
      entries=>setState({scope,entries,loaded:true,error:''}),error=>setState({scope,entries:[],loaded:true,error:loadErrorMessage(error,'món đã ăn')}),()=>live&&active.current===scope);
    return()=>{live=false;stop();};
  },[uid,today,scope,retry]);
  const current=state.scope===scope?state:{scope,entries:[],loaded:false,error:''};
  return {...current,foods:recentMealFoods(current.entries,today),retry:()=>setRetry(n=>n+1)};
}
