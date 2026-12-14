import { ChatMessage } from '@/components/chat-message';
import InputError from '@/components/input-error';
import { PdfViewer } from '@/components/pdf-viewer';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useChatStream } from '@/hooks/use-chat-stream';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem, type ChatMessageItem, type Course } from '@/types';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { ArrowRight, Bot, PanelRightClose, PanelRightOpen, Pencil, RotateCcw, Send, Sparkles, Trash2 } from 'lucide-react';
import { FormEventHandler, KeyboardEvent, useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';

interface ConversationDocument {
    id: number;
    title: string;
    original_filename: string;
    page_count: number | null;
    status: string;
    file_url: string;
}

interface ChatShowProps {
    conversation: {
        id: number;
        title: string;
        course_id: number;
        course: Pick<Course, 'id' | 'name' | 'color'>;
        documents: ConversationDocument[];
        messages: ChatMessageItem[];
    };
    remainingMessages: number;
    dailyLimit: number;
    starterQuestions: string[];
}

export default function ChatShow({ conversation, remainingMessages: initialRemaining, dailyLimit, starterQuestions }: ChatShowProps) {
    const [input, setInput] = useState('');
    const [showPdf, setShowPdf] = useState(true);
    const [activeDocId, setActiveDocId] = useState<number>(conversation.documents[0]?.id ?? 0);
    const [targetPage, setTargetPage] = useState<number>(1);
    const [renameOpen, setRenameOpen] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [deleting, setDeleting] = useState(false);

    const messagesEndRef = useRef<HTMLDivElement>(null);

    const { messages, conversationTitle, remainingMessages, streamingContent, isStreaming, error, sendMessage, retryLast } = useChatStream({
        conversationId: conversation.id,
        initialMessages: conversation.messages,
        initialTitle: conversation.title,
        initialRemaining,
    });

    const renameForm = useForm({ title: conversationTitle });

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages.length, streamingContent]);

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'المقررات', href: '/courses' },
        { title: conversation.course.name, href: `/courses/${conversation.course.id}` },
        { title: conversationTitle, href: `/conversations/${conversation.id}` },
    ];

    const activeDocument = conversation.documents.find((d) => d.id === activeDocId) ?? conversation.documents[0];

    const handleSelectSource = (documentId: number, page: number) => {
        setActiveDocId(documentId);
        setTargetPage(page);
        setShowPdf(true);
    };

    const handleSend = () => {
        if (!input.trim() || isStreaming) {
            return;
        }
        const q = input;
        setInput('');
        void sendMessage(q);
    };

    const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    const submitRename: FormEventHandler = (e) => {
        e.preventDefault();
        renameForm.put(route('conversations.update', conversation.id), {
            preserveScroll: true,
            onSuccess: () => setRenameOpen(false),
        });
    };

    const confirmDelete = () => {
        setDeleting(true);
        router.delete(route('conversations.destroy', conversation.id), {
            onFinish: () => setDeleting(false),
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={conversationTitle} />

            <div dir="rtl" className="flex flex-1 flex-col gap-4 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
                    <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="truncate text-xl font-bold">{conversationTitle}</h1>
                            <Badge variant="outline">
                                المتبقي اليوم: {remainingMessages} / {dailyLimit}
                            </Badge>
                        </div>
                        <p className="text-muted-foreground text-xs">
                            تبحث هذه المحادثة في {conversation.documents.length} ملف ضمن مقرر «{conversation.course.name}»
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button asChild variant="outline" size="sm">
                            <Link href={route('courses.show', conversation.course.id)}>
                                <ArrowRight className="size-4" />
                                المقرر
                            </Link>
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => setShowPdf((v) => !v)}>
                            {showPdf ? <PanelRightClose className="size-4" /> : <PanelRightOpen className="size-4" />}
                            {showPdf ? 'إخفاء PDF' : 'عرض PDF'}
                        </Button>
                        <Button
                            variant="outline"
                            size="icon"
                            onClick={() => {
                                renameForm.setData('title', conversationTitle);
                                setRenameOpen(true);
                            }}
                            aria-label="تعديل عنوان المحادثة"
                        >
                            <Pencil className="size-4" />
                        </Button>
                        <Button
                            variant="destructive"
                            size="icon"
                            onClick={() => setDeleteOpen(true)}
                            aria-label="حذف المحادثة"
                        >
                            <Trash2 className="size-4" />
                        </Button>
                    </div>
                </div>

                <div className={`grid flex-1 gap-4 ${showPdf ? 'lg:grid-cols-2' : 'grid-cols-1'}`}>
                    <div className="flex h-[75vh] flex-col rounded-lg border">
                        <div className="flex-1 space-y-4 overflow-y-auto p-4">
                            {messages.length === 0 && !streamingContent && (
                                <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
                                    <div className="bg-primary/10 text-primary rounded-full p-3">
                                        <Sparkles className="size-6" />
                                    </div>
                                    <div className="space-y-1">
                                        <h2 className="font-semibold">اسأل أي سؤال حول الملفات المحددة</h2>
                                        <p className="text-muted-foreground text-sm">
                                            سأجيبك فقط من محتوى ملزماتك مع إرفاق رقم الصفحة لكل معلومة.
                                        </p>
                                    </div>
                                    <div className="flex max-w-lg flex-wrap justify-center gap-2">
                                        {starterQuestions.map((q) => (
                                            <Button
                                                key={q}
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                className="h-auto py-2 text-xs whitespace-normal"
                                                onClick={() => void sendMessage(q)}
                                            >
                                                {q}
                                            </Button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {messages.map((msg) => (
                                <ChatMessage key={msg.id} message={msg} onSelectSource={handleSelectSource} />
                            ))}

                            {isStreaming && (
                                <div className="flex gap-3">
                                    <div className="bg-muted flex size-8 shrink-0 items-center justify-center rounded-full border">
                                        <Bot className="size-4" />
                                    </div>
                                    <div className="bg-muted/60 max-w-[85%] rounded-2xl border px-4 py-2.5 text-sm leading-relaxed">
                                        {streamingContent ? (
                                            <div className="prose prose-sm dark:prose-invert max-w-none">
                                                <ReactMarkdown>{streamingContent}</ReactMarkdown>
                                            </div>
                                        ) : (
                                            <span className="text-muted-foreground">جاري البحث في الملفات وصياغة الإجابة...</span>
                                        )}
                                    </div>
                                </div>
                            )}

                            {error && (
                                <Alert variant="destructive">
                                    <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
                                        <span>{error}</span>
                                        <Button type="button" size="sm" variant="outline" onClick={retryLast}>
                                            <RotateCcw className="size-3.5" />
                                            إعادة المحاولة
                                        </Button>
                                    </AlertDescription>
                                </Alert>
                            )}

                            <div ref={messagesEndRef} />
                        </div>

                        <div className="border-t p-3">
                            <div className="flex items-end gap-2">
                                <textarea
                                    rows={2}
                                    value={input}
                                    onChange={(e) => setInput(e.target.value)}
                                    onKeyDown={handleKeyDown}
                                    placeholder="اكتب سؤالك بالعربية أو الإنجليزية... (Enter للإرسال)"
                                    disabled={isStreaming || remainingMessages <= 0}
                                    className="border-input bg-background placeholder:text-muted-foreground focus-visible:ring-ring flex-1 resize-none rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:outline-hidden disabled:opacity-50"
                                />
                                <Button type="button" onClick={handleSend} disabled={isStreaming || !input.trim() || remainingMessages <= 0}>
                                    <Send className="size-4" />
                                    إرسال
                                </Button>
                            </div>
                        </div>
                    </div>

                    {showPdf && activeDocument && (
                        <div className="space-y-2">
                            {conversation.documents.length > 1 && (
                                <div className="flex flex-wrap gap-1.5">
                                    {conversation.documents.map((doc) => (
                                        <Button
                                            key={doc.id}
                                            type="button"
                                            size="sm"
                                            variant={doc.id === activeDocument.id ? 'default' : 'outline'}
                                            onClick={() => {
                                                setActiveDocId(doc.id);
                                                setTargetPage(1);
                                            }}
                                        >
                                            {doc.title}
                                        </Button>
                                    ))}
                                </div>
                            )}
                            <PdfViewer fileUrl={activeDocument.file_url} initialPage={targetPage} />
                        </div>
                    )}
                </div>
            </div>

            <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
                <DialogContent dir="rtl" className="sm:max-w-md">
                    <DialogHeader className="text-right sm:text-right">
                        <DialogTitle>تعديل عنوان المحادثة</DialogTitle>
                        <DialogDescription>اختر عنواناً واضحاً للرجوع للمحادثة لاحقاً.</DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitRename} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="conv-title">عنوان المحادثة</Label>
                            <Input
                                id="conv-title"
                                value={renameForm.data.title}
                                onChange={(e) => renameForm.setData('title', e.target.value)}
                                required
                            />
                            <InputError message={renameForm.errors.title} />
                        </div>
                        <DialogFooter className="gap-2 sm:justify-start">
                            <Button type="submit" disabled={renameForm.processing}>
                                حفظ
                            </Button>
                            <Button type="button" variant="outline" onClick={() => setRenameOpen(false)}>
                                إلغاء
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
                <DialogContent dir="rtl" className="sm:max-w-md">
                    <DialogHeader className="text-right sm:text-right">
                        <DialogTitle>حذف المحادثة</DialogTitle>
                        <DialogDescription>هل أنت متأكد من حذف «{conversationTitle}»؟</DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="gap-2 sm:justify-start">
                        <Button variant="destructive" onClick={confirmDelete} disabled={deleting}>
                            {deleting ? 'جاري الحذف...' : 'تأكيد الحذف'}
                        </Button>
                        <Button variant="outline" onClick={() => setDeleteOpen(false)}>
                            إلغاء
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
