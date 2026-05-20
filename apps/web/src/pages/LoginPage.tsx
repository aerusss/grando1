import { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { LoginSchema, type LoginInput } from '@autocrm/shared/schemas';
import { Car, LogIn } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useLogin } from '@/hooks/use-auth';
import { IS_MOCK_MODE } from '@/lib/use-mock-mode';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const login = useLogin();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(LoginSchema),
    defaultValues: { tenantSlug: 'auto-sucesso', email: 'admin@demo.com', password: 'Demo@123' },
  });

  const onSubmit = async (values: LoginInput) => {
    setServerError(null);
    try {
      await login.mutateAsync(values);
      const from = (location.state as { from?: string } | null)?.from ?? '/';
      navigate(from, { replace: true });
    } catch (err) {
      const msg =
        (err as { response?: { data?: { error?: string } } }).response?.data?.error ??
        'Falha ao autenticar';
      setServerError(msg);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <div className="hidden lg:flex flex-col justify-between bg-gradient-to-br from-sky-500 via-sky-600 to-sky-800 text-white p-12">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-white/15 grid place-items-center">
            <Car className="w-6 h-6" />
          </div>
          <span className="text-xl font-semibold">AutoCRM</span>
        </div>
        <div className="max-w-md">
          <h1 className="text-4xl font-bold leading-tight">
            A operação completa da sua loja em uma única plataforma.
          </h1>
          <p className="mt-4 text-sky-100">
            Estoque, CRM, financeiro, anúncios, automações e BI — orientados por dados e IA.
          </p>
        </div>
        <div className="text-xs text-sky-200">© AutoCRM — multi-tenant SaaS</div>
      </div>

      <div className="flex items-center justify-center p-6 lg:p-12 bg-white">
        <div className="w-full max-w-md space-y-6">
          <div>
            <h2 className="text-2xl font-semibold">Entrar</h2>
            <p className="text-sm text-muted-foreground mt-1">Acesse o painel da sua loja.</p>
            {IS_MOCK_MODE && (
              <p className="text-xs text-amber-600 mt-2 bg-amber-50 border border-amber-200 rounded px-2 py-1">
                Modo mock ativo — qualquer login funciona sem backend.
              </p>
            )}
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="tenantSlug">Loja (slug)</Label>
              <Input id="tenantSlug" placeholder="auto-sucesso" {...register('tenantSlug')} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">E-mail</Label>
              <Input id="email" type="email" autoComplete="email" {...register('email')} />
              {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Senha</Label>
              <Input id="password" type="password" autoComplete="current-password" {...register('password')} />
              {errors.password && (
                <p className="text-xs text-destructive">{errors.password.message}</p>
              )}
            </div>

            <div className="text-right">
              <Link to="/forgot-password" className="text-sm text-sky-600 hover:underline">
                Esqueci minha senha
              </Link>
            </div>

            {serverError && (
              <div className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md px-3 py-2">
                {serverError}
              </div>
            )}

            <Button type="submit" className="w-full" disabled={isSubmitting || login.isPending}>
              <LogIn className="w-4 h-4 mr-2" />
              {isSubmitting || login.isPending ? 'Entrando...' : 'Entrar'}
            </Button>
          </form>

          <div className="text-sm text-center text-muted-foreground">
            Ainda não tem conta?{' '}
            <Link to="/register" className="text-primary hover:underline font-medium">
              Criar uma loja
            </Link>
          </div>

          <div className="text-xs text-slate-400 text-center border-t pt-4">
            Demo: <span className="font-mono">admin@demo.com</span> /{' '}
            <span className="font-mono">Demo@123</span> · slug{' '}
            <span className="font-mono">auto-sucesso</span>
          </div>
        </div>
      </div>
    </div>
  );
}
