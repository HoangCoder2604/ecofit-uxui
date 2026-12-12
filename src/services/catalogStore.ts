import AsyncStorage from '@react-native-async-storage/async-storage';
import {doc, getDocFromServer, type Firestore} from 'firebase/firestore';
import bundled from '../data/foods.json';
import {isCatalog, refreshCatalog, type Catalog} from './foodCatalog';

if (!isCatalog(bundled)) throw new Error('Kho thực phẩm không hợp lệ');
export const offlineCatalog:Catalog = bundled;

// Production stays offline until the shared collection has been reviewed.
// Emulator data is isolated from the persistent app cache.
export function loadCatalog(show:(c:Catalog)=>void, emulator?:Firestore) {
  if (!emulator) return refreshCatalog(offlineCatalog,AsyncStorage,'food:VN-DN:local',show);
  if (emulator.app.options.projectId!=='demo-ecofit-catalog') throw new Error('Emulator only');
  return refreshCatalog(offlineCatalog,AsyncStorage,'food:VN-DN:emulator',show,async()=>{
    const snapshot=await getDocFromServer(doc(emulator,'food_catalog','da-nang'));
    return snapshot.data();
  });
}
