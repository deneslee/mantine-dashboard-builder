/**
 * The JSON Schema (2020-12) keywords the form reads. Only standard keywords: nothing is invented.
 * Zod's `z.toJSONSchema(schema, { io: 'input' })` produces this shape.
 */
export interface JsonSchemaObject {
  type?: string | string[];
  title?: string;
  description?: string;
  default?: unknown;
  examples?: unknown[];
  enum?: unknown[];
  const?: unknown;
  oneOf?: JsonSchemaObject[];
  anyOf?: JsonSchemaObject[];
  properties?: Record<string, JsonSchemaObject>;
  required?: string[];
  additionalProperties?: boolean | JsonSchemaObject;
  propertyNames?: JsonSchemaObject;
  items?: JsonSchemaObject;
  format?: string;
  pattern?: string;
  minimum?: number;
  maximum?: number;
  multipleOf?: number;
  readOnly?: boolean;
  deprecated?: boolean;
}

export interface Choice {
  value: string;
  label: string;
}

interface FieldBase {
  key: string;
  label: string;
  description?: string;
  placeholder?: string;
  default?: unknown;
  required: boolean;
  readOnly: boolean;
}

export type TextInputType = 'text' | 'url' | 'email' | 'date' | 'datetime-local';

export type FieldKind =
  | { kind: 'text'; inputType: TextInputType }
  | { kind: 'color' }
  | { kind: 'number'; integer: boolean; min?: number; max?: number; step?: number }
  | { kind: 'boolean' }
  | { kind: 'choice'; choices: Choice[]; segmented: boolean }
  | { kind: 'tags' }
  | { kind: 'multichoice'; choices: Choice[] }
  | { kind: 'keyed'; keyChoices?: Choice[]; keyPattern?: string; fields: Field[] }
  | { kind: 'json' };

export type Field = FieldBase & FieldKind;

/** Up to this many choices show as a `SegmentedControl`, more as a `Select`. */
const SEGMENTED_MAX = 4;

const TEXT_FORMATS: Record<string, TextInputType> = {
  uri: 'url',
  url: 'url',
  email: 'email',
  date: 'date',
  'date-time': 'datetime-local',
};

/** `maxRows` and `max_rows` become "Max rows" (the JSON Forms rule, sentence-cased). */
export function labelFromKey(key: string): string {
  const words = key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim()
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Choices from a string `enum`, or from `oneOf` / `anyOf` of `{ const, title }`. */
export function choicesOf(schema: JsonSchemaObject): Choice[] | undefined {
  if (schema.enum?.length && schema.enum.every((v) => typeof v === 'string')) {
    return (schema.enum as string[]).map((value) => ({ value, label: value }));
  }
  const alternatives = schema.oneOf ?? schema.anyOf;
  if (alternatives?.length && alternatives.every((a) => typeof a.const === 'string')) {
    return alternatives.map((a) => ({ value: a.const as string, label: a.title ?? (a.const as string) }));
  }
  return undefined;
}

function placeholderOf(schema: JsonSchemaObject): string | undefined {
  const example = schema.examples?.[0] ?? schema.default;
  return typeof example === 'string' || typeof example === 'number' ? String(example) : undefined;
}

function kindOf(schema: JsonSchemaObject): FieldKind {
  const choices = choicesOf(schema);
  if (choices) return { kind: 'choice', choices, segmented: choices.length <= SEGMENTED_MAX };
  switch (schema.type) {
    case 'string':
      if (schema.format === 'color') return { kind: 'color' };
      return { kind: 'text', inputType: (schema.format && TEXT_FORMATS[schema.format]) || 'text' };
    case 'number':
    case 'integer':
      return {
        kind: 'number',
        integer: schema.type === 'integer',
        ...(schema.minimum !== undefined && { min: schema.minimum }),
        ...(schema.maximum !== undefined && { max: schema.maximum }),
        ...(schema.multipleOf !== undefined && { step: schema.multipleOf }),
      };
    case 'boolean':
      return { kind: 'boolean' };
    case 'array': {
      const item = schema.items;
      if (!item) return { kind: 'json' };
      const itemChoices = choicesOf(item);
      if (itemChoices) return { kind: 'multichoice', choices: itemChoices };
      return item.type === 'string' && !item.format ? { kind: 'tags' } : { kind: 'json' };
    }
    case 'object': {
      const valueSchema = schema.additionalProperties;
      if (typeof valueSchema !== 'object' || valueSchema.type !== 'object' || !valueSchema.properties) {
        return { kind: 'json' };
      }
      const fields = toFields(valueSchema);
      if (fields.some((f) => f.kind === 'json' || f.kind === 'keyed')) return { kind: 'json' };
      const names = schema.propertyNames;
      const keyChoices = names && choicesOf(names);
      return {
        kind: 'keyed',
        fields,
        ...(keyChoices && { keyChoices }),
        ...(names?.pattern && { keyPattern: names.pattern }),
      };
    }
    default:
      return { kind: 'json' };
  }
}

/**
 * The form's fields, one per property, in schema order. A `deprecated` property is hidden unless
 * `value` has it. Anything the form cannot draw becomes a `json` field.
 */
export function toFields(schema: JsonSchemaObject, value: Record<string, unknown> = {}): Field[] {
  const required = new Set(schema.required);
  const fields: Field[] = [];
  for (const [key, property] of Object.entries(schema.properties ?? {})) {
    if (property.deprecated && value[key] === undefined) continue;
    const placeholder = placeholderOf(property);
    fields.push({
      key,
      label: property.title ?? labelFromKey(key),
      ...(property.description && { description: property.description }),
      ...(placeholder !== undefined && { placeholder }),
      ...(property.default !== undefined && { default: property.default }),
      required: required.has(key),
      readOnly: property.readOnly === true,
      ...kindOf(property),
    });
  }
  return fields;
}
