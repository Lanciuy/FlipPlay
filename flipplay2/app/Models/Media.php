<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class Media extends Model
{
    use HasFactory;

    protected $table = 'media';

    protected $fillable = [
        'title',
        'type',
        'genre',
        'synopsis',
        'rating',
        'release_year',
        'episodes_or_chapters',
        'status',
        'cover_path',
        'creator_id',
    ];

    protected $casts = [
        'rating' => 'float',
        'release_year' => 'integer',
        'episodes_or_chapters' => 'integer',
    ];

    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'media_user')->withTimestamps();
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'creator_id');
    }

    public function scopeSearch(Builder $query, ?string $keyword): Builder
    {
        if ($keyword === null || trim($keyword) === '') {
            return $query;
        }

        $trimmed = trim($keyword);
        $term = '%' . $trimmed . '%';
        $isYear = (bool) preg_match('/^\d{4}$/', $trimmed);

        return $query->where(function (Builder $q) use ($term, $trimmed, $isYear) {
            $q->where('title', 'like', $term)
              ->orWhere('genre', 'like', $term)
              ->orWhere('synopsis', 'like', $term);

            if ($isYear) {
                $q->orWhere('release_year', (int) $trimmed);
            }
        });
    }

    public function scopeByType(Builder $query, ?string $type): Builder
    {
        if ($type === null || trim($type) === '' || strtolower($type) === 'all') {
            return $query;
        }

        return $query->where('type', strtolower(trim($type)));
    }

    public function scopeByStatus(Builder $query, ?string $status): Builder
    {
        if ($status === null || trim($status) === '' || strtolower($status) === 'all') {
            return $query;
        }

        return $query->where('status', strtolower(trim($status)));
    }

    public function scopeByGenre(Builder $query, ?string $genre): Builder
    {
        if ($genre === null || trim($genre) === '' || strtolower($genre) === 'all') {
            return $query;
        }

        return $query->where('genre', 'like', '%' . trim($genre) . '%');
    }

    public function scopeMinRating(Builder $query, mixed $minRating): Builder
    {
        if ($minRating === null || $minRating === '' || !is_numeric($minRating)) {
            return $query;
        }

        return $query->where('rating', '>=', (float) $minRating);
    }

    public function scopeByYear(Builder $query, mixed $year): Builder
    {
        if ($year === null || $year === '' || !is_numeric($year)) {
            return $query;
        }

        return $query->where('release_year', (int) $year);
    }

    public function scopeSortBy(Builder $query, ?string $sort): Builder
    {
        return match (strtolower(trim((string) $sort))) {
            'rating_desc' => $query->orderByDesc('rating')->orderByDesc('id'),
            'popular' => $query->orderByDesc('users_count')->orderByDesc('rating'),
            'year_desc' => $query->orderByDesc('release_year')->orderByDesc('rating'),
            'title_asc' => $query->orderBy('title'),
            default => $query->latest()->orderByDesc('id'),
        };
    }
}
