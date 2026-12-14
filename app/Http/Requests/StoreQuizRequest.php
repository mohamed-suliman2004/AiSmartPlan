<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class StoreQuizRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'course_id' => ['sometimes', 'integer', 'exists:courses,id'],
            'document_id' => ['nullable', 'integer', 'exists:documents,id'],
            'question_count' => ['required', 'integer', 'min:5', 'max:30'],
            'difficulty' => ['required', 'in:easy,medium,hard'],
            'question_type' => ['sometimes', 'in:mcq,true_false,essay,mixed'],
            'from_page' => ['nullable', 'integer', 'min:1'],
            'to_page' => ['nullable', 'integer', 'gte:from_page'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'question_count.min' => 'الحد الأدنى لعدد الأسئلة هو 5.',
            'question_count.max' => 'الحد الأقصى لعدد الأسئلة هو 30.',
            'to_page.gte' => 'صفحة النهاية يجب أن تكون أكبر من أو تساوي صفحة البداية.',
        ];
    }
}
