import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { applyServerErrorsToForm, getErrorMessage } from '../api/client';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/FormControls';
import { useAuth } from '../context/AuthContext';
import { loginSchema } from '../lib/validators';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState('');

  const from = location.state?.from?.pathname || '/dashboard';
  const isExpired = searchParams.get('expired') === '1';

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values) => {
    setFormError('');
    try {
      const org = await login(values);
      toast.success(`Welcome back, ${org.name}`);
      navigate(org.role === 'admin' && from === '/dashboard' ? '/dashboard' : from, {
        replace: true,
      });
    } catch (err) {
      applyServerErrorsToForm(err, setError);
      setFormError(getErrorMessage(err, 'Invalid email or password'));
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-12 sm:px-6">
      <div className="mx-auto w-full max-w-md space-y-5">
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
            Sign in to your organization
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage your events, landing pages, and participants
          </p>
        </div>

        <Card>
          {isExpired && !formError && (
            <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-800">
              Your session expired. Please sign in again to continue.
            </div>
          )}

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
              label="Organization Email"
              type="email"
              required
              autoComplete="email"
              placeholder="events@acme.org"
              error={errors.email?.message}
              {...register('email')}
            />

            <Input
              label="Password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              placeholder="Enter your password"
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

            <Button type="submit" className="w-full" loading={isSubmitting}>
              <Lock className="h-4 w-4" />
              Sign In
            </Button>
          </form>
        </Card>

        <p className="text-center text-sm text-slate-700">
          New to EventHub?{' '}
          <Link
            to="/signup"
            className="inline-flex min-h-[40px] items-center font-semibold text-indigo-600 hover:text-indigo-700 px-1"
          >
            Create an organization account
          </Link>
        </p>
      </div>
    </div>
  );
}
