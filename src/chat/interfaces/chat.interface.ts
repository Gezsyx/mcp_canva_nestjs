export interface AgentChatResponse {
  conversation_id: string;
  reply: string;
  model: string;
}

export interface AgentConversationItem {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface AgentConversationListResponse {
  conversations: AgentConversationItem[];
}

export interface AgentConversationMessageItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

export interface AgentConversationMessagesResponse {
  conversation_id: string;
  messages: AgentConversationMessageItem[];
}

export interface AgentDeleteConversationResponse {
  conversation_id: string;
  deleted: boolean;
}
