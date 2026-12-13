/** Fitness indicators are estimates, not medical measurements. */
export type BiologicalSex = 'male' | 'female';
export type HealthGoal = 'maintain' | 'lose_weight' | 'gain_weight';

export const GOAL_LABELS: Record<HealthGoal, string> = {
  maintain: 'Duy trì cân nặng',
  lose_weight: 'Giảm cân',
  gain_weight: 'Tăng cân',
};

export function isHealthGoal(value: unknown): value is HealthGoal {
  return value === 'maintain' || value === 'lose_weight' || value === 'gain_weight';
}

export function calculateEnergyTarget(
  tdeeKcal: number,
  goal: HealthGoal,
  sex: BiologicalSex,
  bmi: number,
): number | null {
  if (!Number.isFinite(tdeeKcal) || tdeeKcal <= 0 ||
      !Number.isFinite(bmi) || bmi <= 0 || !isHealthGoal(goal) ||
      (sex !== 'male' && sex !== 'female')) return null;

  if (goal === 'maintain') return Math.round(tdeeKcal);
  if (goal === 'gain_weight') return Math.round(tdeeKcal + 300);

  if (bmi < 18.5) return null;
  const target = Math.round(tdeeKcal - Math.min(tdeeKcal * 0.15, 300));
  const lowerLimit = sex === 'female' ? 1200 : 1500;
  return target >= lowerLimit ? target : null;
}
export type MacroTargets = {
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
};

// Preserve the current MVP split. This is not an individualized prescription.
export const MACRO_SPLIT = {
  protein: 0.25,
  carbs: 0.50,
  fat: 0.25,
} as const;

export const MACRO_KCAL_PER_GRAM = {
  protein: 4,
  carbs: 4,
  fat: 9,
} as const;

export function calculateMacroTargets(targetKcal: number): MacroTargets | null {
  if (!Number.isFinite(targetKcal) || targetKcal <= 0) return null;

  return {
    proteinGrams: targetKcal * MACRO_SPLIT.protein / MACRO_KCAL_PER_GRAM.protein,
    carbsGrams: targetKcal * MACRO_SPLIT.carbs / MACRO_KCAL_PER_GRAM.carbs,
    fatGrams: targetKcal * MACRO_SPLIT.fat / MACRO_KCAL_PER_GRAM.fat,
  };
}

/** Returns raw BMI. Round only when displaying it. */
export function calculateBmi(heightCm: number, weightKg: number): number | null {
  if (!Number.isFinite(heightCm) || !Number.isFinite(weightKg) ||
      heightCm < 80 || heightCm > 250 || weightKg < 20 || weightKg > 350) {
    return null;
  }
  return weightKg / (heightCm / 100) ** 2;
}

export type HealthInput = {
  goal?: HealthGoal;
  sex: BiologicalSex | null;
  birthDate: string; // YYYY-MM-DD
  heightCm: number;
  weightKg: number;
  activityFactor?: number;
};

export function parseBirthday(input: string): string | null {
  const v = input.trim();
  const match = /^(\d{1,2})\s*[/-]\s*(\d{1,2})\s*[/-]\s*(\d{4})$/.exec(v);
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : match ? `${match[3]}-${match[2].padStart(2,'0')}-${match[1].padStart(2,'0')}` : null;
  if (!iso) return null;
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0,10) !== iso) return null;
  if (d.getTime() > Date.now()) return null;
  return iso;
}
export function formatBirthday(iso: string): string {
  const d = parseBirthday(iso);
  if (!d) return iso;
  const [y,m,day] = d.split('-');
  return `${day}/${m}/${y}`;
}
export function getAge(iso: string, today = new Date()): number | null {
  const date = parseBirthday(iso);
  if (!date) return null;
  const [y,m,d] = date.split('-').map(Number);
  let age = today.getFullYear() - y;
  if (today.getMonth()+1 < m || (today.getMonth()+1 === m && today.getDate() < d)) age--;
  return age;
}
export function calculateHealth(input: HealthInput) {
  const {sex, birthDate, heightCm, weightKg} = input;
  const age = getAge(birthDate);
  if ((sex !== 'male' && sex !== 'female') || age == null || age < 18 || age > 110) return null;
  const bmiRaw = calculateBmi(heightCm, weightKg);
  if (bmiRaw === null) return null;
  // Mifflin-St Jeor resting metabolic rate for adults; estimate only.
  const bmrKcal = Math.round(10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161));
  // Default sedentary factor until user activity choice is explicitly mapped.
  const activityFactor = input.activityFactor ?? 1.2;
  if (!Number.isFinite(activityFactor) || 
      activityFactor < 1.2 ||
      activityFactor > 2.0)
      {
        return null;
      }

  if (!Number.isFinite(bmrKcal) || bmrKcal <= 0) {
    return null;
  }
      
  const tdeeKcal = Math.round(bmrKcal * activityFactor);
  const goal = input.goal ?? 'maintain';
  const targetKcal = calculateEnergyTarget(
    tdeeKcal,
    goal,
    sex,
    bmiRaw,
  );

  if (targetKcal === null) return null;
  const macroTargets = calculateMacroTargets(targetKcal);
  if (macroTargets === null) return null;
  // Deurenberg et al. population BMI/age/sex estimate; NOT measured fat percentage.
  const estimated = 1.2*bmiRaw + 0.23*age - 10.8*(sex === 'male'?1:0) - 5.4;
  return {
    age, sexLabel: sex === 'male' ? 'Nam' : 'Nữ', heightCm, weightKg,
    bmi: Number(bmiRaw.toFixed(1)), bmrKcal, tdeeKcal, targetKcal,
    bodyFatEstimatePercent: estimated > 0 && estimated < 75 ? Number(estimated.toFixed(1)) : null,
    activityFactor,
    goal,
    macroTargets,
  };
}
