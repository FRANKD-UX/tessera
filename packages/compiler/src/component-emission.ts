import { variantKey } from '@tessera/ir';
import type { ComponentRecord, DesignIR, Node } from '@tessera/ir';
import { observation, stringLiteral } from './style-values';
import type { LinkAction } from './navigation';
import type { OverlayControl } from './overlay-actions';

export type Layer = {
  node: Node; selector: string; tag: string; declarations: string[]; rules: string[]; functionName: string;
  image?: string; text?: string; baseline: boolean; complex: boolean;
  rich?: boolean; placement?: string[]; orderedChildren?: string[];
  navigation?: LinkAction | OverlayControl;
  inset?: { selector: string; declarations: string[] };
};
type Slot = { layer: Layer; nested: boolean; children: Slot[]; key: string };
type Instance = { root: Layer; tree: Slot; slots: Slot[]; definition: ComponentRecord };
type PropType = 'string' | 'string | null' | 'ReactNode' | 'NavigationAction';
type Finding = (id: string, code: string, path: string, reason: string, resolution: string) => void;
const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const quotes = (value: string) => stringLiteral(value);

function identifier(name: string, upper = false) {
  const words = name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').match(/[a-zA-Z0-9]+/g) ?? ['component'];
  const joined = words.map((word, i) => i === 0 && !upper ? word[0]!.toLowerCase() + word.slice(1) : word[0]!.toUpperCase() + word.slice(1)).join('');
  if (upper && /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(joined)) return `Component${joined}`;
  return /^[a-zA-Z]/.test(joined) && !['constructor', 'prototype', 'default', 'new', 'class', 'return', 'function', 'var', 'let', 'const', 'import', 'export', 'null', 'true', 'false'].includes(joined)
    ? joined : `${upper ? 'Component' : 'part'}${joined}`;
}

function unique(base: string, seen: Set<string>) {
  let name = base;
  for (let suffix = 2; seen.has(name.toLowerCase()); suffix++) name = `${base}${suffix}`;
  seen.add(name.toLowerCase());
  return name;
}

const familyOf = (definition: ComponentRecord) => definition.variant ? variantKey(definition.libraryId, definition.variant.setId) : definition.id;
const properties = (declarations: string[]) => new Map(declarations.map(declaration => {
  const split = declaration.indexOf(': ');
  return [declaration.slice(0, split), declaration.slice(split + 2)] as const;
}));
const precise = (value: string | undefined) => value?.replace(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?px/gi, amount => `${Math.round(Number.parseFloat(amount) * 1000) / 1000}px`);
const imageUrl = (file: string, fromComponent: boolean) => `new URL(${quotes(`${fromComponent ? '../' : ''}../assets/${file}`)}, import.meta.url).href`;

function recursiveFamilies(families: Map<string, Instance[]>, definitions: Map<string, ComponentRecord>) {
  const dependencies = new Map([...families].map(([key, instances]) => [key, instances.flatMap(instance => instance.slots.flatMap(slot => {
    const id = observation(slot.layer.node.component);
    return slot.nested && slot.layer.node.componentPart?.head && id && definitions.has(id) ? [familyOf(definitions.get(id)!)] : [];
  }))]));
  const active: string[] = [];
  const done = new Set<string>();
  const rejected = new Set<string>();
  function visit(key: string) {
    const cycle = active.indexOf(key);
    if (cycle !== -1) { for (const id of active.slice(cycle)) rejected.add(id); return; }
    if (done.has(key)) return;
    active.push(key);
    for (const child of dependencies.get(key) ?? []) visit(child);
    active.pop();
    done.add(key);
  }
  for (const key of families.keys()) visit(key);
  return rejected;
}

export function emitComponents(ir: DesignIR, layers: Map<string, Layer>, boardCss: string, report: Finding) {
  const definitions = new Map(ir.components.map(record => [record.id, record]));
  const families = new Map<string, Instance[]>();
  const files: Record<string, string> = {};
  const replaced = new Map<string, string>();
  const discarded = new Set<string>();
  const sourceMap: Record<string, string> = {};
  const imports: string[] = [];
  const evidence: { sourceId: string; definitionId: string; family: string; file: string; props: string[] }[] = [];

  function fallback(id: string, code: string, reason: string) {
    report(id, code, 'component', reason, 'The resolved instance was emitted as editable layers. Review the component definition in Penpot.');
  }
  for (const root of layers.values()) {
    if (!root.node.componentPart?.head) continue;
    if (!root.node.parent) { fallback(root.node.id, 'COMPONENT_ROOT_BOARD', 'A component selected as the export viewport uses the normal board renderer.'); continue; }
    const definition = definitions.get(observation(root.node.component) ?? '');
    if (!definition) continue;
    const slots: Slot[] = [];
    function inspect(layer: Layer, main = false): Slot {
      const node = layer.node;
      const nested = !main && Boolean(node.componentPart?.head || layer.rich);
      const nestedDef = node.componentPart?.head ? definitions.get(observation(node.component) ?? '') : undefined;
      const key = nestedDef ? `nested:${familyOf(nestedDef)}` : node.componentPart?.referenceId ?? '';
      const slot: Slot = { layer, nested, key, children: [] };
      slots.push(slot);
      if (!nested) slot.children = (layer.orderedChildren ?? node.children).map(id => inspect(layers.get(id)!));
      return slot;
    }
    const tree = inspect(root, true);
    if (slots.some(slot => !slot.nested && slot.layer.complex)) {
      fallback(root.node.id, 'COMPONENT_STRUCTURE_UNVERIFIED', 'One or more layers contain complex markup outside the reusable subset.');
      continue;
    }
    const family = familyOf(definition);
    const instances = families.get(family) ?? [];
    instances.push({ root, tree, slots, definition });
    families.set(family, instances);
  }

  const cycles = recursiveFamilies(families, definitions);
  const usedNames = new Set<string>(['layers', 'textflow']);
  for (const [family, instances] of [...families].sort(([a], [b]) => compare(a, b))) {
    const shared = new Map<string, Instance[]>();
    for (const instance of instances) {
      const list = shared.get(instance.definition.id) ?? [];
      list.push(instance);
      shared.set(instance.definition.id, list);
    }
    if (cycles.has(family)) {
      for (const item of instances) fallback(item.root.node.id, 'COMPONENT_RECURSION', 'This component family has a recursive nesting relationship.');
      continue;
    }

    const first = instances[0]!.definition;
    const variantKeys = [...shared.values()].map(([item]) => JSON.stringify(item!.definition.variant?.axes.map(axis => [axis.name, axis.value])));
    if (first.variant && (new Set(variantKeys).size !== variantKeys.length || instances.some(item =>
      JSON.stringify(item.definition.variant?.axes.map(axis => axis.name)) !== JSON.stringify(first.variant?.axes.map(axis => axis.name))))) {
      for (const item of instances) fallback(item.root.node.id, 'COMPONENT_VARIANT_TUPLE', 'Variant axis order or authored combinations are ambiguous.');
      continue;
    }
    const name = unique(identifier(first.variant?.name ?? first.name, true), usedNames);
    const path = `src/components/${name}/${name}.tsx`;
    const base = `src/components/${name}/${name}.module.css`;
    const rules: string[] = [];
    const definitionsSource: string[] = [];
    const choices: { name: string; axes: NonNullable<ComponentRecord['variant']>['axes'] }[] = [];
    const allProps = new Map<string, PropType>();
    const names = new Set(['sourceids', 'variant']);
    const classes = new Set<string>();
    const functionNames = new Set<string>([name.toLowerCase()]);
    const coverageRules = (layer: Layer) => layer.rules.filter(rule => rule.startsWith(':global(')).map(rule => rule.replace(`.${layer.selector}`, '.layer'));
    const signature = (slot: Slot): string => JSON.stringify([slot.key, slot.layer.tag, slot.nested || slot.layer.baseline,
      slot.layer.inset?.declarations.map(precise), coverageRules(slot.layer), slot.children.map(signature)]);
    function projection(slot: Slot, root = false): unknown {
      const { layer } = slot;
      if (slot.nested) return ['component', slot.key];
      const declarations = layer.declarations.filter(value => !root || !/^(left|top): /.test(value)).map(precise);
      return [layer.tag, layer.text, layer.image, layer.baseline, declarations, root ? undefined : layer.navigation,
        layer.inset?.declarations.map(precise), coverageRules(layer), slot.children.map(child => projection(child))];
    }

    for (const copies of shared.values()) {
      const canonical = copies[0]!;
      const lacksCounterparts = copies.length > 1 && copies.some(item => {
        const owned = item.slots.filter(slot => !slot.nested);
        return item.slots.some(slot => !slot.key) || new Set(owned.map(slot => slot.key)).size !== owned.length;
      });
      // The public definition identity is already established at the head. When Penpot omits
      // child references, share only the identical resolved body; never derive overrides through it.
      const canonicalProjection = lacksCounterparts ? JSON.stringify(projection(canonical.tree, true)) : undefined;
      const disagreeingRefs = lacksCounterparts && canonical.slots.some((_, index) =>
        new Set(copies.map(item => item.slots[index]?.key).filter(Boolean)).size > 1);
      if (lacksCounterparts && (disagreeingRefs || copies.some(item => JSON.stringify(projection(item.tree, true)) !== canonicalProjection))) {
        for (const item of copies) fallback(item.root.node.id, 'COMPONENT_COUNTERPART_UNVERIFIED', 'Repeated copies have missing or ambiguous public layer correspondence.');
        continue;
      }
      const matching = lacksCounterparts ? copies : copies.filter(item => {
        if (signature(canonical.tree) === signature(item.tree)) return true;
        fallback(item.root.node.id, 'COMPONENT_STRUCTURE_DIFFERENT', 'The ordered public counterpart tree differs from the reusable definition projection.');
        return false;
      });
      const variant = canonical.definition.variant;
      const functionName = variant ? unique(identifier(`${name} ${variant.axes.map(axis => axis.value || 'Empty').join(' ')}`, true), functionNames) : name;
      if (variant) choices.push({ name: functionName, axes: variant.axes });
      const inputs = matching.map(() => [] as string[]);
      const props = new Map<string, PropType>();
      function property(base: string, type: PropType, values: (string | undefined)[], fallbackValue?: string) {
        const field = unique(identifier(base), names);
        props.set(field, type);
        values.forEach((value, index) => { if (value !== undefined && value !== fallbackValue) inputs[index]!.push(`${field}={${value}}`); });
        return field;
      }

      function block(slot: Slot, depth: number): string {
        const index = canonical.slots.indexOf(slot);
        const source = slot.layer;
        const aligned = matching.map(item => item.slots[index]!);
        const label = observation(source.node.name) ?? source.node.type;
        if (slot.nested) {
          const prop = property(label, 'ReactNode', aligned.map(item => `<${item.layer.functionName} />`));
          return `${'  '.repeat(depth)}{${prop}}`;
        }

        const root = depth === 3;
        const nameHint = root ? functionName : label;
        const className = unique(identifier(nameHint), classes);
        const values = aligned.map(item => properties(item.layer.declarations));
        const declarations: string[] = [];
        const styles: string[] = [];
        for (const key of new Set(values.flatMap(value => [...value.keys()]))) {
          const options = values.map(value => precise(value.get(key)));
          const anchor = root && (key === 'left' || key === 'top');
          const placed = root && aligned.some(item => item.layer.placement?.some(value => value.startsWith(`${key}: `)));
          const common = anchor ? '0px' : placed ? undefined : options[0];
          if (!anchor && !placed && options.every(value => value === common)) {
            if (common !== undefined) declarations.push(`${key}: ${common}`);
            continue;
          }
          const field = property(`${nameHint} ${key}`, 'string', options.map(value => quotes(value ?? 'revert')), quotes(common ?? 'revert'));
          const cssVar = `--override-${field}`;
          styles.push(`${quotes(cssVar)}: ${field}`);
          // A missing override uses this layer's fallback, never an inherited override from a nested instance.
          declarations.push(`${cssVar}: initial`);
          declarations.push(`${key}: var(${cssVar}, ${common ?? 'revert'})`);
        }
        rules.push(`.${className} {\n${declarations.map(value => `  ${value};`).join('\n')}\n}`);
        const coverage = /^:global\(\[data-tessera-theme="([a-zA-Z0-9_-]+)"\]\) \.[\w]+ \{ --tessera-glyph-coverage: 0 0 currentColor; \}$/;
        for (const original of source.rules) {
          const theme = coverage.exec(original)?.[1];
          if (theme) rules.push(`:global([data-tessera-theme="${theme}"]) .${className} { --tessera-glyph-coverage: 0 0 currentColor; }`);
        }
        const inset = source.inset && unique(identifier(`${nameHint} inset`), classes);
        if (inset) rules.push(`.${inset} {\n${source.inset!.declarations.map(value => `  ${value};`).join('\n')}\n}`);

        const captions = aligned.map(item => item.layer.text);
        let text = captions[0] === undefined ? '' : `{${quotes(captions[0])}}`;
        if (captions.some(value => value !== captions[0])) {
          const field = property(label, 'string', captions.map(value => quotes(value ?? '')), quotes(captions[0] ?? ''));
          text = `{${field} ?? ${quotes(captions[0] ?? '')}}`;
        }
        if (text && source.baseline) text = `<span className={boardStyles.baselineText}>${text}</span>`;
        const images = aligned.map(item => item.layer.image);
        let image = images[0] ? `<img alt="" className={boardStyles.imageFill} src={${imageUrl(images[0], true)}} />` : '';
        if (images.some(value => value !== images[0])) {
          const field = property(label, 'string | null', images.map(value => value ? imageUrl(value, false) : 'null'));
          // Preserve deliberate image withholding in a partial export; never substitute another instance's image.
          image = `{${field} && <img alt="" className={boardStyles.imageFill} src={${field}} />}`;
        }
        const ownStyle = styles.length ? ` style={{ ${styles.join(', ')} } as CSSProperties}` : '';
        const action = aligned.some(item => item.layer.navigation) ? property(`${label} navigation`, 'NavigationAction',
          aligned.map(item => item.layer.navigation ? JSON.stringify(item.layer.navigation) : undefined)) : undefined;
        const tag = action ? 'NavigationTarget' : source.tag;
        const linkage = action ? ` as=${quotes(source.tag)} action={${action}}` : '';
        const indent = '  '.repeat(depth);
        const content = [image, inset ? `<div aria-hidden="true" className={styles.${inset}} />` : '', text]
          .filter(Boolean).map(fragment => `${indent}  ${fragment}`);
        return [`${indent}<${tag}${linkage} className={styles.${className}} data-source-id={sourceIds[${index}]}${ownStyle}>`,
          ...content, ...slot.children.map(child => block(child, depth + 1)), `${indent}</${tag}>`].join('\n');
      }
      const markup = block(canonical.tree, 3);
      for (const entry of props) allProps.set(...entry);
      const fields = [...props.keys()];
      definitionsSource.push(`${variant ? 'function' : 'export function'} ${functionName}({ sourceIds${fields.length ? `, ${fields.join(', ')}` : ''} }: ${name}Props) {\n  return (\n${markup}\n  );\n}`);
      for (const [index, occurrence] of matching.entries()) {
        const owned = occurrence.slots.map(slot => slot.nested ? '' : slot.layer.node.id);
        for (const slot of occurrence.slots) {
          if (slot.nested) continue;
          sourceMap[slot.layer.node.id] = path;
          if (slot.layer !== occurrence.root) discarded.add(slot.layer.node.id);
        }
        const attributes = variant ? [`variant={{ ${variant.axes.map(axis => `[${quotes(axis.name)}]: ${quotes(axis.value)}`).join(', ')} }}`] : [];
        attributes.push(`sourceIds={${JSON.stringify(owned)}}`, ...inputs[index]!);
        replaced.set(occurrence.root.node.id, `export function ${occurrence.root.functionName}() {\n  return <${name} ${attributes.join(' ')} />;\n}`);
        evidence.push({ sourceId: occurrence.root.node.id, definitionId: occurrence.definition.id, family, file: path, props: fields });
      }
    }

    if (!definitionsSource.length) continue;
    const variantUnion = choices.map(choice => `{ ${choice.axes.map(axis => `${quotes(axis.name)}: ${quotes(axis.value)}`).join('; ')} }`).join(' | ');
    const props = ['  sourceIds: readonly string[];', ...(choices.length ? [`  variant: ${variantUnion};`] : []),
      ...[...allProps].map(([field, type]) => `  ${field}?: ${type};`)];
    const dispatcher = choices.length ? `\n\nexport function ${name}(props: ${name}Props) {\n${choices.map(choice =>
      `  if (${choice.axes.map(axis => `props.variant[${quotes(axis.name)}] === ${quotes(axis.value)}`).join(' && ')}) return <${choice.name} {...props} />;`).join('\n')}\n  return null;\n}` : '';
    const body = definitionsSource.join('\n\n');
    const typeImports = [body.includes(' as CSSProperties') ? 'CSSProperties' : '', [...allProps.values()].includes('ReactNode') ? 'ReactNode' : ''].filter(Boolean);
    const navigationImport = [...allProps.values()].includes('NavigationAction') ? "import { NavigationTarget } from '../../navigation';\nimport type { NavigationAction } from '../../navigation';\n" : '';
    files[path] = `${typeImports.length ? `import type { ${typeImports.join(', ')} } from 'react';\n` : ''}${navigationImport}import styles from './${name}.module.css';\n${body.includes('boardStyles.') ? `import boardStyles from '../../${boardCss.slice(4)}';\n` : ''}\nexport type ${name}Props = {\n${props.join('\n')}\n};\n\n${body}${dispatcher}\n`;
    files[base] = `${rules.join('\n\n')}\n`;
    imports.push(`import { ${name} } from './${name}/${name}';`);
  }
  if (ir.components.length) files['src/components/component-manifest.json'] = `${JSON.stringify({ definitions: ir.components,
    layers: ir.nodes.filter(node => node.componentPart).map(node => ({ sourceId: node.id, name: observation(node.name), component: observation(node.component),
      file: sourceMap[node.id], ...node.componentPart })), instances: evidence }, null, 2)}\n`;
  return { files, replaced, discarded, sourceMap, imports, evidence };
}
