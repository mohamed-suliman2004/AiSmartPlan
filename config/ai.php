<?php

return [
    // Which LlmClient implementation AppServiceProvider binds. Supported: "gemini".
    'provider' => env('AI_PROVIDER', 'gemini'),

    'gemini' => [
        'api_key' => env('GEMINI_API_KEY'),
        'chat_model' => env('GEMINI_CHAT_MODEL', 'gemini-3.5-flash-lite'),
        'summary_model' => env('GEMINI_SUMMARY_MODEL', 'gemini-3.5-flash-lite'),
        'quiz_model' => env('GEMINI_QUIZ_MODEL', 'gemini-3.5-flash-lite'),
        'max_tokens' => (int) env('GEMINI_MAX_TOKENS', 2048),
    ],

    'voyage' => [
        'api_key' => env('VOYAGE_API_KEY'),
        'model' => env('VOYAGE_EMBEDDING_MODEL', 'voyage-3.5'),
        'dimensions' => 1024,
        'batch_size' => 128,
    ],

    'storage' => [
        'disk' => env('DOCUMENTS_DISK', env('SUPABASE_S3_ENDPOINT') ? 'supabase' : 'local'),
    ],

    'limits' => [
        'daily_messages' => (int) env('DAILY_MESSAGE_LIMIT', 50),
        'daily_quizzes' => (int) env('DAILY_QUIZ_LIMIT', 5),
        'daily_summaries' => (int) env('DAILY_SUMMARY_LIMIT', 5),
        'max_documents_per_user' => (int) env('MAX_DOCUMENTS_PER_USER', 30),
        'max_document_size_mb' => 20,
        'max_document_pages' => 300,
    ],

    'rag' => [
        'chunk_tokens' => 800,
        'chunk_overlap_tokens' => 100,
        'top_k' => 6,
        'history_messages' => 10,
    ],
];
