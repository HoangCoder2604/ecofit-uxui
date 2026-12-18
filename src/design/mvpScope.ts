import type {DesignNode,DesignScreen} from './types';
import screenData from './screens.json';
import navigation from './navigation.json';

// Runtime scope only: keep every exported Figma screen and asset intact.
const enabled=new Set([1,2,5,6,7,8,9,10,11,13,14,15,16,17,18,19,20,21,27,32,34,35,36,61,62,63,96,97]);
const screenNumbers=new Map(screenData.map(s=>[s.id,s.number]));
const overlays=new Set(['146:3233','148:3690','195:4419','202:3784',
  '501:8397','501:8402','501:8407','501:8412','501:8417','501:8422']);
const hidden=new Set([
  '244:4561','244:4562', // Home sample breakfast and its section heading.
  '244:4626', // Nutrition sample recipe cards.
  '244:4620','244:4619', // Redundant budget shortcut and its now-empty row.
  '251:4803','251:4816', // Discovery promises for workout/sleep mocks.
  '202:3837','202:3853','202:3869','252:4724', // Settings without real global behavior.
]);
// These buttons have working handlers that intentionally replace Figma links.
const handled=new Set(['205:4000','205:4035','244:4616','244:4655','151:3492',
  '152:3490','152:3494','152:3498','152:3511','202:4005','244:5071']);
export function isMvpScreen(n:number){return Number.isInteger(n)&&enabled.has(n);}
export function isMvpOverlay(id:string){return overlays.has(id);}
export function initialMvpScreen(n:number){return !isMvpScreen(n)?6:n===27?21:n;}
export function isMvpNodeVisible(node:DesignNode){
  if(hidden.has(node.id||''))return false;
  if(handled.has(node.id||''))return true;
  if(node.name?.includes('Context') || node.name==='Tab / workout')return false;
  const targets=(navigation as Record<string,string[]>)[node.id||''];
  if(!targets)return true;
  return targets.some(id=>{
    if(id==='@back'||id==='@close'||id==='240:4474')return true;
    const n=screenNumbers.get(id);
    // Meal detail is opened only from an actual journal entry, via handled nodes.
    return n!==undefined?isMvpScreen(n)&&n!==27:isMvpOverlay(id);
  });
}
export function mvpTree(screen:DesignScreen):DesignNode|null{
  if(screen.number===0?!isMvpOverlay(screen.id):!isMvpScreen(screen.number))return null;
  const prune=(node:DesignNode):DesignNode|null=>{
    if(!isMvpNodeVisible(node))return null;
    return {...node,children:node.children.flatMap<string|DesignNode>(child=>{
      if(typeof child==='string')return [child];
      const next=prune(child);return next?[next]:[];
    })};
  };
  const tree=prune(screen.tree);
  if(screen.number===2&&tree){
    const movePlannerLast=(node:DesignNode)=>{
      if(node.id==='244:4595'){
        const index=node.children.findIndex(child=>typeof child!=='string'&&child.id==='244:4652');
        if(index>=0)node.children.push(...node.children.splice(index,1));
      }
      for(const child of node.children)if(typeof child!=='string')movePlannerLast(child);
    };
    movePlannerLast(tree);
  }
  return tree;
}
