import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, UserPlus } from 'lucide-react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { applyServerErrorsToForm, getErrorMessage } from '../api/client';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input, Textarea } from '../components/ui/FormControls';
import { ImageUploader } from '../components/ui/ImageUploader';
import { useAuth } from '../context/AuthContext';
import { signupSchema } from '../lib/validators';

export function SignupPage() {
  const { register: registerOrg } = useAuth();
  const navigate = useNavigate();
  const [logoFile, setLogoFile] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState('');

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(signupSchema),
    defaultValues: { name: '', email: '', phone: '', password: '', description: '' },
  });

  const onSubmit = async (values) => {
    setFormError('');
    const formData = new FormData();
    formData.append('name', values.name);
    formData.append('email', values.email);
    formData.append('phone', values.phone || '');
    formData.append('password', values.password);
    formData.append('description', values.description || '');
    if (logoFile) {
      formData.append('logo', logoFile);
    }

    try {
      await registerOrg(formData);
      toast.success('Organization account created!');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      applyServerErrorsToForm(err, setError);
      setFormError(getErrorMessage(err, 'Could not complete sign up'));
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-12 sm:px-6">
      <div className="mx-auto w-full max-w-lg space-y-6">
        <div className="text-center">
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center gap-2 font-bold text-xl text-slate-900"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white text-sm font-bold">
              E
            </span>
            EventHub
          </Link>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
            Create your organization account
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Start publishing free events and collecting registrations in minutes
          </p>
        </div>

        <Card>
          {formError && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700"
            >
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <Input
              label="Organization Name"
              required
              placeholder="Acme Tech Community"
              error={errors.name?.message}
              {...register('name')}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Work Email"
                type="email"
                required
                placeholder="hello@acme.org"
                error={errors.email?.message}
                {...register('email')}
              />
              <Input
                label="Phone Number"
                type="tel"
                placeholder="+91 9876543210"
                error={errors.phone?.message}
                {...register('phone')}
              />
            </div>

            <Input
              label="Password"
              type={showPassword ? 'text' : 'password'}
              required
              hint="Minimum 8 characters with at least 1 letter and 1 number"
              placeholder="Create a strong password"
              error={errors.password?.message}
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-500 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              }
              {...register('password')}
            />

            <Textarea
              label="Short Description"
              rows={2}
              placeholder="Tell attendees what your organization hosts..."
              error={errors.description?.message}
              {...register('description')}
            />

            <ImageUploader
              label="Organization Logo (optional)"
              maxMb={2}
              aspectClass="aspect-[3/1]"
              onSelectFile={(file) => setLogoFile(file)}
              onRemove={() => setLogoFile(null)}
            />

            <Button type="submit" className="w-full" loading={isSubmitting}>
              <UserPlus className="h-4 w-4" />
              Create Account
            </Button>
          </form>
        </Card>

        <p className="text-center text-sm text-slate-700">
          Already have an account?{' '}
          <Link
            to="/login"
            className="inline-flex min-h-[40px] items-center font-semibold text-indigo-600 hover:text-indigo-700 px-1"
          >
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
