<?php

namespace App\Services;

use GdImage;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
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
     * Convert an uploaded image to WebP and store it in public/images/products.
     *
     * @return string Public URL path (e.g. /images/products/example.webp).
     */
    public function store(
        UploadedFile $file,
        int $quality = self::DEFAULT_QUALITY,
        int $maxWidth = self::DEFAULT_MAX_WIDTH,
    ): string {
        $contents = $this->convertToWebp($file, $quality, $maxWidth);

        if ($contents === '') {
            throw new RuntimeException('The WebP conversion produced an empty file.');
        }

        $directory = public_path(self::PUBLIC_DIRECTORY);
        File::ensureDirectoryExists($directory);

        $filename = $this->filename($file);
        $absolutePath = $directory.DIRECTORY_SEPARATOR.$filename;

        if (File::put($absolutePath, $contents) === false) {
            throw new RuntimeException("Unable to store the converted image at [{$absolutePath}].");
        }

        clearstatcache(true, $absolutePath);

        $size = is_file($absolutePath) ? (int) filesize($absolutePath) : 0;

        if ($size <= 0) {
            File::delete($absolutePath);

            throw new RuntimeException("The stored WebP image is empty or missing at [{$absolutePath}].");
        }

        return '/'.self::PUBLIC_DIRECTORY.'/'.$filename;
    }

    /**
     * Delete a managed product image. Only .webp files directly inside
     * public/images/products are ever removed.
     */
    public function delete(?string $path): bool
    {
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

    private function filename(UploadedFile $file): string
    {
        $base = Str::slug(pathinfo($file->getClientOriginalName(), PATHINFO_FILENAME)) ?: 'image';

        return $base.'-'.Str::lower(Str::random(12)).'.webp';
    }

    /**
     * Resolve a public path to an absolute file path, but only when it points
     * to a .webp file directly inside public/images/products.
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

        $pattern = '#^'.preg_quote(self::PUBLIC_DIRECTORY, '#').'/[A-Za-z0-9][A-Za-z0-9._-]*\.webp$#i';

        if (! preg_match($pattern, $path)) {
            return null;
        }

        $absolutePath = public_path($path);
        $baseDirectory = rtrim(public_path(self::PUBLIC_DIRECTORY), DIRECTORY_SEPARATOR).DIRECTORY_SEPARATOR;

        if (! str_starts_with($absolutePath, $baseDirectory)) {
            return null;
        }

        return $absolutePath;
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
