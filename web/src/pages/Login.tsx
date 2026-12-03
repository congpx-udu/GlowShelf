import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { loginSchema, type LoginInput } from '@glowshelf/shared';
import { CircleAlert } from 'lucide-react';
import { Button } from '../components/Button';
import { Field, PasswordField } from '../components/Field';
import { AuthLayout, safeNext } from '../components/AuthLayout';
import { ApiError } from '../lib/api';
import { useLogin, useMe } from '../lib/queries';
import { setupZodVi } from '../lib/zodVi';

// Thông báo validate tiếng Việt: gọi ở mọi trang có form (zod nằm trong chunk lazy, không ở bundle chính).
setupZodVi();

export default function Login() {
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const navigate = useNavigate();
  const me = useMe();
  const login = useLogin();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema), mode: 'onBlur' });

  if (me.data) return <Navigate to={next} replace />;

  const serverError =
    login.error instanceof ApiError && login.error.code === 'invalid-credentials'
      ? 'Email hoặc mật khẩu không đúng.'
      : login.error
        ? 'Không đăng nhập được. Vui lòng thử lại.'
        : null;

  return (
    <AuthLayout title="Đăng nhập">
      <form
        noValidate
        className="flex flex-col gap-md"
        onSubmit={handleSubmit((values) => login.mutate(values, { onSuccess: () => navigate(next, { replace: true }) }))}
      >
        {serverError && (
          <p role="alert" className="m-0 flex items-start gap-sm rounded-lg border border-destructive/40 bg-destructive-soft p-md text-sm text-destructive-strong">
            <CircleAlert aria-hidden="true" className="mt-[0.1rem] size-4 shrink-0" />
            {serverError}
          </p>
        )}
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <PasswordField
          label="Mật khẩu"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <Button type="submit" className="mt-sm w-full" loading={login.isPending}>
          {login.isPending ? 'Đang đăng nhập…' : 'Đăng nhập'}
        </Button>
      </form>
      <p className="mb-0 mt-md text-center text-sm text-muted-foreground">
        Chưa có tài khoản?{' '}
        <Link to="/register" className="inline-flex min-h-touch items-center font-semibold text-primary-strong underline decoration-primary-strong/40 underline-offset-4 hover:decoration-primary-strong">
          Đăng ký
        </Link>
      </p>
    </AuthLayout>
  );
}
