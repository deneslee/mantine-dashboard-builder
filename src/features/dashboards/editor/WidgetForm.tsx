import { Button, Stack, Textarea, TextInput } from '@mantine/core';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import type { Widget } from '@/core/dashboard/dashboardSchema';
import { useDashboardActions } from '../state/useDashboard';
import { WidgetOptionsForm } from './WidgetOptionsForm';

/** A widget's title, description and options. Each control commits one undo step when it loses focus. */
export function WidgetForm({ id, widget }: { id: string; widget: Widget }) {
  const actions = useDashboardActions();
  const navigate = useNavigate({ from: '/dashboards/$id' });
  const [title, setTitle] = useState(widget.title);
  const [description, setDescription] = useState(widget.description ?? '');
  // Undo, redo or an import replaces the widget: show its new values.
  const [previous, setPrevious] = useState(widget);
  if (previous !== widget) {
    setPrevious(widget);
    setTitle(widget.title);
    setDescription(widget.description ?? '');
  }
  return (
    <Stack>
      <TextInput
        data-autofocus
        label="Title"
        required
        value={title}
        onChange={(e) => setTitle(e.currentTarget.value)}
        error={!title.trim() ? 'A title is required.' : undefined}
        onBlur={() => {
          if (title.trim()) actions.editWidget(id, { title: title.trim() });
        }}
      />
      <Textarea
        label="Description"
        value={description}
        onChange={(e) => setDescription(e.currentTarget.value)}
        onBlur={() => actions.editWidget(id, { description: description || undefined })}
      />
      <WidgetOptionsForm id={id} widget={widget} />
      <Button
        variant="default"
        onClick={() =>
          void navigate({ search: (prev) => ({ ...prev, editor: 'queries' }), resetScroll: false })
        }
      >
        Edit queries
      </Button>
    </Stack>
  );
}
