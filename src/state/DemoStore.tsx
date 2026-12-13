import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { persistedPreferences, storedAppearance } from './localState';
import type { AppearancePreference } from '../design/theme';

export type DemoData = {
  version: 1;
  appearance: AppearancePreference;
  fields: Record<string, string>;
  choices: Record<string, boolean>;
  waterMl: number | null;
  repetitions: number | null;
  savedMeal: boolean;
  mealLogged: boolean;
  setupComplete: boolean;
  reminders: Record<string, boolean>;
  chat: string;
};
const initial: DemoData = {
  version:1, appearance:'dark', fields:{}, choices:{}, waterMl:null, repetitions:null,
  savedMeal:false, mealLogged:false, setupComplete:false, reminders:{}, chat:'',
};
const key = 'ecofit.preferences.v2';
const legacyKey = 'ecofit.frontend-demo.v1';

type Store = {
  data: DemoData;
  loaded: boolean;
  patch: (values: Partial<DemoData>) => void;
  setField: (key: string, value: string) => void;
  setChoice: (id: string, value: boolean, clearIds?: string[]) => void;
  clearAccount: () => void;
  reset: () => Promise<void>;
};
const Context = createContext<Store | null>(null);
export function DemoProvider({ children }: { children: React.ReactNode }) {
  const [data,setData]=useState<DemoData>(initial);
  const [loaded,setLoaded]=useState(false);
  const timer=useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(()=>{
    let mounted=true;
    void (async()=>{
      try {
        const raw=await AsyncStorage.getItem(key) ?? await AsyncStorage.getItem(legacyKey);
        if(mounted && raw){try{setData({...initial,appearance:storedAppearance(JSON.parse(raw))});}catch{}}
        await AsyncStorage.removeItem(legacyKey);
      } catch {} finally {if(mounted)setLoaded(true);}
    })();
    return()=>{mounted=false;};
  },[]);
  useEffect(()=>{
    if(!loaded)return;
    if(timer.current)clearTimeout(timer.current);
    timer.current=setTimeout(()=>{
      void AsyncStorage.setItem(key,JSON.stringify(persistedPreferences(data.appearance))).catch(()=>{});
    },200);
    return()=>{if(timer.current)clearTimeout(timer.current);};
  },[data.appearance,loaded]);
  const store: Store = {
    data, loaded,
    patch:values=>setData(prev=>({...prev,...values})),
    setField:(field,value)=>setData(prev=>({...prev,fields:{...prev.fields,[field]:value}})),
    setChoice:(id,value,clearIds=[])=>setData(prev=>{
      const choices={...prev.choices};for(const clear of clearIds)choices[clear]=false;
      choices[id]=value;return {...prev,choices};
    }),
    clearAccount:()=>setData(prev=>({...initial,appearance:prev.appearance,fields:{email:prev.fields.email||'',password:prev.fields.password||''}})),
    reset:async()=>{await AsyncStorage.removeItem(legacyKey);setData(prev=>({...initial,appearance:prev.appearance}));},
  };
  return <Context.Provider value={store}>{children}</Context.Provider>;
}
export function useDemo(){const value=useContext(Context);if(!value)throw new Error('DemoProvider missing');return value;}
