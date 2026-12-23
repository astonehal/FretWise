import { Ajv } from 'ajv';
import { describe, expect, it } from 'vitest';
import {
  CHORD_PATTERN,
  MODES,
  parseSidecarText,
  TEMPO_MAX,
  TEMPO_MIN,
  TONICS,
} from '../lib/sidecar';
import { SIDECAR_FIXTURES, type SidecarFixture } from '../lib/sidecar.fixtures';
import docText from '../../docs/sidecar-format.md?raw';
import schemaText from './sidecar.schema.json?raw';

interface SchemaNode {
  type?: string;
  description?: string;
  examples?: unknown[];
  additionalProperties?: boolean;
  properties?: Record<string, SchemaNode>;
  items?: SchemaNode;
}

const schema = JSON.parse(schemaText) as SchemaNode & { $schema?: string };
const validate = new Ajv({ strict: true }).compile(schema);

/** Every node in the schema, with the path of the field it describes. */
function nodes(node: SchemaNode, path: string): [string, SchemaNode][] {
  const children = Object.entries(node.properties ?? {}).flatMap(([name, child]) =>
    nodes(child, path ? `${path}.${name}` : name),
  );
  const items = node.items ? nodes(node.items, `${path}[]`) : [];
  return [[path, node], ...children, ...items];
}

function isJson(fixture: SidecarFixture): boolean {
  try {
    JSON.parse(fixture.text);
    return true;
  } catch {
    return false;
  }
}

describe('sidecar JSON Schema', () => {
  it('issue 3 AC1: is a draft-07 schema listing every field', () => {
    expect(schema.$schema).toBe('http://json-schema.org/draft-07/schema#');
    expect(nodes(schema, '').map(([path]) => path)).toStrictEqual([
      '',
      '$schema',
      'version',
      'title',
      'key',
      'key.tonic',
      'key.mode',
      'tempo',
      'chords',
      'chords[]',
      'chords[].time',
      'chords[].chord',
    ]);
  });

  it('issue 3 AC1: gives every field a type, a description and an example', () => {
    const incomplete = nodes(schema, '')
      .filter(([, node]) => !node.type || !node.description || !node.examples?.length)
      .map(([path]) => path);

    expect(incomplete).toStrictEqual([]);
  });

  it('issue 3 AC1: marks key and tempo as required and chords as optional', () => {
    expect(schema).toHaveProperty('required', ['key', 'tempo']);
    expect(schema).toHaveProperty(['properties', 'key', 'required'], ['tonic', 'mode']);
    expect(schema).toHaveProperty(['properties', 'chords', 'items', 'required'], ['time', 'chord']);
  });

  it('issue 3 AC14: states the same limits and lists as the validator', () => {
    const top = ['properties'];
    const key = [...top, 'key', 'properties'];
    const chord = [...top, 'chords', 'items', 'properties'];

    expect(schema).toHaveProperty([...key, 'tonic', 'enum'], [...TONICS]);
    expect(schema).toHaveProperty([...key, 'mode', 'enum'], [...MODES]);
    expect(schema).toHaveProperty([...top, 'tempo', 'minimum'], TEMPO_MIN);
    expect(schema).toHaveProperty([...top, 'tempo', 'maximum'], TEMPO_MAX);
    expect(schema).toHaveProperty([...top, 'title', 'pattern'], '\\S');
    expect(schema).toHaveProperty([...chord, 'time', 'minimum'], 0);
    expect(schema).toHaveProperty([...chord, 'chord', 'pattern'], CHORD_PATTERN);
  });

  it('issue 3 AC14: allows no undefined field in any object', () => {
    const objects = nodes(schema, '').filter(([, node]) => node.properties);

    expect(objects.map(([path]) => path)).toStrictEqual(['', 'key', 'chords[]']);
    for (const [, node] of objects) expect(node.additionalProperties).toBe(false);
  });

  it('issue 3 AC14: documents that only the app rejects a non-finite chord time', () => {
    const text =
      '{"key":{"tonic":"A","mode":"major"},"tempo":90,"chords":[{"time":1e400,"chord":"A"}]}';
    // Ajv's strict mode refuses Infinity by itself; the schema as written does not.
    const schemaAlone = new Ajv({ strict: true, strictNumbers: false }).compile(schema);
    const appOnly = docText.split('## Rules checked only by the app')[1].split('\n## ')[0];

    expect(schemaAlone(JSON.parse(text))).toBe(true);
    expect(parseSidecarText(text, 'a.json').ok).toBe(false);
    expect(appOnly).toContain('1e400');
  });

  it.each(SIDECAR_FIXTURES.filter(isJson))(
    'issue 3 AC14: agrees with the validator on "$name"',
    (fixture) => {
      const loader = parseSidecarText(fixture.text, 'a.json').ok;

      expect(loader).toBe(fixture.valid);
      expect(validate(JSON.parse(fixture.text))).toBe(fixture.loaderOnly ? true : loader);
    },
  );
});
