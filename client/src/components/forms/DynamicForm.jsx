import { useEffect, useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { buildClientDynamicAnswersSchema } from '../../lib/validators';
import { Button } from '../ui/Button';
import { Checkbox, DatePicker, Input, RadioGroup, Select, Textarea } from '../ui/FormControls';

function buildDefaultValues(fields) {
  const defaults = {};
  for (const f of fields) {
    defaults[f.id] = f.type === 'checkbox' ? [] : f.type === 'file' ? null : '';
  }
  return defaults;
}

export function DynamicForm({
  formFields = [],
  onSubmit,
  submitLabel = 'Complete Registration',
  loading = false,
  disabled = false,
  previewMode = false,
  serverErrors = [],
  primaryColor,
  buttonStyle = 'rounded',
}) {
  const sortedFields = useMemo(
    () => [...formFields].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [formFields]
  );

  const schema = useMemo(() => buildClientDynamicAnswersSchema(sortedFields), [sortedFields]);
  const [honeypot, setHoneypot] = useState('');
  const [fileMap, setFileMap] = useState({});

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: buildDefaultValues(sortedFields),
  });

  useEffect(() => {
    if (previewMode) {
      reset(buildDefaultValues(sortedFields));
    }
  }, [sortedFields, previewMode, reset]);

  // Map server validation errors (e.g. "answers.<fieldId>") onto form fields
  useEffect(() => {
    if (!Array.isArray(serverErrors) || serverErrors.length === 0) return;
    for (const err of serverErrors) {
      if (!err?.field || !err?.message) continue;
      const fieldId = err.field.startsWith('answers.') ? err.field.slice('answers.'.length) : err.field;
      setError(fieldId, { type: 'server', message: err.message });
    }
  }, [serverErrors, setError]);

  const handleFormSubmit = (values) => {
    if (previewMode) {
      toast.success('Form validation passed in preview mode');
      return;
    }
    onSubmit?.({ answers: values, fileMap, honeypot });
  };

  const buttonRadiusClass =
    buttonStyle === 'pill' ? 'rounded-full' : buttonStyle === 'square' ? 'rounded-md' : 'rounded-xl';

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4" noValidate>
      {/* Honeypot anti-bot field (hidden from assistive tech & human users) */}
      {!previewMode && (
        <div className="hidden" aria-hidden="true">
          <label htmlFor="eh-website-hp">Website</label>
          <input
            id="eh-website-hp"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
          />
        </div>
      )}

      {sortedFields.map((field) => {
        const errorMsg = errors[field.id]?.message;

        switch (field.type) {
          case 'textarea':
            return (
              <Textarea
                key={field.id}
                label={field.label}
                required={field.required}
                placeholder={field.placeholder}
                hint={field.helpText}
                error={errorMsg}
                {...register(field.id)}
              />
            );

          case 'select':
            return (
              <Select
                key={field.id}
                label={field.label}
                required={field.required}
                placeholder={field.placeholder || 'Select an option'}
                options={field.options || []}
                hint={field.helpText}
                error={errorMsg}
                {...register(field.id)}
              />
            );

          case 'radio':
            return (
              <Controller
                key={field.id}
                control={control}
                name={field.id}
                render={({ field: rhfField }) => (
                  <RadioGroup
                    name={field.id}
                    label={field.label}
                    required={field.required}
                    hint={field.helpText}
                    error={errorMsg}
                    options={field.options || []}
                    value={rhfField.value}
                    onChange={rhfField.onChange}
                  />
                )}
              />
            );

          case 'checkbox':
            return (
              <Controller
                key={field.id}
                control={control}
                name={field.id}
                render={({ field: rhfField }) => {
                  const selected = Array.isArray(rhfField.value) ? rhfField.value : [];
                  const toggle = (opt) => {
                    if (selected.includes(opt)) {
                      rhfField.onChange(selected.filter((v) => v !== opt));
                    } else {
                      rhfField.onChange([...selected, opt]);
                    }
                  };
                  return (
                    <fieldset className="space-y-2">
                      <legend className="text-sm font-medium text-slate-700 dark:text-slate-200">
                        {field.label}
                        {field.required && <span className="ml-1 text-rose-500">*</span>}
                      </legend>
                      <div className="space-y-2">
                        {(field.options || []).map((opt) => (
                          <Checkbox
                            key={opt}
                            label={opt}
                            checked={selected.includes(opt)}
                            onChange={() => toggle(opt)}
                          />
                        ))}
                      </div>
                      {field.helpText && !errorMsg && (
                        <p className="text-xs text-slate-500">{field.helpText}</p>
                      )}
                      {errorMsg && (
                        <p role="alert" className="text-xs font-medium text-rose-600">
                          {errorMsg}
                        </p>
                      )}
                    </fieldset>
                  );
                }}
              />
            );

          case 'date':
            return (
              <DatePicker
                key={field.id}
                label={field.label}
                required={field.required}
                hint={field.helpText}
                error={errorMsg}
                {...register(field.id)}
              />
            );

          case 'file':
            return (
              <div key={field.id} className="space-y-1.5">
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                  {field.label}
                  {field.required && <span className="ml-1 text-rose-500">*</span>}
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={(e) => {
                    const file = e.target.files?.[0] || null;
                    setFileMap((prev) => ({ ...prev, [field.id]: file }));
                    setValue(field.id, file ? file.name : '', { shouldValidate: true });
                  }}
                  className="block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100"
                />
                {field.helpText && !errorMsg && (
                  <p className="text-xs text-slate-500">{field.helpText}</p>
                )}
                {errorMsg && (
                  <p role="alert" className="text-xs font-medium text-rose-600">
                    {errorMsg}
                  </p>
                )}
              </div>
            );

          case 'number':
            return (
              <Input
                key={field.id}
                type="number"
                label={field.label}
                required={field.required}
                placeholder={field.placeholder}
                hint={field.helpText}
                error={errorMsg}
                {...register(field.id)}
              />
            );

          case 'email':
            return (
              <Input
                key={field.id}
                type="email"
                label={field.label}
                required={field.required}
                placeholder={field.placeholder}
                hint={field.helpText}
                error={errorMsg}
                {...register(field.id)}
              />
            );

          case 'phone':
            return (
              <Input
                key={field.id}
                type="tel"
                label={field.label}
                required={field.required}
                placeholder={field.placeholder}
                hint={field.helpText}
                error={errorMsg}
                {...register(field.id)}
              />
            );

          case 'text':
          default:
            return (
              <Input
                key={field.id}
                type="text"
                label={field.label}
                required={field.required}
                placeholder={field.placeholder}
                hint={field.helpText}
                error={errorMsg}
                {...register(field.id)}
              />
            );
        }
      })}

      <div className="pt-2">
        <Button
          type="submit"
          size="lg"
          loading={loading}
          disabled={disabled}
          style={primaryColor ? { backgroundColor: primaryColor } : undefined}
          className={`w-full ${buttonRadiusClass}`}
        >
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
