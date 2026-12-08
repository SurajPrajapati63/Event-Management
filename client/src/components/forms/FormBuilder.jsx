import { useState } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  GripVertical,
  Lock,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getErrorMessage } from '../../api/client';
import { eventApi } from '../../api/eventApi';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card, CardHeader } from '../ui/Card';
import { Checkbox, Input, Select } from '../ui/FormControls';
import { DynamicForm } from './DynamicForm';

const FIELD_TYPES = [
  { value: 'text', label: 'Short Text' },
  { value: 'textarea', label: 'Long Text' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Phone' },
  { value: 'number', label: 'Number' },
  { value: 'select', label: 'Dropdown' },
  { value: 'radio', label: 'Single Choice' },
  { value: 'checkbox', label: 'Checkboxes' },
  { value: 'date', label: 'Date' },
  { value: 'file', label: 'File Upload (Image)' },
];

const CHOICE_TYPES = new Set(['select', 'radio', 'checkbox']);

function SortableFieldCard({
  field,
  index,
  total,
  isSelected,
  onSelect,
  onMove,
  onRemove,
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: field.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.65 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`rounded-xl border p-3.5 transition-colors ${
        isSelected
          ? 'border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/20'
          : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            {...attributes}
            {...listeners}
            aria-label={`Drag to reorder ${field.label}`}
            className="cursor-grab rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
          >
            <GripVertical className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onSelect}
            className="min-w-0 flex-1 text-left"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                {field.label || 'Untitled Field'}
              </span>
              {field.required && <span className="text-rose-500 text-xs">*</span>}
              {field.isCore && (
                <Badge tone="info">
                  <Lock className="h-3 w-3" />
                  Core
                </Badge>
              )}
              <Badge tone="neutral">{field.type}</Badge>
            </div>
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={index === 0}
            onClick={() => onMove(index, -1)}
            aria-label="Move field up"
            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-30 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={index === total - 1}
            onClick={() => onMove(index, 1)}
            aria-label="Move field down"
            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-30 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ArrowDown className="h-4 w-4" />
          </button>
          {!field.isCore && (
            <button
              type="button"
              onClick={() => onRemove(field.id)}
              aria-label={`Remove ${field.label}`}
              className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function FormBuilder({ eventId, initialFields = [], existingFieldIds = [], hasRegistrations = false, onSaved }) {
  const [fields, setFields] = useState(() =>
    [...initialFields].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  );
  const [selectedId, setSelectedId] = useState(fields[0]?.id || null);
  const [saving, setSaving] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const selectedField = fields.find((f) => f.id === selectedId) || null;
  const lockedTypeIds = new Set(hasRegistrations ? existingFieldIds : []);

  const addField = (type) => {
    const id = crypto.randomUUID ? crypto.randomUUID() : `fld_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const typeLabel = FIELD_TYPES.find((t) => t.value === type)?.label || 'Field';
    const newField = {
      id,
      key: `field_${fields.length + 1}`,
      label: `${typeLabel} ${fields.length + 1}`,
      type,
      required: false,
      placeholder: '',
      helpText: '',
      options: CHOICE_TYPES.has(type) ? ['Option 1', 'Option 2'] : [],
      validation: {},
      order: fields.length,
      isCore: false,
    };
    setFields((prev) => [...prev, newField]);
    setSelectedId(id);
  };

  const updateSelected = (patch) => {
    if (!selectedField) return;
    setFields((prev) =>
      prev.map((f) => (f.id === selectedField.id ? { ...f, ...patch } : f))
    );
  };

  const removeField = (id) => {
    setFields((prev) => {
      const next = prev.filter((f) => f.id !== id).map((f, idx) => ({ ...f, order: idx }));
      if (selectedId === id) setSelectedId(next[0]?.id || null);
      return next;
    });
  };

  const moveField = (index, dir) => {
    const nextIdx = index + dir;
    if (nextIdx < 0 || nextIdx >= fields.length) return;
    setFields((prev) => arrayMove(prev, index, nextIdx).map((f, i) => ({ ...f, order: i })));
  };

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setFields((prev) => {
      const oldIdx = prev.findIndex((f) => f.id === active.id);
      const newIdx = prev.findIndex((f) => f.id === over.id);
      return arrayMove(prev, oldIdx, newIdx).map((f, i) => ({ ...f, order: i }));
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = fields.map((f, idx) => ({
        ...f,
        order: idx,
        validation: Object.fromEntries(
          Object.entries(f.validation || {}).filter(([, v]) => v !== '' && v !== undefined && v !== null)
        ),
      }));
      const saved = await eventApi.updateForm(eventId, payload);
      setFields(saved);
      toast.success('Registration form saved');
      onSaved?.(saved);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not save form fields'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {hasRegistrations && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
          <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Registrations already exist for this event</p>
            <p className="mt-0.5 text-xs">
              Existing participant snapshots remain untouched. You can add, reorder, or edit labels,
              but changing the field type of existing fields is locked to protect historical data.
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Left: Field list + Editor */}
        <div className="space-y-5 xl:col-span-7">
          <Card>
            <CardHeader
              title="Form Fields"
              description="Drag or use arrows to reorder. Core Name & Email fields are locked."
              action={
                <Button onClick={handleSave} loading={saving}>
                  <Save className="h-4 w-4" />
                  Save Form
                </Button>
              }
            />

            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={fields.map((f) => f.id)} strategy={verticalListSortingStrategy}>
                <div className="space-y-2.5">
                  {fields.map((field, index) => (
                    <SortableFieldCard
                      key={field.id}
                      field={field}
                      index={index}
                      total={fields.length}
                      isSelected={field.id === selectedId}
                      onSelect={() => setSelectedId(field.id)}
                      onMove={moveField}
                      onRemove={removeField}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>

            <div className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-800">
              <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Add Field
              </p>
              <div className="flex flex-wrap gap-1.5">
                {FIELD_TYPES.map((t) => (
                  <Button
                    key={t.value}
                    size="sm"
                    variant="outline"
                    onClick={() => addField(t.value)}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {t.label}
                  </Button>
                ))}
              </div>
            </div>
          </Card>

          {selectedField && (
            <Card>
              <CardHeader
                title={`Edit Field: ${selectedField.label}`}
                description={
                  selectedField.isCore
                    ? 'Core participant field (cannot be deleted)'
                    : 'Customize label, options, and validation rules'
                }
              />

              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Label"
                    required
                    value={selectedField.label}
                    onChange={(e) => updateSelected({ label: e.target.value })}
                  />
                  <Select
                    label="Field Type"
                    disabled={selectedField.isCore || lockedTypeIds.has(selectedField.id)}
                    options={FIELD_TYPES}
                    value={selectedField.type}
                    onChange={(e) => {
                      const nextType = e.target.value;
                      updateSelected({
                        type: nextType,
                        options: CHOICE_TYPES.has(nextType)
                          ? selectedField.options?.length >= 2
                            ? selectedField.options
                            : ['Option 1', 'Option 2']
                          : [],
                      });
                    }}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Placeholder"
                    value={selectedField.placeholder || ''}
                    onChange={(e) => updateSelected({ placeholder: e.target.value })}
                  />
                  <Input
                    label="Help Text"
                    value={selectedField.helpText || ''}
                    onChange={(e) => updateSelected({ helpText: e.target.value })}
                  />
                </div>

                <Checkbox
                  label="Required field"
                  disabled={
                    selectedField.isCore &&
                    (selectedField.type === 'email' || selectedField.key === 'full_name')
                  }
                  checked={selectedField.required}
                  onChange={(e) => updateSelected({ required: e.target.checked })}
                />

                {CHOICE_TYPES.has(selectedField.type) && (
                  <div className="space-y-2 rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                        Options (minimum 2)
                      </span>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          updateSelected({
                            options: [
                              ...(selectedField.options || []),
                              `Option ${(selectedField.options?.length || 0) + 1}`,
                            ],
                          })
                        }
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Option
                      </Button>
                    </div>
                    <div className="space-y-2">
                      {(selectedField.options || []).map((opt, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <input
                            type="text"
                            value={opt}
                            onChange={(e) => {
                              const next = [...selectedField.options];
                              next[idx] = e.target.value;
                              updateSelected({ options: next });
                            }}
                            className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                          />
                          <button
                            type="button"
                            disabled={(selectedField.options?.length || 0) <= 2}
                            onClick={() =>
                              updateSelected({
                                options: selectedField.options.filter((_, i) => i !== idx),
                              })
                            }
                            aria-label="Remove option"
                            className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 disabled:opacity-30"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {(selectedField.type === 'text' || selectedField.type === 'textarea') && (
                  <div className="grid gap-3 sm:grid-cols-3">
                    <Input
                      label="Min Length"
                      type="number"
                      min={0}
                      value={selectedField.validation?.minLength ?? ''}
                      onChange={(e) =>
                        updateSelected({
                          validation: {
                            ...selectedField.validation,
                            minLength: e.target.value === '' ? undefined : Number(e.target.value),
                          },
                        })
                      }
                    />
                    <Input
                      label="Max Length"
                      type="number"
                      min={1}
                      value={selectedField.validation?.maxLength ?? ''}
                      onChange={(e) =>
                        updateSelected({
                          validation: {
                            ...selectedField.validation,
                            maxLength: e.target.value === '' ? undefined : Number(e.target.value),
                          },
                        })
                      }
                    />
                    <Input
                      label="Regex Pattern"
                      placeholder="^[A-Z]+$"
                      value={selectedField.validation?.pattern ?? ''}
                      onChange={(e) =>
                        updateSelected({
                          validation: {
                            ...selectedField.validation,
                            pattern: e.target.value || undefined,
                          },
                        })
                      }
                    />
                  </div>
                )}

                {selectedField.type === 'number' && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      label="Min Value"
                      type="number"
                      value={selectedField.validation?.min ?? ''}
                      onChange={(e) =>
                        updateSelected({
                          validation: {
                            ...selectedField.validation,
                            min: e.target.value === '' ? undefined : Number(e.target.value),
                          },
                        })
                      }
                    />
                    <Input
                      label="Max Value"
                      type="number"
                      value={selectedField.validation?.max ?? ''}
                      onChange={(e) =>
                        updateSelected({
                          validation: {
                            ...selectedField.validation,
                            max: e.target.value === '' ? undefined : Number(e.target.value),
                          },
                        })
                      }
                    />
                  </div>
                )}
              </div>
            </Card>
          )}
        </div>

        {/* Right: Live Form Preview */}
        <div className="xl:col-span-5">
          <Card className="sticky top-24">
            <CardHeader
              title="Live Form Preview"
              description="Attendees will see and validate against this exact form"
            />
            <DynamicForm
              formFields={fields}
              previewMode
              submitLabel="Test Validation"
            />
          </Card>
        </div>
      </div>
    </div>
  );
}
