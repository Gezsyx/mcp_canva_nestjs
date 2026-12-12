import {
  Injectable,
  Logger,
  HttpException,
  BadGatewayException,
  InternalServerErrorException,
  NotFoundException,
  ServiceUnavailableException,
  BadRequestException,
} from '@nestjs/common';

import { Prisma } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service.js';
import { GeminiService } from '../gemini/gemini.service.js';
import { CanvaService } from '../canva/canva.service.js';

import { DesignHistoryQueryDto } from './dto/design-history-query.dto.js';

import { GenerateDesignDto } from './dto/generate-design.dto.js';
import { CanvaDesignAdapterService } from './canva-design-adapter.service.js';
import { TokenEncryption } from '../common/utils/token-encryption.js';
import { DesignSpec } from '../gemini/interfaces/design-spec.interface.js';
import axios from 'axios';

@Injectable()
export class GeneratorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gemini: GeminiService,
    private readonly canva: CanvaService,
    private readonly adapter: CanvaDesignAdapterService,
  ) {}

  private readonly logger = new Logger(GeneratorService.name);

  /**
   * Mengambil data JSON dari respons MCP.
   * Mendukung structuredContent maupun content text.
   */
  private extractMcpData(response: any): Record<string, any> {
    if (response?.isError) {
      throw new BadGatewayException(
        'Canva MCP gagal memproses permintaan desain.',
      );
    }

    if (response?.structuredContent) {
      return response.structuredContent;
    }

    const textContent = response?.content?.find(
      (item: any) => item.type === 'text',
    )?.text;

    if (typeof textContent === 'string') {
      try {
        return JSON.parse(textContent);
      } catch {
        throw new BadGatewayException(
          'Respons Canva MCP tidak memiliki format JSON yang valid.',
        );
      }
    }

    throw new BadGatewayException('Canva MCP tidak mengembalikan data job.');
  }

  private isEncryptedToken(value: string): boolean {
    const parts = value.split(':');

    if (parts.length !== 3) {
      return false;
    }

    try {
      const iv = Buffer.from(parts[0], 'base64');
      const authTag = Buffer.from(parts[1], 'base64');
      const encrypted = Buffer.from(parts[2], 'base64');

      return iv.length === 12 && authTag.length === 16 && encrypted.length > 0;
    } catch {
      return false;
    }
  }

  private decryptContinuationToken(value: string): string {
    if (!this.isEncryptedToken(value)) {
      // Mendukung token plaintext dari job lama.
      return value;
    }

    return TokenEncryption.decrypt(value);
  }

  private getCanvaFormat(
    aspectRatio?: string,
    orientation?: string,
  ): string | undefined {
    if (aspectRatio === '1:1') {
      return 'Instagram Post';
    }

    if (aspectRatio === '4:5') {
      return 'Instagram Portrait Post';
    }

    if (aspectRatio === '9:16') {
      return 'Instagram Story';
    }

    if (aspectRatio === '5:4') {
      return 'Photo (Landscape)';
    }

    if (aspectRatio === '16:9') {
      return 'Presentation (16:9)';
    }

    return undefined;
  }

  /**
   * Membuat desain dan menyimpan job ke database.
   */
  async generate(userId: string, dto: GenerateDesignDto) {
    try {
      const specification = await this.gemini.optimizePrompt(dto);

      return await this.createDesignJob(userId, dto, specification);
    } catch (error) {
      this.handleGenerationError(error);
    }
  }

  private async getDesignPages(userId: string, designId: string) {
    try {
      const response = await this.canva.execute(userId, 'get-design-pages', {
        design_id: designId,
        user_intent:
          'Retrieve page thumbnails to preview the generated Canva design.',
        offset: 1,
        limit: 100,
      });

      const result = this.extractMcpData(response);

      // Canva mengembalikan items, bukan pages.
      if (!Array.isArray(result?.items)) {
        this.logger.warn('get-design-pages tidak mengembalikan array items.');
        return [];
      }

      return result.items
        .filter((item: any) => typeof item?.thumbnail?.url === 'string')
        .map((item: any) => ({
          index: item.index,
          thumbnail: {
            url: item.thumbnail.url,
            width: item.thumbnail.width,
            height: item.thumbnail.height,
          },
        }));
    } catch (error) {
      this.logger.error(
        'Failed to retrieve design pages:',
        error instanceof Error ? error.stack : String(error),
      );

      return [];
    }
  }

  async getJobStatus(userId: string, jobId: string) {
    // 1. Cari job milik pengguna yang sedang login
    const job = await this.prisma.designJob.findFirst({
      where: {
        id: jobId,
        userId,
      },
    });

    if (!job) {
      throw new NotFoundException('Design job tidak ditemukan.');
    }

    // 2. Jika job sudah selesai atau gagal, gunakan data database
    if (job.status === 'completed' || job.status === 'failed') {
      const design = job.designResult as {
        id: string;
        url: string;
        edit_url?: string;
      } | null;

      const pages =
        job.status === 'completed' && design?.id
          ? await this.getDesignPages(userId, design.id)
          : [];

      return {
        success: true,
        message: 'Design generation job retrieved',
        data: {
          jobId: job.id,
          status: job.status,
          specification: job.specification,
          design: design
            ? {
                ...design,
                pages,
              }
            : null,
          failure: job.failure,
          completedAt: job.completedAt,
        },
      };
    }

    // 3. Pastikan waktu polling sudah tiba
    if (job.nextPollAt && job.nextPollAt.getTime() > Date.now()) {
      const retryAfterSeconds = Math.ceil(
        (job.nextPollAt.getTime() - Date.now()) / 1000,
      );

      return {
        success: true,
        message: 'Design generation is still processing',
        data: {
          jobId: job.id,
          status: job.status,
          retryAfterSeconds,
          instructions: `Wait ${retryAfterSeconds} seconds before polling again.`,
        },
      };
    }

    // 4. Pastikan continuation token tersedia
    if (!job.continuationToken) {
      throw new BadGatewayException(
        'Continuation token tidak tersedia untuk job ini.',
      );
    }

    // 5. Siapkan token dan polling lock
    const storedToken = job.continuationToken;

    const continuationToken = this.decryptContinuationToken(storedToken);

    const encryptedToken = this.isEncryptedToken(storedToken)
      ? storedToken
      : TokenEncryption.encrypt(continuationToken);

    // Lease lock selama 90 detik.
    // Jika proses backend berhenti mendadak, job bisa dicoba kembali
    // setelah lease berakhir.
    const now = new Date();
    const lockUntil = new Date(now.getTime() + 90_000);

    // 6. Ambil polling lock secara atomic
    const lock = await this.prisma.designJob.updateMany({
      where: {
        id: job.id,
        userId,
        status: job.status,
        continuationToken: storedToken,
        OR: [{ nextPollAt: null }, { nextPollAt: { lte: now } }],
      },
      data: {
        nextPollAt: lockUntil,
        continuationToken: encryptedToken,
      },
    });

    // 7. Jika lock gagal, berarti request lain sedang memproses job
    if (lock.count === 0) {
      const latestJob = await this.prisma.designJob.findFirst({
        where: {
          id: job.id,
          userId,
        },
      });

      if (!latestJob) {
        throw new NotFoundException('Design job tidak ditemukan.');
      }

      if (latestJob.status === 'completed' || latestJob.status === 'failed') {
        const design = latestJob.designResult as {
          id: string;
          url: string;
          edit_url?: string;
        } | null;

        const pages =
          latestJob.status === 'completed' && design?.id
            ? await this.getDesignPages(userId, design.id)
            : [];

        return {
          success: true,
          message: 'Design generation job retrieved',
          data: {
            jobId: latestJob.id,
            status: latestJob.status,
            specification: latestJob.specification,
            design: design
              ? {
                  ...design,
                  pages,
                }
              : null,
            failure: latestJob.failure,
            completedAt: latestJob.completedAt,
          },
        };
      }

      const retryAfterSeconds = latestJob.nextPollAt
        ? Math.max(
            1,
            Math.ceil((latestJob.nextPollAt.getTime() - Date.now()) / 1000),
          )
        : 1;

      return {
        success: true,
        message: 'Design generation is still processing',
        data: {
          jobId: latestJob.id,
          status: latestJob.status,
          retryAfterSeconds,
          instructions: `Wait ${retryAfterSeconds} seconds before polling again.`,
        },
      };
    }

    try {
      // 8. Panggil Canva MCP polling tool
      const mcpResponse = await this.canva.execute(
        userId,
        'get-create-design-async-job',
        {
          job_id: job.canvaJobId,
          continuation_token: continuationToken,
          user_intent:
            'Check the status and retrieve the generated Canva design.',
        },
      );

      const result = this.extractMcpData(mcpResponse);

      const validStatuses = [
        'pending',
        'in_progress',
        'polled_too_early',
        'completed',
        'failed',
      ];

      if (!validStatuses.includes(result.status)) {
        throw new BadGatewayException(
          'Canva mengembalikan status job yang tidak dikenal.',
        );
      }

      // 9. Siapkan data update
      const updateData: Prisma.DesignJobUpdateInput = {
        status: result.status,
      };

      if (result.continuation_token) {
        updateData.continuationToken = TokenEncryption.encrypt(
          result.continuation_token,
        );
      }

      if (result.polling_policy) {
        const waitSeconds = Math.max(
          1,
          Math.ceil(Number(result.polling_policy.wait_seconds)),
        );

        if (!Number.isFinite(waitSeconds)) {
          throw new BadGatewayException('Polling policy Canva tidak valid.');
        }

        updateData.pollingWaitSeconds = waitSeconds;
        updateData.nextPollAt = new Date(Date.now() + waitSeconds * 1000);
      } else {
        updateData.pollingWaitSeconds = null;
        updateData.nextPollAt = null;
      }

      // 10. Jika desain berhasil dibuat
      if (result.status === 'completed') {
        if (!result.design?.id || !result.design?.url) {
          throw new BadGatewayException(
            'Canva menyatakan job selesai, tetapi data desain tidak lengkap.',
          );
        }

        updateData.designResult = result.design as Prisma.InputJsonValue;

        updateData.completedAt = new Date();
        updateData.continuationToken = null;
        updateData.failure = Prisma.JsonNull;
      }

      // 11. Jika job gagal
      if (result.status === 'failed') {
        updateData.failure = result.failure
          ? (result.failure as Prisma.InputJsonValue)
          : Prisma.JsonNull;

        updateData.continuationToken = null;
        updateData.completedAt = null;
      }

      // 12. Simpan hanya jika lock masih dimiliki request ini
      const saved = await this.prisma.designJob.updateMany({
        where: {
          id: job.id,
          userId,
          nextPollAt: lockUntil,
        },
        data: updateData,
      });

      if (saved.count === 0) {
        throw new ServiceUnavailableException(
          'Polling job telah diambil alih proses lain. Silakan periksa status job kembali.',
        );
      }

      const updatedJob = await this.prisma.designJob.findFirst({
        where: {
          id: job.id,
          userId,
        },
      });

      if (!updatedJob) {
        throw new NotFoundException('Design job tidak ditemukan.');
      }

      // 13. Kembalikan response tanpa continuation token
      const design = updatedJob.designResult as {
        id: string;
        url: string;
        edit_url?: string;
      } | null;

      const pages =
        updatedJob.status === 'completed' && design?.id
          ? await this.getDesignPages(userId, design.id)
          : [];

      return {
        success: true,
        message:
          updatedJob.status === 'completed'
            ? 'Design generation completed'
            : updatedJob.status === 'failed'
              ? 'Design generation failed'
              : 'Design generation is still processing',
        data: {
          jobId: updatedJob.id,
          status: updatedJob.status,
          specification: updatedJob.specification,
          design: design
            ? {
                ...design,
                pages,
              }
            : null,
          failure: updatedJob.failure,
          polling: result.polling_policy
            ? {
                waitSeconds: result.polling_policy.wait_seconds,
                instructions: result.polling_policy.instructions,
              }
            : null,
          completedAt: updatedJob.completedAt,
        },
      };
    } catch (error) {
      // Lepaskan lock hanya jika masih dimiliki request ini.
      try {
        await this.prisma.designJob.updateMany({
          where: {
            id: job.id,
            userId,
            nextPollAt: lockUntil,
          },
          data: {
            nextPollAt: new Date(),
          },
        });
      } catch {
        this.logger.warn('Failed to release polling lock.');
      }

      if (error instanceof HttpException) {
        throw error;
      }

      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        this.logger.error(`Database error during polling. Code: ${error.code}`);

        throw new ServiceUnavailableException(
          'Database gagal memproses hasil polling.',
        );
      }

      this.logger.error('Unexpected error during design polling.');

      throw new InternalServerErrorException(
        'Gagal memeriksa status design generation.',
      );
    }
  }
  async getDesignHistory(userId: string, query: DesignHistoryQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    // Validasi pagination
    if (
      !Number.isInteger(page) ||
      !Number.isInteger(limit) ||
      page < 1 ||
      limit < 1 ||
      limit > 100
    ) {
      throw new BadRequestException('Invalid pagination parameters');
    }

    const skip = (page - 1) * limit;

    const where: Prisma.DesignJobWhereInput = {
      userId,
    };

    // Filter status
    if (query.status) {
      where.status = query.status;
    }

    // Search berdasarkan prompt
    if (query.search?.trim()) {
      where.prompt = {
        contains: query.search.trim(),
        mode: 'insensitive',
      };
    }

    // Ambil data dan total secara bersamaan
    const [jobs, total] = await Promise.all([
      this.prisma.designJob.findMany({
        where,
        orderBy: {
          createdAt: query.sort ?? 'desc',
        },
        skip,
        take: limit,
        select: {
          id: true,
          status: true,
          prompt: true,
          specification: true,
          createdAt: true,
          updatedAt: true,
          completedAt: true,
        },
      }),

      this.prisma.designJob.count({
        where,
      }),
    ]);

    return {
      success: true,
      message: 'Design history retrieved successfully',
      data: {
        items: jobs.map((job) => ({
          id: job.id,
          status: job.status,
          prompt: job.prompt,
          title: (job.specification as any)?.title ?? job.prompt,
          createdAt: job.createdAt,
          updatedAt: job.updatedAt,
          completedAt: job.completedAt,
        })),

        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
          hasNextPage: page * limit < total,
          hasPreviousPage: page > 1,
        },
      },
    };
  }

  async getDesignDetail(userId: string, jobId: string) {
    const job = await this.prisma.designJob.findFirst({
      where: {
        id: jobId,
        userId,
      },
      select: {
        id: true,
        status: true,
        prompt: true,
        specification: true,
        designResult: true,
        failure: true,
        createdAt: true,
        updatedAt: true,
        completedAt: true,
      },
    });

    if (!job) {
      throw new NotFoundException('Design tidak ditemukan.');
    }

    return {
      success: true,
      message: 'Design detail retrieved successfully',
      data: {
        jobId: job.id,
        status: job.status,
        prompt: job.prompt,
        title: (job.specification as any)?.title ?? job.prompt,
        specification: job.specification,
        design: job.designResult,
        failure: job.failure,
        createdAt: job.createdAt,
        updatedAt: job.updatedAt,
        completedAt: job.completedAt,
      },
    };
  }

  private createGenerationInput(dto: GenerateDesignDto) {
    return {
      prompt: dto.prompt,
      designType: dto.designType ?? null,
      targetAudience: dto.targetAudience ?? null,
      preferredStyle: dto.preferredStyle ?? null,
      tone: dto.tone ?? null,
      orientation: dto.orientation ?? null,
      aspectRatio: dto.aspectRatio ?? null,
      brandKitId: dto.brandKitId ?? null,
    };
  }

  private async createDesignJob(
    userId: string,
    dto: GenerateDesignDto,
    specification: DesignSpec,
  ) {
    // Validasi mediaId tanpa menyimpan atau mencari ke database.
    const references = this.validateReferences(dto.references ?? []);

    const brief = this.adapter.toCanvaBrief(specification);

    const format = this.getCanvaFormat(dto.aspectRatio, dto.orientation);

    const arguments_: Record<string, unknown> = {
      brief,
      ...(format ? { format } : {}),
      user_intent: `Create an editable ${specification.designType} design with the requested canvas orientation and aspect ratio.`,
    };

    if (dto.brandKitId) {
      arguments_.brand_kit_id = dto.brandKitId;
    }

    if (references.length > 0) {
      arguments_.references = references;
    }

    // Lanjutkan kode create-design dan penyimpanan DesignJob

    this.logger.log('Submitting Canva design generation job.');

    const mcpResponse = await this.canva.execute(
      userId,
      'create-design',
      arguments_,
    );

    const canvaJob = this.extractMcpData(mcpResponse);

    if (!canvaJob.job_id) {
      throw new BadGatewayException('Canva tidak mengembalikan job_id.');
    }

    // Simpan reference yang sudah tervalidasi.
    const generationInput = this.createGenerationInput(dto);

    const job = await this.prisma.designJob.create({
      data: {
        userId,
        canvaJobId: canvaJob.job_id,

        continuationToken: canvaJob.continuation_token
          ? TokenEncryption.encrypt(canvaJob.continuation_token)
          : null,

        status: canvaJob.status ?? 'pending',
        prompt: dto.prompt,

        specification: specification as unknown as Prisma.InputJsonValue,

        generationInput: generationInput as unknown as Prisma.InputJsonValue,

        pollingWaitSeconds: canvaJob.polling_policy?.wait_seconds ?? null,

        nextPollAt: canvaJob.polling_policy?.wait_seconds
          ? new Date(Date.now() + canvaJob.polling_policy.wait_seconds * 1000)
          : null,

        failure: canvaJob.failure
          ? (canvaJob.failure as Prisma.InputJsonValue)
          : Prisma.JsonNull,
      },
    });

    return {
      success: true,
      message: 'Design generation job submitted',
      data: {
        jobId: job.id,
        status: job.status,
        specification: job.specification,
        polling: canvaJob.polling_policy
          ? {
              waitSeconds: canvaJob.polling_policy.wait_seconds,
              instructions: canvaJob.polling_policy.instructions,
            }
          : null,
      },
    };
  }

  private handleGenerationError(error: unknown): never {
    if (error instanceof HttpException) {
      throw error;
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      this.logger.error(
        `Database error during design generation. Code: ${error.code}`,
      );

      if (error.code === 'P2002') {
        throw new InternalServerErrorException(
          'Terjadi konflik ketika menyimpan design job.',
        );
      }

      throw new ServiceUnavailableException(
        'Database tidak dapat memproses design generation job.',
      );
    }

    this.logger.error('Unexpected error during design generation.');

    throw new InternalServerErrorException(
      'Gagal membuat design generation job.',
    );
  }

  private validateReferences(references: string[] = []): string[] {
    if (!Array.isArray(references)) {
      throw new BadRequestException('Daftar reference image tidak valid.');
    }

    if (references.length > 10) {
      throw new BadRequestException(
        'Maksimal 10 reference image untuk setiap desain.',
      );
    }

    if (
      references.some(
        (mediaId) => typeof mediaId !== 'string' || !mediaId.trim(),
      )
    ) {
      throw new BadRequestException(
        'Terdapat mediaId reference image yang tidak valid.',
      );
    }

    const normalizedReferences = references.map((id) => id.trim());

    if (new Set(normalizedReferences).size !== normalizedReferences.length) {
      throw new BadRequestException('Reference image tidak boleh duplikat.');
    }

    return normalizedReferences;
  }

  async exportDesignPng(userId: string, jobId: string) {
    const job = await this.prisma.designJob.findFirst({
      where: {
        id: jobId,
        userId,
        status: 'completed',
      },
    });

    if (!job) {
      throw new NotFoundException('Design job tidak ditemukan.');
    }

    const design = job.designResult as { id?: string } | null;

    if (!design?.id) {
      throw new NotFoundException('Design ID tidak ditemukan.');
    }

    const formatsResponse = await this.canva.execute(
      userId,
      'get-export-formats',
      {
        design_id: design.id,
        user_intent: 'Check PNG export support for downloading this design.',
      },
    );

    const formats = this.extractMcpData(formatsResponse);

    if (!formats?.formats?.png) {
      throw new BadRequestException('PNG tidak didukung.');
    }

    const exportResponse = await this.canva.execute(userId, 'export-design', {
      design_id: design.id,
      format: {
        type: 'png',
        lossless: true,
        export_quality: 'pro',
      },
      user_intent: 'Export this Canva design as a PNG image for download.',
    });

    const exportData = this.extractMcpData(exportResponse);
    const downloadUrl = exportData?.job?.urls?.[0];

    if (!downloadUrl) {
      throw new BadGatewayException('URL hasil ekspor PNG tidak tersedia.');
    }

    try {
      const fileResponse = await axios.get(downloadUrl, {
        responseType: 'arraybuffer',
        timeout: 60000,
        maxRedirects: 5,
        headers: {
          Accept: 'image/png',
        },
      });

      const buffer = Buffer.from(fileResponse.data);

      // Validasi signature PNG
      const pngSignature = Buffer.from([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      ]);

      if (!buffer.subarray(0, 8).equals(pngSignature)) {
        this.logger.error(
          `Invalid PNG file. Content-Type: ${fileResponse.headers['content-type']}, Size: ${buffer.length}, First bytes: ${buffer.subarray(0, 20).toString('hex')}`,
        );

        throw new BadGatewayException(
          'File hasil ekspor Canva bukan PNG yang valid.',
        );
      }

      this.logger.log(
        `PNG downloaded successfully. Size: ${buffer.length} bytes`,
      );

      this.logger.log(`Export status: ${fileResponse.status}`);

      this.logger.log(`Content-Type: ${fileResponse.headers['content-type']}`);

      this.logger.log(
        `Content-Length: ${fileResponse.headers['content-length']}`,
      );

      this.logger.log(`Downloaded size: ${buffer.length} bytes`);

      this.logger.log(
        `First 100 bytes: ${buffer.subarray(0, 100).toString('utf8')}`,
      );

      return {
        buffer,
        filename: `design-${design.id}.png`,
        contentType: 'image/png',
      };
    } catch {
      throw new BadGatewayException('Gagal mengunduh file PNG dari Canva.');
    }
  }
}
