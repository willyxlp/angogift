import {
  BadRequestException, Controller, Injectable, Module, Param, PayloadTooLargeException, Post, ServiceUnavailableException,
  UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FileInterceptor } from '@nestjs/platform-express';
import { randomUUID } from 'crypto';
import { AuthUser, CurrentUser } from '../common/auth';
import { StoreAccessService } from '../common/store-access.service';

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

type UploadedImage = { buffer: Buffer; mimetype: string; size: number };

/** Check the file really is the image type it claims (by its first bytes), not just its label. */
function looksLike(mime: string, b: Buffer) {
  if (mime === 'image/jpeg') return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  if (mime === 'image/png') return b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (mime === 'image/webp') return b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP';
  return false;
}

/**
 * Product photos and store logos go to Supabase Storage. The browser sends the file
 * to the API, which checks the user may edit that store, then uploads with the
 * service-role key (never exposed to browsers). The bucket is public-read so the
 * returned URL can be used directly in <img>.
 */
@Injectable()
export class StorageService {
  constructor(private config: ConfigService) {}

  get enabled() {
    return !!(this.config.get('SUPABASE_URL') && this.config.get('SUPABASE_SERVICE_ROLE_KEY'));
  }

  async putImage(folder: string, file: UploadedImage) {
    if (!this.enabled) throw new ServiceUnavailableException('O envio de imagens não está configurado');
    const ext = TYPES[file.mimetype];
    if (!ext || !looksLike(file.mimetype, file.buffer)) throw new BadRequestException('Use uma imagem JPG, PNG ou WebP');
    if (file.size > MAX_BYTES) throw new PayloadTooLargeException('A imagem deve ter no máximo 5 MB');

    const base = this.config.getOrThrow<string>('SUPABASE_URL').replace(/\/$/, '');
    const bucket = this.config.get('SUPABASE_STORAGE_BUCKET', 'product-images');
    const path = `${folder}/${randomUUID()}.${ext}`;
    const res = await fetch(`${base}/storage/v1/object/${bucket}/${path}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.config.getOrThrow('SUPABASE_SERVICE_ROLE_KEY')}`,
        'Content-Type': file.mimetype,
        'Cache-Control': '31536000',
        'x-upsert': 'false',
      },
      body: new Uint8Array(file.buffer),
    });
    if (!res.ok) throw new ServiceUnavailableException('Não foi possível guardar a imagem. Tente novamente.');
    return { url: `${base}/storage/v1/object/public/${bucket}/${path}` };
  }
}

@Controller('uploads')
export class UploadsController {
  constructor(private storage: StorageService, private access: StoreAccessService) {}

  /** Multipart form with a `file` field. Only staff who manage the store's products or settings. */
  @Post('stores/:storeId/images')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_BYTES, files: 1 } }))
  async storeImage(@CurrentUser() u: AuthUser, @Param('storeId') storeId: string, @UploadedFile() file?: UploadedImage) {
    await this.access.require(u, storeId, 'manageProducts');
    if (!file) throw new BadRequestException('Escolha uma imagem');
    return this.storage.putImage(`stores/${storeId}`, file);
  }
}

@Module({ controllers: [UploadsController], providers: [StorageService], exports: [StorageService] })
export class UploadsModule {}
