import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { authApi } from '../api/authApi';
import { applyServerErrorsToForm, getErrorMessage } from '../api/client';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { Input, Textarea } from '../components/ui/FormControls';
import { ImageUploader } from '../components/ui/ImageUploader';
import { useAuth } from '../context/AuthContext';
import { changePasswordSchema, profileSchema } from '../lib/validators';

export function OrgProfilePage() {
  const { user, setUser } = useAuth();
  const [logoFile, setLogoFile] = useState(null);
  const [removeLogo, setRemoveLogo] = useState(false);

  const profileForm = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user?.name || '',
      phone: user?.phone || '',
      description: user?.description || '',
    },
  });

  const passwordForm = useForm({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const onSaveProfile = async (values) => {
    const fd = new FormData();
    fd.append('name', values.name);
    fd.append('phone', values.phone || '');
    fd.append('description', values.description || '');
    if (logoFile) {
      fd.append('logo', logoFile);
    } else if (removeLogo) {
      fd.append('removeLogo', 'true');
    }

    try {
      const updated = await authApi.updateProfile(fd);
      setUser(updated);
      setLogoFile(null);
      setRemoveLogo(false);
      toast.success('Organization profile updated');
    } catch (err) {
      applyServerErrorsToForm(err, profileForm.setError);
      toast.error(getErrorMessage(err, 'Failed to update profile'));
    }
  };

  const onChangePassword = async (values) => {
    try {
      await authApi.changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      passwordForm.reset();
      toast.success('Password updated successfully');
    } catch (err) {
      applyServerErrorsToForm(err, passwordForm.setError);
      toast.error(getErrorMessage(err, 'Could not change password'));
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Organization Profile
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Manage your public organizer identity and security credentials
        </p>
      </div>

      <Card>
        <CardHeader title="Organization Details" description={`Account Email: ${user?.email}`} />
        <form onSubmit={profileForm.handleSubmit(onSaveProfile)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Organization Name"
              required
              error={profileForm.formState.errors.name?.message}
              {...profileForm.register('name')}
            />
            <Input
              label="Phone Number"
              error={profileForm.formState.errors.phone?.message}
              {...profileForm.register('phone')}
            />
          </div>

          <Textarea
            label="Description"
            rows={3}
            error={profileForm.formState.errors.description?.message}
            {...profileForm.register('description')}
          />

          <ImageUploader
            label="Organization Logo"
            valueUrl={removeLogo ? '' : user?.logoUrl}
            maxMb={2}
            aspectClass="aspect-[3/1]"
            onSelectFile={(f) => {
              setLogoFile(f);
              setRemoveLogo(false);
            }}
            onRemove={() => {
              setLogoFile(null);
              setRemoveLogo(true);
            }}
          />

          <div className="flex justify-end">
            <Button type="submit" loading={profileForm.formState.isSubmitting}>
              Save Profile
            </Button>
          </div>
        </form>
      </Card>

      <Card>
        <CardHeader title="Change Password" description="Update your account password" />
        <form onSubmit={passwordForm.handleSubmit(onChangePassword)} className="space-y-4">
          <Input
            label="Current Password"
            type="password"
            required
            error={passwordForm.formState.errors.currentPassword?.message}
            {...passwordForm.register('currentPassword')}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="New Password"
              type="password"
              required
              error={passwordForm.formState.errors.newPassword?.message}
              {...passwordForm.register('newPassword')}
            />
            <Input
              label="Confirm New Password"
              type="password"
              required
              error={passwordForm.formState.errors.confirmPassword?.message}
              {...passwordForm.register('confirmPassword')}
            />
          </div>
          <div className="flex justify-end">
            <Button type="submit" variant="outline" loading={passwordForm.formState.isSubmitting}>
              Update Password
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
