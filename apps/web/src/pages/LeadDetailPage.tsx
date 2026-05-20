import { Link, useParams } from 'react-router-dom';
import { formatCurrency, formatPhoneBR } from '@autocrm/shared';
import { PageHeader } from '@/components/ui/PageHeader';
import { SourceBadge } from '@/components/ui/SourceBadge';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ScoreThermometer } from '@/components/leads/ScoreThermometer';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useLead } from '@/hooks/use-leads';

export function LeadDetailPage() {
  const { id = '' } = useParams();
  const { data, isLoading } = useLead(id);
  const lead = data?.data;

  if (isLoading) return <LoadingSkeleton rows={6} />;
  if (!lead) {
    return (
      <div className="text-center py-12">
        <p className="text-slate-500">Lead não encontrado.</p>
        <Link to="/leads" className="text-sky-600 text-sm mt-2 inline-block">
          Voltar ao CRM
        </Link>
      </div>
    );
  }

  const wa = lead.whatsapp ?? lead.phone;

  return (
    <div className="space-y-6">
      <PageHeader
        title={lead.name}
        subtitle={formatPhoneBR(lead.phone)}
        actions={
          <div className="flex gap-2">
            <Button variant="outline" asChild>
              <a href={`https://wa.me/55${wa.replace(/\D/g, '')}`} target="_blank" rel="noreferrer">
                WhatsApp
              </a>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/leads">Voltar</Link>
            </Button>
          </div>
        }
      />

      <div className="grid lg:grid-cols-5 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                Status <StatusBadge status={lead.status} type="lead" />
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <SourceBadge source={lead.source} />
              {lead.budget && <p>Orçamento: <strong>{formatCurrency(lead.budget)}</strong></p>}
              {lead.interest && <p>Interesse: {lead.interest}</p>}
              {lead.aiReasoning && <p className="text-slate-600">{lead.aiReasoning}</p>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Score</CardTitle>
            </CardHeader>
            <CardContent>
              <ScoreThermometer score={lead.aiScore ?? lead.score} classification={lead.aiClassification} />
            </CardContent>
          </Card>
        </div>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Timeline</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-500">
            <p>Registre ligações, WhatsApp e visitas após conectar o backend.</p>
            {lead.notes && (
              <p className="mt-4 text-slate-700 whitespace-pre-wrap">{lead.notes}</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
