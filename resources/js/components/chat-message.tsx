import { SourceBadge } from '@/components/source-badge';
import { type ChatMessageItem } from '@/types';
import { Bot, User } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

interface ChatMessageProps {
    message: ChatMessageItem;
    onSelectSource: (documentId: number, page: number) => void;
}

export function ChatMessage({ message, onSelectSource }: ChatMessageProps) {
    const isUser = message.role === 'user';

    return (
        <div className={`flex gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
            <div
                className={`flex size-8 shrink-0 items-center justify-center rounded-full border ${
                    isUser ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground'
                }`}
            >
                {isUser ? <User className="size-4" /> : <Bot className="size-4" />}
            </div>

            <div className={`max-w-[85%] space-y-2 ${isUser ? 'items-end' : 'items-start'}`}>
                <div
                    className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                        isUser ? 'bg-primary text-primary-foreground' : 'bg-muted/60 border'
                    }`}
                >
                    {isUser ? (
                        <p className="whitespace-pre-wrap">{message.content}</p>
                    ) : (
                        <div className="prose prose-sm dark:prose-invert max-w-none">
                            <ReactMarkdown>{message.content}</ReactMarkdown>
                        </div>
                    )}
                </div>

                {!isUser && message.sources && message.sources.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-muted-foreground text-xs">المراجع:</span>
                        {message.sources.map((source) => (
                            <SourceBadge
                                key={`${source.document_id}-${source.page}-${source.chunk_id}`}
                                source={source}
                                onSelect={onSelectSource}
                            />
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
