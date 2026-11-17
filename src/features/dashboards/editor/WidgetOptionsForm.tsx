import { Suspense, useState } from 'react';
import { Loader, Text } from '@mantine/core';
import { z } from 'zod';
import type { Widget } from '@/core/dashboard/dashboardSchema';
import { usePlugins } from '@/plugins/usePlugins';
import type { WidgetPlugin } from '@/plugins/WidgetPlugin';
import { SchemaForm } from '@/ui/components/SchemaForm/SchemaForm';
import type { JsonSchemaObject } from '@/ui/components/SchemaForm/schemaFields';
import { useDashboardActions } from '../state/useDashboard';

/** The widget's options schema as JSON Schema, or `undefined` when zod cannot express it. */
function toJsonSchema(schema: WidgetPlugin['optionsSchema']): JsonSchemaObject | undefined {
  try {
    return z.toJSONSchema(schema, { io: 'input' }) as JsonSchemaObject;
  } catch {
    return undefined;
  }
}

/** A widget's display options: its own editor when it has one, else a form generated from its schema. */
export function WidgetOptionsForm({ id, widget }: { id: string; widget: Widget }) {
  const actions = useDashboardActions();
  const definition = usePlugins().widgets[widget.type];
  const [errors, setErrors] = useState<Record<string, string>>({});
  // Undo, redo or an import replaces the widget: drop errors that belonged to the old options.
  const [previous, setPrevious] = useState(widget);
  if (previous !== widget) {
    setPrevious(widget);
    setErrors({});
  }
  if (!definition) return null;

  /** Nothing is committed unless the options parse; each issue goes to the field at its path. */
  const commit = (next: unknown) => {
    const parsed = definition.optionsSchema.safeParse(next);
    if (parsed.success) {
      setErrors({});
      actions.editWidget(id, { options: parsed.data as Record<string, unknown> });
      return;
    }
    const byPath: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const path = issue.path.map(String).join('.');
      byPath[path] ??= issue.message;
    }
    setErrors(byPath);
  };

  const Editor = definition.optionsEditor;
  if (Editor) {
    return (
      <Suspense fallback={<Loader size="sm" />}>
        <Editor value={widget.options} onChange={commit} />
        {errors[''] && (
          <Text size="xs" c="danger">
            {errors['']}
          </Text>
        )}
      </Suspense>
    );
  }

  const schema = toJsonSchema(definition.optionsSchema);
  if (!schema)
    return (
      <Text size="sm" c="dimmed">
        These options cannot be edited here.
      </Text>
    );
  if (Object.keys(schema.properties ?? {}).length === 0) {
    return (
      <Text size="sm" c="dimmed">
        This widget has no display options.
      </Text>
    );
  }
  return <SchemaForm schema={schema} value={widget.options} errors={errors} onChange={commit} />;
}
