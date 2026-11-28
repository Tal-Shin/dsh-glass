#!/usr/bin/env node
/**
 * Builds each plugin's client.js from the ES modules in its src/ folder.
 *
 * DSH serves a plugin's browser half as one self-contained script: its module loader cannot
 * load a sibling file synchronously. So the source lives in src/ as ordinary modules, and
 * this script joins them into client.js the way src/client.template.js lays out. The
 * template is the wrapper DSH expects, with one directive per line where code goes:
 *
 *   //@module ./lens.js            the module's code in the template's own scope
 *   //@module ./world.js isolate   the module in a function scope of its own, its exports
 *                                  destructured into the surrounding scope afterwards
 *   //@group pondLibrary           a function that holds the modules up to //@end-group
 *   //@end-group                   and returns their exports, so that its source text can
 *                                  start a Worker; one call to it supplies them afterwards
 *
 * Imports are dropped and `export` keywords stripped, so the modules of one scope run in that
 * scope exactly as one file would; `export default x` in the last module becomes the
 * factory's `return x`. Before anything is written, Node's own copy of acorn checks that every
 * name a module takes from another module is imported, that every import names an export,
 * that no two modules of one scope declare the same name, that nothing assigns to an imported
 * binding, and that a group imports nothing from outside itself (a Worker would not have it).
 * The joined script must then compile.
 *
 *   node tools/build.mjs            build every plugin that has src/client.template.js
 *   node tools/build.mjs --check    exit 1 when a client.js is not what its src/ builds
 *   node tools/build.mjs --watch    rebuild on every save; DSH then hot-reloads client.js
 *
 * client.js is rewritten only when its text changes: DSH derives plugin revisions from file
 * metadata, so touching an unchanged file would reload the plugin for nothing.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const SELF = fileURLToPath(import.meta.url);
// --root <dir> builds the plugins of another folder (the tests use it).
const rootArg = process.argv.indexOf('--root');
const ROOT = rootArg > 0 ? path.resolve(process.argv[rootArg + 1]) : path.resolve(path.dirname(SELF), '..');
const TEMPLATE = path.join('src', 'client.template.js');
const NOTICE = '// Built from src/ by tools/build.mjs. Edit the modules there, then run it.\n';

// acorn ships inside Node as an internal module; reaching it needs --expose-internals.
if (!process.execArgv.includes('--expose-internals')) {
  if (process.argv[1] && path.resolve(process.argv[1]) === SELF) {
    const run = spawnSync(process.execPath, ['--expose-internals', SELF, ...process.argv.slice(2)], { stdio: 'inherit' });
    process.exit(run.status ?? 1);
  }
  throw new Error('tools/build.mjs needs node --expose-internals when imported');
}
const require = createRequire(import.meta.url);
const acorn = require('internal/deps/acorn/acorn/dist/acorn');

class BuildError extends Error {}

/* ── Scope analysis ─────────────────────────────────────────────────────────
   Enough of ECMAScript scoping to tell, for each identifier a module mentions, whether some
   scope inside the module declares it. What is left over is either a global or a name the
   module takes from somewhere else, which must then be an import. */

function patternNames(pattern, out = []) {
  if (!pattern) return out;
  switch (pattern.type) {
    case 'Identifier': out.push(pattern.name); break;
    case 'ObjectPattern': for (const p of pattern.properties) patternNames(p.type === 'RestElement' ? p.argument : p.value, out); break;
    case 'ArrayPattern': for (const p of pattern.elements) patternNames(p, out); break;
    case 'RestElement': patternNames(pattern.argument, out); break;
    case 'AssignmentPattern': patternNames(pattern.left, out); break;
  }
  return out;
}

/** `var` names anywhere in a function body, without entering nested functions. */
function varNames(node, out = []) {
  if (!node || typeof node.type !== 'string') return out;
  if (/Function/.test(node.type) || node.type === 'ClassBody') return out;
  if (node.type === 'VariableDeclaration' && node.kind === 'var') for (const d of node.declarations) patternNames(d.id, out);
  for (const key of ['body', 'consequent', 'alternate', 'block', 'handler', 'finalizer', 'cases', 'init', 'left']) {
    const child = node[key];
    if (Array.isArray(child)) for (const c of child) varNames(c, out);
    else if (child && typeof child === 'object') varNames(child, out);
  }
  return out;
}

/** Names a statement list declares in its own block: let, const, class, function, import. */
function blockNames(statements) {
  const out = [];
  for (let s of statements) {
    if (s.type === 'ExportNamedDeclaration' || s.type === 'ExportDefaultDeclaration') s = s.declaration ?? s;
    if (!s) continue;
    if (s.type === 'VariableDeclaration' && s.kind !== 'var') for (const d of s.declarations) patternNames(d.id, out);
    else if ((s.type === 'FunctionDeclaration' || s.type === 'ClassDeclaration') && s.id) out.push(s.id.name);
    else if (s.type === 'ImportDeclaration') for (const spec of s.specifiers) out.push(spec.local.name);
  }
  return out;
}

/** Every identifier the code mentions that no scope inside it declares: { name, line, write }. */
function freeReferences(ast) {
  const free = [];
  const scope = (parent, names = []) => ({ parent, names: new Set(names) });
  const known = (s, name) => { for (; s; s = s.parent) if (s.names.has(name)) return true; return false; };
  const ref = (node, s, write = false) => { if (!known(s, node.name)) free.push({ name: node.name, line: node.loc.start.line, write }); };

  // Expressions inside a binding pattern: defaults and computed keys.
  function pattern(p, s, write) {
    if (!p) return;
    switch (p.type) {
      case 'Identifier': if (write) ref(p, s, true); break;
      case 'ObjectPattern':
        for (const prop of p.properties) {
          if (prop.type === 'RestElement') pattern(prop.argument, s, write);
          else { if (prop.computed) expr(prop.key, s); pattern(prop.value, s, write); }
        }
        break;
      case 'ArrayPattern': for (const e of p.elements) pattern(e, s, write); break;
      case 'RestElement': pattern(p.argument, s, write); break;
      case 'AssignmentPattern': pattern(p.left, s, write); expr(p.right, s); break;
      case 'MemberExpression': expr(p, s); break;
    }
  }
  function fn(node, s) {
    const outer = node.type === 'FunctionExpression' && node.id ? scope(s, [node.id.name]) : s;
    const inner = scope(outer, node.params.flatMap((p) => patternNames(p)));
    if (node.type !== 'ArrowFunctionExpression') inner.names.add('arguments');
    for (const p of node.params) pattern(p, inner, false);
    if (node.body.type === 'BlockStatement') {
      for (const n of [...varNames(node.body), ...blockNames(node.body.body)]) inner.names.add(n);
      for (const st of node.body.body) stmt(st, inner);
    } else expr(node.body, inner);
  }
  function cls(node, s) {
    const inner = node.type === 'ClassExpression' && node.id ? scope(s, [node.id.name]) : s;
    if (node.superClass) expr(node.superClass, inner);
    for (const m of node.body.body) {
      if (m.type === 'StaticBlock') { const b = scope(inner, blockNames(m.body)); for (const st of m.body) stmt(st, b); continue; }
      if (m.computed) expr(m.key, inner);
      if (m.value) expr(m.value, inner);
    }
  }
  function block(statements, s, extra = []) {
    const inner = scope(s, [...extra, ...blockNames(statements)]);
    for (const st of statements) stmt(st, inner);
  }
  function stmt(node, s) {
    if (!node) return;
    switch (node.type) {
      case 'ImportDeclaration': case 'EmptyStatement': case 'DebuggerStatement':
      case 'BreakStatement': case 'ContinueStatement': return;
      case 'ExportNamedDeclaration':
        if (node.declaration) stmt(node.declaration, s);
        else for (const spec of node.specifiers) ref(spec.local, s);
        return;
      case 'ExportDefaultDeclaration':
        if (/Declaration$/.test(node.declaration.type)) stmt(node.declaration, s); else expr(node.declaration, s);
        return;
      case 'VariableDeclaration':
        for (const d of node.declarations) { pattern(d.id, s, false); if (d.init) expr(d.init, s); }
        return;
      case 'FunctionDeclaration': fn(node, s); return;
      case 'ClassDeclaration': cls(node, s); return;
      case 'ExpressionStatement': expr(node.expression, s); return;
      case 'BlockStatement': block(node.body, s); return;
      case 'IfStatement': expr(node.test, s); stmt(node.consequent, s); stmt(node.alternate, s); return;
      case 'LabeledStatement': stmt(node.body, s); return;
      case 'ReturnStatement': case 'ThrowStatement': if (node.argument) expr(node.argument, s); return;
      case 'WhileStatement': case 'DoWhileStatement': expr(node.test, s); stmt(node.body, s); return;
      case 'ForStatement': {
        const inner = scope(s, node.init?.type === 'VariableDeclaration' && node.init.kind !== 'var' ? node.init.declarations.flatMap((d) => patternNames(d.id)) : []);
        if (node.init) (node.init.type === 'VariableDeclaration' ? stmt : expr)(node.init, inner);
        if (node.test) expr(node.test, inner);
        if (node.update) expr(node.update, inner);
        stmt(node.body, inner);
        return;
      }
      case 'ForInStatement': case 'ForOfStatement': {
        const decl = node.left.type === 'VariableDeclaration';
        const inner = scope(s, decl && node.left.kind !== 'var' ? node.left.declarations.flatMap((d) => patternNames(d.id)) : []);
        if (decl) stmt(node.left, inner); else pattern(node.left, inner, true);
        expr(node.right, inner);
        stmt(node.body, inner);
        return;
      }
      case 'TryStatement':
        stmt(node.block, s);
        if (node.handler) {
          const inner = scope(s, patternNames(node.handler.param));
          pattern(node.handler.param, inner, false);
          block(node.handler.body.body, inner);
        }
        stmt(node.finalizer, s);
        return;
      case 'SwitchStatement': {
        expr(node.discriminant, s);
        const inner = scope(s, blockNames(node.cases.flatMap((c) => c.consequent)));
        for (const c of node.cases) { if (c.test) expr(c.test, inner); for (const st of c.consequent) stmt(st, inner); }
        return;
      }
      default: throw new BuildError(`line ${node.loc.start.line}: the build does not understand a ${node.type} statement`);
    }
  }
  function expr(node, s) {
    if (!node) return;
    switch (node.type) {
      case 'Identifier': ref(node, s); return;
      case 'Literal': case 'ThisExpression': case 'Super': case 'MetaProperty': case 'PrivateIdentifier': return;
      case 'TemplateLiteral': for (const e of node.expressions) expr(e, s); return;
      case 'TaggedTemplateExpression': expr(node.tag, s); expr(node.quasi, s); return;
      case 'ArrayExpression': for (const e of node.elements) expr(e, s); return;
      case 'ObjectExpression':
        for (const p of node.properties) {
          if (p.type === 'SpreadElement') { expr(p.argument, s); continue; }
          if (p.computed) expr(p.key, s);
          expr(p.value, s);
        }
        return;
      case 'FunctionExpression': case 'ArrowFunctionExpression': fn(node, s); return;
      case 'ClassExpression': cls(node, s); return;
      case 'CallExpression': case 'NewExpression': expr(node.callee, s); for (const a of node.arguments) expr(a, s); return;
      case 'MemberExpression': expr(node.object, s); if (node.computed) expr(node.property, s); return;
      case 'ChainExpression': expr(node.expression, s); return;
      case 'UnaryExpression': case 'SpreadElement': case 'AwaitExpression': case 'YieldExpression': expr(node.argument, s); return;
      case 'UpdateExpression':
        if (node.argument.type === 'Identifier') ref(node.argument, s, true); else expr(node.argument, s);
        return;
      case 'BinaryExpression': case 'LogicalExpression': expr(node.left, s); expr(node.right, s); return;
      case 'AssignmentExpression':
        if (node.left.type === 'Identifier') ref(node.left, s, true); else pattern(node.left, s, true);
        expr(node.right, s);
        return;
      case 'ConditionalExpression': expr(node.test, s); expr(node.consequent, s); expr(node.alternate, s); return;
      case 'SequenceExpression': for (const e of node.expressions) expr(e, s); return;
      case 'ImportExpression': expr(node.source, s); return;
      case 'ParenthesizedExpression': expr(node.expression, s); return;
      default: throw new BuildError(`line ${node.loc.start.line}: the build does not understand a ${node.type} expression`);
    }
  }

  // Imported names stay free here, so the caller sees each use of an import, and each write.
  const imported = new Set(ast.body.filter((s) => s.type === 'ImportDeclaration').flatMap((s) => s.specifiers.map((spec) => spec.local.name)));
  const program = scope(null, [...varNames(ast), ...blockNames(ast.body)].filter((name) => !imported.has(name)));
  for (const st of ast.body) stmt(st, program);
  return free;
}

/* ── Modules ──────────────────────────────────────────────────────────────── */

const parse = (code, sourceType, file) => {
  try {
    return acorn.parse(code, { ecmaVersion: 'latest', sourceType, locations: true, allowHashBang: true });
  } catch (error) {
    throw new BuildError(`${file}: ${error.message}`);
  }
};

/** One src module: what it declares, imports and exports, and its code without them. */
function readModule(plugin, rel) {
  const file = path.join(plugin, 'src', rel);
  const label = path.relative(ROOT, file).split(path.sep).join('/');
  if (!fs.existsSync(file)) throw new BuildError(`${label}: no such module`);
  const code = fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
  const ast = parse(code, 'module', label);
  const imports = new Map();
  const exports = new Map();
  const declared = new Map();
  const edits = [];
  let fallback = null;
  const lineEnd = (end) => (code[end] === '\n' ? end + 1 : end);
  for (const node of ast.body) {
    const line = node.loc.start.line;
    if (node.type === 'ImportDeclaration') {
      const from = path.posix.join(path.posix.dirname(rel.split(path.sep).join('/')), node.source.value);
      if (!node.source.value.startsWith('.')) throw new BuildError(`${label}:${line}: only relative imports of other src modules are supported`);
      for (const spec of node.specifiers) {
        if (spec.type !== 'ImportSpecifier' || spec.imported.name !== spec.local.name) throw new BuildError(`${label}:${line}: only plain named imports are supported (import { a, b } from './x.js')`);
        imports.set(spec.local.name, { from, line });
      }
      edits.push([node.start, lineEnd(node.end), '']);
    } else if (node.type === 'ExportNamedDeclaration') {
      if (node.source) throw new BuildError(`${label}:${line}: re-exports are not supported`);
      if (node.declaration) {
        if (node.declaration.type === 'VariableDeclaration' && node.declaration.kind === 'var') throw new BuildError(`${label}:${line}: export const or let, not var`);
        for (const name of blockNames([node.declaration])) exports.set(name, { line, kind: node.declaration.kind ?? 'const' });
        edits.push([node.start, node.declaration.start, '']);
      } else {
        for (const spec of node.specifiers) {
          if (spec.exported.name !== spec.local.name) throw new BuildError(`${label}:${line}: renamed exports are not supported`);
          exports.set(spec.local.name, { line, kind: null });
        }
        edits.push([node.start, lineEnd(node.end), '']);
      }
    } else if (node.type === 'ExportDefaultDeclaration') {
      if (/Declaration$/.test(node.declaration.type)) throw new BuildError(`${label}:${line}: export default takes an expression, the factory's return value`);
      fallback = line;
      edits.push([node.start, node.declaration.start, 'return ']);
    } else if (node.type === 'ExportAllDeclaration') {
      throw new BuildError(`${label}:${line}: export * is not supported`);
    }
  }
  for (const name of [...varNames(ast), ...blockNames(ast.body)]) if (!imports.has(name)) declared.set(name, true);
  for (const [name, entry] of exports) {
    if (!declared.has(name)) throw new BuildError(`${label}:${entry.line}: exports ${name}, which it does not declare`);
    if (entry.kind === null) {
      const decl = ast.body.find((n) => blockNames([n]).includes(name) || varNames(n).includes(name));
      entry.kind = decl?.type === 'VariableDeclaration' ? decl.kind : 'const';
    }
  }
  let body = code;
  for (const [start, end, text] of edits.sort((a, b) => b[0] - a[0])) body = body.slice(0, start) + text + body.slice(end);
  return { rel: rel.split(path.sep).join('/'), label, ast, imports, exports, declared, body: body.replace(/\s+$/, '') + '\n', fallback };
}

/* ── Template ─────────────────────────────────────────────────────────────── */

const DIRECTIVE = /^\/\/@(module|group|end-group)\b\s*(.*)$/;

/** Names the template declares around its directives, which modules may use freely. */
function templateNames(template, label) {
  const ast = parse(template, 'script', label);
  const first = template.split('\n').findIndex((l) => DIRECTIVE.test(l)) + 1;
  let best = null;
  (function visit(node) {
    if (!node || typeof node.type !== 'string') return;
    if (/Function/.test(node.type) && node.loc.start.line < first && node.loc.end.line > first) best = node;
    for (const value of Object.values(node)) {
      if (Array.isArray(value)) value.forEach(visit);
      else if (value && typeof value === 'object' && value.type) visit(value);
    }
  })(ast);
  if (!best) throw new BuildError(`${label}: directives must sit inside the factory function`);
  const names = best.params.flatMap((p) => patternNames(p));
  if (best.body.type === 'BlockStatement') names.push(...varNames(best.body), ...blockNames(best.body.body));
  return new Set(names);
}

/** Builds one plugin. Returns { out, text } or throws BuildError with every problem found. */
export function buildPlugin(plugin) {
  const templateFile = path.join(plugin, TEMPLATE);
  const label = path.relative(ROOT, templateFile).split(path.sep).join('/');
  const template = fs.readFileSync(templateFile, 'utf8').replaceAll('\r\n', '\n');
  const fromTemplate = templateNames(template, label);
  const problems = [];
  const warnings = [];

  // Lay the template out as a list of steps, each module with its scope.
  const steps = [];
  const modules = new Map();
  let group = null;
  template.split('\n').forEach((line, i) => {
    const m = DIRECTIVE.exec(line);
    if (!m) { steps.push({ text: line }); return; }
    const [, kind, rest] = m;
    const where = `${label}:${i + 1}`;
    if (kind === 'group') {
      if (group) throw new BuildError(`${where}: groups do not nest`);
      if (!/^[A-Za-z_$][\w$]*$/.test(rest.trim())) throw new BuildError(`${where}: //@group needs a function name`);
      group = { name: rest.trim(), modules: [] };
      steps.push({ group: group.name, open: true });
    } else if (kind === 'end-group') {
      if (!group) throw new BuildError(`${where}: //@end-group without //@group`);
      steps.push({ group: group.name, close: group });
      group = null;
    } else {
      const [spec, mode, ...extra] = rest.trim().split(/\s+/);
      if (!spec?.startsWith('./') || extra.length || (mode && mode !== 'isolate')) throw new BuildError(`${where}: use //@module ./path.js [isolate]`);
      const rel = path.posix.normalize(spec);
      if (modules.has(rel)) throw new BuildError(`${where}: ${rel} is listed twice`);
      const mod = readModule(plugin, rel);
      Object.assign(mod, { isolate: mode === 'isolate', group: group?.name ?? null, order: modules.size });
      modules.set(rel, mod);
      group?.modules.push(mod);
      steps.push({ module: mod });
    }
  });
  if (group) throw new BuildError(`${label}: //@group ${group.name} is never closed`);
  const list = [...modules.values()];
  // A group's function is declared by the build in the template's scope.
  for (const step of steps) if (step.open) fromTemplate.add(step.group);

  // Which scope each module's top-level names land in, and what each scope holds.
  const scopeOf = (mod) => (mod.isolate ? `isolate:${mod.rel}` : mod.group ? `group:${mod.group}` : 'factory');
  const outerOf = (mod) => (mod.group ? `group:${mod.group}` : 'factory');
  const scopes = new Map();
  const claim = (scope, name, who) => {
    if (!scopes.has(scope)) scopes.set(scope, new Map());
    const held = scopes.get(scope);
    if (held.has(name) && held.get(name) !== who) problems.push(`${who}: declares ${name}, which ${held.get(name)} already declares in the same scope`);
    else held.set(name, who);
  };
  for (const name of fromTemplate) claim('factory', name, label);
  for (const mod of list) {
    for (const name of mod.declared.keys()) claim(scopeOf(mod), name, mod.label);
    if (mod.isolate) for (const name of mod.exports.keys()) claim(outerOf(mod), name, mod.label);
  }
  for (const step of steps) {
    if (!step.close) continue;
    for (const mod of step.close.modules) for (const name of mod.exports.keys()) claim('factory', name, `${label} (group ${step.close.name})`);
  }

  // Imports name exports; every name taken from another module is imported.
  const owner = new Map();
  for (const mod of list) for (const name of mod.declared.keys()) if (!owner.has(name)) owner.set(name, mod); else owner.set(name, owner.get(name) === mod ? mod : null);
  for (const mod of list) {
    for (const [name, { from, line }] of mod.imports) {
      const source = modules.get(from);
      if (!source) { problems.push(`${mod.label}:${line}: imports ${name} from ${from}, which the template does not list`); continue; }
      if (!source.exports.has(name)) problems.push(`${mod.label}:${line}: imports ${name}, which ${source.label} does not export`);
      if ((mod.isolate || source.isolate) && source.order > mod.order) problems.push(`${mod.label}:${line}: imports ${name} from ${source.label}, which comes later; an isolated module runs as soon as it is reached`);
      if (mod.group && source.group !== mod.group) problems.push(`${mod.label}:${line}: imports ${name} from outside group ${mod.group}, which a Worker started from the group would not have`);
      if (source.exports.get(name)?.kind === 'let' && source.isolate) problems.push(`${source.label}: exports let ${name} from an isolated module; importers would only see its first value`);
    }
    const used = new Set();
    for (const { name, line, write } of freeReferences(mod.ast)) {
      if (mod.imports.has(name)) {
        used.add(name);
        if (write) problems.push(`${mod.label}:${line}: assigns to ${name}, which it imports; move the assignment into ${mod.imports.get(name).from}`);
        continue;
      }
      const from = owner.get(name);
      if (from && from !== mod) problems.push(`${mod.label}:${line}: uses ${name} from ${from.label} without importing it`);
      else if (mod.group && fromTemplate.has(name)) problems.push(`${mod.label}:${line}: uses ${name} from the template, which a Worker started from group ${mod.group} would not have`);
    }
    for (const [name, { line }] of mod.imports) if (!used.has(name)) warnings.push(`${mod.label}:${line}: imports ${name} but never uses it`);
    if (mod.fallback !== null && mod !== list.at(-1)) problems.push(`${mod.label}:${mod.fallback}: only the last module may export default`);
  }
  if (problems.length) throw new BuildError(problems.join('\n'));

  // Join.
  const out = [NOTICE.trimEnd()];
  for (const step of steps) {
    if (step.text !== undefined) out.push(step.text);
    else if (step.open) out.push(`function ${step.group}() {`);
    else if (step.close) {
      const names = step.close.modules.flatMap((m) => [...m.exports.keys()]).join(', ');
      out.push(`return { ${names} };`, '}', `const { ${names} } = ${step.close.name}();`);
    } else {
      const mod = step.module;
      out.push(`//#region src/${mod.rel}`);
      if (mod.isolate) {
        const names = [...mod.exports.keys()].join(', ');
        const id = `__m_${path.posix.basename(mod.rel, '.js').replace(/\W/g, '_')}`;
        out.push(`const ${id} = (() => {`, mod.body.trimEnd(), `return { ${names} };`, '})();', `const { ${names} } = ${id};`);
      } else out.push(mod.body.trimEnd());
      out.push('//#endregion');
    }
  }
  const text = out.join('\n').replace(/\n*$/, '\n');
  try {
    new vm.Script(text, { filename: path.join(plugin, 'client.js') });
  } catch (error) {
    throw new BuildError(`${label}: the joined client.js does not compile: ${error.message}`);
  }
  return { out: path.join(plugin, 'client.js'), text, warnings };
}

export function plugins(root = ROOT) {
  return fs.readdirSync(root, { withFileTypes: true })
    .filter((e) => e.isDirectory() && fs.existsSync(path.join(root, e.name, TEMPLATE)))
    .map((e) => path.join(root, e.name));
}

function runOnce(mode) {
  let failed = false;
  for (const plugin of plugins()) {
    const name = path.basename(plugin);
    try {
      const { out, text, warnings } = buildPlugin(plugin);
      for (const w of warnings) console.warn(`  ! ${w}`);
      const current = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : null;
      if (mode === 'check') {
        if (current !== text) { failed = true; console.error(`✗ ${name}/client.js is out of date; run node tools/build.mjs`); }
        else console.log(`✓ ${name}/client.js matches src/`);
      } else if (current !== text) {
        fs.writeFileSync(out, text);
        console.log(`✓ built ${name}/client.js (${text.split('\n').length} lines)`);
      } else console.log(`✓ ${name}/client.js unchanged`);
    } catch (error) {
      if (!(error instanceof BuildError)) throw error;
      failed = true;
      console.error(`✗ ${name}:\n  ${error.message.split('\n').join('\n  ')}`);
    }
  }
  return !failed;
}

if (process.argv[1] && path.resolve(process.argv[1]) === SELF) {
  const mode = process.argv.includes('--check') ? 'check' : process.argv.includes('--watch') ? 'watch' : 'build';
  const ok = runOnce(mode === 'check' ? 'check' : 'build');
  if (mode !== 'watch') process.exit(ok ? 0 : 1);
  console.log('watching src/ folders; Ctrl+C to stop');
  let timer = 0;
  for (const plugin of plugins()) {
    fs.watch(path.join(plugin, 'src'), { recursive: true }, () => {
      clearTimeout(timer);
      // Editors save in several steps; build once they are done.
      timer = setTimeout(() => runOnce('build'), 150);
    });
  }
}

export { BuildError, blockNames, freeReferences, parse, patternNames, varNames };
