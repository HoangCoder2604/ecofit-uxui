import {useEffect,useRef} from 'react';

/** Two automatic retries per failed load episode, isolated by account/resource/day. */
export function useAutoLoadRetry({scope,failed,succeeded,enabled,retry}:{
  scope:string;failed:boolean;succeeded:boolean;enabled:boolean;retry:()=>void;
}){
  const state=useRef({scope,attempts:0});
  const latestRetry=useRef(retry);
  latestRetry.current=retry;
  useEffect(()=>{state.current={scope,attempts:0};},[scope]);
  useEffect(()=>{
    const episode=state.current;
    if(succeeded){episode.attempts=0;return;}
    if(!scope||!enabled||!failed||episode.attempts>=2)return;
    let active=true;
    const timer=setTimeout(()=>{
      if(!active||state.current!==episode)return;
      episode.attempts++;
      latestRetry.current();
    },1000);
    return()=>{active=false;clearTimeout(timer);};
  },[scope,failed,succeeded,enabled]);
}
