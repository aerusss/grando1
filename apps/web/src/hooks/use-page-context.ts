import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useAssistantStore } from '@/stores/assistant.store';

const PAGE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/dashboard': 'Dashboard',
  '/vehicles': 'Estoque de Veículos',
  '/leads': 'CRM — Leads',
  '/customers': 'Clientes',
  '/deals': 'Negócios',
  '/finance': 'Financeiro',
  '/campaigns': 'Campanhas e Anúncios',
  '/automations': 'Automações',
  '/learning': 'Aprendizagem IA',
  '/settings': 'Configurações',
  '/pipeline': 'Pipeline',
};

export function usePageContext() {
  const location = useLocation();
  const setPageContext = useAssistantStore((s) => s.setPageContext);

  useEffect(() => {
    const route = location.pathname;

    const vehicleMatch = route.match(/^\/vehicles\/([^/]+)$/);
    const leadMatch = route.match(/^\/leads\/([^/]+)$/);
    const customerMatch = route.match(/^\/customers\/([^/]+)$/);

    let context = {
      route,
      title: PAGE_TITLES[route] ?? 'AutoCRM',
      entityId: undefined as string | undefined,
      entityType: undefined as 'vehicle' | 'lead' | 'customer' | undefined,
    };

    if (vehicleMatch) {
      context = {
        ...context,
        title: 'Detalhe do Veículo',
        entityId: vehicleMatch[1],
        entityType: 'vehicle',
      };
    } else if (leadMatch) {
      context = {
        ...context,
        title: 'Detalhe do Lead',
        entityId: leadMatch[1],
        entityType: 'lead',
      };
    } else if (customerMatch) {
      context = {
        ...context,
        title: 'Detalhe do Cliente',
        entityId: customerMatch[1],
        entityType: 'customer',
      };
    }

    setPageContext(context);
  }, [location.pathname, setPageContext]);
}
