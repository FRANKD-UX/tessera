import type { DesignIR, Node, TokenDefinition } from '@tessera/ir';
import { observation, stringLiteral } from './style-values';

const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const alias = /^\{([^{}]+)\}$/;
const lengths = new Set(['borderRadius', 'dimension', 'fontSizes', 'letterSpacing', 'sizing', 'spacing', 'borderWidth']);
const supported = new Set([...lengths, 'color', 'fontWeight', 'fontWeights', 'number', 'opacity', 'rotation', 'shadow', 'textCase', 'textDecoration']);
type Report = (id: string, code: string, path: string, reason: string, resolution: string) => void;
type Resolved = { definition: TokenDefinition; literal: string; reference?: string };
type Context = { key: string; label: string; setIds: string[]; resolved: Map<string, Resolved> };
export type PropertyToken = (property: string, literal: string, ...types: string[]) => string;

export function tokenIdentifier(name: string) {
  return `--tessera-${[...name].map(character => /^[a-zA-Z0-9-]$/.test(character) ? character
    : character === '.' ? '_d' : `_u${character.codePointAt(0)!.toString(16)}_`).join('')}`;
}

function dropShadows(value: TokenDefinition['value']) {
  if (!Array.isArray(value) || !value.length) return undefined;
  const output = [];
  for (const item of value) {
    if (typeof item !== 'object' || !item || Array.isArray(item) || !['false', false].includes(item.inset as string | boolean)) return undefined;
    const x = literalValue('dimension', item.offsetX ?? item['offset-x'] ?? null);
    const y = literalValue('dimension', item.offsetY ?? item['offset-y'] ?? null);
    const spread = literalValue('dimension', item.spread ?? null);
    const blur = literalValue('borderRadius', item.blur ?? null);
    const color = literalValue('color', item.color ?? null);
    if (x === undefined || y === undefined || spread === undefined || blur === undefined || color === undefined) return undefined;
    const radius = Number.parseFloat(blur);
    const blurCss = radius > 0 ? 2 * (radius / Math.sqrt(3) + 0.5) : 0;
    output.push(`${x} ${y} ${blurCss}px ${spread} ${color}`);
  }
  return output.join(', ');
}

function literalValue(type: string, value: TokenDefinition['value']): string | undefined {
  if (type === 'shadow') return dropShadows(value);
  if (typeof value !== 'string' && typeof value !== 'number') return undefined;
  const text = String(value).trim();
  if (type === 'color') {
    if (/^#[a-f\d]{3,4}$/i.test(text)) return `#${[...text.slice(1).toLowerCase()].map(digit => digit.repeat(2)).join('')}`;
    return /^#[a-f\d]{6}(?:[a-f\d]{2})?$/i.test(text) ? text.toLowerCase() : undefined;
  }
  if (type === 'textCase') return /^(none|lowercase|uppercase|capitalize)$/.test(text) ? text : undefined;
  if (type === 'textDecoration') return text === 'strike-through' ? 'line-through' : /^(none|underline|line-through)$/.test(text) ? text : undefined;
  const amount = /^([+-]?(?:\d+(?:\.\d+)?|\.\d+))(px|%)?$/.exec(text);
  if (!amount) return undefined;
  const number = Number(amount[1]);
  const unit = amount[2];
  if (!Number.isFinite(number) || Math.abs(number) > 1_000_000) return undefined;
  if (lengths.has(type)) {
    const valid = type === 'fontSizes' ? number > 0 : number >= 0 || type === 'dimension' || type === 'letterSpacing';
    return valid && unit !== '%' ? `${number}px` : undefined;
  }
  if (type === 'opacity') {
    const alpha = unit === '%' ? number / 100 : number;
    return unit !== 'px' && alpha >= 0 && alpha <= 1 ? String(alpha) : undefined;
  }
  if (unit) return undefined;
  if (type === 'fontWeight' || type === 'fontWeights') return Number.isInteger(number) && number >= 1 && number <= 1000 ? String(number) : undefined;
  return type === 'rotation' ? `${number}deg` : String(number);
}

function resolveContext(context: Omit<Context, 'resolved'>, definitions: TokenDefinition[][], finding: (code: string, reason: string) => void) {
  const winners = new Map<string, TokenDefinition>();
  const ambiguous = new Set<string>();
  for (const set of definitions) {
    const names = new Set<string>();
    for (const definition of set) {
      if (names.has(definition.name)) {
        ambiguous.add(definition.name);
        finding('TOKEN_COLLISION', `Duplicate token name “${definition.name}” within one set.`);
      }
      names.add(definition.name);
      winners.set(definition.name, definition);
    }
  }
  const resolved = new Map<string, Resolved>();
  const failed = new Set<string>();
  const visiting = new Set<string>();
  function resolve(name: string): Resolved | undefined {
    if (resolved.has(name)) return resolved.get(name);
    if (failed.has(name) || ambiguous.has(name)) return undefined;
    const definition = winners.get(name);
    if (!definition || visiting.has(name) || visiting.size >= 128 || !supported.has(definition.type)) {
      const [code, reason] = !definition ? ['TOKEN_REFERENCE_MISSING', `Missing reference to “${name}”.`]
        : visiting.has(name) ? ['TOKEN_ALIAS_CYCLE', `Circular alias revisits “${name}”.`]
        : visiting.size >= 128 ? ['TOKEN_ALIAS_LIMIT', `Alias depth exceeds the limit at “${name}”.`]
        : ['TOKEN_TYPE_UNSUPPORTED', `Token “${name}” has unsupported type “${definition.type}”.`];
      finding(code, reason);
      failed.add(name);
      return undefined;
    }
    const reference = typeof definition.value === 'string' ? alias.exec(definition.value.trim())?.[1] : undefined;
    visiting.add(name);
    const target = reference ? resolve(reference) : undefined;
    visiting.delete(name);
    const compatible = target && (target.definition.type === definition.type || lengths.has(target.definition.type) && lengths.has(definition.type));
    const literal = reference ? compatible ? target.literal : undefined : literalValue(definition.type, definition.value);
    if (literal === undefined) {
      if (!reference || target) finding('TOKEN_INVALID_VALUE', `Token “${name}” has an invalid or incompatible value for “${definition.type}”.`);
      failed.add(name);
      return undefined;
    }
    const result = { definition, reference, literal };
    resolved.set(name, result);
    return result;
  }
  for (const name of [...winners.keys()].sort(compare)) resolve(name);
  return { ...context, resolved };
}

export function compileTokens(ir: Pick<DesignIR, 'boards' | 'nodes' | 'tokens'>, report: Report) {
  const catalog = observation(ir.tokens.catalog);
  const captured = catalog && !Array.isArray(catalog) && catalog.sets.length > 0 ? catalog : undefined;
  const contexts: Context[] = [];
  const bindingEvidence: { sourceId: string; property: string; name: string; css: string }[] = [];
  const boardId = ir.boards[0]!.id;
  let issueIndex = 0;
  if (captured) {
    const active = captured.themes.filter(theme => theme.active);
    const activeSets = captured.sets.filter(set => set.active).map(set => set.id);
    const add = (key: string, label: string, setIds: string[]) => {
      const sets = captured.sets.filter(set => setIds.includes(set.id));
      const issues = new Set<string>();
      contexts.push(resolveContext({ key, label, setIds: sets.map(set => set.id) }, sets.map(set => set.tokens), (code, reason) => {
        if (issues.has(reason) || issueIndex >= 1024) return;
        issues.add(reason);
        report(boardId, code, `tokens.context.${key}.${issueIndex++}`, `${label}: ${reason}`.slice(0, 512), 'Review the token definitions and enabled sets in Penpot.');
      }));
    };
    const activeThemeSet = new Set(active.flatMap(theme => theme.setIds));
    const provenThemeSnapshot = active.length > 0 && activeThemeSet.size === activeSets.length && activeSets.every(id => activeThemeSet.has(id));
    const activeLabel = provenThemeSnapshot ? active.map(theme => theme.name).join(' + ') : 'Captured active sets';
    add('captured', activeLabel, activeSets);
    const duplicate = new Set<string>();
    for (const theme of captured.themes) {
      const name = JSON.stringify([theme.group, theme.name]);
      if (duplicate.has(name)) report(boardId, 'TOKEN_COLLISION', `tokens.theme.${theme.id}`, 'Theme name collides within its group.', 'Give the themes distinct names.');
      duplicate.add(name);
      if (theme.active && provenThemeSnapshot) continue;
      const peers = active.filter(other => other.group !== theme.group);
      const label = [theme, ...peers].map(item => item.group ? `${item.group}: ${item.name}` : item.name).join(' + ');
      add(`theme-${theme.id}`, label, [...theme.setIds, ...peers.flatMap(other => other.setIds)]);
    }
    if (captured.themes.length && active.length && !provenThemeSnapshot) report(boardId, 'TOKEN_THEME_METADATA', 'tokens.themes',
      'The active sets differ from the visible active themes; the captured configuration was retained separately.', 'Review the authored theme configuration.');
    const represented = new Set(contexts.flatMap(context => context.setIds));
    for (const set of captured.sets) {
      if (represented.has(set.id)) continue;
      for (const { id, name, type } of set.tokens) {
        if (supported.has(type)) continue;
        report(boardId, 'TOKEN_TYPE_UNSUPPORTED', `tokens.inactive.${set.id}.${id}`,
          `Inactive token “${name}” has unsupported type “${type}”.`.slice(0, 512), 'The authored definition is retained in the token manifest.');
      }
    }
  }
  function properties(node: Node) {
    const bindings = new Map((observation(node.tokenBindings) ?? []).map(binding => [binding.property, binding.name]));
    const handled = new Set<string>();
    const get: PropertyToken = (property, fallback, ...types) => {
      const name = bindings.get(property);
      if (!name) return fallback;
      handled.add(property);
      const token = contexts[0]?.resolved.get(name);
      if (!token || !types.includes(token.definition.type) || contexts.some(context => {
        const candidate = context.resolved.get(name);
        return !candidate || !types.includes(candidate.definition.type) ||
          (candidate.definition.type === 'color' && !/^#[0-9a-f]{6}(?:ff)?$/.test(candidate.literal));
      })) {
        report(node.id, 'TOKEN_BINDING_UNRESOLVED', `tokens.bindings.${property}`, 'The authored binding cannot resolve to a compatible value in every exported theme.', 'Check the token type and active sets. The captured literal remains in the export.');
        return fallback;
      }
      const css = tokenIdentifier(name);
      bindingEvidence.push({ sourceId: node.id, property, name, css });
      if (property === 'strokeWidth') {
        for (const side of ['Top', 'Right', 'Bottom', 'Left']) {
          const key = `${property}${side}`;
          if (bindings.get(key) !== name) continue;
          handled.add(key);
          bindingEvidence.push({ sourceId: node.id, property: key, name, css });
        }
      }
      return `var(${css})`;
    };
    return { get, finish() {
      for (const property of bindings.keys()) {
        if (!handled.has(property)) report(node.id, 'TOKEN_BINDING_UNSUPPORTED', `tokens.bindings.${property}`, 'This authored property binding is recorded but does not have a qualified CSS mapping.', 'Review the captured literal and binding in the export.');
      }
    } };
  }
  function files(): Record<string, string> {
    if (!captured) return {};
    const declaration = (item: Resolved) => item.reference ? `var(${tokenIdentifier(item.reference)})` : item.literal;
    const shared = [...contexts[0]!.resolved].filter(([name, item]) => contexts.every(context => {
      const alternate = context.resolved.get(name);
      return alternate && declaration(alternate) === declaration(item);
    })).map(([name]) => name).sort(compare);
    const sharedNames = new Set(shared);
    const css = (entries: [string, Resolved][]) => entries.map(([name, item]) => `  ${tokenIdentifier(name)}: ${declaration(item)};`).join('\n');
    return {
      'src/design-system/tokens.css': `[data-tessera-theme] {\n${css(shared.map(name => [name, contexts[0]!.resolved.get(name)!]))}\n}\n`,
      'src/design-system/themes.css': `${contexts.map(context => `[data-tessera-theme="${context.key}"] {\n${css([...context.resolved].filter(([name]) => !sharedNames.has(name)).sort(([a], [b]) => compare(a, b)))}\n}`).join('\n\n')}\n`,
      'src/design-system/tokens.json': `${JSON.stringify({ catalog: captured, contexts: contexts.map(context => ({ ...context,
        resolved: Object.fromEntries([...context.resolved].sort(([a], [b]) => compare(a, b)).map(([name, item]) => [name, {
          id: item.definition.id, type: item.definition.type, reference: item.reference, css: tokenIdentifier(name), value: item.literal,
        }])) })), authoredBindings: ir.nodes.flatMap(node => (observation(node.tokenBindings) ?? []).map(binding => ({ sourceId: node.id, ...binding }))),
      bindings: bindingEvidence }, null, 2)}\n`,
      'src/design-system/README.md': '# Exported design system\n\n`tokens.css` defines shared custom properties. `themes.css` defines the authored set configurations. Aliases use `var()` so a change to a semantic variable or its referenced value propagates to bound layers. `tokens.json` records Penpot set order, definitions, configurations, resolved values, and authored source bindings.\n\nTheme selection starts with the captured active sets. Each alternate selects that authored preset alongside captured active presets from its other groups. Properties outside qualified mappings retain captured values and have findings.\n',
    };
  }
  function app(stem: string, storageKey?: string, inkFilters = false) {
    const page = `import BoardPage from './pages/${stem}';${inkFilters ? "\nimport { InkFilters } from './components/InkFilters';" : ''}`;
    const content = inkFilters ? '<><InkFilters /><BoardPage /></>' : '<BoardPage />';
    if (!captured) return `${page}\n\nexport default function App() {\n  return ${content};\n}\n`;
    const imports = `${page}\nimport './design-system/tokens.css';\nimport './design-system/themes.css';`;
    if (contexts.length < 2) return `${imports}\n\nexport default function App() {\n  return <div data-tessera-theme="captured">${content}</div>;\n}\n`;
    const choices = contexts.map(({key, label}) => `{ id: ${stringLiteral(key)}, label: ${stringLiteral(label)} }`).join(',\n  ');
    const storage = storageKey ? `\nconst storageKey = ${stringLiteral(storageKey)};\nfunction initialTheme() {\n  try {\n    const saved = localStorage.getItem(storageKey);\n    if (saved && themes.some(option => option.id === saved)) return saved;\n  } catch { /* Storage is optional. */ }\n  return themes[0]!.id;\n}\n` : '';
    const setting = storageKey ? 'updateTheme(event.target.value)' : 'setTheme(event.target.value)';
    const update = storageKey ? '\n  function updateTheme(value: string) {\n    setTheme(value);\n    try { localStorage.setItem(storageKey, value); } catch { /* Keep in-memory selection. */ }\n  }' : '';
    return `import { useState } from 'react';\n${imports}\n\nconst themes = [\n  ${choices},\n];\n${storage}\nexport default function App() {\n  const [theme, setTheme] = useState(${storageKey ? 'initialTheme' : 'themes[0]!.id'});${update}\n  return (\n    <div data-tessera-theme={theme}>\n${inkFilters ? '      <InkFilters />\n' : ''}      <BoardPage />\n      <label style={{ display: 'inline-flex', gap: '0.5rem', padding: '1rem', fontFamily: 'system-ui' }}>\n        Preview theme\n        <select value={theme} onChange={event => ${setting}}>\n          {themes.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}\n        </select>\n      </label>\n    </div>\n  );\n}\n`;
  }
  function appearance(node: Node, property: string, fallback: string, context: Context) {
    const binding = bindingEvidence.find(item => item.sourceId === node.id && item.property === property);
    return binding ? context.resolved.get(binding.name)?.literal ?? fallback : fallback;
  }
  return { properties, files, app, appearance, contexts, available: Boolean(captured), themeCount: contexts.length };
}
