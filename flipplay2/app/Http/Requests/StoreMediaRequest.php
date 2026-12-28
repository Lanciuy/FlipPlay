<?php

namespace App\Http\Requests;

use App\Models\Media;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreMediaRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $isUpdate = $this->isMethod('PATCH') || $this->isMethod('PUT');
        $mediaParam = $this->route('media');
        $mediaId = $mediaParam instanceof Media ? $mediaParam->id : $mediaParam;

        $requiredOrSometimes = $isUpdate ? 'sometimes' : 'required';

        return [
            'title' => [
                $requiredOrSometimes,
                'string',
                'max:255',
                Rule::unique('media', 'title')->ignore($mediaId),
            ],
            'type' => [
                $requiredOrSometimes,
                'string',
                Rule::in(['anime', 'manga', 'drama', 'light_novel', 'film']),
            ],
            'genre' => [
                $requiredOrSometimes,
                'string',
                'max:255',
            ],
            'synopsis' => ['nullable', 'string', 'max:5000'],
            'rating' => ['sometimes', 'numeric', 'min:0', 'max:10'],
            'release_year' => ['nullable', 'integer', 'min:1950', 'max:2030'],
            'episodes_or_chapters' => ['nullable', 'integer', 'min:1', 'max:10000'],
            'status' => ['sometimes', 'string', Rule::in(['ongoing', 'completed', 'upcoming'])],
            'cover' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'remove_cover' => ['sometimes', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'title.required' => 'Judul media wajib diisi.',
            'title.unique' => 'Judul media sudah terdaftar di FlipPlay2.',
            'type.required' => 'Tipe media wajib dipilih.',
            'type.in' => 'Tipe media harus salah satu dari: anime, manga, drama, light_novel, film.',
            'genre.required' => 'Genre media wajib diisi.',
            'rating.numeric' => 'Rating harus berupa angka.',
            'rating.min' => 'Rating minimal adalah 0.',
            'rating.max' => 'Rating maksimal adalah 10.',
            'release_year.integer' => 'Tahun rilis harus berupa bilangan bulat.',
            'release_year.min' => 'Tahun rilis minimal 1950.',
            'release_year.max' => 'Tahun rilis maksimal 2030.',
            'episodes_or_chapters.integer' => 'Jumlah episode/chapter harus berupa bilangan bulat.',
            'episodes_or_chapters.min' => 'Jumlah episode/chapter minimal 1.',
            'status.in' => 'Status harus salah satu dari: ongoing, completed, upcoming.',
            'cover.image' => 'File cover harus berupa gambar.',
            'cover.mimes' => 'Format gambar cover harus jpg, jpeg, png, atau webp.',
            'cover.max' => 'Ukuran file cover maksimal 5 MB.',
        ];
    }
}
