import * as SecureStore from 'expo-secure-store';
import {Platform} from 'react-native';
import {app} from './firebase';
import {createProfileCache} from './profileCache';

const key='ecofit.profile.'+[app.options.projectId,app.name].map(v=>
  Array.from(v??'').map(c=>c.codePointAt(0)!.toString(16)).join('-')).join('.');
export const deviceProfile=createProfileCache({
  read:async()=>Platform.OS==='web'?null:SecureStore.getItemAsync(key),
  write:async value=>{
    if(Platform.OS!=='web') await SecureStore.setItemAsync(key,value,{keychainAccessible:SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY});
  },
  clear:async()=>{if(Platform.OS!=='web')await SecureStore.deleteItemAsync(key);},
});
