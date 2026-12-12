/** P0-01 regression tests. Run: node --test scripts/test-p0-01.cjs */
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const { calculateHealth, parseBirthday, getAge } = require(path.join(root, 'src/services/healthCalculations.ts'));
const base = { sex: 'male', birthDate: '2000-01-01', heightCm: 175, weightKg: 70 };

describe('P0-01: activity factor and numeric results', () => {
  it('defaults a missing activity factor to 1.2', () => {
    assert.equal(calculateHealth(base).activityFactor, 1.2);
  });
  it('keeps the existing calculation correct for a valid profile', () => {
    const result = calculateHealth({ ...base, activityFactor: 1.55 });
    const age = new Date().getFullYear() - 2000;
    const expectedBmr = Math.round(10 * 70 + 6.25 * 175 - 5 * age + 5);
    assert.equal(result.age, age);
    assert.equal(result.bmi, 22.9);
    assert.equal(result.bmrKcal, expectedBmr);
    assert.equal(result.tdeeKcal, Math.round(expectedBmr * 1.55));
  });
  for (const activityFactor of [1.2, 1.375, 1.55, 2.0]) {
    it(`accepts supported factor ${activityFactor} and returns positive finite metrics`, () => {
      const result = calculateHealth({ ...base, activityFactor });
      assert(result);
      assert.equal(result.activityFactor, activityFactor);
      for (const key of ['bmi', 'bmrKcal', 'tdeeKcal', 'targetKcal']) {
        assert(Number.isFinite(result[key]) && result[key] > 0, key);
      }
    });
  }
  // Keep the client contract consistent with firestore.rules: 1.2 <= factor <= 2.0.
  for (const activityFactor of [-1, 0, 1.0, 1.199, 2.001, 2.5, NaN, Infinity, -Infinity]) {
    it(`rejects activity factor ${activityFactor}`, () => {
      assert.equal(calculateHealth({ ...base, activityFactor }), null);
    });
  }
});

describe('P0-01: profile validation', () => {
  for (const [key, value] of [
    ['heightCm', 0], ['heightCm', 79.9], ['heightCm', 250.1], ['heightCm', NaN],
    ['weightKg', 19.9], ['weightKg', 350.1], ['weightKg', Infinity],
    ['sex', 'other'], ['sex', null], ['birthDate', '2025-02-30'],
  ]) {
    it(`rejects ${key}=${String(value)}`, () => {
      assert.equal(calculateHealth({ ...base, [key]: value }), null);
    });
  }
  for (const [key, value] of [['heightCm', 80], ['heightCm', 250], ['weightKg', 20], ['weightKg', 350]]) {
    it(`accepts the existing ${key} boundary ${value}`, () => {
      assert(calculateHealth({ ...base, [key]: value }));
    });
  }
  for (const age of [17, 18, 110, 111]) {
    it(`handles age ${age} against the existing 18-110 contract`, () => {
      const birthDate = `${new Date().getFullYear() - age}-01-01`;
      assert.equal(calculateHealth({ ...base, birthDate }) !== null, age >= 18 && age <= 110);
    });
  }
  it('rejects a profile that would produce a non-positive BMR', () => {
    assert.equal(calculateHealth({ ...base, sex: 'female', heightCm: 80, weightKg: 20,
      birthDate: `${new Date().getFullYear() - 110}-01-01` }), null);
  });
});

describe('P0-01: birthday validation', () => {
  it('converts DD/MM/YYYY correctly', () => assert.equal(parseBirthday('11/12/2000'), '2000-12-11'));
  it('accepts a valid leap day', () => assert.equal(parseBirthday('29/02/2000'), '2000-02-29'));
  it('rejects a nonexistent leap day', () => assert.equal(parseBirthday('29/02/2025'), null));
  it('rejects a future birthday', () => assert.equal(parseBirthday(`${new Date().getFullYear() + 1}-01-01`), null));
  it('changes age on the birthday, not the day before', () => {
    assert.equal(getAge('2000-12-11', new Date(2026, 11, 10, 12)), 25);
    assert.equal(getAge('2000-12-11', new Date(2026, 11, 11, 12)), 26);
  });
});

// measurement is currently local to App.tsx. Extract the actual function via the
// TypeScript AST so this test uses production code without starting React/Firebase.
// Do not duplicate the implementation in this test.
const ts = require(path.join(root, 'node_modules/typescript'));
const appPath = path.join(root, 'App.tsx');
const source = ts.createSourceFile(appPath, fs.readFileSync(appPath, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const measurementNode = source.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === 'measurement');
assert(measurementNode, 'App.tsx must contain the measurement input parser');
const compiled = ts.transpileModule('export ' + measurementNode.getText(source), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const isolatedExports = {};
vm.runInNewContext(compiled, { exports: isolatedExports }, { timeout: 1000, filename: 'measurement-under-test.cjs' });
const { measurement } = isolatedExports;

describe('P0-01: actual App.tsx measurement parser', () => {
  for (const [value, expected] of [['170', 170], ['70,5', 70.5], [' 1.55 ', 1.55]]) {
    it(`parses ${JSON.stringify(value)}`, () => assert.equal(measurement(value), expected));
  }
  for (const value of ['', ' ', '170abc', '170 cm', '70,5,2', '1e3', '0x10', 'Infinity', '-70']) {
    it(`rejects ${JSON.stringify(value)}`, () => assert(Number.isNaN(measurement(value))));
  }
});
