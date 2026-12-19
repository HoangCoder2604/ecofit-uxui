// Online QA only. No user tokens, image or Gemini calls.
const assert=require('node:assert/strict');
const base=process.env.EXPO_PUBLIC_VISION_GATEWAY_URL || process.argv[2];
assert.match(base,/^https:\/\/ecofit-vision-qa\.[a-z0-9-]+\.workers\.dev$/);
async function check(headers,code){
  const response=await fetch(base+'/recognize',{
    method:'POST',headers,redirect:'error',signal:AbortSignal.timeout(15000)
  });
  const data=await response.json();
  assert.equal(data.code,code);
  assert.equal(response.status,401);
  console.log('OK',code);
}
(async()=>{
  await check({},'AUTH_REQUIRED');
  // Valid header shape exercises certificate loading before rejecting the unknown key ID.
  const header=Buffer.from(JSON.stringify({alg:'RS256',kid:'ecofit-smoke'})).toString('base64url');
  await check({Authorization:'Bearer '+header+'.e30.AA'},'AUTH_INVALID_TOKEN');
})().catch(error=>{console.error(error.message);process.exitCode=1;});
