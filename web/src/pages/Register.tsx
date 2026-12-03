import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { registerSchema, type RegisterInput } from '@glowshelf/shared';
import { CircleAlert } from 'lucide-react';
import { Button } from '../components/Button';
import { Field, PasswordField } from '../components/Field';
import { AuthLayout } from '../components/AuthLayout';
import { ApiError } from '../lib/api';
import { useMe, useRegister } from '../lib/queries';
import { setupZodVi } from '../lib/zodVi';

// Thông báo validate tiếng Việt: gọi ở mọi trang có form (zod nằm trong chunk lazy, không ở bundle chính).
setupZodVi();

export default function Register() {
  const navigate = useNavigate();
  const me = useMe();
  const signUp = useRegister();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<RegisterInput>({ resolver: zodResolver(registerSchema), mode: 'onBlur' });

  if (me.data) return <Navigate to="/tu-do" replace />;

  const onSubmit = (values: RegisterInput) =>
    signUp.mutate(values, {
      onSuccess: () => navigate('/tu-do', { replace: true }),
      onError: (err) => {
        if (err instanceof ApiError && err.code === 'email-taken') {
          setError('email', { message: 'Email này đã được đăng ký.' }, { shouldFocus: true });
        }
      },
    });

  const showGenericError = signUp.error && !(signUp.error instanceof ApiError && signUp.error.code === 'email-taken');

  return (
    <AuthLayout title="Đăng ký">
      <form noValidate className="flex flex-col gap-md" onSubmit={handleSubmit(onSubmit)}>
        {showGenericError && (
          <p role="alert" className="m-0 flex items-start gap-sm rounded-lg border border-destructive/40 bg-destructive-soft p-md text-sm text-destructive-strong">
            <CircleAlert aria-hidden="true" className="mt-[0.1rem] size-4 shrink-0" />
            Không đăng ký được. Vui lòng thử lại.
          </p>
        )}
        <Field label="Tên hiển thị" autoComplete="name" error={errors.name?.message} {...register('name')} />
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <PasswordField
          label="Mật khẩu (tối thiểu 8 ký tự)"
          autoComplete="new-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <Button type="submit" className="mt-sm w-full" loading={signUp.isPending}>
          {signUp.isPending ? 'Đang tạo tài khoản…' : 'Tạo tài khoản'}
        </Button>
      </form>
      <p className="mb-0 mt-md text-center text-sm text-muted-foreground">
        Đã có tài khoản?{' '}
        <Link to="/login" className="inline-flex min-h-touch items-center font-semibold text-primary-strong underline decoration-primary-strong/40 underline-offset-4 hover:decoration-primary-strong">
          Đăng nhập
        </Link>
      </p>
    </AuthLayout>
  );
}
