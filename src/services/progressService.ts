import {subscribeServerQuery} from './serverQuery';
import { collection, query, orderBy, limit, type Unsubscribe } from 'firebase/firestore';
import { auth } from './auth';
import { db } from './firebase';
import { weightSeries, type Measurement } from './progressModel';
export type {Measurement} from './progressModel';
export function subscribeMeasurements(uid:string,onData:(rows:Measurement[])=>void,onError:(err:Error)=>void):Unsubscribe {
  if(!auth.currentUser?.emailVerified || auth.currentUser.uid!==uid)throw new Error('Không có quyền xem số đo.');
  return subscribeServerQuery(query(collection(db,'users',uid,'measurements'),orderBy('dateKey','desc'),limit(90)),snapshot=>{
    onData(weightSeries(snapshot.docs.map(d=>({...d.data(),dateKey:d.id} as Measurement))));
  },onError);
}
