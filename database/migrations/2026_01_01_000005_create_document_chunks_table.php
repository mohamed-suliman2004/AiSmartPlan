<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('document_chunks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('document_id')->constrained()->cascadeOnDelete();
            $table->integer('chunk_index');
            $table->integer('page_number');
            $table->text('content');
            $table->integer('token_count');
            if (DB::getDriverName() === 'pgsql') {
                $table->vector('embedding', 1024)->nullable();
            } else {
                $table->text('embedding')->nullable();
            }
            $table->timestamp('created_at')->useCurrent();

            $table->index('document_id');
        });

        if (DB::getDriverName() === 'pgsql') {
            DB::statement('CREATE INDEX document_chunks_embedding_hnsw_idx ON document_chunks USING hnsw (embedding vector_cosine_ops)');
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('document_chunks');
    }
};
