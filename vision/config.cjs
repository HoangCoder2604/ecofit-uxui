const fs=require('node:fs'),path=require('node:path'),{parseEnv}=require('node:util');
const {validProjectId}=require('./firebase-auth.cjs');
function firebaseProjectId({env=process.env,root=path.resolve(__dirname,'..')}={}){
  let values={};
  for(const name of ['.env','.env.development','.env.local','.env.development.local']){
    const file=path.join(root,name);if(fs.existsSync(file))values={...values,...parseEnv(fs.readFileSync(file,'utf8'))};
  }
  const id=(env.ECOFIT_FIREBASE_PROJECT_ID||env.EXPO_PUBLIC_FIREBASE_PROJECT_ID||values.EXPO_PUBLIC_FIREBASE_PROJECT_ID||'').trim();
  if(!validProjectId(id))throw Error('Thiếu Firebase project ID. Kiểm tra EXPO_PUBLIC_FIREBASE_PROJECT_ID trong .env hoặc ECOFIT_FIREBASE_PROJECT_ID ở máy chủ.');
  return id;
}
module.exports={firebaseProjectId};
