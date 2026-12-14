import { Badge } from '@/components/ui/badge';
import { type MessageSource } from '@/types';
import { BookOpen } from 'lucide-react';

interface SourceBadgeProps {
    source: MessageSource;
    onSelect: (documentId: number, page: number) => void;
}

export function SourceBadge({ source, onSelect }: SourceBadgeProps) {
    return (
        <button type="button" onClick={() => onSelect(source.document_id, source.page)} className="cursor-pointer">
            <Badge variant="secondary" className="hover:bg-primary hover:text-primary-foreground gap-1 transition-colors">
                <BookOpen className="size-3" />
                <span>
                    {source.document_title ? `${source.document_title} • ` : ''}ص {source.page}
                </span>
            </Badge>
        </button>
    );
}
