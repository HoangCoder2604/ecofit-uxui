// Offline quality checks. Never replace source data with screening estimates.
const fs=require('node:fs');
const path=require('node:path');
const {parseArgs}=require('node:util');
const load=require('./load-typescript.cjs');
const {isCatalog}=load('src/services/foodCatalog.ts');
const {reviewPrices,priceUnit}=load('src/services/budget.ts');
const {vietnamDateKey}=load('src/services/vietnamDate.ts');
const fields={208:'calories',203:'proteinGrams',204:'fatGrams',205:'carbsGrams'};
const metrics=Object.values(fields);
const round=v=>Math.round(v*100)/100;

function readSR28(dir){
  const lines=file=>fs.readFileSync(path.join(dir,file+'.txt'),'latin1').replaceAll('~','').trim().split(/\r?\n/);
  const index=new Map();
  for(const line of lines('FOOD_DES')){
    const a=line.split('^');
    const factors=a.slice(11,14);
    index.set(a[0],{source:a[2],factors:factors.length===3&&factors.every(Boolean)?factors.map(Number):null});
  }
  for(const line of lines('NUT_DATA')){
    const [id,code,value]=line.split('^',3);
    if(fields[code]&&value&&index.has(id)) index.get(id)[fields[code]]=Number(value);
  }
  return index;
}

function audit(c,today,sr){
  if(!/^\d{4}-\d\d-\d\d$/.test(today)||!Number.isFinite(Date.parse(today))||
    new Date(today).toISOString().slice(0,10)!==today) throw Error('Ngày kiểm tra không hợp lệ');
  if(!Array.isArray(c?.foods)||!c.foods.length) throw Error('Danh mục trống hoặc thiếu foods');
  const errors=[],warnings=[],rows=[];
  if(!isCatalog(c)) errors.push({code:'invalid-catalog',id:'*'});
  const foods=c.foods.filter(f=>f&&typeof f.id==='string');
  const index=new Map(foods.map(f=>[f.id,f]));
  const reviews=reviewPrices({foods:foods.filter(f=>!f.parts||Array.isArray(f.parts)&&f.parts.every(p=>p?.id))},today);
  const ids=new Set(),names=new Set(),recipes=new Set();
  const groups=new Map();
  for(const f of foods){
    const p=f.price;
    const error=code=>errors.push({id:f.id,code});
    const warn=code=>warnings.push({id:f.id,code});
    if(ids.has(f.id))error('duplicate-id');
    ids.add(f.id);
    if(typeof f.name!=='string'||!f.name.trim()||!f.category||!f.state||!f.source||!f.evidence||!f.role||
      !f.allergenReview||!Array.isArray(f.allergens)) error('missing-fields');
    const key=String(f.name).normalize('NFC').toLowerCase().trim().replace(/\s+/g,' ');
    if(names.has(key))warn('same-name');
    names.add(key);
    if(!Number.isFinite(f.grams)||f.grams<=0||metrics.some(k=>!Number.isFinite(f[k])||f[k]<0)){
      error('invalid-nutrition');continue;
    }
    if(f.fatGrams+f.proteinGrams+f.carbsGrams>f.grams+0.02)error('macro-mass');
    const energy=4*(f.proteinGrams+f.carbsGrams)+9*f.fatGrams;
    const diff=Math.abs(energy-f.calories);
    if(diff*100/f.grams>=20&&diff>=0.10*f.calories)warn('energy-449');
    let specific;
    if(f.parts===undefined){
      if(f.grams!==100)error('ingredient-basis');
      if(sr){
        const ref=sr.get(f.id);
        if(!ref||ref.source!==f.source||metrics.some(k=>ref[k]!==f[k]))error('sr28-mismatch');
        if(ref?.factors){
          const [protein,fat,carb]=ref.factors;
          specific=round(protein*f.proteinGrams+fat*f.fatGrams+carb*f.carbsGrams);
          if(Math.abs(specific-f.calories)>1)warn('energy-specific');
        }
      }
    }else if(!Array.isArray(f.parts)||!f.parts.length||f.parts.some(part=>!part||!index.has(part.id)||
      index.get(part.id).parts||!Number.isFinite(part.grams)||part.grams<=0)){
      error('invalid-parts');
    }else{
      const signature=f.parts.map(part=>part.id+'='+part.grams).sort().join('|');
      if(recipes.has(signature))warn('same-recipe');
      recipes.add(signature);
      const sum=fn=>f.parts.reduce((s,part)=>s+part.grams*fn(index.get(part.id)),0);
      if(Math.abs(sum(()=>1)-f.grams)>1e-8)error('portion-mass');
      if(metrics.some(k=>Math.abs(sum(i=>i[k]/100)-f[k])>0.00501))error('recipe-macros');
      if(p?.kind==='estimate'){
        const cost=sum(i=>i.price?.vnd/i.price?.packageGrams);
        if(!Number.isFinite(cost)||Math.ceil(cost/500)*500!==p.vnd)error('recipe-cost');
      }
    }
    const status=reviews.get(f.id)?.status??'missing';
    if(reviews.get(f.id)?.stockWarning)warn(p?.outOfStock?'source-stock':'input-stock');
    if(['missing','future'].includes(status)||!p||p.vnd>99999999)error('invalid-price');
    if(status==='expired'||status==='review')warn('price-'+status);
    if(f.parts?p?.unit!=='portion'||p.packageGrams!==null:p?.unit!=='package'||!(p.packageGrams>0))error('price-unit');
    const comparable=f.parts?p?.vnd:p?.vnd*100/p?.packageGrams;
    const base=index.get(p?.conversion?.inputId)?.price??p;
    const row={id:f.id,name:f.name,state:f.state,grams:f.grams,calories:f.calories,
      category:f.parts?f.role:f.category,checked:p?.checked,
      url:base?.benchmark?.url??base?.conversion?.base?.url??c.sources?.[base?.seller],
      protein:f.proteinGrams,carbs:f.carbsGrams,fat:f.fatGrams,energy449:round(energy),specific,
      vnd:p?.vnd,unit:priceUnit(f),basis:f.evidence?.price,status,comparable:round(comparable)};
    rows.push(row);
    const group=f.parts?'meal/'+f.role:'ingredient/'+f.category;
    if(!groups.has(group))groups.set(group,[]);
    groups.get(group).push(row);
  }
  for(const group of groups.values()){
    const amounts=group.map(r=>r.comparable).filter(n=>Number.isFinite(n)&&n>0).sort((a,b)=>a-b);
    if(amounts.length<8)continue;
    const mid=Math.floor(amounts.length/2);
    const median=(amounts[mid]+amounts[Math.floor((amounts.length-1)/2)])/2;
    for(const row of group){
      row.median=median;
      if(row.comparable>=5*median||row.comparable*5<=median)warnings.push({id:row.id,code:'price-outlier'});
    }
  }
  const counts={};
  for(const w of warnings)counts[w.code]=(counts[w.code]??0)+1;
  const ingredients=foods.filter(f=>!f.parts).length;
  return {summary:{version:c.version,date:today,total:c.foods.length,ingredients,recipes:foods.length-ingredients,
    sr28:!!sr,errors:errors.length,warnings:counts},errors,warnings,rows};
}

function csv(result){
  const titles=['Mã','Tên','Trạng thái','Khối lượng (g)','Kcal nguồn','Đạm (g)','Carb (g)','Béo (g)','Kcal 4-4-9',
    'Kcal hệ số riêng','Giá (đ)','Quy cách','Căn cứ','Tình trạng giá','Giá/100 g hoặc suất','Trung vị nhóm',
    'Nhóm so sánh','Rà soát giá','Nguồn giá đầu vào','Lỗi','Cần xem lại'];
  const notes=(list,id)=>list.filter(x=>x.id===id).map(x=>x.code).join(', ');
  const data=result.rows.map(r=>[r.id,r.name,r.state,r.grams,r.calories,r.protein,r.carbs,r.fat,r.energy449,
    r.specific,r.vnd,r.unit,r.basis,r.status,r.comparable,r.median,r.category,r.checked,r.url,
    notes(result.errors,r.id),notes(result.warnings,r.id)]);
  const quote=value=>'"'+String(value??'').replaceAll('"','""')+'"';
  return '\uFEFF'+[titles,...data].map(row=>row.map(quote).join(',')).join('\r\n');
}
module.exports={readSR28,audit,csv};
if(require.main===module){
  const {values}=parseArgs({options:{date:{type:'string'},sr28:{type:'string'},csv:{type:'string'}}});
  const result=audit(require('../src/data/foods.json'),values.date??vietnamDateKey(),values.sr28?readSR28(values.sr28):null);
  console.log(JSON.stringify(result.summary,null,2));
  if(values.csv)fs.writeFileSync(values.csv,csv(result),{flag:'wx'});
  if(result.errors.length){console.error(result.errors);process.exitCode=1;}
}
