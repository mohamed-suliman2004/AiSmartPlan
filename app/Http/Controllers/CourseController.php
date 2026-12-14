<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreCourseRequest;
use App\Http\Requests\UpdateCourseRequest;
use App\Models\Course;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class CourseController extends Controller
{
    public function index(Request $request): Response
    {
        $courses = $request->user()
            ->courses()
            ->withCount(['documents', 'conversations'])
            ->latest()
            ->get();

        return Inertia::render('Courses/Index', [
            'courses' => $courses,
        ]);
    }

    public function store(StoreCourseRequest $request): RedirectResponse
    {
        $course = $request->user()->courses()->create($request->validated());

        return to_route('courses.show', $course)
            ->with('success', 'تم إنشاء المقرر بنجاح.');
    }

    public function show(Course $course): Response
    {
        Gate::authorize('view', $course);

        $course->load([
            'documents' => fn ($query) => $query->latest(),
            'conversations' => fn ($query) => $query->latest(),
        ])->loadCount(['documents', 'conversations']);

        return Inertia::render('Courses/Show', [
            'course' => $course,
        ]);
    }

    public function update(UpdateCourseRequest $request, Course $course): RedirectResponse
    {
        Gate::authorize('update', $course);

        $course->update($request->validated());

        return back()->with('success', 'تم تحديث بيانات المقرر.');
    }

    public function destroy(Course $course): RedirectResponse
    {
        Gate::authorize('delete', $course);

        $course->delete();

        return to_route('courses.index')
            ->with('success', 'تم حذف المقرر وجميع ملفاته ومحادثاته.');
    }
}
