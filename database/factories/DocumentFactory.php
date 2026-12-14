<?php

namespace Database\Factories;

use App\Models\Course;
use App\Models\Document;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Document>
 */
class DocumentFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'course_id' => Course::factory(),
            'title' => fake()->words(3, true),
            'original_filename' => fake()->slug(2).'.pdf',
            'storage_path' => 'users/1/courses/1/'.Str::uuid().'.pdf',
            'size_bytes' => fake()->numberBetween(10_000, 5_000_000),
            'page_count' => fake()->numberBetween(5, 120),
            'status' => 'ready',
            'progress' => 100,
            'processed_at' => now(),
        ];
    }

    public function pending(): static
    {
        return $this->state(fn () => [
            'page_count' => null,
            'status' => 'pending',
            'progress' => 0,
            'processed_at' => null,
        ]);
    }
}
