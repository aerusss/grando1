/* eslint-disable no-console */
import {
  PrismaClient,
  UserRole,
  FuelType,
  Transmission,
  VehicleStatus,
  LeadStatus,
  LeadSource,
  DealStage,
  TransactionType,
  PaymentStatus,
} from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();
const PASSWORD = 'Demo@123';

async function main() {
  console.log('🌱 Seeding AutoCRM — Auto Sucesso (session seed)...');

  const passwordHash = await bcrypt.hash(PASSWORD, 12);

  const tenant = await prisma.tenant.upsert({
    where: { slug: 'auto-sucesso' },
    update: { name: 'Auto Sucesso' },
    create: {
      name: 'Auto Sucesso',
      slug: 'auto-sucesso',
      plan: 'PRO',
      primaryColor: '#0ea5e9',
      isActive: true,
      n8nWorkspaceId: 'seed-auto-sucesso',
      settings: {
        currency: 'BRL',
        timezone: 'America/Sao_Paulo',
        commissionRate: 1.0,
        webhooks: { leads: { token: 'auto-sucesso-webhook-secret' } },
      },
    },
  });

  const store = await prisma.store.upsert({
    where: { id: 'store-auto-sucesso-001' },
    update: {},
    create: {
      id: 'store-auto-sucesso-001',
      tenantId: tenant.id,
      name: 'Matriz Auto Sucesso',
      city: 'São Paulo',
      state: 'SP',
      isActive: true,
    },
  });

  const users = [
    { email: 'admin@demo.com', name: 'Admin Demo', role: UserRole.ADMIN },
    { email: 'gerente@demo.com', name: 'Gerente Demo', role: UserRole.MANAGER },
    { email: 'joao@demo.com', name: 'João Vendedor', role: UserRole.SALESPERSON },
    { email: 'maria@demo.com', name: 'Maria Vendedora', role: UserRole.SALESPERSON },
    { email: 'financeiro@demo.com', name: 'Financeiro Demo', role: UserRole.FINANCIAL },
  ];

  const userMap: Record<string, string> = {};
  for (const u of users) {
    const row = await prisma.user.upsert({
      where: { email_tenantId: { email: u.email, tenantId: tenant.id } },
      update: {},
      create: {
        tenantId: tenant.id,
        storeId: store.id,
        name: u.name,
        email: u.email,
        passwordHash,
        role: u.role,
        isActive: true,
      },
    });
    userMap[u.email] = row.id;
  }

  const saleDateHilux = new Date();
  saleDateHilux.setDate(saleDateHilux.getDate() - 15);

  const vehicles = [
    { id: 'v-civic', brand: 'Honda', model: 'Civic', year: 2021, fuel: FuelType.FLEX, trans: Transmission.AUTOMATIC, km: 45000, status: VehicleStatus.AVAILABLE, price: 89000 },
    { id: 'v-corolla', brand: 'Toyota', model: 'Corolla', year: 2022, fuel: FuelType.FLEX, trans: Transmission.AUTOMATIC, km: 28000, status: VehicleStatus.AVAILABLE, price: 115000 },
    { id: 'v-compass', brand: 'Jeep', model: 'Compass', year: 2020, fuel: FuelType.DIESEL, trans: Transmission.AUTOMATIC, km: 67000, status: VehicleStatus.AVAILABLE, price: 112000 },
    { id: 'v-onix', brand: 'Chevrolet', model: 'Onix', year: 2023, fuel: FuelType.FLEX, trans: Transmission.MANUAL, km: 8000, status: VehicleStatus.AVAILABLE, price: 72000 },
    { id: 'v-ranger', brand: 'Ford', model: 'Ranger', year: 2019, fuel: FuelType.DIESEL, trans: Transmission.AUTOMATIC, km: 95000, status: VehicleStatus.RESERVED, price: 145000 },
    { id: 'v-polo', brand: 'Volkswagen', model: 'Polo', year: 2022, fuel: FuelType.FLEX, trans: Transmission.MANUAL, km: 22000, status: VehicleStatus.AVAILABLE, price: 82000 },
    { id: 'v-hb20', brand: 'Hyundai', model: 'HB20', year: 2021, fuel: FuelType.FLEX, trans: Transmission.MANUAL, km: 38000, status: VehicleStatus.PREPARATION, price: 58000 },
    { id: 'v-pulse', brand: 'Fiat', model: 'Pulse', year: 2023, fuel: FuelType.FLEX, trans: Transmission.AUTOMATIC, km: 5000, status: VehicleStatus.AVAILABLE, price: 98000 },
    { id: 'v-hilux', brand: 'Toyota', model: 'Hilux', year: 2020, fuel: FuelType.DIESEL, trans: Transmission.AUTOMATIC, km: 78000, status: VehicleStatus.SOLD, price: 195000, saleDate: saleDateHilux },
    { id: 'v-tracker', brand: 'Chevrolet', model: 'Tracker', year: 2022, fuel: FuelType.FLEX, trans: Transmission.AUTOMATIC, km: 31000, status: VehicleStatus.AVAILABLE, price: 105000 },
  ];

  for (const v of vehicles) {
    await prisma.vehicle.upsert({
      where: { id: v.id },
      update: { status: v.status, salePrice: v.price },
      create: {
        id: v.id,
        tenantId: tenant.id,
        storeId: store.id,
        brand: v.brand,
        model: v.model,
        year: v.year,
        version: 'Padrão',
        color: 'Prata',
        mileage: v.km,
        fuelType: v.fuel,
        transmission: v.trans,
        purchasePrice: v.price * 0.82,
        salePrice: v.price,
        status: v.status,
        saleDate: 'saleDate' in v ? v.saleDate : undefined,
        daysInStock: v.status === VehicleStatus.AVAILABLE ? 35 : 10,
      },
    });
  }

  const customers = [
    { id: 'c-1', name: 'Ricardo Almeida', phone: '(11) 98765-4321', email: 'ricardo@email.com' },
    { id: 'c-2', name: 'Fernanda Costa', phone: '(11) 97654-3210', email: 'fernanda@email.com' },
    { id: 'c-3', name: 'Paulo Mendes', phone: '(11) 96543-2109', email: 'paulo@email.com' },
    { id: 'c-4', name: 'Juliana Rocha', phone: '(11) 95432-1098', email: 'juliana@email.com' },
    { id: 'c-5', name: 'Marcos Oliveira', phone: '(11) 94321-0987', email: 'marcos@email.com' },
  ];

  for (const c of customers) {
    await prisma.customer.upsert({
      where: { id: c.id },
      update: {},
      create: { ...c, tenantId: tenant.id, city: 'São Paulo', state: 'SP' },
    });
  }

  const leads: Array<{
    id: string;
    name: string;
    status: LeadStatus;
    source: LeadSource;
    vehicleId?: string;
    customerId?: string;
    lostNotes?: string;
  }> = [
    { id: 'l-meta-1', name: 'Lead Meta Civic', status: 'NEW', source: 'META_ADS', vehicleId: 'v-civic' },
    { id: 'l-meta-2', name: 'Lead Meta Pulse', status: 'NEW', source: 'META_ADS', vehicleId: 'v-pulse' },
    { id: 'l-olx', name: 'Lead OLX Onix', status: 'CONTACTED', source: 'OLX', vehicleId: 'v-onix', customerId: 'c-1' },
    { id: 'l-wa', name: 'Lead WhatsApp Corolla', status: 'QUALIFIED', source: 'WHATSAPP', vehicleId: 'v-corolla', customerId: 'c-2' },
    { id: 'l-google', name: 'Lead Google Compass', status: 'NEGOTIATING', source: 'GOOGLE_ADS', vehicleId: 'v-compass', customerId: 'c-3' },
    { id: 'l-web', name: 'Lead Site Tracker', status: 'PROPOSAL_SENT', source: 'WEBSITE', vehicleId: 'v-tracker', customerId: 'c-4' },
    { id: 'l-won', name: 'Lead Hilux Ganho', status: 'WON', source: 'WEBSITE', vehicleId: 'v-hilux', customerId: 'c-5' },
    { id: 'l-lost', name: 'Lead Perdido Polo', status: 'LOST', source: 'META_ADS', vehicleId: 'v-polo', lostNotes: 'Cliente comprou em outra loja com melhor taxa' },
  ];

  for (const l of leads) {
    await prisma.lead.upsert({
      where: { id: l.id },
      update: { status: l.status, notes: l.lostNotes },
      create: {
        id: l.id,
        tenantId: tenant.id,
        storeId: store.id,
        assigneeId: userMap['joao@demo.com'],
        name: l.name,
        phone: '(11) 90000-' + l.id.slice(-4),
        source: l.source,
        status: l.status,
        vehicleId: l.vehicleId,
        customerId: l.customerId,
        notes: l.lostNotes,
        score: l.status === 'WON' ? 95 : 55,
      },
    });
  }

  await prisma.deal.upsert({
    where: { id: 'deal-hilux-won' },
    update: { stage: DealStage.WON },
    create: {
      id: 'deal-hilux-won',
      tenantId: tenant.id,
      leadId: 'l-won',
      vehicleId: 'v-hilux',
      customerId: 'c-5',
      assigneeId: userMap['joao@demo.com'],
      stage: DealStage.WON,
      salePrice: 192000,
      closedAt: saleDateHilux,
    },
  });

  await prisma.lead.upsert({
    where: { id: 'l-ranger' },
    update: {},
    create: {
      id: 'l-ranger',
      tenantId: tenant.id,
      storeId: store.id,
      assigneeId: userMap['maria@demo.com'],
      name: 'Lead Ranger Negociação',
      phone: '(11) 90000-rang',
      source: 'WALK_IN',
      status: 'NEGOTIATING',
      vehicleId: 'v-ranger',
      customerId: 'c-3',
    },
  });

  await prisma.deal.upsert({
    where: { id: 'deal-ranger' },
    update: {},
    create: {
      id: 'deal-ranger',
      tenantId: tenant.id,
      leadId: 'l-ranger',
      vehicleId: 'v-ranger',
      customerId: 'c-3',
      assigneeId: userMap['maria@demo.com'],
      stage: DealStage.NEGOTIATION,
      salePrice: 145000,
    },
  });

  const now = new Date();
  const in3 = new Date(now);
  in3.setDate(in3.getDate() + 3);
  const in5 = new Date(now);
  in5.setDate(in5.getDate() + 5);

  const txs = [
    { id: 'tx-hilux', type: TransactionType.INCOME, cat: 'VEHICLE_SALE', desc: 'Venda Hilux', amount: 192000, status: PaymentStatus.PAID, dealId: 'deal-hilux-won', vehicleId: 'v-hilux' },
    { id: 'tx-ranger-down', type: TransactionType.INCOME, cat: 'DOWN_PAYMENT', desc: 'Entrada Ranger', amount: 30000, status: PaymentStatus.PAID },
    { id: 'tx-prep-1', type: TransactionType.EXPENSE, cat: 'PREPARATION', desc: 'Preparação HB20', amount: 2500, status: PaymentStatus.PAID },
    { id: 'tx-prep-2', type: TransactionType.EXPENSE, cat: 'PREPARATION', desc: 'Preparação Compass', amount: 3200, status: PaymentStatus.PAID },
    { id: 'tx-mkt-1', type: TransactionType.EXPENSE, cat: 'MARKETING', desc: 'Meta Ads Março', amount: 4500, status: PaymentStatus.PAID },
    { id: 'tx-mkt-2', type: TransactionType.EXPENSE, cat: 'MARKETING', desc: 'Google Ads Março', amount: 2800, status: PaymentStatus.PAID },
    { id: 'tx-rent', type: TransactionType.EXPENSE, cat: 'RENT', desc: 'Aluguel loja', amount: 12000, status: PaymentStatus.PENDING, due: in5 },
    { id: 'tx-installment', type: TransactionType.INCOME, cat: 'INSTALLMENT', desc: 'Parcela cliente', amount: 8500, status: PaymentStatus.PENDING, due: in3 },
  ];

  for (const t of txs) {
    await prisma.financialTransaction.upsert({
      where: { id: t.id },
      update: { status: t.status },
      create: {
        id: t.id,
        tenantId: tenant.id,
        type: t.type,
        category: t.cat,
        description: t.desc,
        amount: t.amount,
        dueDate: 'due' in t ? t.due! : now,
        paidAt: t.status === PaymentStatus.PAID ? now : null,
        status: t.status,
        dealId: 'dealId' in t ? t.dealId : undefined,
        vehicleId: 'vehicleId' in t ? t.vehicleId : undefined,
      },
    });
  }

  const campaignDefs = [
    {
      id: 'camp-meta',
      name: 'Meta Ads — Estoque verão',
      platform: 'META_ADS' as const,
      utmName: 'crm-meta-ads',
      spent: 4200,
      leads: 12,
      revenue: 185000,
      impressions: 45000,
      clicks: 890,
    },
    {
      id: 'camp-google',
      name: 'Google Ads — Seminovos',
      platform: 'GOOGLE_ADS' as const,
      utmName: 'crm-google-ads',
      spent: 3100,
      leads: 8,
      revenue: 120000,
      impressions: 22000,
      clicks: 410,
    },
    {
      id: 'camp-ig',
      name: 'Instagram orgânico',
      platform: 'INSTAGRAM' as const,
      utmName: 'crm-instagram',
      spent: 800,
      leads: 5,
      revenue: 45000,
      impressions: 12000,
      clicks: 200,
    },
  ];

  for (const c of campaignDefs) {
    await prisma.campaign.upsert({
      where: { id: c.id },
      update: {},
      create: {
        id: c.id,
        tenantId: tenant.id,
        name: c.name,
        platform: c.platform,
        utmName: c.utmName,
        spent: c.spent,
        leads: c.leads,
        revenue: c.revenue,
        impressions: c.impressions,
        clicks: c.clicks,
        status: 'ACTIVE',
      },
    });
  }

  await prisma.automation.upsert({
    where: { id: 'auto-welcome' },
    update: {},
    create: {
      id: 'auto-welcome',
      tenantId: tenant.id,
      name: 'Boas-vindas lead',
      trigger: 'NEW_LEAD',
      n8nWebhookUrl: 'http://localhost:5678/webhook/welcome-lead',
      isActive: false,
    },
  });

  console.log('✅ Seed Auto Sucesso concluído');
  console.log('   Tenant: auto-sucesso');
  console.log('   Login: admin@demo.com / Demo@123');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
