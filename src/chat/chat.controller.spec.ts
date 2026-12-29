import { Test, TestingModule } from '@nestjs/testing';

import { ChatController } from './chat.controller.js';
import { ChatService } from './chat.service.js';

describe('ChatController', () => {
  let controller: ChatController;
  const chatService = {
    sendMessage: vi.fn(),
    listConversations: vi.fn(),
    getConversationMessages: vi.fn(),
    deleteConversation: vi.fn(),
  };

  const req = {
    user: {
      userId: 'cmxdeb1vt0003nm2kdg1sog6w',
      email: 'user@example.com',
    },
  } as never;

  const conversationId = '550e8400-e29b-41d4-a716-446655440000';

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ChatController],
      providers: [{ provide: ChatService, useValue: chatService }],
    }).compile();

    controller = module.get<ChatController>(ChatController);
  });

  it('delegates sendMessage with authenticated userId', async () => {
    const dto = { message: 'Halo Vibr', conversationId };
    chatService.sendMessage.mockResolvedValue({ success: true });

    await controller.sendMessage(req, dto);

    expect(chatService.sendMessage).toHaveBeenCalledWith(
      'cmxdeb1vt0003nm2kdg1sog6w',
      dto,
    );
  });

  it('delegates listConversations with authenticated userId', async () => {
    chatService.listConversations.mockResolvedValue({ success: true });

    await controller.listConversations(req);

    expect(chatService.listConversations).toHaveBeenCalledWith(
      'cmxdeb1vt0003nm2kdg1sog6w',
    );
  });

  it('delegates getConversationMessages with authenticated userId', async () => {
    const query = { limit: 30 };
    chatService.getConversationMessages.mockResolvedValue({ success: true });

    await controller.getConversationMessages(req, conversationId, query);

    expect(chatService.getConversationMessages).toHaveBeenCalledWith(
      'cmxdeb1vt0003nm2kdg1sog6w',
      conversationId,
      query,
    );
  });

  it('delegates deleteConversation with authenticated userId', async () => {
    chatService.deleteConversation.mockResolvedValue({ success: true });

    await controller.deleteConversation(req, conversationId);

    expect(chatService.deleteConversation).toHaveBeenCalledWith(
      'cmxdeb1vt0003nm2kdg1sog6w',
      conversationId,
    );
  });
});
