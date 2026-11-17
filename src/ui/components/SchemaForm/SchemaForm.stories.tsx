import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { SchemaForm, type SchemaFormProps } from './SchemaForm';
import type { JsonSchemaObject } from './schemaFields';

const meta = {} satisfies Meta;
export default meta;
type Story = StoryObj;

/** Holds the value so each story edits live; `errors` are shown as given. */
function Live({ schema, value: initial, errors }: Omit<SchemaFormProps, 'onChange'>) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <SchemaForm schema={schema} value={value} errors={errors} onChange={setValue} />
      <pre style={{ fontSize: 12, opacity: 0.7 }}>{JSON.stringify(value)}</pre>
    </>
  );
}

const story = (
  schema: JsonSchemaObject,
  value: Record<string, unknown> = {},
  errors?: Record<string, string>,
): Story => ({
  render: () => <Live schema={schema} value={value} errors={errors} />,
});

const object = (properties: Record<string, JsonSchemaObject>, required?: string[]): JsonSchemaObject => ({
  type: 'object',
  properties,
  ...(required && { required }),
});

export const Text = story(
  object({
    heading: {
      type: 'string',
      title: 'Heading',
      description: 'Shown above the figures.',
      examples: ['Sales'],
    },
    homepage: { type: 'string', format: 'uri', title: 'Link' },
    tint: { type: 'string', format: 'color' },
  }),
  { heading: 'Overview' },
);

export const NumberField = story(
  object({
    maxRows: {
      type: 'integer',
      minimum: 1,
      maximum: 50,
      multipleOf: 1,
      default: 10,
      description: '1 to 50.',
    },
  }),
  { maxRows: 12 },
);

export const Toggle = story(
  object({ showLegend: { type: 'boolean', default: true, description: 'Show the legend under the chart.' } }),
);

export const ChoiceSegmented = story(
  object({
    form: {
      default: 'area',
      anyOf: [
        { type: 'string', const: 'area', title: 'Area' },
        { type: 'string', const: 'line', title: 'Line' },
        { type: 'string', const: 'bar', title: 'Bar' },
      ],
    },
  }),
);

export const ChoiceSelect = story(
  object({ unit: { type: 'string', enum: ['seconds', 'minutes', 'hours', 'days', 'weeks'], title: 'Unit' } }),
  { unit: 'hours' },
);

export const Tags = story(object({ labels: { type: 'array', items: { type: 'string' } } }), {
  labels: ['north', 'south'],
});

export const MultiChoice = story(
  object({ fields: { type: 'array', items: { type: 'string', enum: ['temp', 'humidity', 'co2'] } } }),
  { fields: ['temp'] },
);

export const KeyedList = story(
  object({
    columns: {
      type: 'object',
      description: 'Per-field overrides, keyed by field name.',
      propertyNames: { type: 'string' },
      additionalProperties: {
        type: 'object',
        properties: {
          label: { type: 'string' },
          align: { type: 'string', enum: ['left', 'center', 'right'] },
          format: { type: 'string', enum: ['number', 'percent'] },
        },
      },
    },
  }),
  { columns: { price: { label: 'Price', align: 'right' }, share: { format: 'percent' } } },
);

export const KeyedListWithKeyChoices = story(
  object({
    thresholds: {
      type: 'object',
      propertyNames: { type: 'string', enum: ['warning', 'critical'] },
      additionalProperties: { type: 'object', properties: { above: { type: 'number' } } },
    },
  }),
  { thresholds: { warning: { above: 70 } } },
);

export const ReadOnly = story(
  object({ id: { type: 'string', readOnly: true, title: 'Identifier' }, name: { type: 'string' } }),
  { id: 'w-1' },
);

export const JsonFallback = story(
  object({
    range: { type: 'array', items: { type: 'number' }, description: 'No control fits, so this one is JSON.' },
  }),
  { range: [0, 100] },
);

export const Error = story(
  object({
    maxRows: { type: 'integer', minimum: 1 },
    columns: {
      type: 'object',
      propertyNames: { type: 'string' },
      additionalProperties: {
        type: 'object',
        properties: { align: { type: 'string', enum: ['left', 'right'] } },
      },
    },
  }),
  { maxRows: 0, columns: { price: {} } },
  { maxRows: 'Too small: expected number to be >=1', 'columns.price.align': 'Invalid option' },
);
