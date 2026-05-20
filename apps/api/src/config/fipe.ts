import { env } from '@autocrm/config';
import { getRedis } from '../shared/utils/redis.js';
import { logger } from '../shared/utils/logger.js';

const CACHE_TTL_SEC = 7 * 24 * 60 * 60;

/** Maps fuel type to FIPE API segment (cars = carros). */
function fuelToFipeSegment(fuelType: string): string {
  if (fuelType === 'ELECTRIC' || fuelType === 'HYBRID') return 'carros';
  return 'carros';
}

export interface FipePriceResult {
  fipeCode: string;
  price: number;
  brand: string;
  model: string;
  year: string;
  fuel: string;
}

/**
 * Best-effort FIPE lookup via Parallelum public API.
 * Returns null if API unavailable — never throws to callers.
 */
export async function fetchFipePrice(
  brand: string,
  model: string,
  year: number,
  fuelType: string,
): Promise<FipePriceResult | null> {
  const cacheKey = `fipe:${brand.toLowerCase()}:${model.toLowerCase()}:${year}`;
  try {
    const redis = getRedis();
    const cached = await redis.get(cacheKey);
    if (cached) return JSON.parse(cached) as FipePriceResult;
  } catch {
    /* cache miss */
  }

  try {
    const base = env.FIPE_API_URL.replace(/\/$/, '');
    const segment = fuelToFipeSegment(fuelType);

    const brandsRes = await fetch(`${base}/${segment}/marcas`);
    if (!brandsRes.ok) return null;
    const brands = (await brandsRes.json()) as Array<{ codigo: string; nome: string }>;
    const brandMatch = brands.find(
      (b) => b.nome.toLowerCase() === brand.toLowerCase() || b.nome.toLowerCase().includes(brand.toLowerCase()),
    );
    if (!brandMatch) return null;

    const modelsRes = await fetch(`${base}/${segment}/marcas/${brandMatch.codigo}/modelos`);
    if (!modelsRes.ok) return null;
    const modelsData = (await modelsRes.json()) as {
      modelos: Array<{ codigo: string; nome: string }>;
    };
    const modelMatch = modelsData.modelos.find((m) =>
      m.nome.toLowerCase().includes(model.toLowerCase()),
    );
    if (!modelMatch) return null;

    const yearsRes = await fetch(
      `${base}/${segment}/marcas/${brandMatch.codigo}/modelos/${modelMatch.codigo}/anos`,
    );
    if (!yearsRes.ok) return null;
    const years = (await yearsRes.json()) as Array<{ codigo: string; nome: string }>;
    const yearMatch = years.find((y) => y.nome.includes(String(year)));
    if (!yearMatch) return null;

    const priceRes = await fetch(
      `${base}/${segment}/marcas/${brandMatch.codigo}/modelos/${modelMatch.codigo}/anos/${yearMatch.codigo}`,
    );
    if (!priceRes.ok) return null;
    const priceData = (await priceRes.json()) as {
      CodigoFipe: string;
      Valor: string;
      Marca: string;
      Modelo: string;
      AnoModelo: string;
      Combustivel: string;
    };

    const price = Number(priceData.Valor.replace(/[^\d,]/g, '').replace(',', '.'));
    if (Number.isNaN(price)) return null;

    const result: FipePriceResult = {
      fipeCode: priceData.CodigoFipe,
      price,
      brand: priceData.Marca,
      model: priceData.Modelo,
      year: priceData.AnoModelo,
      fuel: priceData.Combustivel,
    };

    try {
      const redis = getRedis();
      await redis.setex(cacheKey, CACHE_TTL_SEC, JSON.stringify(result));
    } catch {
      /* non-fatal */
    }

    return result;
  } catch (err) {
    logger.warn('FIPE lookup failed', { brand, model, year, error: (err as Error).message });
    return null;
  }
}
