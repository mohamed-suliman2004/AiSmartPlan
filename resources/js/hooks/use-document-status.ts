import { type DocumentItem } from '@/types';
import { useEffect, useState } from 'react';

interface StatusSnapshot {
    id: number;
    status: DocumentItem['status'];
    progress: number;
    page_count: number | null;
    error_message: string | null;
}

export function useDocumentStatusPolling(initialDocuments: DocumentItem[]) {
    const [documents, setDocuments] = useState<DocumentItem[]>(initialDocuments);

    useEffect(() => {
        setDocuments(initialDocuments);
    }, [initialDocuments]);

    const activeIds = documents
        .filter((doc) => doc.status === 'pending' || doc.status === 'processing')
        .map((doc) => doc.id);

    const activeKey = activeIds.join(',');

    useEffect(() => {
        if (activeIds.length === 0) {
            return;
        }

        const interval = window.setInterval(async () => {
            const updates = await Promise.all(
                activeIds.map(async (id) => {
                    try {
                        const response = await fetch(route('documents.status', id), {
                            headers: { Accept: 'application/json' },
                        });
                        if (!response.ok) {
                            return null;
                        }
                        return (await response.json()) as StatusSnapshot;
                    } catch {
                        return null;
                    }
                }),
            );

            setDocuments((prev) =>
                prev.map((doc) => {
                    const match = updates.find((u) => u && u.id === doc.id);
                    return match ? { ...doc, ...match } : doc;
                }),
            );
        }, 2500);

        return () => window.clearInterval(interval);
    }, [activeKey]);

    return documents;
}
