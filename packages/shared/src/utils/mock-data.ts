import type { Automation } from '../types/automation.types.js';
import type { Campaign } from '../types/campaign.types.js';
import type { Customer } from '../types/customer.types.js';
import type { DashboardOverview, BusinessInsight } from '../types/dashboard.types.js';
import type { Deal } from '../types/deal.types.js';
import type { CashflowItem, Commission, FinancialTransaction } from '../types/finance.types.js';
import type { Lead, LeadConversionStats, LeadFunnelStats } from '../types/lead.types.js';
import type { Tenant } from '../types/tenant.types.js';
import type { User } from '../types/user.types.js';
import type { Vehicle } from '../types/vehicle.types.js';
import { calculateMargin } from './vehicle-utils.js';

const now = new Date().toISOString();
const tenantId = 'tenant_demo_001';

export const MOCK_TENANT: Tenant = {
  id: tenantId,
  name: 'Auto Sucesso',
  slug: 'auto-sucesso',
  plan: 'PRO',
  logoUrl: null,
  primaryColor: '#0ea5e9',
  customDomain: null,
  isActive: true,
  settings: {
    commissionRate: 1.0,
    vehicleAlertDays: 30,
    workingHoursStart: '08:00',
    workingHoursEnd: '18:00',
    whatsappEnabled: true,
    emailEnabled: true,
    currency: 'BRL',
    timezone: 'America/Sao_Paulo',
  },
  createdAt: now,
  updatedAt: now,
};

export const MOCK_USER: User = {
  id: 'user_admin_001',
  tenantId,
  storeId: 'store_001',
  name: 'Carlos Administrador',
  email: 'admin@demo.com',
  role: 'ADMIN',
  avatar: null,
  phone: '11999990001',
  isActive: true,
  lastLoginAt: now,
  createdAt: now,
  updatedAt: now,
};

export const MOCK_SALESPERSON: User = {
  id: 'user_sales_001',
  tenantId,
  storeId: 'store_001',
  name: 'João Vendedor',
  email: 'joao@demo.com',
  role: 'SALESPERSON',
  avatar: null,
  phone: '11988880002',
  isActive: true,
  lastLoginAt: now,
  createdAt: now,
  updatedAt: now,
};

function vehicle(
  partial: Pick<Vehicle, 'id' | 'brand' | 'model' | 'year' | 'status' | 'purchasePrice' | 'salePrice' | 'daysInStock' | 'fuelType' | 'transmission' | 'mileage'> &
    Partial<Vehicle>,
): Vehicle {
  const margin = calculateMargin(partial.purchasePrice, partial.salePrice);
  return {
    tenantId,
    storeId: 'store_001',
    version: 'Completo',
    plate: 'ABC1D23',
    chassis: null,
    color: 'Prata',
    fipeCode: null,
    fipePrice: partial.salePrice * 0.95,
    description: null,
    aiDescription: null,
    aiSuggestedPrice: null,
    doors: 4,
    seats: 5,
    engineSize: '2.0',
    features: ['Ar condicionado', 'Direção elétrica'],
    entryDate: new Date(Date.now() - partial.daysInStock * 86400000).toISOString(),
    saleDate: partial.status === 'SOLD' ? now : null,
    isHighlighted: false,
    views: 42,
    photos: [
      {
        id: `photo_${partial.id}`,
        vehicleId: partial.id,
        url: `https://picsum.photos/seed/${partial.id}/800/600`,
        thumbnailUrl: `https://picsum.photos/seed/${partial.id}/400/300`,
        r2Key: null,
        order: 0,
        isCover: true,
        createdAt: now,
      },
    ],
    createdAt: now,
    updatedAt: now,
    margin,
    ...partial,
  };
}

export const MOCK_VEHICLES: Vehicle[] = [
  vehicle({ id: 'v1', brand: 'Honda', model: 'Civic', year: 2021, status: 'AVAILABLE', purchasePrice: 85000, salePrice: 98900, daysInStock: 35, fuelType: 'FLEX', transmission: 'AUTOMATIC', mileage: 42000 }),
  vehicle({ id: 'v2', brand: 'Volkswagen', model: 'Polo', year: 2022, status: 'AVAILABLE', purchasePrice: 62000, salePrice: 72900, daysInStock: 42, fuelType: 'FLEX', transmission: 'AUTOMATIC', mileage: 28000 }),
  vehicle({ id: 'v3', brand: 'Toyota', model: 'Corolla', year: 2020, status: 'RESERVED', purchasePrice: 92000, salePrice: 105900, daysInStock: 12, fuelType: 'FLEX', transmission: 'CVT', mileage: 55000 }),
  vehicle({ id: 'v4', brand: 'Fiat', model: 'Argo', year: 2023, status: 'AVAILABLE', purchasePrice: 48000, salePrice: 56900, daysInStock: 8, fuelType: 'FLEX', transmission: 'MANUAL', mileage: 15000 }),
  vehicle({ id: 'v5', brand: 'Jeep', model: 'Compass', year: 2021, status: 'PREPARATION', purchasePrice: 110000, salePrice: 128900, daysInStock: 5, fuelType: 'DIESEL', transmission: 'AUTOMATIC', mileage: 38000 }),
  vehicle({ id: 'v6', brand: 'Hyundai', model: 'HB20', year: 2022, status: 'AVAILABLE', purchasePrice: 52000, salePrice: 61900, daysInStock: 18, fuelType: 'FLEX', transmission: 'AUTOMATIC', mileage: 22000 }),
  vehicle({ id: 'v7', brand: 'Chevrolet', model: 'Onix', year: 2023, status: 'AVAILABLE', purchasePrice: 55000, salePrice: 64900, daysInStock: 14, fuelType: 'FLEX', transmission: 'AUTOMATIC', mileage: 12000 }),
  vehicle({ id: 'v8', brand: 'Nissan', model: 'Kicks', year: 2020, status: 'SOLD', purchasePrice: 78000, salePrice: 89900, daysInStock: 60, fuelType: 'FLEX', transmission: 'CVT', mileage: 48000 }),
  vehicle({ id: 'v9', brand: 'Renault', model: 'Kwid', year: 2022, status: 'AVAILABLE', purchasePrice: 38000, salePrice: 45900, daysInStock: 22, fuelType: 'FLEX', transmission: 'MANUAL', mileage: 31000 }),
  vehicle({ id: 'v10', brand: 'BMW', model: '320i', year: 2019, status: 'CONSIGNMENT', purchasePrice: 145000, salePrice: 169900, daysInStock: 25, fuelType: 'GASOLINE', transmission: 'AUTOMATIC', mileage: 62000 }),
];

export const MOCK_CUSTOMERS: Customer[] = [
  { id: 'c1', tenantId, name: 'Maria Silva', cpfCnpj: '123.456.789-09', email: 'maria@email.com', phone: '11987654321', whatsapp: '11987654321', birthDate: null, address: 'Rua das Flores, 100', city: 'São Paulo', state: 'SP', zip: '01310-100', type: 'INDIVIDUAL', tags: ['VIP'], notes: null, isActive: true, createdAt: now, updatedAt: now },
  { id: 'c2', tenantId, name: 'Pedro Santos', cpfCnpj: '987.654.321-00', email: 'pedro@email.com', phone: '11976543210', whatsapp: null, birthDate: null, address: null, city: 'Guarulhos', state: 'SP', zip: null, type: 'INDIVIDUAL', tags: [], notes: null, isActive: true, createdAt: now, updatedAt: now },
  { id: 'c3', tenantId, name: 'Transportes ABC Ltda', cpfCnpj: '12.345.678/0001-90', email: 'contato@abc.com.br', phone: '1133334444', whatsapp: '11999998888', birthDate: null, address: 'Av. Paulista, 500', city: 'São Paulo', state: 'SP', zip: '01311-000', type: 'COMPANY', tags: ['frota'], notes: 'Cliente corporativo', isActive: true, createdAt: now, updatedAt: now },
  { id: 'c4', tenantId, name: 'Ana Costa', cpfCnpj: '111.222.333-44', email: null, phone: '11965432109', whatsapp: '11965432109', birthDate: null, address: null, city: 'Osasco', state: 'SP', zip: null, type: 'INDIVIDUAL', tags: [], notes: null, isActive: true, createdAt: now, updatedAt: now },
  { id: 'c5', tenantId, name: 'Roberto Lima', cpfCnpj: '555.666.777-88', email: 'roberto@email.com', phone: '11954321098', whatsapp: null, birthDate: null, address: null, city: 'Santo André', state: 'SP', zip: null, type: 'INDIVIDUAL', tags: ['retorno'], notes: null, isActive: true, createdAt: now, updatedAt: now },
];

function lead(partial: Partial<Lead> & Pick<Lead, 'id' | 'name' | 'phone' | 'source' | 'status' | 'score' | 'aiClassification'>): Lead {
  const v = partial.vehicleId ? MOCK_VEHICLES.find((x) => x.id === partial.vehicleId) ?? null : null;
  return {
    tenantId,
    customerId: partial.customerId ?? 'c1',
    vehicleId: partial.vehicleId ?? null,
    assigneeId: MOCK_SALESPERSON.id,
    email: partial.email ?? null,
    whatsapp: partial.phone,
    utmSource: null,
    utmMedium: null,
    utmCampaign: null,
    interest: partial.interest ?? (v ? `${v.brand} ${v.model}` : null),
    budget: partial.budget ?? null,
    aiScore: partial.score,
    aiReasoning: partial.aiReasoning ?? 'Score calculado com base em engajamento e perfil.',
    notes: null,
    nextFollowUp: new Date(Date.now() + 86400000).toISOString(),
    isArchived: false,
    assignee: MOCK_SALESPERSON,
    customer: MOCK_CUSTOMERS[0]!,
    vehicle: v,
    createdAt: now,
    updatedAt: now,
    ...partial,
  };
}

export const MOCK_LEADS: Lead[] = [
  lead({ id: 'l1', name: 'Fernanda Oliveira', phone: '11999001122', source: 'META_ADS', status: 'NEW', score: 78, aiClassification: 'HOT', budget: 95000, vehicleId: 'v1' }),
  lead({ id: 'l2', name: 'Lucas Mendes', phone: '11988002233', source: 'OLX', status: 'CONTACTED', score: 55, aiClassification: 'WARM', budget: 70000, vehicleId: 'v4' }),
  lead({ id: 'l3', name: 'Juliana Rocha', phone: '11977003344', source: 'WEBMOTORS', status: 'QUALIFIED', score: 82, aiClassification: 'HOT', budget: 110000, vehicleId: 'v10' }),
  lead({ id: 'l4', name: 'Marcos Pereira', phone: '11966004455', source: 'WHATSAPP', status: 'NEGOTIATING', score: 71, aiClassification: 'HOT', budget: 105000, vehicleId: 'v3' }),
  lead({ id: 'l5', name: 'Camila Dias', phone: '11955005566', source: 'GOOGLE_ADS', status: 'PROPOSAL_SENT', score: 65, aiClassification: 'WARM', budget: 65000, vehicleId: 'v7' }),
  lead({ id: 'l6', name: 'Ricardo Alves', phone: '11944006677', source: 'WALK_IN', status: 'NEW', score: 40, aiClassification: 'COLD', budget: null }),
  lead({ id: 'l7', name: 'Patricia Nunes', phone: '11933007788', source: 'INSTAGRAM', status: 'CONTACTED', score: 48, aiClassification: 'COLD', budget: 50000, vehicleId: 'v9' }),
  lead({ id: 'l8', name: 'Bruno Ferreira', phone: '11922008899', source: 'REFERRAL', status: 'WON', score: 90, aiClassification: 'HOT', budget: 90000, vehicleId: 'v8' }),
];

export const MOCK_DEALS: Deal[] = [
  {
    id: 'd1',
    tenantId,
    leadId: 'l4',
    customerId: 'c1',
    vehicleId: 'v3',
    assigneeId: MOCK_SALESPERSON.id,
    stage: 'NEGOTIATION',
    salePrice: 105900,
    discount: 2000,
    tradeInVehicle: null,
    tradeInValue: null,
    paymentMethod: 'Financiamento',
    financingBank: 'Itaú',
    financingRate: 1.2,
    installments: 48,
    downPayment: 15000,
    notes: null,
    lostReason: null,
    closedAt: null,
    contractUrl: null,
    customer: MOCK_CUSTOMERS[0]!,
    vehicle: MOCK_VEHICLES[2]!,
    assignee: MOCK_SALESPERSON,
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'd2',
    tenantId,
    leadId: 'l8',
    customerId: 'c2',
    vehicleId: 'v8',
    assigneeId: MOCK_SALESPERSON.id,
    stage: 'WON',
    salePrice: 89900,
    discount: null,
    tradeInVehicle: null,
    tradeInValue: null,
    paymentMethod: 'À vista',
    financingBank: null,
    financingRate: null,
    installments: null,
    downPayment: null,
    notes: null,
    lostReason: null,
    closedAt: now,
    contractUrl: null,
    customer: MOCK_CUSTOMERS[1]!,
    vehicle: MOCK_VEHICLES[7]!,
    assignee: MOCK_SALESPERSON,
    createdAt: now,
    updatedAt: now,
  },
];

export const MOCK_TRANSACTIONS: FinancialTransaction[] = [
  { id: 't1', tenantId, type: 'INCOME', category: 'Venda', description: 'Nissan Kicks vendido', amount: 89900, dueDate: now, paidAt: now, status: 'PAID', vehicleId: 'v8', customerId: 'c2', dealId: 'd2', installmentNumber: null, totalInstallments: null, createdAt: now },
  { id: 't2', tenantId, type: 'EXPENSE', category: 'Operacional', description: 'Aluguel loja', amount: 12000, dueDate: now, paidAt: now, status: 'PAID', vehicleId: null, customerId: null, dealId: null, installmentNumber: null, totalInstallments: null, createdAt: now },
  { id: 't3', tenantId, type: 'INCOME', category: 'Sinal', description: 'Sinal Corolla', amount: 5000, dueDate: now, paidAt: null, status: 'PENDING', vehicleId: 'v3', customerId: 'c1', dealId: 'd1', installmentNumber: null, totalInstallments: null, createdAt: now },
  { id: 't4', tenantId, type: 'EXPENSE', category: 'Marketing', description: 'Meta Ads maio', amount: 3500, dueDate: now, paidAt: now, status: 'PAID', vehicleId: null, customerId: null, dealId: null, installmentNumber: null, totalInstallments: null, createdAt: now },
  { id: 't5', tenantId, type: 'EXPENSE', category: 'Preparação', description: 'Polimento Compass', amount: 800, dueDate: now, paidAt: null, status: 'PENDING', vehicleId: 'v5', customerId: null, dealId: null, installmentNumber: null, totalInstallments: null, createdAt: now },
  { id: 't6', tenantId, type: 'INCOME', category: 'Comissão recebida', description: 'Comissão venda', amount: 899, dueDate: now, paidAt: now, status: 'PAID', vehicleId: null, customerId: null, dealId: 'd2', installmentNumber: null, totalInstallments: null, createdAt: now },
  { id: 't7', tenantId, type: 'EXPENSE', category: 'Fornecedor', description: 'Documentação veículos', amount: 450, dueDate: new Date(Date.now() - 86400000 * 5).toISOString(), paidAt: null, status: 'OVERDUE', vehicleId: null, customerId: null, dealId: null, installmentNumber: null, totalInstallments: null, createdAt: now },
  { id: 't8', tenantId, type: 'INCOME', category: 'Serviço', description: 'Avaliação trade-in', amount: 350, dueDate: now, paidAt: null, status: 'PENDING', vehicleId: null, customerId: 'c4', dealId: null, installmentNumber: null, totalInstallments: null, createdAt: now },
];

export const MOCK_DASHBOARD: DashboardOverview = {
  stock: { total: 10, available: 7, reserved: 1, sold: 1, preparation: 1, totalValue: 980000 },
  leads: {
    today: 3,
    week: 18,
    month: 47,
    byStatus: {
      NEW: 12,
      CONTACTED: 8,
      QUALIFIED: 6,
      NEGOTIATING: 5,
      PROPOSAL_SENT: 4,
      WON: 3,
      LOST: 6,
      ARCHIVED: 3,
    },
  },
  deals: { month: 3, revenue: 287000, averageTicket: 95667, conversionRate: 18.5 },
  finance: { monthRevenue: 287000, monthExpense: 45000, cashBalance: 142000, pendingReceivable: 58000 },
  alerts: { stoppedVehicles: 2, overduePayments: 1, followUpsDue: 5 },
};

export const MOCK_INSIGHTS: BusinessInsight[] = [
  {
    type: 'WARNING',
    title: '2 veículos parados há mais de 30 dias',
    description: 'Honda Civic 2021 e VW Polo 2022 estão sem movimentação há 35 e 42 dias respectivamente.',
    action: 'Considere reduzir o preço em 5% ou aumentar os anúncios dessas unidades.',
    priority: 'HIGH',
  },
  {
    type: 'OPPORTUNITY',
    title: 'Meta Ads com melhor ROI esta semana',
    description: 'Campanhas no Meta Ads geraram 23 leads com CPL de R$ 48, vs R$ 89 do Google Ads.',
    action: 'Aumente o orçamento do Meta Ads em 20% e reduza Google Ads temporariamente.',
    priority: 'MEDIUM',
  },
  {
    type: 'ACHIEVEMENT',
    title: 'Melhor mês de conversão do ano',
    description: 'Taxa de conversão de leads em maio foi 18.5%, maior que a média de 14.2%.',
    action: 'Identifique o que funcionou e replique nas próximas campanhas.',
    priority: 'LOW',
  },
];

export const MOCK_CAMPAIGNS: Campaign[] = [
  { id: 'camp1', tenantId, name: 'Meta — Seminovos SP', platform: 'META', budget: 5000, spent: 3200, leads: 67, revenue: 145000, impressions: 120000, clicks: 3400, conversions: 12, status: 'ACTIVE', roi: 42.5, cpl: 47.76, conversionRate: 17.9, createdAt: now, updatedAt: now },
  { id: 'camp2', tenantId, name: 'Google — Search', platform: 'GOOGLE', budget: 4000, spent: 2800, leads: 31, revenue: 62000, impressions: 45000, clicks: 1200, conversions: 5, status: 'ACTIVE', roi: 12.1, cpl: 90.32, conversionRate: 16.1, createdAt: now, updatedAt: now },
];

export const MOCK_AUTOMATIONS: Automation[] = [
  { id: 'auto1', tenantId, name: 'Boas-vindas lead', trigger: 'NEW_LEAD', n8nWorkflowId: 'wf_1', isActive: true, lastRunAt: now, executionCount: 124, createdAt: now, updatedAt: now },
  { id: 'auto2', tenantId, name: 'Follow-up 24h', trigger: 'FOLLOW_UP_DUE', n8nWorkflowId: 'wf_2', isActive: true, lastRunAt: now, executionCount: 89, createdAt: now, updatedAt: now },
];

export const MOCK_CASHFLOW: CashflowItem[] = Array.from({ length: 14 }, (_, i) => {
  const d = new Date();
  d.setDate(d.getDate() - (13 - i));
  const income = 8000 + Math.random() * 12000;
  const expense = 2000 + Math.random() * 5000;
  const balance = income - expense;
  return {
    date: d.toISOString().slice(0, 10),
    income: Math.round(income),
    expense: Math.round(expense),
    balance: Math.round(balance),
    accumulated: Math.round(balance * (i + 1)),
  };
});

export const MOCK_COMMISSIONS: Commission[] = [
  { id: 'com1', userId: MOCK_SALESPERSON.id, dealId: 'd2', amount: 899, rate: 0.01, status: 'PAID', paidAt: now, user: { id: MOCK_SALESPERSON.id, name: MOCK_SALESPERSON.name } },
];

export const MOCK_FUNNEL: LeadFunnelStats = {
  stages: [
    { status: 'NEW', count: 12, conversionRate: 100 },
    { status: 'CONTACTED', count: 8, conversionRate: 66.7 },
    { status: 'QUALIFIED', count: 6, conversionRate: 50 },
    { status: 'NEGOTIATING', count: 5, conversionRate: 41.7 },
    { status: 'PROPOSAL_SENT', count: 4, conversionRate: 33.3 },
    { status: 'WON', count: 3, conversionRate: 25 },
    { status: 'LOST', count: 6, conversionRate: 0 },
    { status: 'ARCHIVED', count: 3, conversionRate: 0 },
  ],
  totalLeads: 47,
  wonDeals: 3,
  overallConversionRate: 18.5,
};

export const MOCK_CONVERSION: LeadConversionStats = {
  bySource: [
    { source: 'META_ADS', leads: 18, won: 4, rate: 22.2, avgDaysToClose: 12 },
    { source: 'OLX', leads: 10, won: 2, rate: 20, avgDaysToClose: 15 },
    { source: 'WEBMOTORS', leads: 8, won: 1, rate: 12.5, avgDaysToClose: 18 },
    { source: 'WHATSAPP', leads: 6, won: 2, rate: 33.3, avgDaysToClose: 8 },
  ],
};

export const MOCK_SALES_MONTHLY = Array.from({ length: 6 }, (_, i) => {
  const d = new Date();
  d.setMonth(d.getMonth() - (5 - i));
  return {
    month: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
    count: 2 + (i % 3),
    revenue: 180000 + i * 22000,
  };
});
