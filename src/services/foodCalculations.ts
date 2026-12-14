/** Shared contract: nutrients per 100 g of the edible part, in the stated preparation. */
export type Nutrients = { calories: number; proteinGrams: number; carbsGrams: number; fatGrams: number };
export type FoodState = 'raw' | 'cooked' | 'packaged' | 'dry' | 'ready' | 'portion';
export type FoodSource = { title: string; url: string; accessedAt: string };
export type Food = {
  id: string; name: string; state: FoodState; per100g: Nutrients;
  source: FoodSource; servingGrams?: number; servingLabel?: string;
};
export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type MealBasis = { foodId: string; servingGrams?:number; state: FoodState; source: FoodSource; per100g: Nutrients };
export type MealIngredient = { name: string; quantityGrams: number; basis: MealBasis };
export type MealInput = Nutrients & { name: string; mealType: MealType; quantityGrams?: number; basis?: MealBasis; items?: MealIngredient[] };
export const MAX_MEAL_ITEMS = 6;
export const MEAL_TYPE_LABELS: Record<MealType,string> = {breakfast:'Bữa sáng',lunch:'Bữa trưa',dinner:'Bữa tối',snack:'Bữa phụ'};
export const NUTRIENT_LIMITS: Nutrients = { calories: 10000, proteinGrams: 1000, carbsGrams: 1500, fatGrams: 1000 };
export const FOOD_STATE_LABELS: Record<FoodState,string> = {raw:'Sống / khô',cooked:'Đã nấu chín',packaged:'Đóng gói',dry:'Khô',ready:'Dùng ngay',portion:'Suất ước tính'};

export function parseNutritionNumber(value: string): number {
  const normalized = value.trim().replace(',', '.');
  return /^\d+(\.\d+)?$/.test(normalized) ? Number(normalized) : NaN;
}
export function validateNutrients(value: Nutrients): void {
  for (const key of Object.keys(NUTRIENT_LIMITS) as (keyof Nutrients)[]) {
    if (!Number.isFinite(value[key]) || value[key] < 0 || value[key] > NUTRIENT_LIMITS[key]) {
      throw new Error(`Chỉ số ${key} không hợp lệ.`);
    }
  }
}
export function quantityInGrams(amount: number, unit: 'g'|'serving', servingGrams?: number): number {
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('Lượng ăn phải lớn hơn 0.');
  if (unit !== 'g' && unit !== 'serving') throw new Error('Đơn vị không hợp lệ.');
  if (unit === 'serving' && (!Number.isFinite(servingGrams) || servingGrams! <= 0)) {
    throw new Error('Cần biết số gram trong một phần.');
  }
  const grams = unit === 'g' ? amount : amount * servingGrams!;
  if (!Number.isFinite(grams) || grams > 10000) throw new Error('Lượng ăn tối đa 10.000 g.');
  return grams;
}
export function calculatePortion(per100g: Nutrients, grams: number): Nutrients {
  validateNutrients(per100g);
  quantityInGrams(grams, 'g');
  const result = Object.fromEntries(Object.entries(per100g).filter(([key]) => key in NUTRIENT_LIMITS)
    .map(([key,value]) => [key, value * grams / 100])) as Nutrients;
  validateNutrients(result);
  return result; // Keep precision. Format only at the display boundary.
}
export function validateFoodSource(source: FoodSource): void {
  if (!source || typeof source.title !== 'string' || !source.title.trim() || source.title.length > 200 ||
      typeof source.url !== 'string' || !/^https:\/\/[^\s]+$/.test(source.url) || source.url.length > 1000 ||
      typeof source.accessedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(source.accessedAt)) {
    throw new Error('Thực phẩm cần nguồn HTTPS và ngày đối chiếu.');
  }
}
export function validateIngredient(item: MealIngredient): MealIngredient {
  if (!item || typeof item.name!=='string' || !item.name.trim() || item.name.trim().length>120) throw new Error('Tên thực phẩm không hợp lệ.');
  const basis=item.basis;
  if (!basis || typeof basis.foodId!=='string' || !basis.foodId || basis.foodId.length>120 || !Object.hasOwn(FOOD_STATE_LABELS,basis.state)) throw new Error('Thực phẩm thiếu dữ liệu nguồn.');
  if(basis.servingGrams!==undefined)quantityInGrams(basis.servingGrams,'g');
  validateFoodSource(basis.source);
  calculatePortion(basis.per100g,item.quantityGrams);
  return {name:item.name.trim(),quantityGrams:item.quantityGrams,basis:{foodId:basis.foodId,state:basis.state,...(basis.servingGrams!==undefined?{servingGrams:basis.servingGrams}:{}),
    source:{title:basis.source.title,url:basis.source.url,accessedAt:basis.source.accessedAt},
    per100g:{calories:basis.per100g.calories,proteinGrams:basis.per100g.proteinGrams,carbsGrams:basis.per100g.carbsGrams,fatGrams:basis.per100g.fatGrams}}};
}
export function calculateMeal(items: MealIngredient[]): Nutrients & {quantityGrams:number} {
  if (!Array.isArray(items) || items.length<1 || items.length>MAX_MEAL_ITEMS) throw new Error(`Chọn từ 1 đến ${MAX_MEAL_ITEMS} thực phẩm cho mỗi bữa.`);
  const total={calories:0,proteinGrams:0,carbsGrams:0,fatGrams:0,quantityGrams:0};
  for(const raw of items) {
    const item=validateIngredient(raw);
    const portion=calculatePortion(item.basis.per100g,item.quantityGrams);
    for(const key of Object.keys(NUTRIENT_LIMITS) as (keyof Nutrients)[])total[key]+=portion[key];
    total.quantityGrams+=item.quantityGrams;
  }
  validateNutrients(total);quantityInGrams(total.quantityGrams,'g');
  return total;
}
export function buildMeal(name:string,mealType:MealType,items:MealIngredient[]):MealInput {
  return validateMealInput({name:name.trim() || MEAL_TYPE_LABELS[mealType],mealType,items,...calculateMeal(items)});
}
export function validateMealInput(input: MealInput): MealInput {
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (!name || name.length > 120) throw new Error('Tên món cần từ 1 đến 120 ký tự.');
  if (!['breakfast','lunch','dinner','snack'].includes(input.mealType)) throw new Error('Loại bữa ăn không hợp lệ.');
  validateNutrients(input);
  if (input.quantityGrams !== undefined) quantityInGrams(input.quantityGrams, 'g');
  if (input.items!==undefined) {
    if (input.basis) throw new Error('Bữa nhiều thực phẩm không dùng chỉ số của một món đơn.');
    const expected=calculateMeal(input.items);
    for(const key of [...Object.keys(NUTRIENT_LIMITS),'quantityGrams'] as (keyof typeof expected)[]) {
      if (!Number.isFinite(input[key]) || Math.abs(expected[key]-input[key]!)>0.0001) throw new Error('Tổng bữa ăn không khớp các thực phẩm.');
    }
  }
  if (input.basis) {
    if (!input.basis.foodId || input.basis.foodId.length > 120 || !Object.hasOwn(FOOD_STATE_LABELS,input.basis.state)) {
      throw new Error('Trạng thái thực phẩm không hợp lệ.');
    }
    if(input.basis.servingGrams!==undefined)quantityInGrams(input.basis.servingGrams,'g');
    validateFoodSource(input.basis.source);
    const expected = calculatePortion(input.basis.per100g, input.quantityGrams ?? NaN);
    for (const key of Object.keys(NUTRIENT_LIMITS) as (keyof Nutrients)[]) {
      if (Math.abs(expected[key] - input[key]) > 0.0001) throw new Error('Dinh dưỡng không khớp lượng ăn.');
    }
  }
  return {
    name, mealType: input.mealType, calories: input.calories, proteinGrams: input.proteinGrams,
    carbsGrams: input.carbsGrams, fatGrams: input.fatGrams,
    ...(input.quantityGrams !== undefined ? {quantityGrams:input.quantityGrams} : {}),
    ...(input.basis ? {basis:input.basis} : {}),
    ...(input.items!==undefined ? {items:input.items.map(validateIngredient)} : {}),
  };
}
