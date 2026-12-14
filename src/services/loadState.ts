/** First-result deadline plus terminal failure and stale-session protection for listeners. */
export function watchLoad<T>(subscribe:(data:(value:T)=>void,error:(error:unknown)=>void)=>()=>void,
  onData:(value:T)=>void,onError:(error:unknown)=>void,isCurrent:()=>boolean,timeoutMs=15000):()=>void {
  let active=true,stop:(()=>void)|undefined,stopPending=false;
  const dispose=()=>{if(!active)return;active=false;clearTimeout(timer);if(stop)stop();else stopPending=true;};
  const fail=(error:unknown)=>{if(!active)return;const current=isCurrent();dispose();if(current)onError(error);};
  const timer=setTimeout(()=>fail(Object.assign(new Error('Load timeout'),{code:'deadline-exceeded'})),timeoutMs);
  try {
    stop=subscribe(value=>{
      if(!active)return;
      if(!isCurrent()){dispose();return;}
      clearTimeout(timer);onData(value);
    },fail);
    if(stopPending)stop();
  }catch(error){fail(error);}
  return dispose;
}
export function loadErrorMessage(error:unknown,subject:string){
  const code=(error as {code?:string})?.code;
  if(code==='permission-denied')return `Không có quyền tải ${subject}. Hãy kiểm tra phiên đăng nhập và Firestore Rules rồi thử lại.`;
  if(code==='unavailable'||code==='deadline-exceeded')return `Chưa tải được ${subject}. Kiểm tra kết nối rồi thử lại.`;
  return `Không tải được ${subject}. Vui lòng thử lại.`;
}
