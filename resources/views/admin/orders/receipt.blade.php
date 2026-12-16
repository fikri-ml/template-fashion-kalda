<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Struk Pesanan {{ $order->order_number }} — {{ $storeName }}</title>
    <style>
        :root {
            --sheet-width: 80mm;
            --sheet-padding: 6mm;
            --base-font-size: 11px;
        }

        body[data-paper="58mm"] {
            --sheet-width: 58mm;
            --sheet-padding: 4mm;
            --base-font-size: 10px;
        }

        body[data-paper="80mm"] {
            --sheet-width: 80mm;
            --sheet-padding: 6mm;
            --base-font-size: 11px;
        }

        body[data-paper="a5"] {
            --sheet-width: 148mm;
            --sheet-padding: 12mm;
            --base-font-size: 12px;
        }

        * {
            box-sizing: border-box;
        }

        body {
            margin: 0;
            padding: 24px 16px 48px;
            background: #f5f5f4;
            color: #111111;
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
            font-size: var(--base-font-size);
            line-height: 1.45;
        }

        .no-print {
            max-width: 560px;
            margin: 0 auto 20px;
            padding: 12px 16px;
            background: #ffffff;
            border: 1px solid #dcd9d2;
            border-radius: 8px;
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
            font-size: 12px;
        }

        .toolbar-group {
            display: flex;
            align-items: center;
            gap: 6px;
            flex-wrap: wrap;
        }

        .btn {
            appearance: none;
            border: 1px solid #dcd9d2;
            background: #ffffff;
            color: #111111;
            padding: 6px 12px;
            border-radius: 6px;
            font-size: 12px;
            font-weight: 600;
            cursor: pointer;
        }

        .btn:hover {
            border-color: #111111;
        }

        .btn.is-active {
            background: #111111;
            color: #ffffff;
            border-color: #111111;
        }

        .btn-primary {
            background: #111111;
            color: #ffffff;
            border-color: #111111;
        }

        .receipt-sheet {
            width: var(--sheet-width);
            max-width: 100%;
            margin: 0 auto;
            padding: var(--sheet-padding);
            background: #ffffff;
            border: 1px solid #e5e5e5;
            box-shadow: 0 10px 30px rgba(17, 17, 17, 0.06);
        }

        .header {
            text-align: center;
            padding-bottom: 10px;
            border-bottom: 1px dashed #111111;
        }

        .store-name {
            margin: 0;
            font-size: 1.35em;
            font-weight: 700;
            letter-spacing: 0.14em;
            text-transform: uppercase;
        }

        .store-meta {
            margin: 3px 0 0;
            font-size: 0.9em;
            color: #444444;
        }

        .section {
            padding: 9px 0;
            border-bottom: 1px dashed #999999;
        }

        .section-title {
            margin: 0 0 5px;
            font-size: 0.85em;
            font-weight: 700;
            letter-spacing: 0.08em;
            text-transform: uppercase;
        }

        .kv {
            display: flex;
            justify-content: space-between;
            gap: 8px;
            margin: 2px 0;
        }

        .kv-label {
            color: #555555;
            flex-shrink: 0;
        }

        .kv-value {
            text-align: right;
            font-weight: 600;
            word-break: break-word;
        }

        .address-block {
            margin-top: 4px;
            font-size: 0.92em;
            color: #222222;
            word-break: break-word;
        }

        .item {
            padding: 5px 0;
            border-bottom: 1px dotted #d4d4d4;
        }

        .item:last-child {
            border-bottom: 0;
            padding-bottom: 0;
        }

        .item-name {
            font-weight: 700;
            word-break: break-word;
        }

        .item-sub {
            display: flex;
            justify-content: space-between;
            gap: 8px;
            font-size: 0.92em;
            color: #333333;
            margin-top: 2px;
        }

        .total-row {
            display: flex;
            justify-content: space-between;
            gap: 8px;
            margin-top: 6px;
            padding-top: 6px;
            border-top: 1px solid #111111;
            font-size: 1.15em;
            font-weight: 700;
        }

        .status-box {
            margin-top: 6px;
            padding: 7px 8px;
            border: 1px solid #111111;
            text-align: center;
            font-weight: 700;
            font-size: 0.95em;
        }

        .status-box.is-cod-unpaid {
            border-style: dashed;
        }

        .footer {
            padding-top: 10px;
            text-align: center;
            font-size: 0.9em;
            color: #444444;
        }

        .footer p {
            margin: 2px 0;
        }

        @page {
            margin: 4mm;
        }

        @media print {
            body {
                margin: 0;
                padding: 0;
                background: #ffffff;
            }

            .no-print {
                display: none !important;
            }

            .receipt-sheet {
                width: var(--sheet-width);
                margin: 0 auto;
                padding: 2mm;
                border: 0;
                box-shadow: none;
            }
        }
    </style>
</head>
<body data-paper="80mm">
    @php
        $isPaid = strtolower((string) $order->payment_status) === 'paid';
        $isCod = $order->payment_method === 'cod';
        $courierLabel = $order->shipping_courier
            ? trim($order->shipping_courier . ($order->shipping_service ? ' - ' . $order->shipping_service : ''))
            : ucwords(str_replace(['_', '-'], ' ', (string) $order->shipping_method));
        $shippingDestination = trim((string) ($order->shipping_destination ?: $order->shipping_city));
        $discountIdr = max(0, (int) $order->subtotal_idr + (int) $order->shipping_cost_idr - (int) $order->total_idr);
        $paymentMethodLabel = $isCod
            ? 'COD (Bayar di Tempat)'
            : trim('Midtrans' . ($order->payment_type ? ' - ' . $order->payment_type : ''));
    @endphp

    <div class="no-print">
        <div class="toolbar-group">
            <span>Ukuran Kertas:</span>
            <button type="button" class="btn" data-paper-btn="58mm">Thermal 58mm</button>
            <button type="button" class="btn is-active" data-paper-btn="80mm">Thermal 80mm</button>
            <button type="button" class="btn" data-paper-btn="a5">A4 / A5</button>
        </div>
        <div class="toolbar-group">
            <button type="button" class="btn btn-primary" onclick="window.print()">Cetak Struk</button>
            <button type="button" class="btn" onclick="window.close()">Tutup</button>
        </div>
    </div>

    <main class="receipt-sheet">
        <header class="header">
            <h1 class="store-name">{{ $storeName }}</h1>
            @if ($storeLocation !== '')
                <p class="store-meta">{{ $storeLocation }}</p>
            @endif
            @if ($storeContact !== '')
                <p class="store-meta">{{ $storeContact }}</p>
            @endif
            <p class="store-meta">Dicetak: {{ $printedAt->format('d M Y, H:i') }}</p>
        </header>

        <section class="section">
            <div class="kv">
                <span class="kv-label">No. Order</span>
                <span class="kv-value">{{ $order->order_number }}</span>
            </div>
            <div class="kv">
                <span class="kv-label">Tanggal</span>
                <span class="kv-value">{{ optional($order->created_at)->format('d M Y, H:i') }}</span>
            </div>
            <div class="kv">
                <span class="kv-label">Pelanggan</span>
                <span class="kv-value">{{ $order->customer_name }}</span>
            </div>
            <div class="kv">
                <span class="kv-label">Telp / WA</span>
                <span class="kv-value">{{ $order->customer_phone }}</span>
            </div>
            <div class="address-block">
                <strong>Alamat Kirim:</strong><br>
                {{ $order->shipping_address }}<br>
                {{ $shippingDestination }} {{ $order->shipping_postal_code }}
            </div>
        </section>

        <section class="section">
            <h2 class="section-title">Daftar Pesanan</h2>
            @foreach ($order->items as $item)
                <div class="item">
                    <div class="item-name">
                        {{ $item->product_name_snapshot }}
                        @if ($item->size_label_snapshot)
                            ({{ $item->size_label_snapshot }})
                        @endif
                    </div>
                    <div class="item-sub">
                        <span>{{ $item->quantity }} x Rp {{ number_format((int) $item->unit_price_idr, 0, ',', '.') }}</span>
                        <span>Rp {{ number_format((int) $item->line_total_idr, 0, ',', '.') }}</span>
                    </div>
                </div>
            @endforeach
        </section>

        <section class="section">
            <div class="kv">
                <span class="kv-label">Subtotal Produk</span>
                <span class="kv-value">Rp {{ number_format((int) $order->subtotal_idr, 0, ',', '.') }}</span>
            </div>
            <div class="kv">
                <span class="kv-label">
                    Kurir ({{ $courierLabel }}@if ($order->shipping_etd), {{ $order->shipping_etd }}@endif)
                </span>
                <span class="kv-value">Rp {{ number_format((int) $order->shipping_cost_idr, 0, ',', '.') }}</span>
            </div>
            @if ($discountIdr > 0)
                <div class="kv">
                    <span class="kv-label">Diskon</span>
                    <span class="kv-value">-Rp {{ number_format($discountIdr, 0, ',', '.') }}</span>
                </div>
            @endif
            <div class="total-row">
                <span>TOTAL BAYAR</span>
                <span>Rp {{ number_format((int) $order->total_idr, 0, ',', '.') }}</span>
            </div>
        </section>

        <section class="section">
            <div class="kv">
                <span class="kv-label">Metode Bayar</span>
                <span class="kv-value">{{ $paymentMethodLabel }}</span>
            </div>

            @if ($isPaid)
                <div class="status-box">
                    LUNAS / Sudah Dibayar
                    @if ($order->paid_at)
                        <div style="font-size: 0.85em; font-weight: 400; margin-top: 2px;">
                            {{ $order->paid_at->format('d M Y, H:i') }}
                        </div>
                    @endif
                </div>
            @elseif ($isCod)
                <div class="status-box is-cod-unpaid">
                    BELUM DIBAYAR — Siapkan Tunai Rp {{ number_format((int) $order->total_idr, 0, ',', '.') }}
                </div>
            @else
                <div class="status-box is-cod-unpaid">
                    BELUM DIBAYAR
                    @if (in_array(strtolower((string) $order->payment_status), ['expired', 'failed', 'refunded'], true))
                        ({{ strtoupper((string) $order->payment_status) }})
                    @endif
                </div>
            @endif
        </section>

        <footer class="footer">
            <p>Terima kasih telah berbelanja di {{ $storeName }}.</p>
            <p>Simpan struk ini sebagai bukti pesanan Anda.</p>
        </footer>
    </main>

    <script>
        (function () {
            const buttons = document.querySelectorAll('[data-paper-btn]');
            buttons.forEach((button) => {
                button.addEventListener('click', () => {
                    const size = button.getAttribute('data-paper-btn') || '80mm';
                    document.body.setAttribute('data-paper', size);
                    buttons.forEach((btn) => btn.classList.toggle('is-active', btn === button));
                });
            });

            const params = new URLSearchParams(window.location.search);
            if (params.get('autoprint') !== '0') {
                window.addEventListener('load', () => {
                    setTimeout(() => window.print(), 250);
                });
            }
        })();
    </script>
</body>
</html>
