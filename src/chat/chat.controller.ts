import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { ChatService } from './chat.service.js';
import { ChatMessagesQueryDto } from './dto/chat-messages-query.dto.js';
import { SendChatMessageDto } from './dto/send-chat-message.dto.js';

interface AuthenticatedRequest extends Request {
  user: {
    userId: string;
    email: string;
  };
}

@ApiTags('Chat')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('chat')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Send message to Vibr AI Assistant',
    description:
      'Mengirim pesan chatbot ke Vibr AI Agent dengan riwayat tersimpan per pengguna.',
  })
  @ApiOkResponse({
    description: 'Jawaban AI berhasil dihasilkan.',
  })
  @ApiBadRequestResponse({
    description: 'Payload pesan tidak valid.',
  })
  @ApiUnauthorizedResponse({
    description: 'Token autentikasi tidak valid atau tidak tersedia.',
  })
  @ApiNotFoundResponse({
    description: 'Percakapan tidak ditemukan atau bukan milik pengguna.',
  })
  async sendMessage(
    @Req() req: AuthenticatedRequest,
    @Body() dto: SendChatMessageDto,
  ) {
    return this.chatService.sendMessage(req.user.userId, dto);
  }

  @Get('conversations')
  @ApiOperation({
    summary: 'List user chat conversations',
    description:
      'Mengambil daftar riwayat percakapan chatbot milik pengguna yang sedang login.',
  })
  @ApiOkResponse({
    description: 'Daftar percakapan berhasil diambil.',
  })
  @ApiUnauthorizedResponse({
    description: 'Token autentikasi tidak valid atau tidak tersedia.',
  })
  async listConversations(@Req() req: AuthenticatedRequest) {
    return this.chatService.listConversations(req.user.userId);
  }

  @Get('conversations/:conversationId/messages')
  @ApiOperation({
    summary: 'Get messages in a conversation',
    description:
      'Mengambil daftar pesan dalam satu percakapan milik pengguna yang sedang login.',
  })
  @ApiParam({
    name: 'conversationId',
    description: 'ID percakapan (UUID).',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiOkResponse({
    description: 'Riwayat pesan berhasil diambil.',
  })
  @ApiBadRequestResponse({
    description: 'Format conversationId atau query parameter tidak valid.',
  })
  @ApiUnauthorizedResponse({
    description: 'Token autentikasi tidak valid atau tidak tersedia.',
  })
  @ApiNotFoundResponse({
    description: 'Percakapan tidak ditemukan atau bukan milik pengguna.',
  })
  async getConversationMessages(
    @Req() req: AuthenticatedRequest,
    @Param('conversationId', new ParseUUIDPipe()) conversationId: string,
    @Query() query: ChatMessagesQueryDto,
  ) {
    return this.chatService.getConversationMessages(
      req.user.userId,
      conversationId,
      query,
    );
  }

  @Delete('conversations/:conversationId')
  @ApiOperation({
    summary: 'Delete a conversation',
    description:
      'Menghapus percakapan beserta seluruh pesannya milik pengguna yang sedang login.',
  })
  @ApiParam({
    name: 'conversationId',
    description: 'ID percakapan (UUID).',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiOkResponse({
    description: 'Percakapan berhasil dihapus.',
  })
  @ApiBadRequestResponse({
    description: 'Format conversationId tidak valid.',
  })
  @ApiUnauthorizedResponse({
    description: 'Token autentikasi tidak valid atau tidak tersedia.',
  })
  @ApiNotFoundResponse({
    description: 'Percakapan tidak ditemukan atau bukan milik pengguna.',
  })
  async deleteConversation(
    @Req() req: AuthenticatedRequest,
    @Param('conversationId', new ParseUUIDPipe()) conversationId: string,
  ) {
    return this.chatService.deleteConversation(req.user.userId, conversationId);
  }
}
