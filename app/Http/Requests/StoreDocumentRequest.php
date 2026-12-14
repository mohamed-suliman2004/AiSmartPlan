<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class StoreDocumentRequest extends FormRequest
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
        $maxKb = (int) config('ai.limits.max_document_size_mb', 20) * 1024;

        return [
            'file' => ['required', 'file', 'mimes:pdf', 'mimetypes:application/pdf', "max:{$maxKb}"],
            'title' => ['nullable', 'string', 'max:255'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'file.required' => 'يرجى اختيار ملف PDF لرفعه.',
            'file.mimes' => 'يُسمح فقط برفع ملفات PDF.',
            'file.mimetypes' => 'يُسمح فقط برفع ملفات PDF صالحة.',
            'file.max' => 'حجم الملف يجب ألا يتجاوز 20 ميجابايت.',
            'title.max' => 'عنوان الملف يجب ألا يتجاوز 255 حرفاً.',
        ];
    }
}
