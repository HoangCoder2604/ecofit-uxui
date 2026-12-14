const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
module.exports = function load(file, overrides = {}) {
  const filename = path.resolve(__dirname, '..', file);
  const compiled = ts.transpileModule(fs.readFileSync(filename,'utf8'), {
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true,jsx:ts.JsxEmit.React},
  }).outputText;
  const mod = {exports:{}};
  const localRequire = id => {
    if (Object.hasOwn(overrides,id)) return overrides[id];
    if (id.startsWith('.')) return module.exports(path.relative(path.resolve(__dirname,'..'),path.resolve(path.dirname(filename),id+'.ts')),overrides);
    return require(id);
  };
  // Firebase deliberately rejects objects from a different JS realm. Execute trusted local
  // modules in the test realm so transaction payloads match the actual app runtime.
  vm.runInThisContext('(function(require,module,exports){\n'+compiled+'\n})',{filename})(localRequire,mod,mod.exports);
  return mod.exports;
};
