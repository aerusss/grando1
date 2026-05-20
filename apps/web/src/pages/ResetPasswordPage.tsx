import { Link, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ResetPasswordSchema } from '@autocrm/shared/schemas';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { IS_MOCK_MODE } from '@/lib/use-mock-mode';

type Form = { token: string; password: string };

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';

  const { register, handleSubmit, formState: { isSubmitting, isSubmitSuccessful } } = useForm<Form>({
    resolver: zodResolver(ResetPasswordSchema),
    defaultValues: { token },
  });

  const onSubmit = async () => {
    if (IS_MOCK_MODE) return;
  };

  if (isSubmitSuccessful) {
    return (
      <div className="min-h-screen grid place-items-center p-6">
        <div className="text-center space-y-4">
          <h1 className="text-xl font-semibold">Senha atualizada</h1>
          <Link to="/login" className="text-sky-600 hover:underline">
            Ir para login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen grid place-items-center p-6 bg-slate-50">
      <form onSubmit={handleSubmit(onSubmit)} className="max-w-md w-full bg-white rounded-lg border p-8 space-y-4">
        <h1 className="text-xl font-semibold">Nova senha</h1>
        <input type="hidden" {...register('token')} />
        <div className="space-y-2">
          <Label htmlFor="password">Nova senha</Label>
          <Input id="password" type="password" {...register('password')} />
        </div>
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          Redefinir senha
        </Button>
      </form>
    </div>
  );
}
