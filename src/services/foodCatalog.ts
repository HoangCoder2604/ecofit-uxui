import type { Food } from './foodCalculations';

// Deliberately small, sourced starter catalog. No generated dish estimates.
// USDA SR28 (2015), NDB 20444 pp.331-333; NDB 20445 pp.334-336.
const url = 'https://www.ars.usda.gov/ARSUserFiles/80400535/Data/SR/SR28/reports/sr28fg20.pdf';
export const FOOD_CATALOG: readonly Food[] = [
  {
    id:'usda-sr28-20444', name:'Gạo trắng hạt dài, khô', state:'raw',
    per100g:{calories:365,proteinGrams:7.13,carbsGrams:79.95,fatGrams:0.66},
    servingGrams:185,servingLabel:'1 cup gạo khô (USDA)',
    source:{title:'USDA SR28 • NDB 20444 • gạo sống, không tăng cường',url:url+'#page=331',accessedAt:'2026-12-13'},
  },
  {
    id:'usda-sr28-20445',name:'Cơm trắng hạt dài, không muối',state:'cooked',
    per100g:{calories:130,proteinGrams:2.69,carbsGrams:28.17,fatGrams:0.28},
    servingGrams:158,servingLabel:'1 cup cơm chín (USDA)',
    source:{title:'USDA SR28 • NDB 20445 • cơm chín, không muối',url:url+'#page=334',accessedAt:'2026-12-13'},
  },
];
