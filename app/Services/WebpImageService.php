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
     * Longest side (in pixels) used for background removal segmentation.
     *
     * Segmentation runs in userland PHP, so oversized uploads are downscaled
     * first to keep memory usage predictable regardless of the source size.
     */
    public const MAX_BACKGROUND_REMOVAL_DIMENSION = 1600;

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
        bool $removeBackground = false,
    ): array {
        $folder = $this->resolvePublicDiskFolder($directory);

        if ($this->isSvgUpload($file)) {
            return $this->storeSvgAsset($file, $folder);
        }

        if ($removeBackground) {
            return $this->storeBackgroundRemovedPngAsset($file, $folder);
        }

        return $this->storeNativeRasterAsset($file, $folder);
    }

    /**
     * Remove image background (transparent PNG) and store it as a managed asset.
     *
     * Prefers rembg (CLI) for best quality; falls back to a GD flood-fill + cleanup algorithm.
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
    private function storeBackgroundRemovedPngAsset(UploadedFile $file, string $folder): array
    {
        $pngContents = $this->removeBackgroundToPng($file);
        $filename = $this->filename($file, 'png');
        $relativePath = "{$folder}/{$filename}";

        if (! Storage::disk('public')->put($relativePath, $pngContents)) {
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
            'mime_type' => 'image/png',
            'file_size' => $size,
            'width' => is_array($dimensions) ? (int) ($dimensions[0] ?? 0) ?: null : null,
            'height' => is_array($dimensions) ? (int) ($dimensions[1] ?? 0) ?: null : null,
        ];
    }

    private function removeBackgroundToPng(UploadedFile $file): string
    {
        $errors = [];
        $source = $this->prepareBackgroundRemovalSource($file);

        try {
            $rembg = $this->rembgCommand();
            if ($rembg !== null) {
                try {
                    return $this->removeBackgroundWithRembg($source['path'], $rembg);
                } catch (Throwable $exception) {
                    $errors['rembg'] = $exception->getMessage();
                    Log::warning('rembg background removal failed, falling back to GD.', [
                        'original_name' => $file->getClientOriginalName(),
                        'error' => $exception->getMessage(),
                    ]);
                }
            } else {
                $errors['rembg'] = 'rembg command not available';
            }

            if ($this->gdSupportsImageProcessing()) {
                try {
                    return $this->removeBackgroundWithGd($source['path']);
                } catch (Throwable $exception) {
                    $errors['gd'] = $exception->getMessage();
                    Log::warning('GD background removal failed.', [
                        'original_name' => $file->getClientOriginalName(),
                        'error' => $exception->getMessage(),
                    ]);
                }
            } else {
                $errors['gd'] = 'GD image processing is unavailable';
            }

            if ($this->imagickSupportsWebp()) {
                try {
                    return $this->removeBackgroundWithImagick($source['path']);
                } catch (Throwable $exception) {
                    $errors['imagick'] = $exception->getMessage();
                    Log::warning('Imagick background removal failed.', [
                        'original_name' => $file->getClientOriginalName(),
                        'error' => $exception->getMessage(),
                    ]);
                }
            }

            $details = collect($errors)->map(fn (string $m, string $k): string => "{$k}: {$m}")->implode(' | ');
            throw new RuntimeException('Unable to remove image background. '.$details);
        } finally {
            if ($source['temporary'] && is_file($source['path'])) {
                @unlink($source['path']);
            }
        }
    }

    /**
     * Downscale oversized uploads before segmentation and return a readable path.
     *
     * @return array{path: string, temporary: bool}
     */
    private function prepareBackgroundRemovalSource(UploadedFile $file): array
    {
        $sourcePath = $file->getRealPath();
        if (! is_string($sourcePath) || ! is_file($sourcePath) || ! is_readable($sourcePath)) {
            throw new RuntimeException('The uploaded image is not readable on disk.');
        }

        if (! $this->gdSupportsImageProcessing()) {
            return ['path' => $sourcePath, 'temporary' => false];
        }

        $dimensions = @getimagesize($sourcePath);
        if (! is_array($dimensions)) {
            return ['path' => $sourcePath, 'temporary' => false];
        }

        $width = (int) ($dimensions[0] ?? 0);
        $height = (int) ($dimensions[1] ?? 0);
        if ($width < 1 || $height < 1 || max($width, $height) <= self::MAX_BACKGROUND_REMOVAL_DIMENSION) {
            return ['path' => $sourcePath, 'temporary' => false];
        }

        $contents = file_get_contents($sourcePath);
        if (! is_string($contents) || $contents === '') {
            return ['path' => $sourcePath, 'temporary' => false];
        }

        $image = @imagecreatefromstring($contents);
        unset($contents);

        if (! $image instanceof GdImage) {
            return ['path' => $sourcePath, 'temporary' => false];
        }

        $image = $this->limitImageDimension($image, self::MAX_BACKGROUND_REMOVAL_DIMENSION);

        $tempPath = tempnam(sys_get_temp_dir(), 'kalda-rbgsrc-');
        if ($tempPath === false) {
            imagedestroy($image);

            return ['path' => $sourcePath, 'temporary' => false];
        }

        $written = imagepng($image, $tempPath, 6);
        imagedestroy($image);

        if (! $written) {
            @unlink($tempPath);

            return ['path' => $sourcePath, 'temporary' => false];
        }

        return ['path' => $tempPath, 'temporary' => true];
    }

    /**
     * @param  array<int, string>  $command
     */
    private function removeBackgroundWithRembg(string $inputPath, array $command): string
    {
        if (! is_file($inputPath) || ! is_readable($inputPath)) {
            throw new RuntimeException('The uploaded image is not readable on disk.');
        }

        $outputPath = tempnam(sys_get_temp_dir(), 'kalda-rmbg-');
        if ($outputPath === false) {
            throw new RuntimeException('Unable to create a temporary file for background removal.');
        }

        try {
            $fullCommand = [...$command, '-i', $inputPath, '-o', $outputPath];
            $this->runProcess($fullCommand, 180);

            clearstatcache(true, $outputPath);
            $contents = is_file($outputPath) ? file_get_contents($outputPath) : false;
            if (! is_string($contents) || $contents === '') {
                throw new RuntimeException('rembg produced an empty output file.');
            }

            // Normalize/clean alpha edges with GD when available.
            if ($this->gdSupportsImageProcessing()) {
                try {
                    $contents = $this->refineTransparentPng($contents);
                } catch (Throwable $e) {
                    Log::debug('PNG alpha refinement skipped after rembg.', ['error' => $e->getMessage()]);
                }
            }

            return $contents;
        } finally {
            if (is_file($outputPath)) {
                @unlink($outputPath);
            }
        }
    }

    /**
     * @return array<int, string>|null
     */
    private function rembgCommand(): ?array
    {
        $candidates = [
            ['/usr/bin/rembg'],
            ['/usr/local/bin/rembg'],
            ['/opt/homebrew/bin/rembg'],
        ];

        foreach ($candidates as $candidate) {
            if (is_file($candidate[0]) && is_executable($candidate[0])) {
                return $candidate;
            }
        }

        $path = getenv('PATH');
        if (is_string($path) && $path !== '') {
            foreach (explode(PATH_SEPARATOR, $path) as $directory) {
                $candidate = rtrim($directory, DIRECTORY_SEPARATOR).DIRECTORY_SEPARATOR.'rembg';
                if (is_file($candidate) && is_executable($candidate)) {
                    return [$candidate];
                }
            }
        }

        // Python module fallback: python3 -m rembg
        $python = $this->pythonBinary();
        if ($python !== null) {
            $probe = new Process([$python, '-c', 'import rembg']);
            $probe->setTimeout(15);
            $probe->run();
            if ($probe->isSuccessful()) {
                return [$python, '-m', 'rembg'];
            }
        }

        return null;
    }

    private function pythonBinary(): ?string
    {
        foreach (['/usr/bin/python3', '/usr/local/bin/python3', 'python3'] as $candidate) {
            if (str_contains($candidate, DIRECTORY_SEPARATOR)) {
                if (is_file($candidate) && is_executable($candidate)) {
                    return $candidate;
                }

                continue;
            }

            $path = getenv('PATH');
            if (! is_string($path) || $path === '') {
                continue;
            }
            foreach (explode(PATH_SEPARATOR, $path) as $dir) {
                $full = rtrim($dir, DIRECTORY_SEPARATOR).DIRECTORY_SEPARATOR.$candidate;
                if (is_file($full) && is_executable($full)) {
                    return $full;
                }
            }
        }

        return null;
    }

    private function gdSupportsImageProcessing(): bool
    {
        return function_exists('imagecreatefromstring')
            && function_exists('imagecreatetruecolor')
            && function_exists('imagecolorat')
            && function_exists('imagepng');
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
        bool $removeBackground = false,
    ): MediaAsset {
        $normalizedFolder = array_key_exists($folder, self::FOLDER_DIRECTORY_MAP) ? $folder : 'general';
        $storageFolder = $normalizedFolder === 'general' ? 'media' : $normalizedFolder;
        $meta = $this->storeWithMetadata($file, $storageFolder, $quality, $maxWidth, $removeBackground);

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

    /**
     * Proportionally downscale an image so its longest side fits within the limit.
     */
    private function limitImageDimension(GdImage $image, int $maxDimension): GdImage
    {
        $width = imagesx($image);
        $height = imagesy($image);
        $longest = max($width, $height);

        if ($maxDimension <= 0 || $longest <= $maxDimension) {
            return $image;
        }

        $scale = $maxDimension / $longest;
        $targetWidth = max(1, (int) round($width * $scale));
        $targetHeight = max(1, (int) round($height * $scale));

        $resized = imagecreatetruecolor($targetWidth, $targetHeight);
        if (! $resized instanceof GdImage) {
            throw new RuntimeException('Unable to resize the image for background removal.');
        }

        imagealphablending($resized, false);
        imagesavealpha($resized, true);

        $transparent = imagecolorallocatealpha($resized, 0, 0, 0, 127);
        imagefilledrectangle($resized, 0, 0, $targetWidth - 1, $targetHeight - 1, $transparent);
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
    private function removeBackgroundWithGd(string $inputPath): string
    {
        $contents = file_get_contents($inputPath);
        if (! is_string($contents) || $contents === '') {
            throw new RuntimeException('Unable to read the uploaded image.');
        }

        $src = @imagecreatefromstring($contents);
        unset($contents);

        if (! $src instanceof GdImage) {
            throw new RuntimeException('Unable to decode the uploaded image for background removal.');
        }

        try {
            $src = $this->limitImageDimension($src, self::MAX_BACKGROUND_REMOVAL_DIMENSION);

            $width = imagesx($src);
            $height = imagesy($src);
            if ($width < 2 || $height < 2) {
                throw new RuntimeException('Image is too small for background removal.');
            }

            $image = imagecreatetruecolor($width, $height);
            if (! $image instanceof GdImage) {
                throw new RuntimeException('Unable to allocate image for background removal.');
            }

            imagealphablending($image, false);
            imagesavealpha($image, true);
            $transparent = imagecolorallocatealpha($image, 0, 0, 0, 127);
            imagefill($image, 0, 0, $transparent);
            imagecopy($image, $src, 0, 0, 0, 0, $width, $height);
            imagedestroy($src);
            $src = null;

            $bg = $this->sampleBorderBackgroundColor($image, $width, $height);
            $tolerance = $this->adaptiveBackgroundTolerance($image, $width, $height, $bg);
            $soft = 18;

            $total = $width * $height;

            // One byte per pixel keeps multi-megapixel masks at a few megabytes
            // instead of the hundreds of megabytes PHP arrays would need.
            $visited = str_repeat("\0", $total);
            $bgMask = str_repeat("\0", $total);
            $queue = new \SplQueue;

            $push = function (int $x, int $y) use (&$visited, &$bgMask, &$queue, $image, $width, $height, $bg, $tolerance, $soft): void {
                if ($x < 0 || $y < 0 || $x >= $width || $y >= $height) {
                    return;
                }
                $idx = ($y * $width) + $x;
                if ($visited[$idx] === "\1") {
                    return;
                }
                $visited[$idx] = "\1";
                $rgba = imagecolorat($image, $x, $y);
                $r = ($rgba >> 16) & 0xFF;
                $g = ($rgba >> 8) & 0xFF;
                $b = $rgba & 0xFF;
                $alpha = ($rgba & 0x7F000000) >> 24; // 0 opaque, 127 transparent
                $dist = $alpha >= 110 ? 0.0 : $this->colorDistance($r, $g, $b, $bg['r'], $bg['g'], $bg['b']);

                if ($dist <= ($tolerance + $soft)) {
                    $bgMask[$idx] = "\1";
                    $queue->enqueue($idx);
                }
            };

            for ($x = 0; $x < $width; $x++) {
                $push($x, 0);
                $push($x, $height - 1);
            }
            for ($y = 1; $y < $height - 1; $y++) {
                $push(0, $y);
                $push($width - 1, $y);
            }

            while (! $queue->isEmpty()) {
                $idx = $queue->dequeue();
                $cy = intdiv($idx, $width);
                $cx = $idx % $width;
                $push($cx + 1, $cy);
                $push($cx - 1, $cy);
                $push($cx, $cy + 1);
                $push($cx, $cy - 1);
            }

            unset($visited, $queue);

            // Despeckle: remove tiny isolated "foreground" islands (gray specks) surrounded by background.
            $this->removeSmallForegroundIslands($bgMask, $width, $height, 220);

            // Apply alpha with feathering near edge.
            for ($y = 0; $y < $height; $y++) {
                for ($x = 0; $x < $width; $x++) {
                    $idx = ($y * $width) + $x;
                    if ($bgMask[$idx] !== "\1") {
                        continue;
                    }

                    $rgba = imagecolorat($image, $x, $y);
                    $r = ($rgba >> 16) & 0xFF;
                    $g = ($rgba >> 8) & 0xFF;
                    $b = $rgba & 0xFF;
                    $existingAlpha = ($rgba & 0x7F000000) >> 24;
                    $dist = $existingAlpha >= 110 ? 0.0 : $this->colorDistance($r, $g, $b, $bg['r'], $bg['g'], $bg['b']);

                    if ($dist <= $tolerance) {
                        $newAlpha = 127;
                    } else {
                        $ratio = ($dist - $tolerance) / max(1.0, $soft);
                        $newAlpha = min(127, max($existingAlpha, (int) round(127 - ($ratio * 127))));
                    }

                    if ($newAlpha !== $existingAlpha) {
                        $color = imagecolorallocatealpha($image, $r, $g, $b, $newAlpha);
                        imagesetpixel($image, $x, $y, $color);
                    }
                }
            }

            unset($bgMask);

            $this->featherAlphaEdges($image, $width, $height, 1);

            ob_start();
            $ok = imagepng($image, null, 6);
            $png = ob_get_clean();
            imagedestroy($image);

            if (! $ok || ! is_string($png) || $png === '') {
                throw new RuntimeException('Failed to encode transparent PNG.');
            }

            return $png;
        } catch (Throwable $exception) {
            if (isset($image) && $image instanceof GdImage) {
                imagedestroy($image);
            }
            if (isset($src) && $src instanceof GdImage) {
                imagedestroy($src);
            }
            throw $exception;
        }
    }

    /**
     * Sample average background color from outer border pixels.
     *
     * @return array{r:int,g:int,b:int}
     */
    private function sampleBorderBackgroundColor(GdImage $image, int $width, int $height): array
    {
        $samples = [];
        $step = max(1, (int) floor(min($width, $height) / 120));

        $collect = function (int $x, int $y) use (&$samples, $image, $width, $height): void {
            if ($x < 0 || $y < 0 || $x >= $width || $y >= $height) {
                return;
            }
            $rgba = imagecolorat($image, $x, $y);
            $alpha = ($rgba & 0x7F000000) >> 24;
            if ($alpha >= 110) {
                return;
            }
            $samples[] = [
                'r' => ($rgba >> 16) & 0xFF,
                'g' => ($rgba >> 8) & 0xFF,
                'b' => $rgba & 0xFF,
            ];
        };

        for ($x = 0; $x < $width; $x += $step) {
            $collect($x, 0);
            $collect($x, min($height - 1, 1));
            $collect($x, $height - 1);
            $collect($x, max(0, $height - 2));
        }
        for ($y = 0; $y < $height; $y += $step) {
            $collect(0, $y);
            $collect(min($width - 1, 1), $y);
            $collect($width - 1, $y);
            $collect(max(0, $width - 2), $y);
        }

        if ($samples === []) {
            return ['r' => 255, 'g' => 255, 'b' => 255];
        }

        // Use median-like robustness by averaging middle 70% sorted by luminance.
        usort($samples, fn (array $a, array $b): int => (($a['r'] * 299 + $a['g'] * 587 + $a['b'] * 114) <=> ($b['r'] * 299 + $b['g'] * 587 + $b['b'] * 114)));
        $count = count($samples);
        $start = (int) floor($count * 0.15);
        $end = (int) ceil($count * 0.85);
        $slice = array_slice($samples, $start, max(1, $end - $start));
        $sumR = 0;
        $sumG = 0;
        $sumB = 0;
        foreach ($slice as $s) {
            $sumR += $s['r'];
            $sumG += $s['g'];
            $sumB += $s['b'];
        }
        $n = count($slice);

        return [
            'r' => (int) round($sumR / $n),
            'g' => (int) round($sumG / $n),
            'b' => (int) round($sumB / $n),
        ];
    }

    /**
     * @param  array{r:int,g:int,b:int}  $bg
     */
    private function adaptiveBackgroundTolerance(GdImage $image, int $width, int $height, array $bg): float
    {
        $distances = [];
        $step = max(1, (int) floor(min($width, $height) / 80));
        $sample = function (int $x, int $y) use (&$distances, $image, $width, $height, $bg): void {
            if ($x < 0 || $y < 0 || $x >= $width || $y >= $height) {
                return;
            }
            $rgba = imagecolorat($image, $x, $y);
            $alpha = ($rgba & 0x7F000000) >> 24;
            if ($alpha >= 110) {
                return;
            }
            $r = ($rgba >> 16) & 0xFF;
            $g = ($rgba >> 8) & 0xFF;
            $b = $rgba & 0xFF;
            $distances[] = $this->colorDistance($r, $g, $b, $bg['r'], $bg['g'], $bg['b']);
        };

        for ($x = 0; $x < $width; $x += $step) {
            $sample($x, 0);
            $sample($x, 1);
            $sample($x, $height - 1);
            $sample($x, max(0, $height - 2));
        }
        for ($y = 0; $y < $height; $y += $step) {
            $sample(0, $y);
            $sample(1, $y);
            $sample($width - 1, $y);
            $sample(max(0, $width - 2), $y);
        }

        if ($distances === []) {
            return 38.0;
        }

        sort($distances);
        $idx = (int) floor((count($distances) - 1) * 0.85);
        $p85 = $distances[$idx] ?? 18.0;
        $tolerance = max(32.0, min(52.0, $p85 + 16.0));

        // If background is almost pure white/black, allow a bit more tolerance for JPEG noise.
        $bgLum = ($bg['r'] + $bg['g'] + $bg['b']) / 3;
        if ($bgLum > 235 || $bgLum < 25) {
            $tolerance = max($tolerance, 40.0);
        }

        return $tolerance;
    }

    private function colorDistance(int $r1, int $g1, int $b1, int $r2, int $g2, int $b2): float
    {
        // Weighted Euclidean distance (human-perceived-ish, cheap).
        $dr = $r1 - $r2;
        $dg = $g1 - $g2;
        $db = $b1 - $b2;

        return sqrt(($dr * $dr * 0.299) + ($dg * $dg * 0.587) + ($db * $db * 0.114)) * sqrt(3); // normalized roughly to 0-255
    }

    /**
     * Remove small non-background islands (specks/noise) by marking them as background.
     *
     * @param  string  $bgMask  One byte per pixel ("\0" = foreground, "\1" = background).
     */
    private function removeSmallForegroundIslands(string &$bgMask, int $width, int $height, int $maxIslandSize): void
    {
        $total = $width * $height;

        // One byte per pixel instead of a PHP boolean array keeps this cheap
        // even for multi-megapixel uploads.
        $seen = str_repeat("\0", $total);
        $queue = new \SplQueue;

        for ($y = 0; $y < $height; $y++) {
            for ($x = 0; $x < $width; $x++) {
                $idx = ($y * $width) + $x;
                if ($seen[$idx] === "\1" || $bgMask[$idx] === "\1") {
                    continue;
                }

                $queue->enqueue($idx);
                $seen[$idx] = "\1";
                $component = [$idx];
                $touchesEdge = ($x === 0 || $y === 0 || $x === $width - 1 || $y === $height - 1);

                while (! $queue->isEmpty()) {
                    $current = $queue->dequeue();
                    $cy = intdiv($current, $width);
                    $cx = $current % $width;

                    foreach ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [$dx, $dy]) {
                        $nx = $cx + $dx;
                        $ny = $cy + $dy;
                        if ($nx < 0 || $ny < 0 || $nx >= $width || $ny >= $height) {
                            continue;
                        }

                        $nidx = ($ny * $width) + $nx;
                        if ($seen[$nidx] === "\1" || $bgMask[$nidx] === "\1") {
                            continue;
                        }

                        $seen[$nidx] = "\1";
                        if ($nx === 0 || $ny === 0 || $nx === $width - 1 || $ny === $height - 1) {
                            $touchesEdge = true;
                        }

                        // Only keep indices while the island can still be removed;
                        // large components (the actual subject) need no buffer.
                        if (! $touchesEdge && count($component) <= $maxIslandSize) {
                            $component[] = $nidx;
                        }

                        $queue->enqueue($nidx);
                    }
                }

                if (! $touchesEdge && count($component) <= $maxIslandSize) {
                    foreach ($component as $cidx) {
                        $bgMask[$cidx] = "\1";
                    }
                }

                unset($component);
            }
        }

        unset($seen, $queue);
    }

    private function featherAlphaEdges(GdImage $image, int $width, int $height, int $radius = 1): void
    {
        if ($radius < 1) {
            return;
        }

        $total = $width * $height;

        // Alpha values fit in a single byte, so strings keep this at ~1 byte
        // per pixel instead of the 16+ bytes of a PHP integer array.
        $alpha = str_repeat("\0", $total);
        for ($y = 0; $y < $height; $y++) {
            for ($x = 0; $x < $width; $x++) {
                $idx = ($y * $width) + $x;
                $rgba = imagecolorat($image, $x, $y);
                $alpha[$idx] = chr(($rgba & 0x7F000000) >> 24);
            }
        }

        $out = $alpha;
        for ($y = 0; $y < $height; $y++) {
            for ($x = 0; $x < $width; $x++) {
                $idx = ($y * $width) + $x;
                $a = ord($alpha[$idx]);
                $isEdge = false;
                for ($dy = -$radius; $dy <= $radius && ! $isEdge; $dy++) {
                    for ($dx = -$radius; $dx <= $radius; $dx++) {
                        if ($dx === 0 && $dy === 0) {
                            continue;
                        }
                        $nx = $x + $dx;
                        $ny = $y + $dy;
                        if ($nx < 0 || $ny < 0 || $nx >= $width || $ny >= $height) {
                            continue;
                        }
                        $na = ord($alpha[($ny * $width) + $nx]);
                        if (($a < 100 && $na > 40) || ($a > 40 && $na < 100)) {
                            $isEdge = true;
                            break;
                        }
                    }
                }

                if (! $isEdge) {
                    continue;
                }

                $sum = 0;
                $count = 0;
                for ($dy = -$radius; $dy <= $radius; $dy++) {
                    for ($dx = -$radius; $dx <= $radius; $dx++) {
                        $nx = $x + $dx;
                        $ny = $y + $dy;
                        if ($nx < 0 || $ny < 0 || $nx >= $width || $ny >= $height) {
                            continue;
                        }
                        $sum += ord($alpha[($ny * $width) + $nx]);
                        $count++;
                    }
                }
                $out[$idx] = chr((int) round($sum / max(1, $count)));
            }
        }

        for ($y = 0; $y < $height; $y++) {
            for ($x = 0; $x < $width; $x++) {
                $idx = ($y * $width) + $x;
                if ($out[$idx] === $alpha[$idx]) {
                    continue;
                }
                $rgba = imagecolorat($image, $x, $y);
                $r = ($rgba >> 16) & 0xFF;
                $g = ($rgba >> 8) & 0xFF;
                $b = $rgba & 0xFF;
                $color = imagecolorallocatealpha($image, $r, $g, $b, max(0, min(127, ord($out[$idx]))));
                imagesetpixel($image, $x, $y, $color);
            }
        }

        unset($alpha, $out);
    }

    private function refineTransparentPng(string $pngContents): string
    {
        $img = @imagecreatefromstring($pngContents);
        if (! $img instanceof GdImage) {
            return $pngContents;
        }
        $width = imagesx($img);
        $height = imagesy($img);
        // light edge feather only
        $this->featherAlphaEdges($img, $width, $height, 1);
        ob_start();
        $ok = imagepng($img, null, 6);
        $out = ob_get_clean();
        imagedestroy($img);

        return ($ok && is_string($out) && $out !== '') ? $out : $pngContents;
    }

    private function removeBackgroundWithImagick(string $inputPath): string
    {
        $image = new \Imagick;
        try {
            $image->readImage($inputPath);
            $image->setImageFormat('png');
            $image->setImageAlphaChannel(\Imagick::ALPHACHANNEL_SET);

            $longestSide = max($image->getImageWidth(), $image->getImageHeight());
            if ($longestSide > self::MAX_BACKGROUND_REMOVAL_DIMENSION) {
                $scale = self::MAX_BACKGROUND_REMOVAL_DIMENSION / $longestSide;
                $image->resizeImage(
                    max(1, (int) round($image->getImageWidth() * $scale)),
                    max(1, (int) round($image->getImageHeight() * $scale)),
                    \Imagick::FILTER_LANCZOS,
                    1,
                );
            }

            // Sample corner color then make similar colors transparent (flood fill from edges).
            $bg = $image->getImagePixelColor(0, 0);
            $fuzz = 0.16 * \Imagick::getQuantum();
            $image->floodFillPaintImage('transparent', $fuzz, $bg, 0, 0, false);
            $image->floodFillPaintImage('transparent', $fuzz, $image->getImagePixelColor($image->getImageWidth() - 1, 0), $image->getImageWidth() - 1, 0, false);
            $image->floodFillPaintImage('transparent', $fuzz, $image->getImagePixelColor(0, $image->getImageHeight() - 1), 0, $image->getImageHeight() - 1, false);
            $image->floodFillPaintImage('transparent', $fuzz, $image->getImagePixelColor($image->getImageWidth() - 1, $image->getImageHeight() - 1), $image->getImageWidth() - 1, $image->getImageHeight() - 1, false);
            $image->despeckleImage();
            $image->blurImage(0, 0.5);
            $blob = $image->getImageBlob();
            if ($blob === '') {
                throw new RuntimeException('Imagick produced empty PNG output.');
            }

            return $blob;
        } finally {
            $image->clear();
            $image->destroy();
        }
    }

    /**
     * @param  array<int, string>  $command
     */
    private function runProcess(array $command, int $timeout = 60): void
    {
        $process = new Process($command);
        $process->setTimeout($timeout);
        $process->run();

        if (! $process->isSuccessful()) {
            throw new RuntimeException(sprintf(
                'Process failed (%s): %s %s',
                $process->getExitCode() ?? 'unknown',
                trim($process->getErrorOutput()),
                trim($process->getOutput()),
            ));
        }
    }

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
