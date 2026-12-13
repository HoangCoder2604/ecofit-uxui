/** Public navigation is available before login; a protected deep link is never rendered unauthenticated. */
export function isPublicScreen(screen:number):boolean { return screen>=6 && screen<=11; }
export function profileLoadMessage(error:unknown):string {
  const code=(error as {code?:string})?.code;
  if(code==='permission-denied') return 'Không có quyền tải hồ sơ. Vui lòng đăng nhập lại hoặc liên hệ người quản lý.';
  if(code==='unavailable'||code==='deadline-exceeded') return 'Chưa tải được hồ sơ. Kiểm tra kết nối rồi thử lại.';
  return 'Không tải được hồ sơ. Vui lòng thử lại.';
}
/** A late response from the previous user must never replace the current profile. */
export function isCurrentSession(uid:string,currentUid:string|null,active:boolean):boolean {
  return active && uid===currentUid;
}
