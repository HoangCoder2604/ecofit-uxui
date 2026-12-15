const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const os=require('node:os');const path=require('node:path');
const {inspectManifest}=require('./prepare-image-dataset.cjs');const seed=require('../src/data/foods.json');const config=require('../datasets/image-config.json');
test('IMAGE remains blocked with zero supplied photos and never claims a trained model',()=>{
  const result=inspectManifest(require('../datasets/image-manifest.json'),config,'unused',seed);assert.equal(result.status,'blocked');assert.equal(result.imageCount,0);assert.equal(result.trainedModel,false);assert.match(result.reasons.join(' '),/No real photos/);
});
test('IMAGE rejects malformed manifests, wrong catalog versions and unknown labels',()=>{
  assert.equal(inspectManifest(null,config,'unused',seed).status,'invalid');
  assert.equal(inspectManifest({version:1,images:[]},{...config,catalogVersion:999},'unused',seed).status,'invalid');
  assert.equal(inspectManifest({version:1,images:[{id:'x',foodId:'missing',split:'train',captureGroup:'x'}]},config,'unused',seed).status,'invalid');
});
function fixture(t){const root=fs.mkdtempSync(path.join(os.tmpdir(),'ecofit-image-test-'));t.after(()=>{const checked=fs.realpathSync(root),tempBase=fs.realpathSync(os.tmpdir());if(path.dirname(checked)!==tempBase||!path.basename(checked).startsWith('ecofit-image-test-'))throw Error('Unsafe temporary cleanup path');fs.rmSync(checked,{recursive:true,force:true});});
  const image={id:'a',foodId:seed.foods[0].id,split:'train',captureGroup:'group',relativePath:'a.png',sourceUrl:'https://example.test/photo',permissionUrl:'https://example.test/permission',license:'fixture only',permissionVerified:true,labelVerified:true,reviewedBy:'test fixture',sourceKind:'real-photo'};
  // Byte signatures only exercise file validation; these files are not training photos.
  fs.writeFileSync(path.join(root,'a.png'),Buffer.from([137,80,78,71,13,10,26,10,1]));return{root,image};}
test('IMAGE detects permission gaps, traversal, illustrations and missing photos',t=>{
  const {root,image}=fixture(t);
  for(const patch of [{permissionVerified:false},{labelVerified:false},{relativePath:'../escape.png'},{relativePath:'assets/figma.png'},{relativePath:'missing.png'}]){
    const result=inspectManifest({version:1,images:[{...image,...patch}]},config,root,seed);assert.equal(result.status,'invalid');}
});
test('IMAGE detects duplicate hashes and capture-group leakage between splits',t=>{
  const {root,image}=fixture(t);fs.copyFileSync(path.join(root,'a.png'),path.join(root,'b.png'));
  const result=inspectManifest({version:1,images:[image,{...image,id:'b',relativePath:'b.png',split:'test'}]},config,root,seed);
  assert.equal(result.status,'invalid');assert.match(result.errors.join(' '),/duplicate image content/);assert.match(result.errors.join(' '),/leaked across splits/);
});
test('AI-01 audit is reproducible and labels unverified data honestly',()=>{
  const result=require('./audit-ai-catalog.cjs').audit(seed,'2026-12-14');assert.equal(result.structurallyValid,true);assert.equal(result.counts.foods,351);assert.equal(result.counts.verifiedAllergenRecords,0);assert.equal(result.sourcesCheckedOnline,false);assert.ok(result.maxNutritionDifference<=.00501);
});
