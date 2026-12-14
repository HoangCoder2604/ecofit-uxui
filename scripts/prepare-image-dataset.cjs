const fs=require('node:fs');const path=require('node:path');const crypto=require('node:crypto');
function inspectManifest(manifest,config,root,catalog){
  const errors=[],reasons=[],counts={train:0,validation:0,test:0},classes={},hashes=new Set(),groups=new Map();
  if(manifest?.version!==1||!Array.isArray(manifest.images))return {status:'invalid',imageCount:0,errors:['Expected manifest version 1 and images array.'],reasons:[]};
  if(!config||!Number.isSafeInteger(config.minClasses)||config.minClasses<1||!['train','validation','test'].every(k=>Number.isSafeInteger(config.minimumPerClass?.[k])&&config.minimumPerClass[k]>0))return {status:'invalid',imageCount:manifest.images.length,errors:['Invalid readiness configuration.'],reasons:[]};
  if(config.catalogVersion!==catalog.version)return {status:'invalid',imageCount:manifest.images.length,errors:['Catalog version mismatch.'],reasons:[]};
  const ids=new Set(catalog.foods.map(f=>f.id)),seenIds=new Set();
  for(const [i,image] of manifest.images.entries()){
    const prefix='Image '+(i+1)+': ';
    if(!image||typeof image.id!=='string'||!image.id.trim()||seenIds.has(image.id)){errors.push(prefix+'missing/duplicate image id');continue;}seenIds.add(image.id);
    if(!ids.has(image.foodId)||!Object.hasOwn(counts,image.split)||typeof image.captureGroup!=='string'||!image.captureGroup.trim()){errors.push(prefix+'unknown food/split or missing capture group');continue;}
    if(!/^https:\/\//.test(image.sourceUrl||'')||!/^https:\/\//.test(image.permissionUrl||'')||!image.license||image.permissionVerified!==true||image.labelVerified!==true||!image.reviewedBy||image.sourceKind!=='real-photo')errors.push(prefix+'source, usage permission and label require human verification');
    if(typeof image.relativePath!=='string'||!image.relativePath||path.isAbsolute(image.relativePath)||/figma|illustration/i.test(image.relativePath)){errors.push(prefix+'invalid photo path');continue;}
    const full=path.resolve(root,image.relativePath),relative=path.relative(path.resolve(root),full);
    if(relative==='..'||relative.startsWith('..'+path.sep)||path.isAbsolute(relative)){errors.push(prefix+'path escapes dataset root');continue;}
    if(!fs.existsSync(full)){errors.push(prefix+'file not found');continue;}
    const resolved=fs.realpathSync(full),resolvedRoot=fs.realpathSync(root),inside=path.relative(resolvedRoot,resolved);
    if(inside==='..'||inside.startsWith('..'+path.sep)||path.isAbsolute(inside)||!fs.statSync(resolved).isFile()){errors.push(prefix+'file outside dataset root');continue;}
    if(fs.statSync(resolved).size>20*1024*1024){errors.push(prefix+'image exceeds 20 MB');continue;}
    const bytes=fs.readFileSync(resolved),ext=path.extname(resolved).toLowerCase();
    const magic=(['.jpg','.jpeg'].includes(ext)&&bytes[0]===255&&bytes[1]===216)||
      (ext==='.png'&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))||
      (ext==='.webp'&&bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WEBP');
    if(!magic){errors.push(prefix+'unsupported image or invalid file signature');continue;}
    const hash=crypto.createHash('sha256').update(bytes).digest('hex');if(hashes.has(hash))errors.push(prefix+'duplicate image content');hashes.add(hash);
    if(groups.has(image.captureGroup)&&groups.get(image.captureGroup)!==image.split)errors.push(prefix+'capture group leaked across splits');groups.set(image.captureGroup,image.split);
    counts[image.split]++;classes[image.foodId]??={train:0,validation:0,test:0};classes[image.foodId][image.split]++;
  }
  if(manifest.images.length===0)reasons.push('No real photos, labels or usage permissions have been supplied.');
  if(Object.keys(classes).length<config.minClasses)reasons.push('Fewer than '+config.minClasses+' reviewed classes.');
  for(const [id,rows] of Object.entries(classes))for(const split of Object.keys(counts))if(rows[split]<config.minimumPerClass[split])reasons.push(id+': insufficient '+split+' images.');
  return {status:errors.length?'invalid':reasons.length?'blocked':'ready-for-baseline',imageCount:manifest.images.length,counts,classes,errors,reasons,
    trainedModel:false,limitations:['File signatures and hashes are checked; actual food labels, image quality and usage permissions require human review.','Readiness minimums are project experiment entry criteria, not evidence of recognition accuracy.']};
}
module.exports={inspectManifest};
if(require.main===module){const project=path.join(__dirname,'..'),manifestPath=process.argv[2]?path.resolve(process.argv[2]):path.join(project,'datasets/image-manifest.json');
  const config=require('../datasets/image-config.json'),manifest=JSON.parse(fs.readFileSync(manifestPath,'utf8'));
  const root=process.argv[3]?path.resolve(process.argv[3]):path.resolve(path.dirname(manifestPath),config.imageRoot);
  const report=inspectManifest(manifest,config,root,require('../src/data/foods.json')),out=path.join(project,'docs/reports/image-readiness.json');
  fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');process.stdout.write(JSON.stringify(report)+'\n');if(report.status==='invalid')process.exitCode=1;
}
