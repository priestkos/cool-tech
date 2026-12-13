import { describe, expect, it } from 'vitest';
import h3Binding from '../workflows/templates/h3_stubelius.binding.json';
import ltxBinding from '../workflows/templates/ltx25_stubelius.binding.json';
import { BindingSchema, FieldTargetSchema } from '../src/pipeline/templateTypes';
import { parseBinding } from '../src/pipeline/templateVerifier';

const H3_SOURCE = 'h3_stubelius.binding.json';
const LTX_SOURCE = 'ltx25_stubelius.binding.json';

const NODE_ID_MESSAGE = 'node ids are numeric strings (subgraph ids use "a:b")';
const ONE_OF_MESSAGE = 'a target may use at most one of fixed / map / patch';
const TEMPLATE_ID_MESSAGE = 'Invalid string: must match pattern /^[a-z0-9_]+$/';

const H3_ASPECT_MAP = {
  '16:9': '16:9 (Widescreen)',
  '9:16': '9:16 (Portrait Widescreen)',
  '1:1': '1:1 (Square)',
  '4:3': '4:3 (Standard)',
  '2.39:1': '21:9 (Ultrawide)',
};

function cloneBinding(source: object): Record<string, unknown> {
  return structuredClone(source) as Record<string, unknown>;
}

function fieldsOf(raw: Record<string, unknown>): Record<string, unknown> {
  return raw.fields as Record<string, unknown>;
}

function expectBindingRejection(raw: unknown, sourceName: string, lines: string[]): void {
  const schema = BindingSchema.safeParse(raw);
  expect(schema.success).toBe(false);
  const parsed = parseBinding(raw, sourceName);
  expect(parsed.binding).toBeUndefined();
  expect(parsed.errors).toEqual(lines);
}

function expectH3Binding(raw: unknown) {
  const schema = BindingSchema.safeParse(raw);
  expect(schema.success).toBe(true);
  if (!schema.success) {
    throw new Error('expected BindingSchema to accept the binding');
  }
  const parsed = parseBinding(raw, H3_SOURCE);
  expect(parsed.errors).toEqual([]);
  expect(parsed.binding).toEqual(schema.data);
  return schema.data;
}

function fieldTargetLines(target: unknown): string[] {
  const result = FieldTargetSchema.safeParse(target);
  expect(result.success).toBe(false);
  if (result.success) {
    throw new Error('expected FieldTargetSchema to reject the target');
  }
  return result.error.issues.map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`);
}

describe('BindingSchema real templates', () => {
  it('parses both shipped bindings and locks the h3 aspect-ratio map', () => {
    const h3 = BindingSchema.safeParse(h3Binding);
    expect(h3.success).toBe(true);
    if (!h3.success) {
      throw new Error('expected h3_stubelius.binding.json to parse');
    }
    const h3Parsed = parseBinding(h3Binding, H3_SOURCE);
    expect(h3Parsed.errors).toEqual([]);
    expect(h3Parsed.binding).toEqual(h3.data);

    const aspect = h3.data.fields.aspectRatio;
    expect(aspect).toEqual({
      node: '4',
      input: 'aspect_ratio',
      map: H3_ASPECT_MAP,
    });
    if (!aspect || Array.isArray(aspect) || aspect.map === undefined) {
      throw new Error('expected a single aspectRatio target with a map');
    }
    expect(Object.keys(aspect.map)).toEqual(['16:9', '9:16', '1:1', '4:3', '2.39:1']);
    expect(aspect.map).toEqual(H3_ASPECT_MAP);
    expect(aspect.fixed).toBeUndefined();
    expect(aspect.patch).toBeUndefined();
    expect(h3.data.output).toEqual({ node: '12' });
    expect(h3.data.output.fallbackNodes).toBeUndefined();

    const ltx = BindingSchema.safeParse(ltxBinding);
    expect(ltx.success).toBe(true);
    if (!ltx.success) {
      throw new Error('expected ltx25_stubelius.binding.json to parse');
    }
    const ltxParsed = parseBinding(ltxBinding, LTX_SOURCE);
    expect(ltxParsed.errors).toEqual([]);
    expect(ltxParsed.binding).toEqual(ltx.data);
    expect(ltx.data.fields.timeline).toEqual({
      node: '7',
      input: 'timeline_data',
      patch: 'ltx.firstFrameSegment@1',
    });
    expect(ltx.data.fields.seedCount).toEqual({
      node: '3',
      input: 'seeds',
      fixed: 1,
    });
    expect(ltx.data.nodes['3']).toBe('StubeliusLTXSetup');
    expect(ltx.data.nodes['10']).toBe('VHS_VideoCombine');
    expect(ltx.data.frameRule).toBe('8n+1');
  });
});

describe('BindingSchema strict unknown keys', () => {
  it('rejects an unknown root key', () => {
    const raw = cloneBinding(h3Binding);
    raw.kind = 'human';
    expectBindingRejection(raw, H3_SOURCE, [
      'h3_stubelius.binding.json: (root): Unrecognized key: "kind"',
    ]);
  });

  it('rejects an unknown key on a field target', () => {
    const raw = cloneBinding(h3Binding);
    (fieldsOf(raw).prompt as Record<string, unknown>).extra = true;
    expectBindingRejection(raw, H3_SOURCE, [
      'h3_stubelius.binding.json: fields.prompt: Unrecognized key: "extra"',
    ]);
  });

  it('rejects an unknown key on a profile override', () => {
    const raw = cloneBinding(h3Binding);
    const profiles = raw.profiles as { draft: Array<Record<string, unknown>> };
    profiles.draft[0].extra = true;
    expectBindingRejection(raw, H3_SOURCE, [
      'h3_stubelius.binding.json: profiles.draft.0: Unrecognized key: "extra"',
    ]);
  });

  it('rejects an unknown key on output', () => {
    const raw = cloneBinding(h3Binding);
    (raw.output as Record<string, unknown>).extra = true;
    expectBindingRejection(raw, H3_SOURCE, [
      'h3_stubelius.binding.json: output: Unrecognized key: "extra"',
    ]);
  });

  it('strips unknown field names and keeps the known fields', () => {
    const clean = expectH3Binding(h3Binding);
    const raw = cloneBinding(h3Binding);
    const fields = fieldsOf(raw);
    fields.notAField = { node: '3', input: 'value' };
    fields.promt = { node: '3', input: 'value' };
    const parsed = expectH3Binding(raw);
    expect(parsed.fields).toEqual(clean.fields);
    expect(Object.prototype.hasOwnProperty.call(parsed.fields, 'notAField')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(parsed.fields, 'promt')).toBe(false);
    expect(parsed.fields.prompt).toEqual({ node: '3', input: 'value' });
    expect(parsed.fields.aspectRatio).toEqual(clean.fields.aspectRatio);
  });
});

describe('BindingSchema fields and frameRule', () => {
  it('accepts an empty fields object', () => {
    const raw = cloneBinding(h3Binding);
    raw.fields = {};
    const parsed = expectH3Binding(raw);
    expect(parsed.fields).toEqual({});
  });

  it('rejects a binding that omits fields', () => {
    const raw = cloneBinding(h3Binding);
    delete raw.fields;
    expectBindingRejection(raw, H3_SOURCE, [
      'h3_stubelius.binding.json: fields: Invalid input: expected object, received undefined',
    ]);
  });

  it('defaults an omitted frameRule to any', () => {
    const clean = expectH3Binding(h3Binding);
    const raw = cloneBinding(h3Binding);
    delete raw.frameRule;
    const parsed = expectH3Binding(raw);
    expect(parsed.frameRule).toBe('any');
    expect(parsed).toEqual(clean);
  });
});

describe('BindingSchema map keys and target modes', () => {
  it('accepts an empty map', () => {
    const raw = cloneBinding(h3Binding);
    (fieldsOf(raw).aspectRatio as Record<string, unknown>).map = {};
    const parsed = expectH3Binding(raw);
    expect(parsed.fields.aspectRatio).toEqual({
      node: '4',
      input: 'aspect_ratio',
      map: {},
    });
  });

  it('preserves null, zero, false, empty string, array, and nested map values', () => {
    const map = {
      null: null,
      zero: 0,
      false: false,
      empty: '',
      list: [],
      nested: { k: 1 },
    };
    const raw = cloneBinding(h3Binding);
    (fieldsOf(raw).aspectRatio as Record<string, unknown>).map = map;
    const parsed = expectH3Binding(raw);
    const aspect = parsed.fields.aspectRatio;
    expect(aspect).toEqual({
      node: '4',
      input: 'aspect_ratio',
      map,
    });
    if (!aspect || Array.isArray(aspect)) {
      throw new Error('expected a single aspectRatio target');
    }
    expect(aspect.fixed).toBeUndefined();
    expect(aspect.patch).toBeUndefined();
    expect(aspect.map).toEqual(map);
  });

  it('preserves an empty-string map key', () => {
    const raw = cloneBinding(h3Binding);
    (fieldsOf(raw).aspectRatio as Record<string, unknown>).map = { '': 'blank' };
    const parsed = expectH3Binding(raw);
    const aspect = parsed.fields.aspectRatio;
    expect(aspect).toEqual({
      node: '4',
      input: 'aspect_ratio',
      map: { '': 'blank' },
    });
    if (!aspect || Array.isArray(aspect) || aspect.map === undefined) {
      throw new Error('expected the empty-string map key to survive');
    }
    expect(Object.prototype.hasOwnProperty.call(aspect.map, '')).toBe(true);
    expect(aspect.map['']).toBe('blank');
    expect(Object.keys(aspect.map)).toEqual(['']);
  });

  it('preserves a numeric-looking map key as a string', () => {
    const raw = cloneBinding(h3Binding);
    (fieldsOf(raw).aspectRatio as Record<string, unknown>).map = { '1': 'one' };
    const parsed = expectH3Binding(raw);
    const aspect = parsed.fields.aspectRatio;
    expect(aspect).toEqual({
      node: '4',
      input: 'aspect_ratio',
      map: { '1': 'one' },
    });
    if (!aspect || Array.isArray(aspect) || aspect.map === undefined) {
      throw new Error('expected map key "1" to survive');
    }
    expect(Object.keys(aspect.map)).toEqual(['1']);
    expect(aspect.map['1']).toBe('one');
  });

  it('rejects a target that uses more than one of fixed, map, and patch', () => {
    const base = { node: '4', input: 'aspect_ratio' };
    const combos = [
      { fixed: 1, map: { a: 1 } },
      { map: { a: 1 }, patch: 'h3.firstFrameCharacter@1' },
      { fixed: 1, patch: 'h3.firstFrameCharacter@1' },
      { fixed: null, map: { a: 1 } },
    ];
    for (const extra of combos) {
      const target = { ...base, ...extra };
      expect(fieldTargetLines(target)).toEqual([`(root): ${ONE_OF_MESSAGE}`]);
      const raw = cloneBinding(h3Binding);
      fieldsOf(raw).aspectRatio = target;
      expectBindingRejection(raw, H3_SOURCE, [
        `h3_stubelius.binding.json: fields.aspectRatio: ${ONE_OF_MESSAGE}`,
      ]);
    }
  });

  it('treats fixed null as using fixed and allows map with allowAbsent', () => {
    const fixedNull = { node: '4', input: 'aspect_ratio', fixed: null };
    const fixedOnly = FieldTargetSchema.safeParse(fixedNull);
    expect(fixedOnly.success).toBe(true);
    if (!fixedOnly.success) {
      throw new Error('expected fixed: null to be a single mode');
    }
    expect(fixedOnly.data.fixed).toBeNull();
    expect(fixedOnly.data.map).toBeUndefined();
    expect(fixedOnly.data.patch).toBeUndefined();

    const raw = cloneBinding(h3Binding);
    fieldsOf(raw).aspectRatio = fixedNull;
    const parsed = expectH3Binding(raw);
    expect(parsed.fields.aspectRatio).toEqual(fixedNull);

    const mapped = {
      node: '4',
      input: 'aspect_ratio',
      allowAbsent: true,
      map: { a: 1 },
    };
    const mapOnly = FieldTargetSchema.safeParse(mapped);
    expect(mapOnly.success).toBe(true);
    if (!mapOnly.success) {
      throw new Error('expected map with allowAbsent to parse');
    }
    expect(mapOnly.data).toEqual(mapped);
    const mappedRaw = cloneBinding(h3Binding);
    fieldsOf(mappedRaw).aspectRatio = mapped;
    const mappedParsed = expectH3Binding(mappedRaw);
    expect(mappedParsed.fields.aspectRatio).toEqual(mapped);
  });
});

describe('BindingSchema ids, nodes, and prompt lists', () => {
  it('rejects an empty nodes class type', () => {
    const raw = cloneBinding(h3Binding);
    (raw.nodes as Record<string, unknown>)['3'] = '';
    expectBindingRejection(raw, H3_SOURCE, [
      'h3_stubelius.binding.json: nodes.3: Too small: expected string to have >=1 characters',
    ]);
  });

  it('accepts a subgraph node id and rejects malformed node ids', () => {
    const ok = { node: '12:4:1', input: 'value' };
    const parsedTarget = FieldTargetSchema.safeParse(ok);
    expect(parsedTarget.success).toBe(true);
    if (!parsedTarget.success) {
      throw new Error('expected subgraph node id to parse');
    }
    expect(parsedTarget.data).toEqual(ok);

    const raw = cloneBinding(h3Binding);
    (fieldsOf(raw).prompt as Record<string, unknown>).node = '12:4:1';
    const parsed = expectH3Binding(raw);
    expect(parsed.fields.prompt).toEqual(ok);

    for (const node of ['12:', 'a', '']) {
      expect(fieldTargetLines({ node, input: 'value' })).toEqual([`node: ${NODE_ID_MESSAGE}`]);
      const broken = cloneBinding(h3Binding);
      (fieldsOf(broken).prompt as Record<string, unknown>).node = node;
      expectBindingRejection(broken, H3_SOURCE, [
        `h3_stubelius.binding.json: fields.prompt.node: ${NODE_ID_MESSAGE}`,
      ]);
    }
  });

  it('rejects template ids outside ^[a-z0-9_]+$ and accepts ltx_25', () => {
    for (const templateId of ['LTX', 'ltx-25']) {
      const raw = cloneBinding(h3Binding);
      raw.templateId = templateId;
      expectBindingRejection(raw, H3_SOURCE, [
        `h3_stubelius.binding.json: templateId: ${TEMPLATE_ID_MESSAGE}`,
      ]);
    }

    const raw = cloneBinding(h3Binding);
    raw.templateId = 'ltx_25';
    const parsed = expectH3Binding(raw);
    expect(parsed.templateId).toBe('ltx_25');
  });

  it('rejects a string schema, an empty modes list, a non-api file, and an unknown engine', () => {
    const schema = cloneBinding(h3Binding);
    schema.schema = '1';
    expectBindingRejection(schema, H3_SOURCE, [
      'h3_stubelius.binding.json: schema: Invalid input: expected 1',
    ]);

    const modes = cloneBinding(h3Binding);
    modes.modes = [];
    expectBindingRejection(modes, H3_SOURCE, [
      'h3_stubelius.binding.json: modes: Too small: expected array to have >=1 items',
    ]);

    const api = cloneBinding(h3Binding);
    api.api = 'h3_stubelius.json';
    expectBindingRejection(api, H3_SOURCE, [
      'h3_stubelius.binding.json: api: Invalid string: must match pattern /\\.api\\.json$/',
    ]);

    const engine = cloneBinding(h3Binding);
    engine.engine = 'other';
    expectBindingRejection(engine, H3_SOURCE, [
      'h3_stubelius.binding.json: engine: Invalid option: expected one of "ltx-2.5"|"minimax-h3"',
    ]);
  });

  it('accepts two prompt targets and rejects an empty prompt list', () => {
    const target = { node: '3', input: 'value' };
    const raw = cloneBinding(h3Binding);
    fieldsOf(raw).prompt = [structuredClone(target), structuredClone(target)];
    const parsed = expectH3Binding(raw);
    expect(parsed.fields.prompt).toEqual([target, target]);

    const empty = cloneBinding(h3Binding);
    fieldsOf(empty).prompt = [];
    expectBindingRejection(empty, H3_SOURCE, [
      'h3_stubelius.binding.json: fields.prompt: Too small: expected array to have >=1 items',
    ]);
  });
});
