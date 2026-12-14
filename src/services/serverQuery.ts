import {onSnapshot,type Query,type QuerySnapshot,type Unsubscribe} from 'firebase/firestore';
/** Cache-only snapshots cannot confirm an empty day. Require server acknowledgement. */
export function subscribeServerQuery(query:Query,data:(snapshot:QuerySnapshot)=>void,error:(error:Error)=>void):Unsubscribe {
  let serverSeen=false,failed=false;
  return onSnapshot(query,{includeMetadataChanges:true},snapshot=>{
    if(failed)return;
    if(snapshot.metadata.fromCache){
      if(serverSeen){failed=true;error(Object.assign(new Error('Chưa kết nối được Firestore. Hãy thử tải lại.'),{code:'unavailable'}));}
      return;
    }
    if(snapshot.metadata.hasPendingWrites)return;
    serverSeen=true;data(snapshot);
  },error);
}
