import { useEffect, useRef, useState } from 'react';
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
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  GripVertical,
  Loader2,
  Monitor,
  Plus,
  Save,
  Smartphone,
  Tablet,
  Trash2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getErrorMessage } from '../../api/client';
import { eventApi } from '../../api/eventApi';
import { useAuth } from '../../context/AuthContext';
import { ALLOWED_FONTS } from '../../lib/validators';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Checkbox, Input, Select, Textarea } from '../ui/FormControls';
import { Tabs } from '../ui/NavigationUi';
import { LandingPageRenderer } from './LandingPageRenderer';

const TEMPLATE_OPTIONS = [
  { value: 'modern-hero', label: 'Modern Hero' },
  { value: 'minimal-classic', label: 'Minimal Classic' },
  { value: 'bold-gradient', label: 'Bold Gradient' },
];

const SECTION_TYPE_OPTIONS = [
  { value: 'about', label: 'About' },
  { value: 'schedule', label: 'Schedule' },
  { value: 'speakers', label: 'Speakers / Guests' },
  { value: 'sponsors', label: 'Sponsors' },
  { value: 'venue', label: 'Venue & Map' },
  { value: 'faqs', label: 'FAQs' },
  { value: 'contact', label: 'Contact' },
  { value: 'custom', label: 'Custom Block' },
];

function makeDefaultSectionContent(type) {
  switch (type) {
    case 'schedule':
      return { items: [{ time: '10:00 AM', title: 'Opening Keynote', description: '', speaker: '' }] };
    case 'speakers':
      return { items: [{ name: '', role: '', photo: '', bio: '' }] };
    case 'sponsors':
      return { items: [{ name: '', logo: '', link: '', tier: 'Partner' }] };
    case 'venue':
      return { showMap: true, instructions: '' };
    case 'faqs':
      return { items: [{ question: '', answer: '' }] };
    case 'contact':
      return { note: '', email: '', phone: '' };
    case 'custom':
      return { body: '', ctaLabel: '', ctaUrl: '' };
    case 'about':
    default:
      return { body: '' };
  }
}

function SortableSectionItem({
  section,
  index,
  total,
  isSelected,
  onSelect,
  onMove,
  onToggle,
  onDelete,
}) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({
    id: section.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 ${
        isSelected
          ? 'border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/20'
          : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
      }`}
    >
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Drag section ${section.title || section.type}`}
          className="cursor-grab rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <GripVertical className="h-4 w-4" />
        </button>
        <button type="button" onClick={onSelect} className="min-w-0 flex-1 text-left">
          <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
            {section.title || section.type}
          </p>
          <p className="text-xs uppercase tracking-wider text-slate-600 dark:text-slate-300">
            {section.type}
          </p>
        </button>
      </div>

      <div className="flex items-center gap-0.5">
        <button
          type="button"
          onClick={onToggle}
          title={section.enabled !== false ? 'Hide section' : 'Show section'}
          aria-label={section.enabled !== false ? 'Hide section' : 'Show section'}
          className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          {section.enabled !== false ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
        </button>
        <button
          type="button"
          disabled={index === 0}
          onClick={() => onMove(index, -1)}
          aria-label="Move up"
          className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-30 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <ArrowUp className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          disabled={index === total - 1}
          onClick={() => onMove(index, 1)}
          aria-label="Move down"
          className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-30 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <ArrowDown className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onDelete}
          aria-label="Delete section"
          className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 dark:text-rose-400"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export function LandingPageBuilder({ event, onSaved }) {
  const { user } = useAuth();
  const [config, setConfig] = useState(() => ({
    template: event.landingPage?.template || 'modern-hero',
    theme: {
      primaryColor: event.landingPage?.theme?.primaryColor || '#4F46E5',
      secondaryColor: event.landingPage?.theme?.secondaryColor || '#7C3AED',
      fontFamily: event.landingPage?.theme?.fontFamily || 'Inter',
      backgroundColor: event.landingPage?.theme?.backgroundColor || '#F8FAFC',
      buttonStyle: event.landingPage?.theme?.buttonStyle || 'rounded',
    },
    hero: {
      heading: event.landingPage?.hero?.heading || event.name || '',
      subheading: event.landingPage?.hero?.subheading || '',
      ctaText: event.landingPage?.hero?.ctaText || 'Register Now',
    },
    highlights: event.landingPage?.highlights || [],
    sections: [...(event.landingPage?.sections || [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
  }));

  const [editorTab, setEditorTab] = useState('sections');
  const [mobilePane, setMobilePane] = useState('editor'); // 'editor' | 'preview' below lg
  const [selectedSectionId, setSelectedSectionId] = useState(
    config.sections[0]?.id || null
  );
  const [device, setDevice] = useState('desktop');
  const [saveStatus, setSaveStatus] = useState('saved'); // 'saved' | 'unsaved' | 'saving' | 'failed'
  const lastSavedSnapshotRef = useRef(JSON.stringify(config));

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // Warn user before leaving browser tab when unsaved changes exist
  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (saveStatus === 'unsaved' || saveStatus === 'saving') {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [saveStatus]);

  const persistLandingPage = async (nextCfg, { silent = false } = {}) => {
    setSaveStatus('saving');
    try {
      const normalized = {
        ...nextCfg,
        sections: (nextCfg.sections || []).map((s, idx) => ({ ...s, order: idx })),
      };
      const saved = await eventApi.updateLandingPage(event._id, normalized);
      lastSavedSnapshotRef.current = JSON.stringify(nextCfg);
      setSaveStatus('saved');
      onSaved?.(saved);
      if (!silent) toast.success('Landing page saved');
    } catch (err) {
      setSaveStatus('failed');
      if (!silent) toast.error(getErrorMessage(err, 'Failed to save landing page'));
    }
  };

  // Debounced autosave — skips initial mount / StrictMode double-invocation via snapshot comparison
  useEffect(() => {
    const currentSnapshot = JSON.stringify(config);
    if (currentSnapshot === lastSavedSnapshotRef.current) {
      return;
    }
    setSaveStatus('unsaved');
    const timer = setTimeout(() => {
      persistLandingPage(config, { silent: true });
    }, 1200);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config]);

  const selectedSection = config.sections.find((s) => s.id === selectedSectionId) || null;

  const updateSelectedSectionContent = (nextContent) => {
    if (!selectedSection) return;
    setConfig((prev) => ({
      ...prev,
      sections: prev.sections.map((s) =>
        s.id === selectedSection.id ? { ...s, content: nextContent } : s
      ),
    }));
  };

  const addSection = (type) => {
    if (config.sections.length >= 15) {
      toast.error('Maximum of 15 sections reached');
      return;
    }
    const id = crypto.randomUUID ? crypto.randomUUID() : `sec_${Date.now()}`;
    const label = SECTION_TYPE_OPTIONS.find((t) => t.value === type)?.label || type;
    const newSec = {
      id,
      type,
      title: label,
      enabled: true,
      order: config.sections.length,
      content: makeDefaultSectionContent(type),
    };
    setConfig((prev) => ({ ...prev, sections: [...prev.sections, newSec] }));
    setSelectedSectionId(id);
  };

  const uploadSectionAsset = async (file, onUrl) => {
    const fd = new FormData();
    fd.append('sectionImage', file);
    try {
      const res = await eventApi.uploadMedia(event._id, fd);
      onUrl(res.asset.url);
      toast.success('Image uploaded');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Image upload failed'));
    }
  };

  const previewWidths = {
    desktop: 'w-full',
    tablet: 'w-[768px] max-w-full mx-auto border-x border-slate-300 shadow-lg',
    mobile: 'w-[375px] max-w-full mx-auto border-x border-slate-300 shadow-lg',
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3 text-xs font-medium">
          {saveStatus === 'saving' && (
            <span className="inline-flex items-center gap-1.5 text-indigo-600">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Saving…
            </span>
          )}
          {saveStatus === 'saved' && (
            <span className="inline-flex items-center gap-1.5 text-emerald-600">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Saved
            </span>
          )}
          {saveStatus === 'unsaved' && (
            <span className="text-amber-600">Unsaved changes (autosaving…)</span>
          )}
          {saveStatus === 'failed' && (
            <span className="text-rose-600">Autosave failed — check fields and click Save</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden sm:flex items-center rounded-xl border border-slate-200 p-0.5 dark:border-slate-700">
            {[
              { id: 'mobile', icon: Smartphone, label: 'Mobile' },
              { id: 'tablet', icon: Tablet, label: 'Tablet' },
              { id: 'desktop', icon: Monitor, label: 'Desktop' },
            ].map((d) => {
              const Icon = d.icon;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDevice(d.id)}
                  aria-label={`${d.label} preview`}
                  className={`rounded-lg p-1.5 ${
                    device === d.id
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </button>
              );
            })}
          </div>

          <a
            href={`/dashboard/events/${event._id}/preview`}
            target="_blank"
            rel="noreferrer"
          >
            <Button size="sm" variant="outline">
              <ExternalLink className="h-3.5 w-3.5" />
              Preview Draft
            </Button>
          </a>

          <Button size="sm" onClick={() => persistLandingPage(config)}>
            <Save className="h-3.5 w-3.5" />
            Save
          </Button>
        </div>
      </div>

      {/* Mobile/Tablet Editor vs Preview switch */}
      <div className="lg:hidden">
        <Tabs
          activeTab={mobilePane}
          onChange={setMobilePane}
          tabs={[
            { id: 'editor', label: 'Edit Sections & Theme' },
            { id: 'preview', label: 'Live Preview' },
          ]}
        />
      </div>

      {/* Split screen on lg+ */}
      <div className="grid gap-5 lg:grid-cols-12 items-start">
        {/* Editor column */}
        <Card className={`lg:col-span-5 space-y-4 ${mobilePane === 'preview' ? 'hidden lg:block' : ''}`}>
          <Tabs
            activeTab={editorTab}
            onChange={setEditorTab}
            tabs={[
              { id: 'sections', label: 'Sections' },
              { id: 'hero', label: 'Hero & Highlights' },
              { id: 'theme', label: 'Theme' },
            ]}
          />

          {editorTab === 'theme' && (
            <div className="space-y-4">
              <Select
                label="Page Template"
                options={TEMPLATE_OPTIONS}
                value={config.template}
                onChange={(e) => setConfig((p) => ({ ...p, template: e.target.value }))}
              />

              <Select
                label="Font Family"
                options={ALLOWED_FONTS}
                value={config.theme.fontFamily}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    theme: { ...p.theme, fontFamily: e.target.value },
                  }))
                }
              />

              <Select
                label="Button Style"
                options={[
                  { value: 'rounded', label: 'Rounded' },
                  { value: 'pill', label: 'Pill' },
                  { value: 'square', label: 'Square' },
                ]}
                value={config.theme.buttonStyle}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    theme: { ...p.theme, buttonStyle: e.target.value },
                  }))
                }
              />

              <div className="grid grid-cols-3 gap-3">
                {[
                  { key: 'primaryColor', label: 'Primary' },
                  { key: 'secondaryColor', label: 'Secondary' },
                  { key: 'backgroundColor', label: 'Background' },
                ].map((c) => (
                  <label key={c.key} className="space-y-1 text-xs font-medium text-slate-700 dark:text-slate-200">
                    <span>{c.label}</span>
                    <div className="flex items-center gap-2 rounded-xl border border-slate-300 p-1.5 dark:border-slate-700">
                      <input
                        type="color"
                        value={config.theme[c.key]}
                        onChange={(e) =>
                          setConfig((p) => ({
                            ...p,
                            theme: { ...p.theme, [c.key]: e.target.value.toUpperCase() },
                          }))
                        }
                        className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                      />
                      <span className="text-xs font-mono">{config.theme[c.key]}</span>
                    </div>
                  </label>
                ))}
              </div>
              {config.theme.primaryColor === config.theme.backgroundColor && (
                <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-medium text-amber-900">
                  Warning: Primary color matches background color — buttons and accents may be hard to read.
                </p>
              )}
            </div>
          )}

          {editorTab === 'hero' && (
            <div className="space-y-4">
              <Input
                label="Hero Heading"
                value={config.hero.heading}
                onChange={(e) =>
                  setConfig((p) => ({ ...p, hero: { ...p.hero, heading: e.target.value } }))
                }
              />
              <Textarea
                label="Hero Subheading"
                rows={3}
                value={config.hero.subheading}
                onChange={(e) =>
                  setConfig((p) => ({ ...p, hero: { ...p.hero, subheading: e.target.value } }))
                }
              />
              <Input
                label="CTA Button Text"
                value={config.hero.ctaText}
                onChange={(e) =>
                  setConfig((p) => ({ ...p, hero: { ...p.hero, ctaText: e.target.value } }))
                }
              />

              <div className="space-y-2 border-t border-slate-200 pt-4 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Event Highlights</span>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={config.highlights.length >= 10}
                    onClick={() =>
                      setConfig((p) => ({ ...p, highlights: [...p.highlights, 'New highlight'] }))
                    }
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </Button>
                </div>
                {config.highlights.map((hl, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={hl}
                      onChange={(e) => {
                        const next = [...config.highlights];
                        next[idx] = e.target.value;
                        setConfig((p) => ({ ...p, highlights: next }));
                      }}
                      className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setConfig((p) => ({
                          ...p,
                          highlights: p.highlights.filter((_, i) => i !== idx),
                        }))
                      }
                      className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {editorTab === 'sections' && (
            <div className="space-y-4">
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={({ active, over }) => {
                  if (!over || active.id === over.id) return;
                  setConfig((prev) => {
                    const oldIdx = prev.sections.findIndex((s) => s.id === active.id);
                    const newIdx = prev.sections.findIndex((s) => s.id === over.id);
                    return { ...prev, sections: arrayMove(prev.sections, oldIdx, newIdx) };
                  });
                }}
              >
                <SortableContext
                  items={config.sections.map((s) => s.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="space-y-2">
                    {config.sections.map((sec, idx) => (
                      <SortableSectionItem
                        key={sec.id}
                        section={sec}
                        index={idx}
                        total={config.sections.length}
                        isSelected={sec.id === selectedSectionId}
                        onSelect={() => setSelectedSectionId(sec.id)}
                        onMove={(i, dir) => {
                          const next = i + dir;
                          if (next < 0 || next >= config.sections.length) return;
                          setConfig((p) => ({
                            ...p,
                            sections: arrayMove(p.sections, i, next),
                          }));
                        }}
                        onToggle={() =>
                          setConfig((p) => ({
                            ...p,
                            sections: p.sections.map((s) =>
                              s.id === sec.id ? { ...s, enabled: s.enabled === false } : s
                            ),
                          }))
                        }
                        onDelete={() => {
                          setConfig((p) => {
                            const nextSecs = p.sections.filter((s) => s.id !== sec.id);
                            if (selectedSectionId === sec.id) {
                              setSelectedSectionId(nextSecs[0]?.id || null);
                            }
                            return { ...p, sections: nextSecs };
                          });
                        }}
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>

              <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Add Section
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {SECTION_TYPE_OPTIONS.map((t) => (
                    <Button
                      key={t.value}
                      size="sm"
                      variant="outline"
                      onClick={() => addSection(t.value)}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {t.label}
                    </Button>
                  ))}
                </div>
              </div>

              {selectedSection && (
                <div className="border-t border-slate-200 pt-4 space-y-3 dark:border-slate-800">
                  <Input
                    label="Section Title"
                    value={selectedSection.title}
                    onChange={(e) =>
                      setConfig((p) => ({
                        ...p,
                        sections: p.sections.map((s) =>
                          s.id === selectedSection.id ? { ...s, title: e.target.value } : s
                        ),
                      }))
                    }
                  />

                  {selectedSection.type === 'about' && (
                    <Textarea
                      label="About Content"
                      rows={5}
                      value={selectedSection.content?.body || ''}
                      onChange={(e) => updateSelectedSectionContent({ body: e.target.value })}
                    />
                  )}

                  {selectedSection.type === 'venue' && (
                    <div className="space-y-3">
                      <Checkbox
                        label="Show map link"
                        checked={selectedSection.content?.showMap !== false}
                        onChange={(e) =>
                          updateSelectedSectionContent({
                            ...selectedSection.content,
                            showMap: e.target.checked,
                          })
                        }
                      />
                      <Textarea
                        label="Arrival / Access Instructions"
                        rows={3}
                        value={selectedSection.content?.instructions || ''}
                        onChange={(e) =>
                          updateSelectedSectionContent({
                            ...selectedSection.content,
                            instructions: e.target.value,
                          })
                        }
                      />
                    </div>
                  )}

                  {selectedSection.type === 'contact' && (
                    <div className="space-y-3">
                      <Input
                        label="Support Note"
                        value={selectedSection.content?.note || ''}
                        onChange={(e) =>
                          updateSelectedSectionContent({
                            ...selectedSection.content,
                            note: e.target.value,
                          })
                        }
                      />
                      <Input
                        label="Contact Email"
                        type="email"
                        value={selectedSection.content?.email || ''}
                        onChange={(e) =>
                          updateSelectedSectionContent({
                            ...selectedSection.content,
                            email: e.target.value,
                          })
                        }
                      />
                      <Input
                        label="Contact Phone"
                        value={selectedSection.content?.phone || ''}
                        onChange={(e) =>
                          updateSelectedSectionContent({
                            ...selectedSection.content,
                            phone: e.target.value,
                          })
                        }
                      />
                    </div>
                  )}

                  {selectedSection.type === 'custom' && (
                    <div className="space-y-3">
                      <Textarea
                        label="Custom Body"
                        rows={4}
                        value={selectedSection.content?.body || ''}
                        onChange={(e) =>
                          updateSelectedSectionContent({
                            ...selectedSection.content,
                            body: e.target.value,
                          })
                        }
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          label="Button Label"
                          value={selectedSection.content?.ctaLabel || ''}
                          onChange={(e) =>
                            updateSelectedSectionContent({
                              ...selectedSection.content,
                              ctaLabel: e.target.value,
                            })
                          }
                        />
                        <Input
                          label="Button URL (https://)"
                          value={selectedSection.content?.ctaUrl || ''}
                          onChange={(e) =>
                            updateSelectedSectionContent({
                              ...selectedSection.content,
                              ctaUrl: e.target.value,
                            })
                          }
                        />
                      </div>
                    </div>
                  )}

                  {selectedSection.type === 'schedule' && (
                    <div className="space-y-3">
                      {(selectedSection.content?.items || []).map((item, idx) => (
                        <div key={idx} className="rounded-xl border border-slate-200 p-3 space-y-2 dark:border-slate-700">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold">Session #{idx + 1}</span>
                            <button
                              type="button"
                              onClick={() =>
                                updateSelectedSectionContent({
                                  items: selectedSection.content.items.filter((_, i) => i !== idx),
                                })
                              }
                              className="text-rose-500 text-xs"
                            >
                              Remove
                            </button>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <Input
                              label="Time"
                              value={item.time}
                              onChange={(e) => {
                                const items = [...selectedSection.content.items];
                                items[idx] = { ...item, time: e.target.value };
                                updateSelectedSectionContent({ items });
                              }}
                            />
                            <Input
                              label="Speaker"
                              value={item.speaker || ''}
                              onChange={(e) => {
                                const items = [...selectedSection.content.items];
                                items[idx] = { ...item, speaker: e.target.value };
                                updateSelectedSectionContent({ items });
                              }}
                            />
                          </div>
                          <Input
                            label="Title"
                            value={item.title}
                            onChange={(e) => {
                              const items = [...selectedSection.content.items];
                              items[idx] = { ...item, title: e.target.value };
                              updateSelectedSectionContent({ items });
                            }}
                          />
                          <Textarea
                            label="Description"
                            rows={2}
                            value={item.description || ''}
                            onChange={(e) => {
                              const items = [...selectedSection.content.items];
                              items[idx] = { ...item, description: e.target.value };
                              updateSelectedSectionContent({ items });
                            }}
                          />
                        </div>
                      ))}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          updateSelectedSectionContent({
                            items: [
                              ...(selectedSection.content?.items || []),
                              { time: '11:00 AM', title: '', description: '', speaker: '' },
                            ],
                          })
                        }
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Schedule Item
                      </Button>
                    </div>
                  )}

                  {selectedSection.type === 'speakers' && (
                    <div className="space-y-3">
                      {(selectedSection.content?.items || []).map((sp, idx) => (
                        <div key={idx} className="rounded-xl border border-slate-200 p-3 space-y-2 dark:border-slate-700">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold">Speaker #{idx + 1}</span>
                            <button
                              type="button"
                              onClick={() =>
                                updateSelectedSectionContent({
                                  items: selectedSection.content.items.filter((_, i) => i !== idx),
                                })
                              }
                              className="text-rose-500 text-xs"
                            >
                              Remove
                            </button>
                          </div>
                          <Input
                            label="Name"
                            value={sp.name}
                            onChange={(e) => {
                              const items = [...selectedSection.content.items];
                              items[idx] = { ...sp, name: e.target.value };
                              updateSelectedSectionContent({ items });
                            }}
                          />
                          <Input
                            label="Role / Title"
                            value={sp.role || ''}
                            onChange={(e) => {
                              const items = [...selectedSection.content.items];
                              items[idx] = { ...sp, role: e.target.value };
                              updateSelectedSectionContent({ items });
                            }}
                          />
                          <div className="space-y-1">
                            <span className="text-xs font-medium">Photo</span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (!f) return;
                                uploadSectionAsset(f, (url) => {
                                  const items = [...selectedSection.content.items];
                                  items[idx] = { ...sp, photo: url };
                                  updateSelectedSectionContent({ items });
                                });
                              }}
                              className="block w-full text-xs"
                            />
                          </div>
                          <Textarea
                            label="Bio"
                            rows={2}
                            value={sp.bio || ''}
                            onChange={(e) => {
                              const items = [...selectedSection.content.items];
                              items[idx] = { ...sp, bio: e.target.value };
                              updateSelectedSectionContent({ items });
                            }}
                          />
                        </div>
                      ))}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          updateSelectedSectionContent({
                            items: [
                              ...(selectedSection.content?.items || []),
                              { name: '', role: '', photo: '', bio: '' },
                            ],
                          })
                        }
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Speaker
                      </Button>
                    </div>
                  )}

                  {selectedSection.type === 'sponsors' && (
                    <div className="space-y-3">
                      {(selectedSection.content?.items || []).map((sp, idx) => (
                        <div key={idx} className="rounded-xl border border-slate-200 p-3 space-y-2 dark:border-slate-700">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold">Sponsor #{idx + 1}</span>
                            <button
                              type="button"
                              onClick={() =>
                                updateSelectedSectionContent({
                                  items: selectedSection.content.items.filter((_, i) => i !== idx),
                                })
                              }
                              className="text-rose-500 text-xs"
                            >
                              Remove
                            </button>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <Input
                              label="Name"
                              value={sp.name}
                              onChange={(e) => {
                                const items = [...selectedSection.content.items];
                                items[idx] = { ...sp, name: e.target.value };
                                updateSelectedSectionContent({ items });
                              }}
                            />
                            <Input
                              label="Tier"
                              value={sp.tier || ''}
                              onChange={(e) => {
                                const items = [...selectedSection.content.items];
                                items[idx] = { ...sp, tier: e.target.value };
                                updateSelectedSectionContent({ items });
                              }}
                            />
                          </div>
                          <Input
                            label="Website Link (https://)"
                            value={sp.link || ''}
                            onChange={(e) => {
                              const items = [...selectedSection.content.items];
                              items[idx] = { ...sp, link: e.target.value };
                              updateSelectedSectionContent({ items });
                            }}
                          />
                          <div className="space-y-1">
                            <span className="text-xs font-medium">Logo</span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (!f) return;
                                uploadSectionAsset(f, (url) => {
                                  const items = [...selectedSection.content.items];
                                  items[idx] = { ...sp, logo: url };
                                  updateSelectedSectionContent({ items });
                                });
                              }}
                              className="block w-full text-xs"
                            />
                          </div>
                        </div>
                      ))}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          updateSelectedSectionContent({
                            items: [
                              ...(selectedSection.content?.items || []),
                              { name: '', logo: '', link: '', tier: 'Partner' },
                            ],
                          })
                        }
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Sponsor
                      </Button>
                    </div>
                  )}

                  {selectedSection.type === 'faqs' && (
                    <div className="space-y-3">
                      {(selectedSection.content?.items || []).map((item, idx) => (
                        <div key={idx} className="rounded-xl border border-slate-200 p-3 space-y-2 dark:border-slate-700">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold">FAQ #{idx + 1}</span>
                            <button
                              type="button"
                              onClick={() =>
                                updateSelectedSectionContent({
                                  items: selectedSection.content.items.filter((_, i) => i !== idx),
                                })
                              }
                              className="text-rose-500 text-xs"
                            >
                              Remove
                            </button>
                          </div>
                          <Input
                            label="Question"
                            value={item.question}
                            onChange={(e) => {
                              const items = [...selectedSection.content.items];
                              items[idx] = { ...item, question: e.target.value };
                              updateSelectedSectionContent({ items });
                            }}
                          />
                          <Textarea
                            label="Answer"
                            rows={2}
                            value={item.answer}
                            onChange={(e) => {
                              const items = [...selectedSection.content.items];
                              items[idx] = { ...item, answer: e.target.value };
                              updateSelectedSectionContent({ items });
                            }}
                          />
                        </div>
                      ))}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          updateSelectedSectionContent({
                            items: [
                              ...(selectedSection.content?.items || []),
                              { question: '', answer: '' },
                            ],
                          })
                        }
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add FAQ
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </Card>

        {/* Live Preview column */}
        <div
          className={`lg:col-span-7 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 p-2 sm:p-4 dark:border-slate-800 dark:bg-slate-950 ${
            mobilePane === 'editor' ? 'hidden lg:block' : ''
          }`}
        >
          <div className={`overflow-hidden rounded-xl bg-white transition-all duration-200 ${previewWidths[device]}`}>
            <LandingPageRenderer
              config={config}
              event={event}
              organization={user}
              isPreview
            />
          </div>
        </div>
      </div>
    </div>
  );
}
