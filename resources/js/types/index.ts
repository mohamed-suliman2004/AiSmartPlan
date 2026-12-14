import { LucideIcon } from 'lucide-react';

export interface Auth {
    user: User;
}

export interface BreadcrumbItem {
    title: string;
    href: string;
}

export interface NavGroup {
    title: string;
    items: NavItem[];
}

export interface NavItem {
    title: string;
    url: string;
    icon?: LucideIcon | null;
    isActive?: boolean;
}

export interface SharedData {
    name: string;
    quote: { message: string; author: string };
    auth: Auth;
    flash?: {
        success?: string | null;
        error?: string | null;
    };
    [key: string]: unknown;
}

export interface User {
    id: number;
    name: string;
    email: string;
    role: 'student' | 'admin';
    is_active: boolean;
    daily_message_limit: number;
    avatar?: string;
    email_verified_at: string | null;
    created_at: string;
    updated_at: string;
    [key: string]: unknown; // This allows for additional properties...
}

export interface DocumentItem {
    id: number;
    user_id: number;
    course_id: number;
    title: string;
    original_filename: string;
    size_bytes: number;
    page_count: number | null;
    status: 'pending' | 'processing' | 'ready' | 'failed';
    progress: number;
    error_message: string | null;
    processed_at: string | null;
    created_at: string;
    updated_at: string;
}

export interface ConversationItem {
    id: number;
    user_id: number;
    course_id: number;
    title: string;
    created_at: string;
    updated_at: string;
}

export interface MessageSource {
    document_id: number;
    document_title: string;
    page: number;
    chunk_id: number;
}

export interface ChatMessageItem {
    id: number;
    conversation_id: number;
    role: 'user' | 'assistant';
    content: string;
    sources: MessageSource[] | null;
    input_tokens: number | null;
    output_tokens: number | null;
    created_at: string;
}

export interface SummaryItem {
    id: number;
    document_id: number;
    length: 'short' | 'detailed';
    content: string;
    created_at: string;
    updated_at: string;
}

export interface QuizQuestionItem {
    id: number;
    quiz_id: number;
    type: 'mcq' | 'true_false' | 'essay';
    question: string;
    options: string[];
    correct_index?: number;
    explanation?: string;
    page_number: number;
}

export interface EssayGradeFeedback {
    correct: boolean;
    feedback: string;
}

export interface QuizAttemptItem {
    id: number;
    quiz_id: number;
    user_id: number;
    answers: Record<string, number | string | null | Record<string, EssayGradeFeedback>>;
    score: number;
    total: number;
    submitted_at: string | null;
    created_at: string;
}

export interface QuizItem {
    id: number;
    user_id: number;
    document_id: number;
    title: string;
    difficulty: 'easy' | 'medium' | 'hard';
    question_count: number;
    created_at: string;
    questions?: QuizQuestionItem[];
    attempts?: QuizAttemptItem[];
}

export interface Course {
    id: number;
    user_id: number;
    name: string;
    description: string | null;
    color: string;
    documents_count?: number;
    conversations_count?: number;
    documents?: DocumentItem[];
    conversations?: ConversationItem[];
    created_at: string;
    updated_at: string;
}
