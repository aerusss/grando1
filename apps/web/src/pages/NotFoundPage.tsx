import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

export function NotFoundPage() {
  return (
    <div className="min-h-screen grid place-items-center p-6">
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-bold text-slate-900">404</h1>
        <p className="text-slate-600">Página não encontrada.</p>
        <Button asChild>
          <Link to="/">Voltar ao painel</Link>
        </Button>
      </div>
    </div>
  );
}
