<?php

use App\Models\Course;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('guests are redirected to login when visiting courses', function () {
    $this->get('/courses')->assertRedirect('/login');
});

test('unverified users are redirected to email verification notice', function () {
    $user = User::factory()->unverified()->create();

    $this->actingAs($user)
        ->get('/courses')
        ->assertRedirect('/verify-email');
});

test('inactive users cannot log in or access courses', function () {
    $user = User::factory()->inactive()->create();

    $this->post('/login', [
        'email' => $user->email,
        'password' => 'password',
    ])->assertSessionHasErrors('email');

    $this->assertGuest();

    $this->actingAs($user)
        ->get('/courses')
        ->assertRedirect('/login');

    $this->assertGuest();
});

test('verified student sees only their own courses on index', function () {
    $student = User::factory()->create();
    $otherStudent = User::factory()->create();

    $ownCourse = Course::factory()->for($student)->create(['name' => 'قواعد البيانات']);
    Course::factory()->for($otherStudent)->create(['name' => 'مقرر لطالب آخر']);

    $this->actingAs($student)
        ->get('/courses')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Courses/Index')
            ->has('courses', 1)
            ->where('courses.0.id', $ownCourse->id)
            ->where('courses.0.name', 'قواعد البيانات')
        );
});

test('verified student can create a course', function () {
    $student = User::factory()->create();

    $response = $this->actingAs($student)->post('/courses', [
        'name' => 'نظم التشغيل',
        'description' => 'مقرر الفصل الثالث',
        'color' => '#0ea5e9',
    ]);

    $course = Course::where('user_id', $student->id)->first();
    expect($course)->not->toBeNull();
    expect($course->name)->toBe('نظم التشغيل');
    expect($course->color)->toBe('#0ea5e9');

    $response->assertRedirect(route('courses.show', $course));
});

test('course creation validates name and hex color', function () {
    $student = User::factory()->create();

    $this->actingAs($student)
        ->post('/courses', [
            'name' => '',
            'color' => 'blue',
        ])
        ->assertSessionHasErrors(['name', 'color']);
});

test('verified student can view, update, and delete their own course', function () {
    $student = User::factory()->create();
    $course = Course::factory()->for($student)->create([
        'name' => 'الخوارزميات',
        'color' => '#6366f1',
    ]);

    $this->actingAs($student)
        ->get(route('courses.show', $course))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Courses/Show')
            ->where('course.id', $course->id)
            ->where('course.name', 'الخوارزميات')
        );

    $this->actingAs($student)
        ->put(route('courses.update', $course), [
            'name' => 'تحليل الخوارزميات',
            'description' => 'وصف محدث',
            'color' => '#10b981',
        ])
        ->assertRedirect();

    expect($course->fresh()->name)->toBe('تحليل الخوارزميات');
    expect($course->fresh()->color)->toBe('#10b981');

    $this->actingAs($student)
        ->delete(route('courses.destroy', $course))
        ->assertRedirect(route('courses.index'));

    expect(Course::find($course->id))->toBeNull();
});

test('student cannot view, update, or delete another students course', function () {
    $owner = User::factory()->create();
    $intruder = User::factory()->create();
    $course = Course::factory()->for($owner)->create();

    $this->actingAs($intruder)
        ->get(route('courses.show', $course))
        ->assertForbidden();

    $this->actingAs($intruder)
        ->put(route('courses.update', $course), [
            'name' => 'تعديل غير مصرح',
            'color' => '#ef4444',
        ])
        ->assertForbidden();

    $this->actingAs($intruder)
        ->delete(route('courses.destroy', $course))
        ->assertForbidden();

    expect(Course::find($course->id))->not->toBeNull();
});
