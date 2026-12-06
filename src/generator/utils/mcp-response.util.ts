export function normalizeMcpResponse(response: any): any {
  if (response?.isError) {
    throw new Error(
      response?.content?.[0]?.text ?? 'Canva MCP request failed',
    );
  }

  if (response?.structuredContent) {
    return response.structuredContent;
  }

  const textContent = response?.content?.find(
    (item: any) => item.type === 'text',
  )?.text;

  if (textContent) {
    try {
      return JSON.parse(textContent);
    } catch {
      throw new Error('Invalid JSON response from Canva MCP');
    }
  }

  throw new Error('Empty response from Canva MCP');
}