import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CreateCustomerSchema, type CreateCustomerInput } from '@autocrm/shared';
import { toast } from 'sonner';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCreateCustomer } from '@/hooks/use-customers';

interface CustomerFormModalProps {
  open: boolean;
  onClose: () => void;
}

export function CustomerFormModal({ open, onClose }: CustomerFormModalProps) {
  const create = useCreateCustomer();

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<CreateCustomerInput>({
    resolver: zodResolver(CreateCustomerSchema),
    defaultValues: {
      name: '',
      type: 'INDIVIDUAL',
      phone: '',
      email: '',
      cpfCnpj: '',
      city: '',
      state: '',
      tags: [],
    },
  });

  const close = () => {
    reset();
    onClose();
  };

  const onSubmit = handleSubmit(async (data) => {
    try {
      await create.mutateAsync({
        ...data,
        email: data.email || undefined,
        cpfCnpj: data.cpfCnpj || undefined,
        city: data.city || undefined,
        state: data.state || undefined,
      });
      toast.success('Cliente cadastrado');
      close();
    } catch {
      toast.error('Erro ao cadastrar cliente');
    }
  });

  return (
    <Modal open={open} onClose={close} title="Novo cliente" description="Cadastro rápido de cliente">
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label>Nome *</Label>
          <Input {...register('name')} />
          {errors.name && <p className="text-xs text-red-600">{errors.name.message}</p>}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Tipo</Label>
            <select
              {...register('type')}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="INDIVIDUAL">Pessoa física</option>
              <option value="COMPANY">Pessoa jurídica</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>CPF/CNPJ</Label>
            <Input {...register('cpfCnpj')} />
            {errors.cpfCnpj && <p className="text-xs text-red-600">{errors.cpfCnpj.message}</p>}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>Telefone *</Label>
          <Input {...register('phone')} placeholder="(11) 99999-8888" />
          {errors.phone && <p className="text-xs text-red-600">{errors.phone.message}</p>}
        </div>

        <div className="space-y-1.5">
          <Label>E-mail</Label>
          <Input type="email" {...register('email')} />
          {errors.email && <p className="text-xs text-red-600">{errors.email.message}</p>}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Cidade</Label>
            <Input {...register('city')} />
          </div>
          <div className="space-y-1.5">
            <Label>UF</Label>
            <Input {...register('state')} maxLength={2} className="uppercase" />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={close}>
            Cancelar
          </Button>
          <Button type="submit" disabled={create.isPending}>
            {create.isPending ? 'Salvando…' : 'Salvar'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
