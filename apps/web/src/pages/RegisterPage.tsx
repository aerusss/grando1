import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Car } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiPost } from '@/lib/api';
import { useAuthStore } from '@/stores/auth.store';

const schema = z.object({
  tenantName: z.string().min(2),
  tenantSlug: z
    .string()
    .min(3)
    .regex(/^[a-z0-9][a-z0-9-]+[a-z0-9]$/, 'Apenas letras minúsculas, números e hífen'),
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8).regex(/[A-Z]/, 'Pelo menos 1 maiúscula').regex(/[0-9]/, 'Pelo menos 1 número'),
});

type Form = z.infer<typeof schema>;

export function RegisterPage() {
  const setSession = useAuthStore((s) => s.setSession);
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Form>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: Form) => {
    setServerError(null);
    try {
      const resp = await apiPost<{
        accessToken: string;
        refreshToken: string;
        user: import('@/stores/auth.store').AuthUser;
        tenant: import('@/stores/auth.store').AuthTenant;
      }>('/auth/register', values);
      setSession(resp.data);
      navigate('/', { replace: true });
    } catch (err) {
      const msg =
        (err as { response?: { data?: { error?: string } } }).response?.data?.error ??
        'Falha ao criar conta';
      setServerError(msg);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50">
      <div className="w-full max-w-lg bg-white rounded-xl border shadow-sm p-8 space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary text-primary-foreground grid place-items-center">
            <Car className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-semibold">Criar nova loja</h2>
            <p className="text-sm text-muted-foreground">Cadastre seu tenant + usuário admin.</p>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="tenantName">Nome da loja</Label>
              <Input id="tenantName" placeholder="Auto Premium" {...register('tenantName')} />
              {errors.tenantName && (
                <p className="text-xs text-destructive">{errors.tenantName.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="tenantSlug">Slug (subdomínio)</Label>
              <Input id="tenantSlug" placeholder="auto-premium" {...register('tenantSlug')} />
              {errors.tenantSlug && (
                <p className="text-xs text-destructive">{errors.tenantSlug.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="name">Seu nome</Label>
            <Input id="name" {...register('name')} />
            {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">E-mail</Label>
            <Input id="email" type="email" {...register('email')} />
            {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Senha</Label>
            <Input id="password" type="password" {...register('password')} />
            {errors.password && (
              <p className="text-xs text-destructive">{errors.password.message}</p>
            )}
          </div>

          {serverError && (
            <div className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md px-3 py-2">
              {serverError}
            </div>
          )}

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? 'Criando...' : 'Criar loja e entrar'}
          </Button>
        </form>

        <div className="text-sm text-center text-muted-foreground">
          Já tem conta?{' '}
          <Link to="/login" className="text-primary hover:underline font-medium">
            Entrar
          </Link>
        </div>
      </div>
    </div>
  );
}


