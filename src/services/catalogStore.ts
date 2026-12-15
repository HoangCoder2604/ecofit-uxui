import AsyncStorage from '@react-native-async-storage/async-storage';
import {doc, getDocFromServer, type Firestore} from 'firebase/firestore';
import {db} from './firebase';
import {auth} from './auth';
import bundled from '../data/foods.json';
import {isCatalog, refreshCatalog, type Catalog} from './foodCatalog';

if (!isCatalog(bundled)) throw new Error('Kho thực phẩm không hợp lệ');
export const offlineCatalog:Catalog = bundled;

export function loadCatalog(show:(c:Catalog)=>void, emulator?:Firestore,connected=true) {
  if (emulator && !['demo-ecofit-catalog','demo-ecofit'].includes(emulator.app.options.projectId??'')) throw new Error('Emulator only');
  const client=emulator ?? db;
  const project=client.app.options.projectId;
  const online=!!emulator || (project==='ecofit-4abc2' && auth.currentUser?.emailVerified);
  return refreshCatalog(offlineCatalog,AsyncStorage,'food:VN-DN:'+project,show,online && connected ? async()=>{
    let timer:ReturnType<typeof setTimeout>|undefined;
    try{
      const snapshot=await Promise.race([
        getDocFromServer(doc(client,'food_catalog','da-nang')),
        new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(Error('Catalog timeout')),10000);}),
      ]);
      return snapshot.data();
    }finally{clearTimeout(timer);}
  } : undefined);
}
