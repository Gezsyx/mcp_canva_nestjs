import {
  Injectable,
  BadGatewayException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service.js';
import { GeminiService } from '../gemini/gemini.service.js';
import { CanvaService } from '../canva/canva.service.js';

import { GenerateDesignDto } from './dto/generate-design.dto.js';
import { CanvaDesignAdapterService } from './canva-design-adapter.service.js';

@Injectable()
export class GeneratorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gemini: GeminiService,
    private readonly canva: CanvaService,
    private readonly adapter: CanvaDesignAdapterService,
  ) {}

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

    throw new BadGatewayException(
      'Canva MCP tidak mengembalikan data job.',
    );
  }

  /**
   * Membuat desain dan menyimpan job ke database.
   */
  async generate(userId: string, dto: GenerateDesignDto) {
    try {
      // 1. Optimasi prompt menggunakan Gemini
      const specification = await this.gemini.optimizePrompt(dto);

      // 2. Konversi DesignSpec menjadi brief Canva
      const brief = this.adapter.toCanvaBrief(specification);

      // 3. Siapkan argumen create-design
      const arguments_: Record<string, unknown> = {
        brief,
        user_intent: `Create an editable ${specification.designType} design based on the user's request.`,
      };

      if (dto.brandKitId) {
        arguments_.brand_kit_id = dto.brandKitId;
      }

      if (dto.references?.length) {
        arguments_.references = dto.references;
      }

      // 4. Jalankan Canva MCP
      const mcpResponse = await this.canva.execute(
        userId,
        'create-design',
        arguments_,
      );

      const canvaJob = this.extractMcpData(mcpResponse);

      if (!canvaJob.job_id) {
        throw new BadGatewayException(
          'Canva tidak mengembalikan job_id.',
        );
      }

      // 5. Simpan job ke PostgreSQL
      const job = await this.prisma.designJob.create({
        data: {
          userId,
          canvaJobId: canvaJob.job_id,
          continuationToken: canvaJob.continuation_token ?? null,
          status: canvaJob.status ?? 'pending',
          prompt: dto.prompt,
          specification:
            specification as unknown as Prisma.InputJsonValue,
          pollingWaitSeconds:
            canvaJob.polling_policy?.wait_seconds ?? null,
          nextPollAt: canvaJob.polling_policy?.wait_seconds
            ? new Date(
                Date.now() +
                  canvaJob.polling_policy.wait_seconds * 1000,
              )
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
                waitSeconds:
                  canvaJob.polling_policy.wait_seconds,
                instructions:
                  canvaJob.polling_policy.instructions,
              }
            : null,
        },
      };
    } catch (error) {
      if (
        error instanceof BadGatewayException ||
        error instanceof InternalServerErrorException
      ) {
        throw error;
      }

      throw new InternalServerErrorException({
        message: 'Gagal membuat design generation job.',
        error:
          error instanceof Error
            ? error.message
            : 'Unknown error',
      });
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
    return {
      success: true,
      message: 'Design generation job retrieved',
      data: {
        jobId: job.id,
        status: job.status,
        specification: job.specification,
        design: job.designResult,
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

  // 5. Panggil Canva MCP polling tool
  const mcpResponse = await this.canva.execute(
    userId,
    'get-create-design-async-job',
    {
      job_id: job.canvaJobId,
      continuation_token: job.continuationToken,
      user_intent: 'Check the status and retrieve the generated Canva design.',
    },
  );

  const result = this.extractMcpData(mcpResponse);

  if (!result.status) {
    throw new BadGatewayException(
      'Canva tidak mengembalikan status job.',
    );
  }

  // 6. Siapkan data update database
  const updateData: Prisma.DesignJobUpdateInput = {
    status: result.status,
  };

  // Simpan continuation token terbaru jika tersedia
  if (result.continuation_token) {
    updateData.continuationToken = result.continuation_token;
  }

  // Simpan polling policy terbaru
  if (result.polling_policy) {
    const waitSeconds = Math.max(
      0,
      Math.ceil(Number(result.polling_policy.wait_seconds)),
    );

    updateData.pollingWaitSeconds = waitSeconds;
    updateData.nextPollAt = new Date(
      Date.now() + waitSeconds * 1000,
    );
  } else {
    updateData.pollingWaitSeconds = null;
    updateData.nextPollAt = null;
  }

  // 7. Jika desain berhasil dibuat
  if (result.status === 'completed') {
    if (!result.design?.id || !result.design?.url) {
      throw new BadGatewayException(
        'Canva menyatakan job selesai, tetapi data desain tidak lengkap.',
      );
    }

    updateData.designResult =
      result.design as Prisma.InputJsonValue;

    updateData.completedAt = new Date();
    updateData.continuationToken = null;
    updateData.failure = Prisma.JsonNull;
  }

  // 8. Jika job gagal
  if (result.status === 'failed') {
    updateData.failure = result.failure
      ? (result.failure as Prisma.InputJsonValue)
      : Prisma.JsonNull;

    updateData.continuationToken = null;
    updateData.completedAt = null;
  }

  // 9. Simpan perubahan
  const updatedJob = await this.prisma.designJob.update({
    where: {
      id: job.id,
    },
    data: updateData,
  });

  // 10. Kembalikan respons tanpa continuation token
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
      design: updatedJob.designResult,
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
}

}
