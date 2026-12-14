import { type ChatMessageItem, type MessageSource } from '@/types';
import { useCallback, useEffect, useState } from 'react';

interface UseChatStreamOptions {
    conversationId: number;
    initialMessages: ChatMessageItem[];
    initialTitle: string;
    initialRemaining: number;
}

function getCsrfToken(): string {
    const meta = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
    return meta ?? '';
}

export function useChatStream({ conversationId, initialMessages, initialTitle, initialRemaining }: UseChatStreamOptions) {
    const [messages, setMessages] = useState<ChatMessageItem[]>(initialMessages);
    const [conversationTitle, setConversationTitle] = useState<string>(initialTitle);
    const [remainingMessages, setRemainingMessages] = useState<number>(initialRemaining);
    const [streamingContent, setStreamingContent] = useState<string>('');
    const [isStreaming, setIsStreaming] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [lastPrompt, setLastPrompt] = useState<string | null>(null);

    useEffect(() => {
        setMessages(initialMessages);
        setConversationTitle(initialTitle);
        setRemainingMessages(initialRemaining);
    }, [initialMessages, initialTitle, initialRemaining]);

    const sendMessage = useCallback(
        async (content: string, skipUserAppend = false) => {
            const trimmed = content.trim();
            if (!trimmed || isStreaming) {
                return;
            }

            setError(null);
            setLastPrompt(trimmed);
            setIsStreaming(true);
            setStreamingContent('');

            if (!skipUserAppend) {
                const optimisticUser: ChatMessageItem = {
                    id: Date.now(),
                    conversation_id: conversationId,
                    role: 'user',
                    content: trimmed,
                    sources: null,
                    input_tokens: null,
                    output_tokens: null,
                    created_at: new Date().toISOString(),
                };
                setMessages((prev) => [...prev, optimisticUser]);
            }

            try {
                const response = await fetch(route('conversations.messages.store', conversationId), {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Accept: 'text/event-stream',
                        'X-CSRF-TOKEN': getCsrfToken(),
                        'X-Requested-With': 'XMLHttpRequest',
                    },
                    body: JSON.stringify({ content: trimmed }),
                });

                if (!response.ok) {
                    const errJson = (await response.json().catch(() => null)) as { message?: string } | null;
                    throw new Error(errJson?.message ?? 'تعذر إرسال الرسالة.');
                }

                if (!response.body) {
                    throw new Error('المتصفح لا يدعم قراءة البث المباشر.');
                }

                const reader = response.body.getReader();
                const decoder = new TextDecoder('utf-8');
                let buffer = '';
                let currentEvent = 'message';

                while (true) {
                    const { value, done } = await reader.read();
                    if (done) {
                        break;
                    }

                    buffer += decoder.decode(value, { stream: true });
                    const lines = buffer.split('\n');
                    buffer = lines.pop() ?? '';

                    for (const rawLine of lines) {
                        const line = rawLine.trim();
                        if (line.startsWith('event:')) {
                            currentEvent = line.slice(6).trim();
                        } else if (line.startsWith('data:')) {
                            const jsonText = line.slice(5).trim();
                            if (!jsonText) {
                                continue;
                            }
                            const payload = JSON.parse(jsonText) as Record<string, unknown>;

                            if (currentEvent === 'delta') {
                                const deltaText = String(payload.text ?? '');
                                setStreamingContent((prev) => prev + deltaText);
                            } else if (currentEvent === 'done') {
                                const savedMessage = payload.message as ChatMessageItem;
                                const sources = (payload.sources as MessageSource[]) ?? savedMessage.sources ?? [];
                                setMessages((prev) => [...prev, { ...savedMessage, sources }]);
                                setStreamingContent('');
                                if (typeof payload.conversation_title === 'string') {
                                    setConversationTitle(payload.conversation_title);
                                }
                                if (typeof payload.remaining_messages === 'number') {
                                    setRemainingMessages(payload.remaining_messages);
                                }
                            } else if (currentEvent === 'error') {
                                setError(String(payload.message ?? 'حدث خطأ أثناء توليد الإجابة.'));
                            }
                        }
                    }
                }
            } catch (err) {
                setError(err instanceof Error ? err.message : 'حدث خطأ غير متوقع.');
            } finally {
                setIsStreaming(false);
                setStreamingContent('');
            }
        },
        [conversationId, isStreaming],
    );

    const retryLast = useCallback(() => {
        if (lastPrompt) {
            void sendMessage(lastPrompt, true);
        }
    }, [lastPrompt, sendMessage]);

    return {
        messages,
        conversationTitle,
        remainingMessages,
        streamingContent,
        isStreaming,
        error,
        sendMessage,
        retryLast,
    };
}
