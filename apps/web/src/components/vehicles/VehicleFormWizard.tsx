import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CreateVehicleSchema, type CreateVehicleFormInput } from '@autocrm/shared';
import { toast } from 'sonner';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCreateVehicle } from '@/hooks/use-vehicles';
import { formatCurrency } from '@/lib/utils';

const STEPS = ['Veículo', 'Detalhes', 'Preços', 'Documentos', 'Confirmar'] as const;

const FUEL_OPTIONS = [
  { value: 'FLEX', label: 'Flex' },
  { value: 'GASOLINE', label: 'Gasolina' },
  { value: 'ETHANOL', label: 'Etanol' },
  { value: 'DIESEL', label: 'Diesel' },
  { value: 'ELECTRIC', label: 'Elétrico' },
  { value: 'HYBRID', label: 'Híbrido' },
] as const;

const TRANS_OPTIONS = [
  { value: 'AUTOMATIC', label: 'Automático' },
  { value: 'MANUAL', label: 'Manual' },
  { value: 'CVT', label: 'CVT' },
] as const;

interface VehicleFormWizardProps {
  open: boolean;
  onClose: () => void;
}

export function VehicleFormWizard({ open, onClose }: VehicleFormWizardProps) {
  const [step, setStep] = useState(0);
  const create = useCreateVehicle();

  const form = useForm<CreateVehicleFormInput>({
    resolver: zodResolver(CreateVehicleSchema),
    defaultValues: {
      brand: '',
      model: '',
      year: new Date().getFullYear(),
      version: '',
      color: '',
      mileage: 0,
      fuelType: 'FLEX',
      transmission: 'AUTOMATIC',
      purchasePrice: 50000,
      salePrice: 65000,
      plate: '',
      chassis: '',
      features: [],
    },
  });

  const { register, handleSubmit, watch, trigger, formState: { errors } } = form;
  const values = watch();

  const stepFields: (keyof CreateVehicleFormInput)[][] = [
    ['brand', 'model', 'year'],
    ['mileage', 'fuelType', 'transmission'],
    ['purchasePrice', 'salePrice'],
    ['plate', 'chassis'],
    [],
  ];

  const close = () => {
    setStep(0);
    form.reset();
    onClose();
  };

  const onNext = async () => {
    const fields = stepFields[step];
    if (fields.length > 0) {
      const ok = await trigger(fields);
      if (!ok) return;
    }
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const onSubmit = handleSubmit(async (data) => {
    try {
      const body = {
        ...data,
        plate: data.plate || undefined,
        chassis: data.chassis || undefined,
        version: data.version || undefined,
        color: data.color || undefined,
      };
      await create.mutateAsync(body);
      toast.success('Veículo cadastrado com sucesso');
      close();
    } catch {
      toast.error('Erro ao cadastrar veículo');
    }
  });

  return (
    <Modal
      open={open}
      onClose={close}
      title="Novo veículo"
      description={`Passo ${step + 1} de ${STEPS.length}: ${STEPS[step]}`}
      size="lg"
    >
      <div className="flex gap-1 mb-6">
        {STEPS.map((label, i) => (
          <div
            key={label}
            className={`flex-1 h-1 rounded-full ${i <= step ? 'bg-sky-600' : 'bg-slate-200'}`}
            title={label}
          />
        ))}
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        {step === 0 && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Marca *" error={errors.brand?.message}>
              <Input {...register('brand')} placeholder="Honda" />
            </Field>
            <Field label="Modelo *" error={errors.model?.message}>
              <Input {...register('model')} placeholder="Civic" />
            </Field>
            <Field label="Ano *" error={errors.year?.message}>
              <Input type="number" {...register('year', { valueAsNumber: true })} />
            </Field>
            <Field label="Versão" error={errors.version?.message}>
              <Input {...register('version')} placeholder="EXL 2.0" />
            </Field>
          </div>
        )}

        {step === 1 && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Cor" error={errors.color?.message}>
              <Input {...register('color')} placeholder="Prata" />
            </Field>
            <Field label="Quilometragem *" error={errors.mileage?.message}>
              <Input type="number" {...register('mileage', { valueAsNumber: true })} />
            </Field>
            <Field label="Combustível *" error={errors.fuelType?.message}>
              <select
                {...register('fuelType')}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {FUEL_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Câmbio *" error={errors.transmission?.message}>
              <select
                {...register('transmission')}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {TRANS_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        )}

        {step === 2 && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Preço de compra (R$) *" error={errors.purchasePrice?.message}>
              <Input type="number" {...register('purchasePrice', { valueAsNumber: true })} />
            </Field>
            <Field label="Preço de venda (R$) *" error={errors.salePrice?.message}>
              <Input type="number" {...register('salePrice', { valueAsNumber: true })} />
            </Field>
            <p className="text-sm text-slate-500 sm:col-span-2">
              Margem estimada:{' '}
              {formatCurrency(Math.max(0, (values.salePrice ?? 0) - (values.purchasePrice ?? 0)))}
            </p>
          </div>
        )}

        {step === 3 && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Placa" error={errors.plate?.message}>
              <Input {...register('plate')} placeholder="ABC1D23" className="uppercase" />
            </Field>
            <Field label="Chassi (17 caracteres)" error={errors.chassis?.message}>
              <Input {...register('chassis')} maxLength={17} className="uppercase" />
            </Field>
          </div>
        )}

        {step === 4 && (
          <dl className="grid gap-2 text-sm sm:grid-cols-2 bg-slate-50 rounded-lg p-4">
            <SummaryItem label="Veículo" value={`${values.brand} ${values.model} ${values.year}`} />
            <SummaryItem label="KM" value={String(values.mileage)} />
            <SummaryItem label="Combustível" value={values.fuelType} />
            <SummaryItem label="Compra" value={formatCurrency(values.purchasePrice ?? 0)} />
            <SummaryItem label="Venda" value={formatCurrency(values.salePrice ?? 0)} />
            {values.plate && <SummaryItem label="Placa" value={values.plate} />}
          </dl>
        )}

        <div className="flex justify-between pt-4 border-t">
          <Button type="button" variant="outline" onClick={step === 0 ? close : () => setStep((s) => s - 1)}>
            {step === 0 ? 'Cancelar' : 'Voltar'}
          </Button>
          {step < STEPS.length - 1 ? (
            <Button type="button" onClick={() => void onNext()}>
              Próximo
            </Button>
          ) : (
            <Button type="submit" disabled={create.isPending}>
              {create.isPending ? 'Salvando…' : 'Cadastrar veículo'}
            </Button>
          )}
        </div>
      </form>
    </Modal>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

function SummaryItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-slate-500">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}
