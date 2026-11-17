import {
  ActionIcon,
  Button,
  ColorInput,
  Group,
  Input,
  JsonInput,
  MultiSelect,
  NumberInput,
  Paper,
  SegmentedControl,
  Select,
  Stack,
  Switch,
  TagsInput,
  TextInput,
} from '@mantine/core';
import { IconPlus, IconTrash } from '@tabler/icons-react';
import { useState } from 'react';
import { iconSize } from '@/ui/tokens/semantic';
import { toFields, type Field, type JsonSchemaObject } from './schemaFields';

type Values = Record<string, unknown>;

export interface SchemaFormProps {
  /** A JSON Schema object (2020-12), such as `z.toJSONSchema(schema, { io: 'input' })`. */
  schema: JsonSchemaObject;
  value: Values;
  /** Messages by path, the keys joined with dots: `columns.price.align`. */
  errors?: Record<string, string>;
  /** Called with the whole next value when a control commits: at once for switches and choices, on blur for text and numbers. */
  onChange: (next: Values) => void;
}

/** One control per property of the schema. Controlled; it never validates (the caller does). */
export function SchemaForm({ schema, value, errors = {}, onChange }: SchemaFormProps) {
  return (
    <FieldList fields={toFields(schema, value)} value={value} errors={errors} path="" onChange={onChange} />
  );
}

interface FieldListProps {
  fields: Field[];
  value: Values;
  errors: Record<string, string>;
  /** Prefix of this list's error keys: `` or `columns.price.`. */
  path: string;
  onChange: (next: Values) => void;
}

function FieldList({ fields, value, errors, path, onChange }: FieldListProps) {
  return (
    <Stack gap="sm">
      {fields.map((field) => (
        <FieldControl
          key={field.key}
          field={field}
          value={value[field.key]}
          errors={errors}
          path={`${path}${field.key}`}
          onChange={(next) => {
            const { [field.key]: _removed, ...rest } = value;
            onChange(next === undefined ? rest : { ...rest, [field.key]: next });
          }}
        />
      ))}
    </Stack>
  );
}

interface ControlProps {
  field: Field;
  value: unknown;
  errors: Record<string, string>;
  /** This field's own path, error key included. */
  path: string;
  /** `undefined` removes the key. */
  onChange: (next: unknown) => void;
}

function FieldControl(props: ControlProps) {
  const { field } = props;
  switch (field.kind) {
    case 'text':
    case 'color':
      return <TextControl {...props} />;
    case 'number':
      return <NumberControl {...props} />;
    case 'boolean':
      return <BooleanControl {...props} />;
    case 'choice':
      return <ChoiceControl {...props} />;
    case 'tags':
    case 'multichoice':
      return <ListControl {...props} />;
    case 'keyed':
      return <KeyedControl {...props} />;
    case 'json':
      return <JsonControl {...props} />;
  }
}

/** Text typed into a control stays local until it is committed; a new `value` from outside replaces it. */
function useDraft<T>(value: T) {
  const [draft, setDraft] = useState(value);
  const [previous, setPrevious] = useState(value);
  if (previous !== value) {
    setPrevious(value);
    setDraft(value);
  }
  return [draft, setDraft] as const;
}

/** The props every Mantine input shares. */
function common({ field, errors, path }: ControlProps) {
  return {
    label: field.label,
    description: field.description,
    error: errors[path],
    required: field.required,
    disabled: field.readOnly,
  };
}

function TextControl(props: ControlProps) {
  const { field, value, onChange } = props;
  const stored = typeof value === 'string' ? value : '';
  const [draft, setDraft] = useDraft(stored);
  const commit = () => {
    if (draft !== stored) onChange(draft === '' ? undefined : draft);
  };
  if (field.kind === 'color') {
    return (
      <ColorInput
        withEyeDropper={false}
        {...common(props)}
        placeholder={field.placeholder}
        value={draft}
        onChange={setDraft}
        onBlur={commit}
      />
    );
  }
  return (
    <TextInput
      {...common(props)}
      type={field.kind === 'text' ? field.inputType : 'text'}
      placeholder={field.placeholder}
      value={draft}
      onChange={(e) => setDraft(e.currentTarget.value)}
      onBlur={commit}
    />
  );
}

function NumberControl(props: ControlProps) {
  const { field, value, onChange } = props;
  const stored = typeof value === 'number' ? value : '';
  const [draft, setDraft] = useDraft<number | string>(stored);
  if (field.kind !== 'number') return null;
  return (
    <NumberInput
      {...common(props)}
      placeholder={field.placeholder}
      min={field.min}
      max={field.max}
      step={field.step}
      allowDecimal={!field.integer}
      value={draft}
      onChange={setDraft}
      onBlur={() => {
        if (draft === stored) return;
        onChange(typeof draft === 'number' ? draft : undefined);
      }}
    />
  );
}

function BooleanControl(props: ControlProps) {
  const { field, value, onChange } = props;
  return (
    <Switch
      {...common(props)}
      checked={typeof value === 'boolean' ? value : field.default === true}
      onChange={(e) => onChange(e.currentTarget.checked)}
    />
  );
}

function ChoiceControl(props: ControlProps) {
  const { field, value, errors, path, onChange } = props;
  if (field.kind !== 'choice') return null;
  const shown = typeof value === 'string' ? value : typeof field.default === 'string' ? field.default : null;
  if (field.segmented) {
    return (
      <Input.Wrapper
        label={field.label}
        description={field.description}
        error={errors[path]}
        required={field.required}
      >
        <SegmentedControl
          fullWidth
          data={field.choices}
          value={shown ?? ''}
          disabled={field.readOnly}
          onChange={onChange}
        />
      </Input.Wrapper>
    );
  }
  return (
    <Select
      {...common(props)}
      data={field.choices}
      value={shown}
      allowDeselect={!field.required}
      onChange={(next) => onChange(next ?? undefined)}
    />
  );
}

function ListControl(props: ControlProps) {
  const { field, value, onChange } = props;
  const list = Array.isArray(value) ? (value as string[]) : [];
  const commit = (next: string[]) => onChange(next.length ? next : undefined);
  if (field.kind === 'multichoice') {
    return <MultiSelect {...common(props)} data={field.choices} value={list} onChange={commit} />;
  }
  return <TagsInput {...common(props)} placeholder={field.placeholder} value={list} onChange={commit} />;
}

function JsonControl(props: ControlProps) {
  const { value, onChange } = props;
  const stored = value === undefined ? '' : JSON.stringify(value, null, 2);
  const [draft, setDraft] = useDraft(stored);
  const [parseError, setParseError] = useState<string>();
  return (
    <JsonInput
      {...common(props)}
      error={parseError ?? props.errors[props.path]}
      autosize
      minRows={3}
      value={draft}
      onChange={(next) => {
        setDraft(next);
        setParseError(undefined);
      }}
      onBlur={() => {
        if (draft === stored) return;
        if (draft.trim() === '') return onChange(undefined);
        const parsed = parseJson(draft);
        if (parsed.ok) onChange(parsed.value);
        else setParseError('Not valid JSON.');
      }}
    />
  );
}

function parseJson(text: string): { ok: true; value: unknown } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch {
    return { ok: false };
  }
}

function KeyedControl(props: ControlProps) {
  const { field, value, errors, path, onChange } = props;
  if (field.kind !== 'keyed') return null;
  const rows: [string, Values][] = Object.entries(isValues(value) ? value : {}).map(([key, row]) => [
    key,
    isValues(row) ? row : {},
  ]);
  const used = new Set(rows.map(([key]) => key));
  const free = field.keyChoices?.find((choice) => !used.has(choice.value))?.value;
  const commit = (next: [string, Values][]) => onChange(next.length ? Object.fromEntries(next) : undefined);
  const nextKey = free ?? uniqueKey(used);
  return (
    <Input.Wrapper label={field.label} description={field.description} error={errors[path]}>
      <Stack gap="xs" mt="3xs">
        {rows.map(([key, row], index) => (
          <Paper key={key} withBorder p="xs">
            <Stack gap="xs">
              <Group gap="xs" align="flex-start" wrap="nowrap">
                <KeyInput
                  field={field}
                  value={key}
                  taken={used}
                  error={errors[`${path}.${key}`]}
                  readOnly={field.readOnly}
                  onChange={(renamed) => commit(rows.map((r, i) => (i === index ? [renamed, r[1]] : r)))}
                />
                <ActionIcon
                  variant="subtle"
                  color="danger"
                  mt="lg"
                  aria-label={`Remove ${key}`}
                  disabled={field.readOnly}
                  onClick={() => commit(rows.filter((_, i) => i !== index))}
                >
                  <IconTrash size={iconSize.sm} />
                </ActionIcon>
              </Group>
              <FieldList
                fields={field.fields}
                value={row}
                errors={errors}
                path={`${path}.${key}.`}
                onChange={(nextRow) => commit(rows.map((r, i) => (i === index ? [key, nextRow] : r)))}
              />
            </Stack>
          </Paper>
        ))}
        <Button
          variant="default"
          size="xs"
          leftSection={<IconPlus size={iconSize.sm} />}
          disabled={field.readOnly || (field.keyChoices !== undefined && free === undefined)}
          onClick={() => commit([...rows, [nextKey, {}]])}
        >
          Add
        </Button>
      </Stack>
    </Input.Wrapper>
  );
}

function isValues(value: unknown): value is Values {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function uniqueKey(used: Set<string>): string {
  if (!used.has('key')) return 'key';
  for (let n = 2; ; n++) if (!used.has(`key${n}`)) return `key${n}`;
}

interface KeyInputProps {
  field: Extract<Field, { kind: 'keyed' }>;
  value: string;
  taken: Set<string>;
  error?: string;
  readOnly: boolean;
  onChange: (key: string) => void;
}

/** The key of one row: a select when the schema lists the keys, else a text input checked against `pattern`. */
function KeyInput({ field, value, taken, error, readOnly, onChange }: KeyInputProps) {
  const [draft, setDraft] = useDraft(value);
  if (field.keyChoices) {
    const data = field.keyChoices.filter((c) => c.value === value || !taken.has(c.value));
    return (
      <Select
        label="Key"
        data={data}
        value={value}
        allowDeselect={false}
        disabled={readOnly}
        error={error}
        onChange={(next) => next && onChange(next)}
        flex={1}
      />
    );
  }
  const trimmed = draft.trim();
  const problem = !trimmed
    ? 'A key is required.'
    : trimmed !== value && taken.has(trimmed)
      ? 'This key is already used.'
      : field.keyPattern && !new RegExp(field.keyPattern, 'u').test(trimmed)
        ? 'This key is not allowed.'
        : undefined;
  return (
    <TextInput
      label="Key"
      value={draft}
      disabled={readOnly}
      error={problem ?? error}
      onChange={(e) => setDraft(e.currentTarget.value)}
      onBlur={() => {
        if (problem) setDraft(value);
        else if (trimmed !== value) onChange(trimmed);
      }}
      flex={1}
    />
  );
}
