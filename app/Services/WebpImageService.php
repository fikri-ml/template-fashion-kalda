<?php

namespace App\Services;

use App\Models\MediaAsset;
use App\Repositories\MediaRepository;
use GdImage;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use RuntimeException;
use Symfony\Component\Process\Process;
use Throwable;

class WebpImageService
{
    public const DEFAULT_QUALITY = 80;

    public const DEFAULT_MAX_WIDTH = 1400;

    /**
     * Directory (relative to public_path) where product WebP images are stored.
     */
    public const PUBLIC_DIRECTORY = 'images/products';

    /**
     * Whitelisted directories (relative to public_path) managed by WebpImageService.
     *
     * @var array<int, string>
     */
    public const MANAGED_DIRECTORIES = [
        'images/products',
        'images/looks',
        'images/banners',
        'images/cms',
        'images/media',
    ];

    /**
     * @var array<string, string>
     */
    public const FOLDER_DIRECTORY_MAP = [
        'products' => 'images/products',
        'looks' => 'images/looks',
        'banners' => 'images/banners',
        'cms' => 'images/cms',
        'media' => 'images/media',
        'general' => 'images/media',
    ];

    public function __construct(private readonly MediaRepository $mediaRepository) {}

    /**
     * Convert an uploaded image to WebP and store it in a managed public directory.
     *
     * @return string Public URL path (e.g. /images/products/example.webp).
     */
    public function store(
        UploadedFile $file,
        int $quality = self::DEFAULT_QUALITY,
        int $maxWidth = self::DEFAULT_MAX_WIDTH,
        string $directory = self::PUBLIC_DIRECTORY,
    ): string {
        $metadata = $this->storeWithMetadata($file, $directory, $quality, $maxWidth);

        return $metadata['path'];
    }

    /**
     * Convert an uploaded image to WebP, store it on disk, and return file metadata.
     *
     * @return array{
     *     path: string,
     *     directory: string,
     *     filename: string,
     *     original_name: string,
     *     mime_type: string,
     *     file_size: int,
     *     width: ?int,
     *     height: ?int
     * }
     */
    public function storeWithMetadata(
        UploadedFile $file,
        string $directory = self::PUBLIC_DIRECTORY,
        int $quality = self::DEFAULT_QUALITY,
        int $maxWidth = self::DEFAULT_MAX_WIDTH,
    ): array {
        $folder = $this->resolvePublicDiskFolder($directory);

        if ($this->isSvgUpload($file)) {
            return $this->storeSvgAsset($file, $folder);
        }

        return $this->storeNativeRasterAsset($file, $folder);
    }

    /**
     * Upload an image and register it in media_assets.
     */
    public function uploadAsset(
        UploadedFile $file,
        string $folder = 'general',
        ?string $altText = null,
        ?int $uploadedBy = null,
        int $quality = self::DEFAULT_QUALITY,
        int $maxWidth = self::DEFAULT_MAX_WIDTH,
    ): MediaAsset {
        $normalizedFolder = array_key_exists($folder, self::FOLDER_DIRECTORY_MAP) ? $folder : 'general';
        $storageFolder = $normalizedFolder === 'general' ? 'media' : $normalizedFolder;
        $meta = $this->storeWithMetadata($file, $storageFolder, $quality, $maxWidth);

        return $this->mediaRepository->create([
            'disk' => 'public',
            'directory' => $meta['directory'],
            'folder' => $normalizedFolder,
            'path' => $meta['path'],
            'filename' => $meta['filename'],
            'original_name' => $meta['original_name'],
            'mime_type' => $meta['mime_type'],
            'file_size' => $meta['file_size'],
            'width' => $meta['width'],
            'height' => $meta['height'],
            'alt_text' => $altText,
            'uploaded_by' => $uploadedBy,
        ]);
    }

    /**
     * Delete a managed MediaAsset record and its file on disk, blocking if still referenced.
     */
    public function deleteAsset(MediaAsset $asset): void
    {
        $references = $this->mediaRepository->countReferencesByPath($asset->path, $asset->id);

        if ($references['total'] > 0) {
            throw ValidationException::withMessages([
                'media' => 'This asset is still referenced by active catalog or CMS content and cannot be deleted.',
            ]);
        }

        $this->delete($asset->path);
        $this->mediaRepository->delete($asset);
    }

    /**
     * Delete a managed image file and its MediaAsset record only when no other records reference it.
     */
    public function deleteIfUnreferenced(?string $path): bool
    {
        if (! is_string($path) || trim($path) === '') {
            return false;
        }

        if ($this->mediaRepository->isPathReferenced($path)) {
            return false;
        }

        $asset = $this->mediaRepository->findByPath($path);
        if ($asset !== null) {
            $this->mediaRepository->delete($asset);
        }

        return $this->delete($path);
    }

    /**
     * @param  iterable<int|string, string|null>  $paths
     */
    public function deleteManyIfUnreferenced(iterable $paths): void
    {
        foreach ($paths as $path) {
            $this->deleteIfUnreferenced($path);
        }
    }

    /**
     * Delete a managed product image. Only .webp files directly inside
     * public/images/products are ever removed.
     */
    public function delete(?string $path): bool
    {
        $publicDiskPath = $this->managedPublicDiskPath($path);
        if ($publicDiskPath !== null) {
            return Storage::disk('public')->exists($publicDiskPath)
                ? Storage::disk('public')->delete($publicDiskPath)
                : false;
        }

        $absolutePath = $this->managedImagePath($path);

        if ($absolutePath === null || ! is_file($absolutePath)) {
            return false;
        }

        return @unlink($absolutePath);
    }

    /**
     * @param  iterable<int|string, string|null>  $paths
     */
    public function deleteMany(iterable $paths): void
    {
        foreach ($paths as $path) {
            $this->delete($path);
        }
    }

    /**
     * Convert an image to WebP contents using the first available driver.
     *
     * Tries Imagick, GD (with WebP support), then the cwebp CLI. Each failed
     * attempt is logged so the actual cause can be diagnosed from the logs.
     */
    private function convertToWebp(UploadedFile $file, int $quality, int $maxWidth): string
    {
        $quality = max(0, min(100, $quality));

        $drivers = [];

        if ($this->imagickSupportsWebp()) {
            $drivers['imagick'] = fn (): string => $this->convertWithImagick($file, $quality, $maxWidth);
        }

        if ($this->gdSupportsWebp()) {
            $drivers['gd'] = fn (): string => $this->convertWithGd($file, $quality, $maxWidth);
        }

        if ($this->cwebpBinary() !== null) {
            $drivers['cwebp'] = fn (): string => $this->convertWithCwebp($file, $quality, $maxWidth);
        }

        if ($drivers === []) {
            Log::error('WebP conversion failed: no supported conversion driver is available.', [
                'original_name' => $file->getClientOriginalName(),
                'mime' => $file->getMimeType(),
                'size' => $file->getSize(),
                'imagick_loaded' => extension_loaded('imagick'),
                'gd_webp' => function_exists('imagewebp'),
                'cwebp' => 'not found',
            ]);

            throw new RuntimeException(
                'WebP conversion is unavailable. Enable GD with WebP support, install Imagick with WebP support, or make the cwebp binary available.',
            );
        }

        $errors = [];
        $lastException = null;

        foreach ($drivers as $driver => $convert) {
            try {
                $contents = $convert();

                if (! is_string($contents) || $contents === '') {
                    throw new RuntimeException("The {$driver} driver returned empty WebP output.");
                }

                return $contents;
            } catch (Throwable $exception) {
                $errors[$driver] = $exception->getMessage();
                $lastException = $exception;

                Log::warning('WebP conversion attempt failed.', [
                    'driver' => $driver,
                    'original_name' => $file->getClientOriginalName(),
                    'mime' => $file->getMimeType(),
                    'size' => $file->getSize(),
                    'error' => $exception->getMessage(),
                    'source' => $exception->getFile().':'.$exception->getLine(),
                    'exception' => $exception,
                ]);
            }
        }

        $details = collect($errors)
            ->map(fn (string $message, string $driver): string => "{$driver}: {$message}")
            ->implode(' | ');

        Log::error('WebP conversion failed for uploaded image.', [
            'original_name' => $file->getClientOriginalName(),
            'mime' => $file->getMimeType(),
            'size' => $file->getSize(),
            'attempts' => $errors,
            'exception' => $lastException,
        ]);

        throw new RuntimeException(
            'Unable to convert the uploaded image to WebP. '.$details,
            0,
            $lastException,
        );
    }

    private function convertWithImagick(UploadedFile $file, int $quality, int $maxWidth): string
    {
        $image = new \Imagick;

        try {
            $image->readImage($file->getRealPath());
            $image->setIteratorIndex(0);

            if ($maxWidth > 0 && $image->getImageWidth() > $maxWidth) {
                $image->resizeImage($maxWidth, 0, \Imagick::FILTER_LANCZOS, 1);
            }

            $image->setImageFormat('webp');
            $image->setImageCompressionQuality($quality);

            $blob = $image->getImageBlob();

            if ($blob === '') {
                throw new RuntimeException('Imagick returned empty WebP output.');
            }

            return $blob;
        } catch (Throwable $exception) {
            throw new RuntimeException('Unable to convert the image to WebP with Imagick.', 0, $exception);
        } finally {
            $image->clear();
        }
    }

    private function convertWithGd(UploadedFile $file, int $quality, int $maxWidth): string
    {
        $contents = file_get_contents($file->getRealPath());

        if ($contents === false) {
            throw new RuntimeException('Unable to read the uploaded image.');
        }

        $image = @imagecreatefromstring($contents);

        if (! $image instanceof GdImage) {
            throw new RuntimeException('Unable to decode the uploaded image with GD.');
        }

        try {
            $image = $this->resizeGdImage($image, $maxWidth);

            if (function_exists('imagepalettetotruecolor') && ! imageistruecolor($image)) {
                imagepalettetotruecolor($image);
            }

            imagealphablending($image, false);
            imagesavealpha($image, true);

            ob_start();
            $encoded = imagewebp($image, null, $quality);
            $webp = ob_get_clean();

            if (! $encoded || ! is_string($webp) || $webp === '') {
                throw new RuntimeException('Unable to encode the image as WebP with GD.');
            }

            return $webp;
        } finally {
            imagedestroy($image);
        }
    }

    /**
     * Convert the image using the cwebp CLI. GIF inputs are first converted to a
     * temporary PNG because cwebp does not decode GIF directly.
     */
    private function convertWithCwebp(UploadedFile $file, int $quality, int $maxWidth): string
    {
        $binary = $this->cwebpBinary();

        if ($binary === null) {
            throw new RuntimeException('The cwebp binary could not be found.');
        }

        $inputPath = $file->getRealPath();

        if (! is_string($inputPath) || ! is_file($inputPath) || ! is_readable($inputPath)) {
            throw new RuntimeException('The uploaded image is not readable on disk.');
        }

        $temporaryInput = null;
        $outputPath = tempnam(sys_get_temp_dir(), 'kalda-webp-out-');

        if ($outputPath === false) {
            throw new RuntimeException('Unable to create a temporary file for WebP conversion.');
        }

        try {
            $sourcePath = $inputPath;

            if ($this->isGif($file)) {
                $temporaryInput = $this->gifToPng($inputPath);
                $sourcePath = $temporaryInput;
            }

            $command = [$binary, '-quiet', '-q', (string) $quality];

            $dimensions = @getimagesize($sourcePath);
            $sourceWidth = is_array($dimensions) ? (int) ($dimensions[0] ?? 0) : 0;

            if ($maxWidth > 0 && $sourceWidth > $maxWidth) {
                $command = [...$command, '-resize', (string) $maxWidth, '0'];
            }

            $command = [...$command, $sourcePath, '-o', $outputPath];

            $this->runCwebp($command);

            clearstatcache(true, $outputPath);

            if (! is_file($outputPath)) {
                throw new RuntimeException('cwebp did not produce an output file.');
            }

            $size = filesize($outputPath);

            if ($size === false || $size <= 0) {
                throw new RuntimeException('cwebp produced an empty output file.');
            }

            $contents = file_get_contents($outputPath);

            if (! is_string($contents) || $contents === '') {
                throw new RuntimeException('Unable to read the converted WebP file.');
            }

            return $contents;
        } finally {
            foreach ([$outputPath, $temporaryInput] as $temporaryPath) {
                if (is_string($temporaryPath) && $temporaryPath !== '' && is_file($temporaryPath)) {
                    @unlink($temporaryPath);
                }
            }
        }
    }

    /**
     * @param  array<int, string>  $command
     */
    private function runCwebp(array $command): void
    {
        if (class_exists(Process::class)) {
            $process = new Process($command);
            $process->setTimeout(60);
            $process->run();

            if (! $process->isSuccessful()) {
                throw new RuntimeException(sprintf(
                    'cwebp failed with exit code %s: %s %s',
                    $process->getExitCode() ?? 'unknown',
                    trim($process->getErrorOutput()),
                    trim($process->getOutput()),
                ));
            }

            return;
        }

        $escaped = implode(' ', array_map('escapeshellarg', $command));
        $output = [];
        $exitCode = 0;

        exec($escaped.' 2>&1', $output, $exitCode);

        if ($exitCode !== 0) {
            throw new RuntimeException(sprintf(
                'cwebp failed with exit code %d: %s',
                $exitCode,
                implode("\n", $output),
            ));
        }
    }

    private function gifToPng(string $gifPath): string
    {
        if (! function_exists('imagecreatefromgif') || ! function_exists('imagepng')) {
            throw new RuntimeException('GD GIF/PNG support is required to convert GIF uploads with cwebp.');
        }

        $image = @imagecreatefromgif($gifPath);

        if (! $image instanceof GdImage) {
            throw new RuntimeException('Unable to decode the uploaded GIF image.');
        }

        $temporaryPath = tempnam(sys_get_temp_dir(), 'kalda-gif-');

        if ($temporaryPath === false) {
            imagedestroy($image);

            throw new RuntimeException('Unable to create a temporary PNG file for GIF conversion.');
        }

        try {
            imagealphablending($image, false);
            imagesavealpha($image, true);

            if (! imagepng($image, $temporaryPath)) {
                throw new RuntimeException('Unable to convert the GIF image to PNG.');
            }

            return $temporaryPath;
        } catch (Throwable $exception) {
            @unlink($temporaryPath);

            throw $exception;
        } finally {
            imagedestroy($image);
        }
    }

    private function isGif(UploadedFile $file): bool
    {
        $mime = $file->getMimeType();

        if (is_string($mime) && $mime === 'image/gif') {
            return true;
        }

        return strtolower($file->getClientOriginalExtension()) === 'gif';
    }

    private function resizeGdImage(GdImage $image, int $maxWidth): GdImage
    {
        $width = imagesx($image);
        $height = imagesy($image);

        if ($maxWidth <= 0 || $width <= $maxWidth) {
            return $image;
        }

        $targetWidth = $maxWidth;
        $targetHeight = max(1, (int) round($height * ($targetWidth / $width)));

        $resized = imagecreatetruecolor($targetWidth, $targetHeight);

        if (! $resized instanceof GdImage) {
            throw new RuntimeException('Unable to resize the uploaded image.');
        }

        imagealphablending($resized, false);
        imagesavealpha($resized, true);

        $transparent = imagecolorallocatealpha($resized, 0, 0, 0, 127);
        imagefilledrectangle($resized, 0, 0, $targetWidth, $targetHeight, $transparent);
        imagecopyresampled(
            $resized,
            $image,
            0,
            0,
            0,
            0,
            $targetWidth,
            $targetHeight,
            $width,
            $height,
        );

        imagedestroy($image);

        return $resized;
    }

    private function filename(UploadedFile $file, string $extension = 'webp'): string
    {
        $base = Str::slug(pathinfo($file->getClientOriginalName(), PATHINFO_FILENAME)) ?: 'image';

        return $base.'-'.Str::lower(Str::random(12)).'.'.$extension;
    }

    private function isSvgUpload(UploadedFile $file): bool
    {
        $ext = strtolower($file->getClientOriginalExtension());
        $mime = strtolower((string) $file->getMimeType());

        return $ext === 'svg' || str_contains($mime, 'svg');
    }

    private function isTransparentPngCutout(UploadedFile $file): bool
    {
        $original = strtolower($file->getClientOriginalName());
        $ext = strtolower($file->getClientOriginalExtension());

        return $ext === 'png' && str_ends_with($original, '-transparent.png');
    }

    /**
     * @return array{
     *     path: string,
     *     directory: string,
     *     filename: string,
     *     original_name: string,
     *     mime_type: string,
     *     file_size: int,
     *     width: ?int,
     *     height: ?int
     * }
     */
    private function resolvePublicDiskFolder(string $directory): string
    {
        $trimmed = trim(str_replace('\\', '/', $directory), '/');

        if (str_starts_with($trimmed, 'images/')) {
            $trimmed = substr($trimmed, strlen('images/'));
        }

        return in_array($trimmed, ['products', 'looks', 'banners', 'cms', 'media'], true)
            ? $trimmed
            : 'products';
    }

    private function managedPublicDiskPath(?string $path): ?string
    {
        if (! is_string($path) || trim($path) === '') {
            return null;
        }

        $urlPath = parse_url(trim($path), PHP_URL_PATH);
        $clean = ltrim(str_replace('\\', '/', is_string($urlPath) && $urlPath !== '' ? $urlPath : trim($path)), '/');

        if (! preg_match('#^storage/(products|looks|banners|cms|media)/[A-Za-z0-9][A-Za-z0-9._-]*\.(?:png|svg|webp|jpg|jpeg|gif)$#i', $clean)) {
            return null;
        }

        return substr($clean, strlen('storage/'));
    }

    /**
     * @return array{
     *     path: string,
     *     directory: string,
     *     filename: string,
     *     original_name: string,
     *     mime_type: string,
     *     file_size: int,
     *     width: ?int,
     *     height: ?int
     * }
     */
    private function storeSvgAsset(UploadedFile $file, string $folder): array
    {
        $raw = file_get_contents($file->getRealPath());
        if (! is_string($raw) || trim($raw) === '') {
            throw new RuntimeException('The uploaded SVG file is empty.');
        }

        $sanitized = $this->sanitizeSvg($raw);
        $filename = $this->filename($file, 'svg');
        $relativePath = "{$folder}/{$filename}";

        if (! Storage::disk('public')->put($relativePath, $sanitized)) {
            throw new RuntimeException("Unable to store the SVG image at [{$relativePath}].");
        }

        $size = (int) Storage::disk('public')->size($relativePath);
        if ($size <= 0) {
            Storage::disk('public')->delete($relativePath);
            throw new RuntimeException("The stored SVG image is empty at [{$relativePath}].");
        }

        [$width, $height] = $this->extractSvgDimensions($sanitized);

        return [
            'path' => '/storage/'.$relativePath,
            'directory' => 'storage/'.$folder,
            'filename' => $filename,
            'original_name' => $file->getClientOriginalName(),
            'mime_type' => 'image/svg+xml',
            'file_size' => $size,
            'width' => $width,
            'height' => $height,
        ];
    }

    /**
     * @return array{
     *     path: string,
     *     directory: string,
     *     filename: string,
     *     original_name: string,
     *     mime_type: string,
     *     file_size: int,
     *     width: ?int,
     *     height: ?int
     * }
     */
    private function storeNativeRasterAsset(UploadedFile $file, string $folder): array
    {
        $contents = file_get_contents($file->getRealPath());
        if (! is_string($contents) || $contents === '') {
            throw new RuntimeException('The uploaded image file is empty.');
        }

        $ext = strtolower($file->getClientOriginalExtension());
        if (! in_array($ext, ['png', 'jpg', 'jpeg', 'gif', 'webp'], true)) {
            $ext = match (strtolower((string) $file->getMimeType())) {
                'image/png' => 'png',
                'image/jpeg', 'image/jpg' => 'jpg',
                'image/gif' => 'gif',
                'image/webp' => 'webp',
                default => 'png',
            };
        }

        $mimeType = match ($ext) {
            'png' => 'image/png',
            'jpg', 'jpeg' => 'image/jpeg',
            'gif' => 'image/gif',
            'webp' => 'image/webp',
            default => (string) ($file->getMimeType() ?: 'image/png'),
        };

        $filename = $this->filename($file, $ext);
        $relativePath = "{$folder}/{$filename}";

        if (! Storage::disk('public')->put($relativePath, $contents)) {
            throw new RuntimeException("Unable to store the image at [{$relativePath}].");
        }

        $size = (int) Storage::disk('public')->size($relativePath);
        if ($size <= 0) {
            Storage::disk('public')->delete($relativePath);
            throw new RuntimeException("The stored image is empty at [{$relativePath}].");
        }

        $absolutePath = Storage::disk('public')->path($relativePath);
        $dimensions = @getimagesize($absolutePath);

        return [
            'path' => '/storage/'.$relativePath,
            'directory' => 'storage/'.$folder,
            'filename' => $filename,
            'original_name' => $file->getClientOriginalName(),
            'mime_type' => $mimeType,
            'file_size' => $size,
            'width' => is_array($dimensions) ? (int) ($dimensions[0] ?? 0) ?: null : null,
            'height' => is_array($dimensions) ? (int) ($dimensions[1] ?? 0) ?: null : null,
        ];
    }

    private function sanitizeSvg(string $svg): string
    {
        $cleaned = preg_replace('/<script\b[^>]*>.*?<\/script>/is', '', $svg) ?? $svg;
        $cleaned = preg_replace('/<foreignObject\b[^>]*>.*?<\/foreignObject>/is', '', $cleaned) ?? $cleaned;
        $cleaned = preg_replace('/\son[a-z]+\s*=\s*(?:"[^"]*"|\'[^\']*\'|[^\s>]+)/i', '', $cleaned) ?? $cleaned;
        $cleaned = preg_replace('/javascript\s*:/i', '', $cleaned) ?? $cleaned;

        if (! str_contains(strtolower($cleaned), '<svg')) {
            throw new RuntimeException('The uploaded file is not a valid SVG document.');
        }

        return $cleaned;
    }

    /**
     * @return array{0: ?int, 1: ?int}
     */
    private function extractSvgDimensions(string $svg): array
    {
        $width = preg_match('/\bwidth\s*=\s*["\'](\d+(?:\.\d+)?)/i', $svg, $wMatch) ? (int) round((float) $wMatch[1]) : null;
        $height = preg_match('/\bheight\s*=\s*["\'](\d+(?:\.\d+)?)/i', $svg, $hMatch) ? (int) round((float) $hMatch[1]) : null;

        return [$width ?: null, $height ?: null];
    }

    private function normalizeDirectory(string $directory): string
    {
        $normalized = trim(str_replace('\\', '/', $directory), '/');

        if (! in_array($normalized, self::MANAGED_DIRECTORIES, true)) {
            return self::PUBLIC_DIRECTORY;
        }

        return $normalized;
    }

    /**
     * Resolve a public path to an absolute file path, but only when it points
     * to a .webp file directly inside one of the managed directories.
     */
    private function managedImagePath(?string $path): ?string
    {
        if (! is_string($path)) {
            return null;
        }

        $path = trim($path);

        if ($path === '') {
            return null;
        }

        $urlPath = parse_url($path, PHP_URL_PATH);

        if (is_string($urlPath) && $urlPath !== '') {
            $path = $urlPath;
        }

        $path = ltrim(str_replace('\\', '/', $path), '/');

        foreach (self::MANAGED_DIRECTORIES as $directory) {
            $pattern = '#^'.preg_quote($directory, '#').'/[A-Za-z0-9][A-Za-z0-9._-]*\.(?:png|svg|webp|jpg|jpeg|gif)$#i';

            if (! preg_match($pattern, $path)) {
                continue;
            }

            $absolutePath = str_replace(['/', '\\'], DIRECTORY_SEPARATOR, public_path($path));
            $baseDirectory = rtrim(
                str_replace(['/', '\\'], DIRECTORY_SEPARATOR, public_path($directory)),
                DIRECTORY_SEPARATOR
            ).DIRECTORY_SEPARATOR;

            if (str_starts_with($absolutePath, $baseDirectory)) {
                return $absolutePath;
            }
        }

        return null;
    }

    private function gdSupportsWebp(): bool
    {
        return function_exists('imagewebp')
            && function_exists('imagecreatefromstring')
            && function_exists('imagecreatetruecolor');
    }

    private function imagickSupportsWebp(): bool
    {
        if (! extension_loaded('imagick') || ! class_exists(\Imagick::class)) {
            return false;
        }

        try {
            return in_array('WEBP', \Imagick::queryFormats('WEBP'), true);
        } catch (Throwable) {
            return false;
        }
    }

    private function cwebpBinary(): ?string
    {
        $candidates = [
            '/usr/bin/cwebp',
            '/usr/local/bin/cwebp',
            '/opt/homebrew/bin/cwebp',
            '/opt/local/bin/cwebp',
        ];

        foreach ($candidates as $candidate) {
            if (is_file($candidate) && is_executable($candidate)) {
                return $candidate;
            }
        }

        $path = getenv('PATH');

        if (! is_string($path) || $path === '') {
            return null;
        }

        foreach (explode(PATH_SEPARATOR, $path) as $directory) {
            $candidate = rtrim($directory, DIRECTORY_SEPARATOR).DIRECTORY_SEPARATOR.'cwebp';

            if (is_file($candidate) && is_executable($candidate)) {
                return $candidate;
            }
        }

        return null;
    }
}
