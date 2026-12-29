import {
  BadGatewayException,
  BadRequestException,
  GatewayTimeoutException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

import { TooManyRequestsException } from '../common/exception/too-many-requests.exception.js';
import { ChatMessagesQueryDto } from './dto/chat-messages-query.dto.js';
import { SendChatMessageDto } from './dto/send-chat-message.dto.js';
import {
  AgentChatResponse,
  AgentConversationListResponse,
  AgentConversationMessagesResponse,
  AgentDeleteConversationResponse,
} from './interfaces/chat.interface.js';

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  private readonly agentBaseUrl: string;
  private readonly internalApiKey: string;
  private readonly timeoutMs: number;

  constructor(private readonly config: ConfigService) {
    const rawUrl = config.getOrThrow<string>('VIBR_AI_AGENT_URL');
    this.agentBaseUrl = rawUrl.replace(/\/+$/, '');
    this.internalApiKey = config.getOrThrow<string>('VIBR_AI_INTERNAL_API_KEY');
    this.timeoutMs = config.get<number>('VIBR_AI_TIMEOUT_MS') ?? 120_000;
  }

  private buildHeaders(userId: string): Record<string, string> {
    return {
      'X-Internal-API-Key': this.internalApiKey,
      'X-User-ID': userId,
    };
  }

  async sendMessage(userId: string, dto: SendChatMessageDto) {
    try {
      const response = await axios.post<AgentChatResponse>(
        `${this.agentBaseUrl}/api/v1/chat/`,
        {
          message: dto.message,
          conversation_id: dto.conversationId ?? null,
        },
        {
          headers: this.buildHeaders(userId),
          timeout: this.timeoutMs,
        },
      );

      const payload = response.data;

      if (
        !payload ||
        typeof payload.conversation_id !== 'string' ||
        typeof payload.reply !== 'string'
      ) {
        throw new BadGatewayException(
          'Respons dari layanan AI tidak memiliki format yang valid.',
        );
      }

      return {
        success: true,
        message: 'Chat response generated successfully',
        data: {
          conversationId: payload.conversation_id,
          reply: payload.reply,
          model: payload.model,
        },
      };
    } catch (error) {
      this.handleAgentError(error, 'sendMessage');
    }
  }

  async listConversations(userId: string) {
    try {
      const response = await axios.get<AgentConversationListResponse>(
        `${this.agentBaseUrl}/api/v1/chat/conversations`,
        {
          headers: this.buildHeaders(userId),
          timeout: this.timeoutMs,
        },
      );

      const conversations = response.data?.conversations;

      if (!Array.isArray(conversations)) {
        throw new BadGatewayException(
          'Respons daftar percakapan dari layanan AI tidak valid.',
        );
      }

      return {
        success: true,
        message: 'Chat conversations retrieved successfully',
        data: {
          items: conversations.map((item) => ({
            id: item.id,
            title: item.title,
            createdAt: item.created_at,
            updatedAt: item.updated_at,
          })),
        },
      };
    } catch (error) {
      this.handleAgentError(error, 'listConversations');
    }
  }

  async getConversationMessages(
    userId: string,
    conversationId: string,
    query: ChatMessagesQueryDto,
  ) {
    const limit = query.limit ?? 50;

    try {
      const response = await axios.get<AgentConversationMessagesResponse>(
        `${this.agentBaseUrl}/api/v1/chat/conversations/${encodeURIComponent(conversationId)}/messages`,
        {
          headers: this.buildHeaders(userId),
          params: { limit },
          timeout: this.timeoutMs,
        },
      );

      const payload = response.data;

      if (!payload || !Array.isArray(payload.messages)) {
        throw new BadGatewayException(
          'Respons riwayat pesan dari layanan AI tidak valid.',
        );
      }

      return {
        success: true,
        message: 'Chat messages retrieved successfully',
        data: {
          conversationId: payload.conversation_id,
          items: payload.messages.map((item) => ({
            id: item.id,
            role: item.role,
            content: item.content,
            createdAt: item.created_at,
          })),
        },
      };
    } catch (error) {
      this.handleAgentError(error, 'getConversationMessages');
    }
  }

  async deleteConversation(userId: string, conversationId: string) {
    try {
      const response = await axios.delete<AgentDeleteConversationResponse>(
        `${this.agentBaseUrl}/api/v1/chat/conversations/${encodeURIComponent(conversationId)}`,
        {
          headers: this.buildHeaders(userId),
          timeout: this.timeoutMs,
        },
      );

      const payload = response.data;

      if (!payload || payload.deleted !== true) {
        throw new BadGatewayException(
          'Respons penghapusan percakapan dari layanan AI tidak valid.',
        );
      }

      return {
        success: true,
        message: 'Conversation deleted successfully',
        data: {
          conversationId: payload.conversation_id,
          deleted: payload.deleted,
        },
      };
    } catch (error) {
      this.handleAgentError(error, 'deleteConversation');
    }
  }

  private handleAgentError(error: unknown, action: string): never {
    if (error instanceof HttpException) {
      throw error;
    }

    if (axios.isAxiosError(error)) {
      const status = error.response?.status;
      const code = error.code;
      const responseData = error.response?.data as
        | { detail?: unknown }
        | undefined;
      const detail =
        typeof responseData?.detail === 'string'
          ? responseData.detail
          : undefined;

      this.logger.warn(
        `Vibr AI Agent request failed (${action}). HTTP status: ${status ?? 'unavailable'}, code: ${code ?? 'none'}`,
      );

      if (status === 404) {
        throw new NotFoundException(detail ?? 'Percakapan tidak ditemukan.');
      }

      if (status === 400 || status === 422) {
        throw new BadRequestException(detail ?? 'Permintaan chat tidak valid.');
      }

      if (status === 401 || status === 403) {
        throw new BadGatewayException(
          'Autentikasi internal ke layanan AI gagal.',
        );
      }

      if (status === 429) {
        throw new TooManyRequestsException(
          'Layanan AI sedang sibuk. Coba kembali nanti.',
        );
      }

      if (
        status === 408 ||
        status === 504 ||
        code === 'ECONNABORTED' ||
        code === 'ETIMEDOUT' ||
        code === 'ESOCKETTIMEDOUT'
      ) {
        throw new GatewayTimeoutException(
          'Layanan AI tidak merespons dalam batas waktu yang tersedia.',
        );
      }

      if (
        status === 503 ||
        code === 'ECONNREFUSED' ||
        code === 'ENOTFOUND' ||
        code === 'ECONNRESET'
      ) {
        throw new ServiceUnavailableException(
          'Layanan AI sedang tidak tersedia.',
        );
      }

      throw new BadGatewayException(
        'Gagal memproses permintaan ke layanan AI.',
      );
    }

    this.logger.error(`Unexpected error during chat ${action}.`);
    throw new BadGatewayException('Gagal memproses permintaan chat.');
  }
}
