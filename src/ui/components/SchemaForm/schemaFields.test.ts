import { describe, expect, it } from 'vite-plus/test';
import { z } from 'zod';
import { chartOptions } from '@/plugins/widgets/chart/chartOptions';
import { tableOptions } from '@/plugins/widgets/table/tableOptions';
import { toFields, type JsonSchemaObject } from './schemaFields';

const fieldsOf = (properties: Record<string, JsonSchemaObject>, value?: Record<string, unknown>) =>
  toFields({ type: 'object', properties }, value);

describe('toFields', () => {
  it('decides the control kind of each property', () => {
    const kinds = fieldsOf({
      name: { type: 'string' },
      site: { type: 'string', format: 'uri' },
      tint: { type: 'string', format: 'color' },
      rows: { type: 'integer', minimum: 1, maximum: 50, multipleOf: 5 },
      live: { type: 'boolean' },
      tags: { type: 'array', items: { type: 'string' } },
      some: { type: 'array', items: { type: 'string', enum: ['a', 'b'] } },
      odd: { type: 'array', items: { type: 'number' } },
    }).map((f) => f.kind);
    expect(kinds).toEqual(['text', 'text', 'color', 'number', 'boolean', 'tags', 'multichoice', 'json']);
  });

  it('reads number bounds and the string format', () => {
    const [site, rows] = fieldsOf({
      site: { type: 'string', format: 'uri' },
      rows: { type: 'integer', minimum: 1, maximum: 50, multipleOf: 5 },
    });
    expect(site).toMatchObject({ inputType: 'url' });
    expect(rows).toMatchObject({ integer: true, min: 1, max: 50, step: 5 });
  });

  it('uses title, else the sentence-cased key, and description, default and examples[0]', () => {
    const [a, b] = fieldsOf({
      maxRows: { type: 'number', default: 10 },
      shown: { type: 'string', title: 'Shown as', description: 'Help', examples: ['abc'] },
    });
    expect(a).toMatchObject({ label: 'Max rows', default: 10, placeholder: '10' });
    expect(b).toMatchObject({ label: 'Shown as', description: 'Help', placeholder: 'abc' });
  });

  it('reads choices from enum, and labels from oneOf / anyOf of { const, title }', () => {
    const [plain, titled, many] = fieldsOf({
      form: { type: 'string', enum: ['area', 'line'] },
      mode: { anyOf: [{ const: 'x', title: 'Ex' }, { const: 'y' }] },
      size: { type: 'string', enum: ['a', 'b', 'c', 'd', 'e'] },
    });
    expect(plain).toMatchObject({
      kind: 'choice',
      segmented: true,
      choices: [
        { value: 'area', label: 'area' },
        { value: 'line', label: 'line' },
      ],
    });
    expect(titled).toMatchObject({
      kind: 'choice',
      choices: [
        { value: 'x', label: 'Ex' },
        { value: 'y', label: 'y' },
      ],
    });
    expect(many).toMatchObject({ kind: 'choice', segmented: false });
  });

  it('flags readOnly, and hides a deprecated property unless it has a value', () => {
    const properties: Record<string, JsonSchemaObject> = {
      id: { type: 'string', readOnly: true },
      old: { type: 'string', deprecated: true },
    };
    expect(fieldsOf(properties).map((f) => [f.key, f.readOnly])).toEqual([['id', true]]);
    expect(fieldsOf(properties, { old: 'x' }).map((f) => f.key)).toEqual(['id', 'old']);
  });

  it('draws a keyed list from additionalProperties, with propertyNames', () => {
    const [list] = fieldsOf({
      columns: {
        type: 'object',
        propertyNames: { type: 'string', enum: ['a', 'b'], pattern: '^[a-z]+$' },
        additionalProperties: { type: 'object', properties: { label: { type: 'string' } } },
      },
    });
    expect(list).toMatchObject({
      kind: 'keyed',
      keyChoices: [{ value: 'a' }, { value: 'b' }],
      keyPattern: '^[a-z]+$',
      fields: [{ key: 'label', kind: 'text' }],
    });
  });

  it('falls back to JSON for what it cannot draw', () => {
    const kinds = fieldsOf({
      nested: { type: 'object', properties: { a: { type: 'string' } } },
      nullable: { anyOf: [{ type: 'string' }, { type: 'null' }] },
      listOfObjects: { type: 'array', items: { type: 'object' } },
      keyedOfStrings: { type: 'object', additionalProperties: { type: 'string' } },
      keyedWithJson: {
        type: 'object',
        additionalProperties: {
          type: 'object',
          properties: { x: { type: 'array', items: { type: 'number' } } },
        },
      },
    }).map((f) => f.kind);
    expect(kinds).toEqual(['json', 'json', 'json', 'json', 'json']);
  });

  it('draws every built-in widget option schema without a JSON field', () => {
    for (const schema of [z.object({}), chartOptions, tableOptions]) {
      const json = z.toJSONSchema(schema, { io: 'input' }) as JsonSchemaObject;
      expect(toFields(json).filter((f) => f.kind === 'json')).toEqual([]);
    }
  });
});
