import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ForgotPasswordSchema } from '@autocrm/shared/schemas';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { IS_MOCK_MODE } from '@/lib/use-mock-mode';

type Form = { email: string; tenantSlug: string };

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const { register, handleSubmit, formState: { isSubmitting } } = useForm<Form>({
    resolver: zodResolver(ForgotPasswordSchema),
    defaultValues: { tenantSlug: 'auto-sucesso' },
  });

  const onSubmit = async () => {
    if (IS_MOCK_MODE) {
      setSent(true);
      return;
    }
    setSent(true);
  };

  if (sent) {
    return (
      <div className="min-h-screen grid place-items-center p-6 bg-slate-50">
        <div className="max-w-md w-full bg-white rounded-lg border p-8 text-center space-y-4">
          <h1 className="text-xl font-semibold">Verifique seu e-mail</h1>
          <p className="text-sm text-slate-600">
            Se o e-mail existir, enviamos instruções para redefinir sua senha.
          </p>
          <Link to="/login" className="text-sky-600 text-sm hover:underline">
            Voltar ao login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen grid place-items-center p-6 bg-slate-50">
      <form onSubmit={handleSubmit(onSubmit)} className="max-w-md w-full bg-white rounded-lg border p-8 space-y-4">
        <h1 className="text-xl font-semibold">Esqueci minha senha</h1>
        <div className="space-y-2">
          <Label htmlFor="tenantSlug">Loja (slug)</Label>
          <Input id="tenantSlug" {...register('tenantSlug')} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">E-mail</Label>
          <Input id="email" type="email" {...register('email')} />
        </div>
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          Enviar link
        </Button>
        <Link to="/login" className="block text-center text-sm text-sky-600 hover:underline">
          Voltar
        </Link>
      </form>
    </div>
  );
}
