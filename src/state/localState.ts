export type Appearance = 'light'|'dark';
export function storedAppearance(value:unknown):Appearance {
  if(!value || typeof value!=='object')return 'dark';
  const v=value as {appearance?:unknown;fields?:Record<string,unknown>};
  if(v.appearance==='light'||v.appearance==='dark')return v.appearance;
  return v.fields?.['setting:202:3784']==='Sáng'?'light':'dark';
}
/** Device persistence contains presentation preferences only, never health or auth fields. */
export function persistedPreferences(appearance:Appearance) {return {version:2,appearance};}
