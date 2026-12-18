import {doc,getDocFromServer,setDoc,serverTimestamp} from 'firebase/firestore';
import {db} from '../services/firebase';
import {parseFoodRecords,type FoodRecords} from './foodManagement';
const backupRef=(uid:string)=>{if(!uid||uid.includes('/'))throw Error('UID không hợp lệ.');return doc(db,'users',uid,'ecofit_food_backup','v1');};
// Explicit snapshot backup. Never runs in the background or overwrites local data without confirmation.
export async function backupFoodRecords(uid:string,records:FoodRecords){const payload=JSON.stringify(records);parseFoodRecords(payload);await setDoc(backupRef(uid),{version:1,payload,updatedAt:serverTimestamp()});}
export async function restoreFoodRecords(uid:string):Promise<FoodRecords>{const snap=await getDocFromServer(backupRef(uid));if(!snap.exists())throw Error('Chưa có bản sao Firebase.');const d=snap.data();if(d.version!==1||typeof d.payload!=='string')throw Error('Phiên bản bản sao không hỗ trợ.');return parseFoodRecords(d.payload);}
