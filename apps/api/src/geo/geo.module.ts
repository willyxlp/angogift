import { BadRequestException, Controller, Get, Injectable, Logger, Module, Query, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import { PrismaService } from '../prisma.service';

export type Place = {
  lat: number; lng: number; label: string;
  street: string | null; neighbourhood: string | null; municipality: string | null; province: string | null;
};

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/**
 * Address lookups for the map picker, through OpenStreetMap's Nominatim (free).
 * Its usage policy asks for at most 1 request per second, an identifying
 * User-Agent, caching, and no type-ahead search, so every lookup goes through
 * this server: one queue, a cache, and search only when the user presses Enter.
 * Point GEOCODER_URL at a self-hosted Nominatim or a paid provider for volume.
 */
@Injectable()
export class GeoService {
  private log = new Logger(GeoService.name);
  private cache = new Map<string, { at: number; value: unknown }>();
  private queue: Promise<unknown> = Promise.resolve();
  private lastCall = 0;

  constructor(private config: ConfigService, private prisma: PrismaService) {}

  private get base() { return this.config.get('GEOCODER_URL', 'https://nominatim.openstreetmap.org').replace(/\/$/, ''); }
  private get userAgent() { return `EntreLacos/0.1 (${this.config.get('GEOCODER_CONTACT', 'marketplace de presentes em Luanda')})`; }

  private cached<T>(key: string, load: () => Promise<T>): Promise<T> {
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.at < 7 * 86_400_000) return Promise.resolve(hit.value as T);
    return load().then((value) => {
      if (this.cache.size > 5000) this.cache.delete(this.cache.keys().next().value!);
      this.cache.set(key, { at: Date.now(), value });
      return value;
    });
  }

  /** Serialises upstream calls at least 1.1 s apart. */
  private call(path: string, params: Record<string, string>) {
    const run = async () => {
      const wait = this.lastCall + 1100 - Date.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      this.lastCall = Date.now();
      const url = `${this.base}${path}?${new URLSearchParams({ format: 'jsonv2', addressdetails: '1', 'accept-language': 'pt', ...params })}`;
      const res = await fetch(url, { headers: { 'User-Agent': this.userAgent, Accept: 'application/json' }, signal: AbortSignal.timeout(8000) });
      if (!res.ok) throw new Error(`geocoder ${res.status}`);
      return res.json();
    };
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => undefined);
    return p.catch((e) => {
      this.log.warn(`Geocoder failed: ${(e as Error).message}`);
      throw new ServiceUnavailableException('O mapa não respondeu. Escreva a morada à mão.');
    });
  }

  /** Turns a Nominatim result into our fields, matching the municipality to a delivery zone. */
  async toPlace(r: any, zones?: string[]): Promise<Place> {
    const a = r.address ?? {};
    const names = zones ?? (await this.prisma.deliveryZone.findMany({ select: { municipality: true } })).map((z) => z.municipality);
    const candidates = [a.municipality, a.city_district, a.county, a.town, a.city, a.suburb, a.village].filter(Boolean).map(String);
    // Most specific first: a district such as Ingombota wins over the city, Luanda.
    let municipality: string | null = null;
    for (const c of candidates) {
      municipality = names.find((z) => norm(z) === norm(c)) ?? names.find((z) => norm(c).includes(norm(z)) || norm(z).includes(norm(c))) ?? null;
      if (municipality) break;
    }
    const street = [a.road ?? a.pedestrian ?? a.footway, a.house_number].filter(Boolean).join(', ') || null;
    return {
      lat: Number(r.lat), lng: Number(r.lon),
      label: String(r.display_name ?? '').split(',').slice(0, 4).join(',').trim(),
      street, neighbourhood: a.neighbourhood ?? a.suburb ?? a.quarter ?? null, municipality, province: a.state ?? null,
    };
  }

  reverse(lat: number, lng: number) {
    if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) throw new BadRequestException('Coordenadas inválidas');
    const key = `r:${lat.toFixed(5)},${lng.toFixed(5)}`;
    return this.cached(key, async () => {
      const r = await this.call('/reverse', { lat: String(lat), lon: String(lng), zoom: '18' });
      if (!r || r.error) return null;
      return this.toPlace(r);
    });
  }

  search(q: string) {
    const text = q.trim();
    if (text.length < 3) throw new BadRequestException('Escreva pelo menos 3 letras');
    return this.cached(`s:${norm(text)}`, async () => {
      // Angola only, biased to Luanda.
      const rows = await this.call('/search', { q: text, countrycodes: 'ao', limit: '5', viewbox: '12.9,-8.6,13.6,-9.3' });
      const zones = (await this.prisma.deliveryZone.findMany({ select: { municipality: true } })).map((z) => z.municipality);
      return Promise.all((rows as any[]).map((r) => this.toPlace(r, zones)));
    });
  }
}

@Controller('geo')
export class GeoController {
  constructor(private geo: GeoService) {}

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('reverse') reverse(@Query('lat') lat: string, @Query('lng') lng: string) { return this.geo.reverse(Number(lat), Number(lng)); }

  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @Get('search') search(@Query('q') q = '') { return this.geo.search(q); }
}

@Module({ controllers: [GeoController], providers: [GeoService] })
export class GeoModule {}
