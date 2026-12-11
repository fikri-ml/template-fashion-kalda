<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\NotificationTemplate;
use App\Services\NotificationTemplateService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class MessageController extends Controller
{
    public function __construct(
        private readonly NotificationTemplateService $notificationTemplateService,
    ) {}

    public function index(): Response
    {
        $templates = NotificationTemplate::query()
            ->orderBy('id')
            ->get();

        $stats = [
            'total_events' => $templates->count(),
            'wa_active' => $templates->where('wa_enabled', true)->count(),
            'email_active' => $templates->where('email_enabled', true)->count(),
            'fully_disabled' => $templates->filter(
                fn (NotificationTemplate $t): bool => ! $t->wa_enabled && ! $t->email_enabled
            )->count(),
        ];

        return Inertia::render('Admin/Messages/Index', [
            'templates' => $templates->map(fn (NotificationTemplate $t): array => [
                'id' => $t->id,
                'key' => $t->key,
                'name' => $t->name,
                'description' => $t->description,
                'icon' => $t->icon,
                'wa_enabled' => $t->wa_enabled,
                'wa_template' => $t->wa_template,
                'email_enabled' => $t->email_enabled,
                'email_subject' => $t->email_subject,
                'email_template' => $t->email_template,
                'available_variables' => $t->available_variables ?? [],
                'channel_status' => $t->channelStatus(),
                'sent_count' => (int) ($t->sent_count ?? 0),
                'last_sent_at' => $t->last_sent_at?->toIso8601String(),
            ])->values(),
            'stats' => $stats,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:160'],
            'key' => ['required', 'string', 'max:80', 'regex:/^[a-z0-9_]+$/', Rule::unique('notification_templates', 'key')],
            'description' => ['required', 'string', 'max:255'],
            'icon' => ['nullable', 'string', 'max:40'],
            'wa_enabled' => ['required', 'boolean'],
            'wa_template' => ['required', 'string', 'max:3000'],
            'email_enabled' => ['required', 'boolean'],
            'email_subject' => ['required', 'string', 'max:255'],
            'email_template' => ['required', 'string', 'max:5000'],
            'available_variables' => ['nullable', 'array'],
            'available_variables.*.key' => ['required_with:available_variables', 'string', 'max:50'],
            'available_variables.*.label' => ['required_with:available_variables', 'string', 'max:100'],
            'available_variables.*.sample' => ['nullable', 'string', 'max:255'],
        ], [
            'name.required' => 'Nama event template wajib diisi.',
            'key.required' => 'Key event wajib diisi.',
            'key.regex' => 'Key event hanya boleh menggunakan huruf kecil, angka, dan garis bawah (_).',
            'key.unique' => 'Key event ini sudah digunakan oleh template lain.',
            'description.required' => 'Deskripsi pemicu event wajib diisi.',
            'wa_template.required' => 'Template teks WhatsApp tidak boleh kosong.',
            'email_subject.required' => 'Subjek email tidak boleh kosong.',
            'email_template.required' => 'Isi pesan email tidak boleh kosong.',
        ]);

        $variables = $validated['available_variables'] ?? [];
        if ($variables === []) {
            $variables = $this->extractVariables(
                (string) $validated['wa_template'],
                (string) $validated['email_subject'],
                (string) $validated['email_template'],
            );
        }

        $template = NotificationTemplate::create([
            'key' => trim((string) $validated['key']),
            'name' => trim((string) $validated['name']),
            'description' => trim((string) $validated['description']),
            'icon' => isset($validated['icon']) && trim((string) $validated['icon']) !== ''
                ? trim((string) $validated['icon'])
                : 'bell',
            'wa_enabled' => (bool) $validated['wa_enabled'],
            'wa_template' => (string) $validated['wa_template'],
            'email_enabled' => (bool) $validated['email_enabled'],
            'email_subject' => trim((string) $validated['email_subject']),
            'email_template' => (string) $validated['email_template'],
            'available_variables' => $variables,
        ]);

        return back()->with('success', "Template \"{$template->name}\" berhasil dibuat.");
    }

    public function toggle(Request $request, NotificationTemplate $template): RedirectResponse
    {
        $validated = $request->validate([
            'channel' => ['required', 'string', Rule::in(['whatsapp', 'email'])],
            'enabled' => ['required', 'boolean'],
        ]);

        $column = $validated['channel'] === 'whatsapp' ? 'wa_enabled' : 'email_enabled';

        $template->forceFill([
            $column => (bool) $validated['enabled'],
        ])->save();

        $channelLabel = $validated['channel'] === 'whatsapp' ? 'WhatsApp' : 'Email';
        $stateLabel = $validated['enabled'] ? 'diaktifkan' : 'dinonaktifkan';

        return back()->with('success', "Saluran {$channelLabel} untuk \"{$template->name}\" berhasil {$stateLabel}.");
    }

    public function update(Request $request, NotificationTemplate $template): RedirectResponse
    {
        $validated = $request->validate([
            'wa_enabled' => ['required', 'boolean'],
            'wa_template' => ['required', 'string', 'max:3000'],
            'email_enabled' => ['required', 'boolean'],
            'email_subject' => ['required', 'string', 'max:255'],
            'email_template' => ['required', 'string', 'max:5000'],
        ], [
            'wa_template.required' => 'Template teks WhatsApp tidak boleh kosong.',
            'email_subject.required' => 'Subjek email tidak boleh kosong.',
            'email_template.required' => 'Isi pesan email tidak boleh kosong.',
        ]);

        $template->forceFill([
            'wa_enabled' => (bool) $validated['wa_enabled'],
            'wa_template' => (string) $validated['wa_template'],
            'email_enabled' => (bool) $validated['email_enabled'],
            'email_subject' => trim((string) $validated['email_subject']),
            'email_template' => (string) $validated['email_template'],
        ])->save();

        return back()->with('success', "Template \"{$template->name}\" berhasil disimpan.");
    }

    public function destroy(NotificationTemplate $template): RedirectResponse
    {
        $name = $template->name;
        $template->delete();

        return back()->with('success', "Template \"{$name}\" berhasil dihapus.");
    }

    public function test(Request $request, NotificationTemplate $template): RedirectResponse
    {
        $validated = $request->validate([
            'channel' => ['required', 'string', Rule::in(['whatsapp', 'email'])],
            'target' => ['required', 'string', 'max:191'],
        ], [
            'target.required' => 'Masukkan nomor WhatsApp atau alamat email tujuan uji coba.',
        ]);

        $channel = (string) $validated['channel'];
        $target = trim((string) $validated['target']);

        if ($channel === 'email' && ! filter_var($target, FILTER_VALIDATE_EMAIL)) {
            return back()->withErrors([
                'target' => 'Format alamat email tujuan tidak valid.',
            ]);
        }

        $result = $this->notificationTemplateService->sendTest($template, $channel, $target);

        return back()->with($result['success'] ? 'success' : 'error', $result['message']);
    }

    /**
     * @return array<int, array{key: string, label: string, sample: string}>
     */
    private function extractVariables(string ...$texts): array
    {
        $combined = implode("\n", $texts);
        preg_match_all('/\{([a-z0-9_]+)\}/', $combined, $matches);
        $keys = array_values(array_unique($matches[1] ?? []));

        $sampleMap = [
            'name' => ['label' => 'Nama Pelanggan', 'sample' => 'Nadia Kusuma'],
            'email' => ['label' => 'Email Pelanggan', 'sample' => 'nadia@example.com'],
            'otp' => ['label' => 'Kode OTP 6 Digit', 'sample' => '482910'],
            'app_name' => ['label' => 'Nama Studio', 'sample' => 'KALDA'],
            'expired_at' => ['label' => 'Masa Berlaku', 'sample' => '5 menit'],
            'order_number' => ['label' => 'Nomor Pesanan', 'sample' => 'KLD-20261211-AB12'],
            'total_amount' => ['label' => 'Total Tagihan', 'sample' => 'Rp 1.890.000'],
            'payment_method' => ['label' => 'Metode Pembayaran', 'sample' => 'BCA Virtual Account'],
            'order_url' => ['label' => 'Link Detail Pesanan', 'sample' => 'https://kalda.id/orders/KLD-20261211-AB12'],
            'cancel_reason' => ['label' => 'Alasan Pembatalan', 'sample' => 'Batas waktu pembayaran berakhir'],
        ];

        return array_map(function (string $key) use ($sampleMap): array {
            $meta = $sampleMap[$key] ?? [
                'label' => ucwords(str_replace('_', ' ', $key)),
                'sample' => $key,
            ];

            return [
                'key' => $key,
                'label' => $meta['label'],
                'sample' => $meta['sample'],
            ];
        }, $keys);
    }
}
