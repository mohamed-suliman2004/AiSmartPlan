<?php

use App\Http\Controllers\Admin\DashboardController as AdminDashboardController;
use App\Http\Controllers\Admin\DocumentController as AdminDocumentController;
use App\Http\Controllers\Admin\UserController as AdminUserController;
use App\Http\Controllers\ConversationController;
use App\Http\Controllers\CourseController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\DocumentController;
use App\Http\Controllers\MessageController;
use App\Http\Controllers\QuizAttemptController;
use App\Http\Controllers\QuizController;
use App\Http\Controllers\SummaryController;
use App\Http\Middleware\EnsureUserIsActive;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    return Inertia::render('welcome');
})->name('home');

Route::middleware(['auth', 'verified', EnsureUserIsActive::class])->group(function () {
    Route::get('dashboard', [DashboardController::class, 'index'])->name('dashboard');

    Route::resource('courses', CourseController::class)
        ->only(['index', 'store', 'show', 'update', 'destroy']);

    Route::post('courses/{course}/documents', [DocumentController::class, 'store'])
        ->name('courses.documents.store');

    Route::get('documents/{document}', [DocumentController::class, 'show'])
        ->name('documents.show');
    Route::get('documents/{document}/file', [DocumentController::class, 'file'])
        ->name('documents.file');
    Route::get('documents/{document}/status', [DocumentController::class, 'status'])
        ->name('documents.status');
    Route::put('documents/{document}', [DocumentController::class, 'update'])
        ->name('documents.update');
    Route::delete('documents/{document}', [DocumentController::class, 'destroy'])
        ->name('documents.destroy');

    Route::post('courses/{course}/conversations', [ConversationController::class, 'store'])
        ->name('courses.conversations.store');
    Route::get('conversations/{conversation}', [ConversationController::class, 'show'])
        ->name('conversations.show');
    Route::put('conversations/{conversation}', [ConversationController::class, 'update'])
        ->name('conversations.update');
    Route::delete('conversations/{conversation}', [ConversationController::class, 'destroy'])
        ->name('conversations.destroy');
    Route::post('conversations/{conversation}/messages', [MessageController::class, 'store'])
        ->middleware('throttle:30,1')
        ->name('conversations.messages.store');

    Route::post('documents/{document}/summaries', [SummaryController::class, 'store'])
        ->name('documents.summaries.store');

    Route::post('documents/{document}/quizzes', [QuizController::class, 'store'])
        ->name('documents.quizzes.store');
    Route::get('quizzes', [QuizController::class, 'index'])
        ->name('quizzes.index');
    Route::post('quizzes', [QuizController::class, 'storeFromCourse'])
        ->name('quizzes.store');
    Route::get('quizzes/{quiz}', [QuizController::class, 'show'])
        ->name('quizzes.show');
    Route::post('quizzes/{quiz}/attempts', [QuizAttemptController::class, 'store'])
        ->name('quizzes.attempts.store');
    Route::get('attempts/{attempt}', [QuizAttemptController::class, 'show'])
        ->name('attempts.show');
});

Route::middleware(['auth', 'verified', EnsureUserIsActive::class, 'can:admin'])
    ->prefix('admin')
    ->name('admin.')
    ->group(function () {
        Route::get('/', [AdminDashboardController::class, 'index'])->name('dashboard');
        Route::get('users', [AdminUserController::class, 'index'])->name('users.index');
        Route::patch('users/{user}', [AdminUserController::class, 'update'])->name('users.update');
        Route::get('documents/failed', [AdminDocumentController::class, 'failed'])->name('documents.failed');
        Route::post('documents/{document}/retry', [AdminDocumentController::class, 'retry'])->name('documents.retry');
    });

require __DIR__.'/settings.php';
require __DIR__.'/auth.php';
