function onlyDigits(value: string): string {
  return value.replace(/\D/g, '');
}

function cpfCheckDigit(digits: number[], factor: number): number {
  const sum = digits.reduce((acc, d, i) => acc + d * (factor - i), 0);
  const mod = (sum * 10) % 11;
  return mod === 10 ? 0 : mod;
}

export function isValidCPF(cpf: string): boolean {
  const d = onlyDigits(cpf);
  if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
  const nums = d.split('').map(Number);
  const d1 = cpfCheckDigit(nums.slice(0, 9), 10);
  const d2 = cpfCheckDigit(nums.slice(0, 10), 11);
  return d1 === nums[9] && d2 === nums[10];
}

function cnpjWeight(pos: number): number {
  const weights = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  return weights[pos % 12] ?? 2;
}

export function isValidCNPJ(cnpj: string): boolean {
  const d = onlyDigits(cnpj);
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  const nums = d.split('').map(Number);

  const calc = (length: number) => {
    let sum = 0;
    let pos = length - 7;
    for (let i = length; i >= 1; i--) {
      sum += nums[length - i]! * cnpjWeight(pos++);
      if (pos > 12) pos = 1;
    }
    const mod = sum % 11;
    return mod < 2 ? 0 : 11 - mod;
  };

  const d1 = calc(12);
  const d2 = calc(13);
  return d1 === nums[12] && d2 === nums[13];
}

export function isValidBrazilianPhone(phone: string): boolean {
  const d = onlyDigits(phone);
  return d.length === 10 || d.length === 11;
}

export function isValidPlate(plate: string): boolean {
  const p = plate.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  return /^[A-Z]{3}[0-9]{4}$/.test(p) || /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(p);
}
