<?php

namespace Database\Seeders;

use App\Models\AiUsageLog;
use App\Models\Conversation;
use App\Models\Course;
use App\Models\Document;
use App\Models\DocumentChunk;
use App\Models\Message;
use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\Summary;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DemoSeeder extends Seeder
{
    public function run(): void
    {
        $admin = User::updateOrCreate(
            ['email' => 'admin@aismartplan.test'],
            [
                'name' => 'مدير النظام',
                'password' => Hash::make('password'),
                'email_verified_at' => now(),
                'role' => 'admin',
                'is_active' => true,
                'daily_message_limit' => 200,
            ],
        );

        $student = User::updateOrCreate(
            ['email' => 'demo@aismartplan.test'],
            [
                'name' => 'سارة (حساب تجريبي)',
                'password' => Hash::make('password'),
                'email_verified_at' => now(),
                'role' => 'student',
                'is_active' => true,
                'daily_message_limit' => 50,
            ],
        );

        if ($student->courses()->exists()) {
            return;
        }

        $course = Course::create([
            'user_id' => $student->id,
            'name' => 'قواعد البيانات (Database Systems)',
            'description' => 'مقرر أساسيات قواعد البيانات العلائقية، التطبيع، والاستعلامات.',
            'color' => '#6366f1',
        ]);

        $document = Document::create([
            'user_id' => $student->id,
            'course_id' => $course->id,
            'title' => 'ملزمة قواعد البيانات - الفصل الأول والثاني',
            'original_filename' => 'databases-ch1-2.pdf',
            'storage_path' => "users/{$student->id}/courses/{$course->id}/demo.pdf",
            'size_bytes' => 1_240_000,
            'page_count' => 36,
            'status' => 'ready',
            'progress' => 100,
            'processed_at' => now(),
        ]);

        $chunk = DocumentChunk::create([
            'document_id' => $document->id,
            'chunk_index' => 0,
            'page_number' => 34,
            'content' => 'المفتاح الأساسي (Primary Key) هو حقل أو مجموعة حقول تميّز كل سجل في الجدول بشكل فريد ولا يقبل قيمة فارغة. أما المفتاح الأجنبي (Foreign Key) فيربط جدولاً بجدول آخر للحفاظ على التكامل المرجعي.',
            'token_count' => 45,
        ]);

        Summary::create([
            'document_id' => $document->id,
            'length' => 'detailed',
            'content' => "# ملخص قواعد البيانات\n\n## المفاتيح في الجداول\n- **المفتاح الأساسي (Primary Key):** يميّز كل صف بشكل فريد.\n- **المفتاح الأجنبي (Foreign Key):** يربط الجداول ويضمن التكامل المرجعي.\n\n## التطبيع (Normalization)\n- **1NF:** القيم ذرية غير قابلة للتجزئة.\n- **2NF:** إزالة الاعتماد الجزئي على المفتاح.",
        ]);

        $conversation = Conversation::create([
            'user_id' => $student->id,
            'course_id' => $course->id,
            'title' => 'الفرق بين المفتاح الأساسي والأجنبي',
        ]);
        $conversation->documents()->attach($document->id);

        Message::create([
            'conversation_id' => $conversation->id,
            'role' => 'user',
            'content' => 'ما الفرق بين المفتاح الأساسي والمفتاح الأجنبي؟',
        ]);

        Message::create([
            'conversation_id' => $conversation->id,
            'role' => 'assistant',
            'content' => 'المفتاح الأساسي يميّز كل سجل في الجدول بشكل فريد ولا يقبل قيمة فارغة، بينما المفتاح الأجنبي يربط بين جدولين للحفاظ على التكامل المرجعي [ص 34].',
            'sources' => [
                [
                    'document_id' => $document->id,
                    'document_title' => $document->title,
                    'page' => 34,
                    'chunk_id' => $chunk->id,
                ],
            ],
            'input_tokens' => 320,
            'output_tokens' => 58,
        ]);

        $quiz = Quiz::create([
            'user_id' => $student->id,
            'document_id' => $document->id,
            'title' => 'امتحان تجريبي: المفاتيح والتطبيع',
            'difficulty' => 'medium',
            'question_count' => 2,
        ]);

        $q1 = $quiz->questions()->create([
            'type' => 'mcq',
            'question' => 'ما وظيفة المفتاح الأساسي في الجدول؟',
            'options' => ['تمييز كل سجل بشكل فريد', 'تشفير كلمة المرور', 'حذف الجداول', 'تسريع الشبكة'],
            'correct_index' => 0,
            'explanation' => 'المفتاح الأساسي يحدد كل سجل بشكل فريد ولا يقبل قيماً مكررة أو فارغة.',
            'page_number' => 34,
        ]);

        $q2 = $quiz->questions()->create([
            'type' => 'true_false',
            'question' => 'المفتاح الأجنبي يُستخدم لربط جدول بجدول آخر.',
            'options' => ['صح', 'خطأ'],
            'correct_index' => 0,
            'explanation' => 'المفتاح الأجنبي يربط الجداول ويحافظ على التكامل المرجعي.',
            'page_number' => 34,
        ]);

        QuizAttempt::create([
            'quiz_id' => $quiz->id,
            'user_id' => $student->id,
            'answers' => [(string) $q1->id => 0, (string) $q2->id => 0],
            'score' => 2,
            'total' => 2,
            'submitted_at' => now(),
        ]);

        AiUsageLog::create([
            'user_id' => $student->id,
            'type' => 'chat',
            'model' => 'gemini-3.5-flash-lite',
            'input_tokens' => 320,
            'output_tokens' => 58,
            'cost_usd' => 0,
        ]);
    }
}
