const {spawnSync}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const host=process.env.FIRESTORE_EMULATOR_HOST||'';
if(!/^(127\.0\.0\.1|localhost):\d+$/.test(host)){
  throw new Error('Use npm run test:all with a dedicated local Firestore Emulator.');
}
// The Rules suite resets demo-ecofit. Do not run the journal and catalog suites concurrently.
const suites=fs.readdirSync(__dirname).filter(f=>/^test-.*\.cjs$/.test(f)).sort().map(f=>path.join('scripts',f));
const result=spawnSync(process.execPath,['--test','--test-concurrency=1',...suites],{
  cwd:path.dirname(__dirname),stdio:'inherit',
  env:{...process.env,ECOFIT_TEST_EMULATOR:'1',ECOFIT_CATALOG_TEST:'1'}
});
if(result.error)throw result.error;
process.exitCode=result.status??1;
