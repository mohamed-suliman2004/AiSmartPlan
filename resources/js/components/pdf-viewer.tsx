import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';

pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();

interface PdfViewerProps {
    fileUrl: string;
    initialPage?: number;
}

export function PdfViewer({ fileUrl, initialPage = 1 }: PdfViewerProps) {
    const [numPages, setNumPages] = useState<number>(0);
    const [pageNumber, setPageNumber] = useState<number>(Math.max(1, initialPage));
    const [scale, setScale] = useState<number>(1.0);
    const [loadError, setLoadError] = useState<string | null>(null);

    useEffect(() => {
        if (initialPage >= 1) {
            setPageNumber(numPages > 0 ? Math.min(initialPage, numPages) : initialPage);
        }
    }, [initialPage, numPages]);

    const goToPage = (target: number) => {
        if (numPages <= 0) {
            return;
        }
        setPageNumber(Math.max(1, Math.min(target, numPages)));
    };

    return (
        <div className="flex flex-col rounded-lg border">
            <div className="bg-muted/40 flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
                <div className="flex items-center gap-1">
                    <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        onClick={() => goToPage(pageNumber - 1)}
                        disabled={pageNumber <= 1}
                        aria-label="الصفحة السابقة"
                    >
                        <ChevronRight className="size-4" />
                    </Button>
                    <div className="flex items-center gap-1.5 px-2 text-sm">
                        <span>صفحة</span>
                        <Input
                            type="number"
                            min={1}
                            max={numPages || 1}
                            value={pageNumber}
                            onChange={(e) => {
                                const val = parseInt(e.target.value, 10);
                                if (!Number.isNaN(val)) {
                                    goToPage(val);
                                }
                            }}
                            className="h-8 w-16 text-center"
                        />
                        <span className="text-muted-foreground">من {numPages || '—'}</span>
                    </div>
                    <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        onClick={() => goToPage(pageNumber + 1)}
                        disabled={numPages > 0 && pageNumber >= numPages}
                        aria-label="الصفحة التالية"
                    >
                        <ChevronLeft className="size-4" />
                    </Button>
                </div>

                <div className="flex items-center gap-1">
                    <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        onClick={() => setScale((s) => Math.max(0.6, +(s - 0.15).toFixed(2)))}
                        aria-label="تصغير"
                    >
                        <ZoomOut className="size-4" />
                    </Button>
                    <span className="min-w-[3.5rem] text-center text-xs font-medium">{Math.round(scale * 100)}%</span>
                    <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        onClick={() => setScale((s) => Math.min(2.0, +(s + 0.15).toFixed(2)))}
                        aria-label="تكبير"
                    >
                        <ZoomIn className="size-4" />
                    </Button>
                </div>
            </div>

            <div className="bg-muted/20 flex max-h-[75vh] justify-center overflow-auto p-4">
                {loadError ? (
                    <p className="text-destructive py-12 text-sm">{loadError}</p>
                ) : (
                    <Document
                        file={fileUrl}
                        onLoadSuccess={({ numPages: total }) => {
                            setLoadError(null);
                            setNumPages(total);
                            setPageNumber((current) => Math.max(1, Math.min(current, total)));
                        }}
                        onLoadError={() => setLoadError('تعذر تحميل ملف PDF داخل المتصفح.')}
                        loading={<p className="text-muted-foreground py-12 text-sm">جاري تحميل ملف PDF...</p>}
                    >
                        <Page pageNumber={pageNumber} scale={scale} renderTextLayer renderAnnotationLayer />
                    </Document>
                )}
            </div>
        </div>
    );
}
