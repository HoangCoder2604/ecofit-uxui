const {test}=require('node:test'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
const path=require('node:path');
test('Windows PowerShell key input uses explicit clipboard opt-in, rejects Ctrl+V control characters and never echoes fixtures',
 {skip:process.platform!=='win32'},()=>{
  const executable=path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe');
  // A PS7 parent can pass incompatible PS7 module paths into Windows PowerShell 5.1.
  const env={...process.env,PSModulePath:path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','Modules')};
  const result=spawnSync(executable,['-NoProfile','-ExecutionPolicy','RemoteSigned','-File','vision/test-key-input.ps1'],{encoding:'utf8',timeout:20000,env});
  assert.equal(result.status,0,(result.stderr||'')+(result.stdout||''));
  assert.match(result.stdout,/PASS:/);assert.ok(!result.stdout.includes('fixture-key_123'));
  assert.ok(!result.stderr.includes('fixture-key_123'));
 });
