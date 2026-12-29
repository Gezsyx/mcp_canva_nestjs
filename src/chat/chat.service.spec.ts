import {
  BadGatewayException,
  BadRequestException,
  GatewayTimeoutException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosError } from 'axios';

import { ChatService } from './chat.service.js';

describe('ChatService', () => {
  let service: ChatService;

  const mockConfig = {
    getOrThrow: vi.fn((key: string) => {
      if (key === 'VIBR_AI_AGENT_URL') return 'http://127.0.0.1:8000/';
      if (key === 'VIBR_AI_INTERNAL_API_KEY') return 'super-secret-key';
      throw new Error(`Unexpected key: ${key}`);
    }),
    get: vi.fn((key: string) => {
      if (key === 'VIBR_AI_TIMEOUT_MS') return 30000;
      return undefined;
    }),
  } as unknown as ConfigService;

  const cuidUserId = 'cmxdeb1vt0003nm2kdg1sog6w';
  const conversationId = '550e8400-e29b-41d4-a716-446655440000';

  beforeEach(() => {
    vi.restoreAllMocks();
    service = new ChatService(mockConfig);
  });

  it('forwards sendMessage with CUID X-User-ID and X-Internal-API-Key', async () => {
    const postSpy = vi.spyOn(axios, 'post').mockResolvedValue({
      data: {
        conversation_id: conversationId,
        reply: 'Halo! Ada yang bisa saya bantu terkait Vibr?',
        model: 'wombocombo',
      },
    } as never);

    const result = await service.sendMessage(cuidUserId, {
      message: 'Apa itu Vibr?',
      conversationId,
    });

    expect(postSpy).toHaveBeenCalledWith(
      'http://127.0.0.1:8000/api/v1/chat/',
      {
        message: 'Apa itu Vibr?',
        conversation_id: conversationId,
      },
      {
        headers: {
          'X-Internal-API-Key': 'super-secret-key',
          'X-User-ID': cuidUserId,
        },
        timeout: 30000,
      },
    );

    expect(result).toEqual({
      success: true,
      message: 'Chat response generated successfully',
      data: {
        conversationId,
        reply: 'Halo! Ada yang bisa saya bantu terkait Vibr?',
        model: 'wombocombo',
      },
    });
  });

  it('lists conversations for the authenticated user', async () => {
    const getSpy = vi.spyOn(axios, 'get').mockResolvedValue({
      data: {
        conversations: [
          {
            id: conversationId,
            title: 'Apa itu Vibr?',
            created_at: '2026-12-29T04:00:00Z',
            updated_at: '2026-12-29T04:05:00Z',
          },
        ],
      },
    } as never);

    const result = await service.listConversations(cuidUserId);

    expect(getSpy).toHaveBeenCalledWith(
      'http://127.0.0.1:8000/api/v1/chat/conversations',
      {
        headers: {
          'X-Internal-API-Key': 'super-secret-key',
          'X-User-ID': cuidUserId,
        },
        timeout: 30000,
      },
    );

    expect(result).toEqual({
      success: true,
      message: 'Chat conversations retrieved successfully',
      data: {
        items: [
          {
            id: conversationId,
            title: 'Apa itu Vibr?',
            createdAt: '2026-12-29T04:00:00Z',
            updatedAt: '2026-12-29T04:05:00Z',
          },
        ],
      },
    });
  });

  it('fetches conversation messages with limit query param', async () => {
    const msgId = '660e8400-e29b-41d4-a716-446655440001';
    const getSpy = vi.spyOn(axios, 'get').mockResolvedValue({
      data: {
        conversation_id: conversationId,
        messages: [
          {
            id: msgId,
            role: 'user',
            content: 'Halo',
            created_at: '2026-12-29T04:00:00Z',
          },
        ],
      },
    } as never);

    const result = await service.getConversationMessages(
      cuidUserId,
      conversationId,
      { limit: 25 },
    );

    expect(getSpy).toHaveBeenCalledWith(
      `http://127.0.0.1:8000/api/v1/chat/conversations/${conversationId}/messages`,
      {
        headers: {
          'X-Internal-API-Key': 'super-secret-key',
          'X-User-ID': cuidUserId,
        },
        params: { limit: 25 },
        timeout: 30000,
      },
    );

    expect(result.data).toEqual({
      conversationId,
      items: [
        {
          id: msgId,
          role: 'user',
          content: 'Halo',
          createdAt: '2026-12-29T04:00:00Z',
        },
      ],
    });
  });

  it('deletes a user conversation', async () => {
    const deleteSpy = vi.spyOn(axios, 'delete').mockResolvedValue({
      data: {
        conversation_id: conversationId,
        deleted: true,
      },
    } as never);

    const result = await service.deleteConversation(cuidUserId, conversationId);

    expect(deleteSpy).toHaveBeenCalledWith(
      `http://127.0.0.1:8000/api/v1/chat/conversations/${conversationId}`,
      {
        headers: {
          'X-Internal-API-Key': 'super-secret-key',
          'X-User-ID': cuidUserId,
        },
        timeout: 30000,
      },
    );

    expect(result.data).toEqual({
      conversationId,
      deleted: true,
    });
  });

  it('maps 404 from AI agent to NotFoundException', async () => {
    const err = new AxiosError('Not Found', undefined, undefined, undefined, {
      status: 404,
      data: { detail: 'Conversation not found.' },
    } as never);
    vi.spyOn(axios, 'get').mockRejectedValue(err);

    await expect(
      service.getConversationMessages(cuidUserId, conversationId, {
        limit: 50,
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('maps 401 internal key error to BadGatewayException', async () => {
    const err = new AxiosError('Unauthorized', undefined, undefined, undefined, {
      status: 401,
      data: { detail: 'Invalid internal API key' },
    } as never);
    vi.spyOn(axios, 'get').mockRejectedValue(err);

    await expect(service.listConversations(cuidUserId)).rejects.toThrow(
      BadGatewayException,
    );
  });

  it('maps 422 validation error to BadRequestException', async () => {
    const err = new AxiosError('Unprocessable', undefined, undefined, undefined, {
      status: 422,
      data: { detail: 'Invalid payload' },
    } as never);
    vi.spyOn(axios, 'post').mockRejectedValue(err);

    await expect(
      service.sendMessage(cuidUserId, { message: 'hi' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('maps ECONNREFUSED to ServiceUnavailableException', async () => {
    const err = new AxiosError('Connection refused', 'ECONNREFUSED');
    vi.spyOn(axios, 'post').mockRejectedValue(err);

    await expect(
      service.sendMessage(cuidUserId, { message: 'hi' }),
    ).rejects.toThrow(ServiceUnavailableException);
  });

  it('maps ECONNABORTED timeout to GatewayTimeoutException', async () => {
    const err = new AxiosError('Timeout', 'ECONNABORTED');
    vi.spyOn(axios, 'post').mockRejectedValue(err);

    await expect(
      service.sendMessage(cuidUserId, { message: 'hi' }),
    ).rejects.toThrow(GatewayTimeoutException);
  });
});
