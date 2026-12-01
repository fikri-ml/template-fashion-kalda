<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;

class GenerateKaldaAssets extends Command
{
    protected $signature = 'kalda:generate-assets';

    protected $description = 'Generate editorial studio monochrome/warm-neutral SVG assets for KALDA looks and products';

    public function handle(): int
    {
        $looksDir = public_path('images/kalda/looks');
        $productsDir = public_path('images/kalda/products');

        File::ensureDirectoryExists($looksDir);
        File::ensureDirectoryExists($productsDir);

        $this->generateLooks($looksDir);
        $this->generateSneakers($productsDir);
        $this->generateApparel($productsDir);

        $this->info('KALDA editorial assets generated in public/images/kalda/.');

        return self::SUCCESS;
    }

    private function generateLooks(string $dir): void
    {
        $looks = [
            '01' => [
                'title' => 'GALLERY OPENING',
                'top' => '#2E3A32',      // muted forest-slate knit
                'outer' => '#1C1C1C',    // charcoal coat/layer
                'bottom' => '#4A3F35',   // espresso trouser
                'shoe' => '#1C1C1C',
                'sole' => '#EFEFED',
                'hasOuter' => false,
                'wideTrouser' => true,
            ],
            '02' => [
                'title' => 'THE CITY EDIT',
                'top' => '#EAE8E3',      // bone heavy tee
                'outer' => '#1C1C1C',    // boxy overshirt
                'bottom' => '#5C666E',   // washed slate denim
                'shoe' => '#111111',
                'sole' => '#FFFFFF',
                'hasOuter' => true,
                'wideTrouser' => true,
            ],
            '03' => [
                'title' => 'CONCRETE STUDY',
                'top' => '#3A3A38',      // concrete mockneck
                'outer' => '#7A7873',    // stone trench
                'bottom' => '#222220',   // obsidian pleat
                'shoe' => '#7A7873',
                'sole' => '#1C1C1C',
                'hasOuter' => true,
                'wideTrouser' => false,
            ],
            '04' => [
                'title' => 'ATELIER UNIFORM',
                'top' => '#1C1C1C',      // ink boxy tee
                'outer' => '#33312E',    // espresso work jacket
                'bottom' => '#C9C5BC',   // warm stone chino
                'shoe' => '#1C1C1C',
                'sole' => '#D6D4CF',
                'hasOuter' => true,
                'wideTrouser' => false,
            ],
            '05' => [
                'title' => 'MONOLITH FORM',
                'top' => '#D6D4CF',      // stone poplin shirt
                'outer' => '#111111',    // structured wool blazer
                'bottom' => '#1C1C1C',   // charcoal wide trouser
                'shoe' => '#EAE8E3',
                'sole' => '#111111',
                'hasOuter' => true,
                'wideTrouser' => true,
            ],
            '06' => [
                'title' => 'STUDIO EDIT',
                'top' => '#4F534A',      // olive-slate sweatshirt
                'outer' => '#1C1C1C',
                'bottom' => '#6A7177',   // faded wash denim
                'shoe' => '#3A3A38',
                'sole' => '#EFEFED',
                'hasOuter' => false,
                'wideTrouser' => true,
            ],
        ];

        foreach ($looks as $code => $cfg) {
            $outerSvg = '';
            if ($cfg['hasOuter']) {
                $outerSvg = <<<SVG
  <!-- Structured Outerwear Layer -->
  <path d="M214 212 L252 198 L272 238 L272 458 L208 458 L194 370 L176 376 L192 232 Z" fill="{$cfg['outer']}" />
  <path d="M386 212 L348 198 L328 238 L328 458 L392 458 L406 370 L424 376 L408 232 Z" fill="{$cfg['outer']}" />
  <path d="M252 198 L276 236 L272 458 M348 198 L324 236 L328 458" stroke="#111111" stroke-opacity="0.22" stroke-width="1.5" fill="none" />
SVG;
            }

            $legWidth = $cfg['wideTrouser'] ? 18 : 8;
            $leftLegOuter = 224 - $legWidth;
            $rightLegOuter = 376 + $legWidth;

            $svg = <<<SVG
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 900" width="600" height="900">
  <defs>
    <radialGradient id="studioFloor{$code}" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#111111" stop-opacity="0.26" />
      <stop offset="55%" stop-color="#111111" stop-opacity="0.10" />
      <stop offset="100%" stop-color="#111111" stop-opacity="0" />
    </radialGradient>
  </defs>

  <ellipse cx="300" cy="808" rx="125" ry="16" fill="url(#studioFloor{$code})" />

  <!-- Minimalist Model Head & Neck -->
  <ellipse cx="300" cy="138" rx="28" ry="34" fill="#D6D4CF" />
  <path d="M276 124 C278 102 322 102 324 124 C318 112 282 112 276 124 Z" fill="#1C1C1C" />
  <rect x="287" y="168" width="26" height="32" rx="8" fill="#C9C5BC" />

  <!-- Trousers -->
  <path d="M236 420 L364 420 L{$rightLegOuter} 758 L314 758 L300 548 L286 758 L{$leftLegOuter} 758 Z" fill="{$cfg['bottom']}" />
  <line x1="300" y1="425" x2="300" y2="548" stroke="#111111" stroke-opacity="0.18" stroke-width="1.5" />
  <line x1="256" y1="430" x2="246" y2="746" stroke="#FFFFFF" stroke-opacity="0.08" stroke-width="1.5" />
  <line x1="344" y1="430" x2="354" y2="746" stroke="#FFFFFF" stroke-opacity="0.08" stroke-width="1.5" />

  <!-- Top Garment -->
  <path d="M214 212 L274 194 Q300 206 326 194 L386 212 L428 378 L394 388 L372 272 L366 442 L234 442 L228 272 L206 388 L172 378 Z" fill="{$cfg['top']}" />
  <path d="M274 194 Q300 212 326 194" fill="none" stroke="#111111" stroke-opacity="0.25" stroke-width="2" />

  {$outerSvg}

  <!-- Hands -->
  <ellipse cx="188" cy="396" rx="11" ry="16" fill="#C9C5BC" />
  <ellipse cx="412" cy="396" rx="11" ry="16" fill="#C9C5BC" />

  <!-- Sneakers -->
  <path d="M222 756 L284 756 L290 792 L206 798 Q196 798 198 784 Z" fill="{$cfg['shoe']}" />
  <path d="M198 792 L290 788 L290 802 L198 802 Z" fill="{$cfg['sole']}" stroke="#111111" stroke-opacity="0.18" stroke-width="1" />

  <path d="M316 756 L378 756 L402 784 Q404 798 394 798 L310 792 Z" fill="{$cfg['shoe']}" />
  <path d="M310 788 L402 792 L402 802 L310 802 Z" fill="{$cfg['sole']}" stroke="#111111" stroke-opacity="0.18" stroke-width="1" />
</svg>
SVG;

            File::put("{$dir}/look-{$code}.svg", $svg);
        }
    }

    private function generateSneakers(string $dir): void
    {
        $sneakers = [
            '01' => ['name' => 'KALDA RUNNER 01', 'upper' => '#1C1C1C', 'panel' => '#3A3A38', 'accent' => '#7A7873', 'sole' => '#EAE8E3'],
            '02' => ['name' => 'ORBIT LOW 02', 'upper' => '#EAE8E3', 'panel' => '#D6D4CF', 'accent' => '#1C1C1C', 'sole' => '#FFFFFF'],
            '03' => ['name' => 'MONOLITH MID 03', 'upper' => '#262624', 'panel' => '#111111', 'accent' => '#8A867E', 'sole' => '#D6D4CF'],
            '04' => ['name' => 'ATELIER COURT 04', 'upper' => '#D6D4CF', 'panel' => '#EAE8E3', 'accent' => '#3F4A41', 'sole' => '#1C1C1C'],
            '05' => ['name' => 'TERRA TRAIL 05', 'upper' => '#4A463F', 'panel' => '#2E2B27', 'accent' => '#B8B3A8', 'sole' => '#111111'],
            '06' => ['name' => 'SLATE TRAINER 06', 'upper' => '#5A6065', 'panel' => '#363A3E', 'accent' => '#E5E5E5', 'sole' => '#EFEFED'],
            '07' => ['name' => 'STUDIO RETRO 07', 'upper' => '#F5F5F4', 'panel' => '#1C1C1C', 'accent' => '#7A7873', 'sole' => '#C9C5BC'],
        ];

        $angles = ['side', 'quarter', 'top', 'detail'];

        foreach ($sneakers as $num => $cfg) {
            foreach ($angles as $angle) {
                $body = match ($angle) {
                    'side' => $this->sneakerSideSvg($cfg),
                    'quarter' => $this->sneakerQuarterSvg($cfg),
                    'top' => $this->sneakerTopSvg($cfg),
                    'detail' => $this->sneakerDetailSvg($cfg),
                };

                $svg = <<<SVG
<svg xmlns="http://www.w3.org/2000/svg" viewBox="140 165 620 305" width="620" height="305">
  <defs>
    <radialGradient id="shoeShadow{$num}{$angle}" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#111111" stop-opacity="0.28" />
      <stop offset="55%" stop-color="#111111" stop-opacity="0.10" />
      <stop offset="100%" stop-color="#111111" stop-opacity="0" />
    </radialGradient>
  </defs>
  <ellipse cx="450" cy="446" rx="255" ry="18" fill="url(#shoeShadow{$num}{$angle})" />
  <g transform="translate(900, 0) scale(-1, 1)">
  {$body}
  </g>
</svg>
SVG;

                File::put("{$dir}/sneaker-{$num}-{$angle}.svg", $svg);
            }
        }
    }

    private function angleLabel(string $angle): string
    {
        return match ($angle) {
            'side' => 'PROFILE VIEW',
            'quarter' => '3/4 STUDIO',
            'top' => 'TOP PLAN',
            'detail' => 'HEEL / SOLE DETAIL',
        };
    }

    private function sneakerSideSvg(array $cfg): string
    {
        return <<<SVG
  <!-- Outsole & Midsole -->
  <path d="M180 410 Q450 424 726 404 L734 426 Q450 448 176 428 Z" fill="{$cfg['sole']}" stroke="#111111" stroke-opacity="0.2" stroke-width="1.5" />
  <path d="M184 396 Q450 408 720 390 L726 406 Q450 426 180 412 Z" fill="{$cfg['accent']}" fill-opacity="0.35" />
  <!-- Upper Silhouette -->
  <path d="M186 396 L204 268 Q228 242 268 258 L354 294 L436 226 Q468 214 504 238 L664 334 Q716 356 720 390 Q450 408 186 396 Z" fill="{$cfg['upper']}" />
  <!-- Quarter & Heel Panel -->
  <path d="M196 396 L210 278 Q248 268 290 318 L344 398 Z" fill="{$cfg['panel']}" />
  <path d="M360 310 L488 268 L560 338 L398 364 Z" fill="{$cfg['accent']}" fill-opacity="0.72" />
  <!-- Laces -->
  <line x1="430" y1="252" x2="462" y2="270" stroke="{$cfg['sole']}" stroke-width="4" stroke-linecap="round" />
  <line x1="464" y1="274" x2="496" y2="292" stroke="{$cfg['sole']}" stroke-width="4" stroke-linecap="round" />
  <line x1="498" y1="296" x2="530" y2="314" stroke="{$cfg['sole']}" stroke-width="4" stroke-linecap="round" />
SVG;
    }

    private function sneakerQuarterSvg(array $cfg): string
    {
        return <<<SVG
  <g transform="translate(20, -10) rotate(-6 450 320)">
    <path d="M210 405 Q470 426 708 386 L714 408 Q470 450 204 424 Z" fill="{$cfg['sole']}" stroke="#111111" stroke-opacity="0.2" stroke-width="1.5" />
    <path d="M214 392 L244 260 Q282 238 332 266 L414 232 Q462 214 516 248 L672 328 Q712 350 708 386 Q470 420 214 392 Z" fill="{$cfg['upper']}" />
    <path d="M224 392 L246 272 Q294 278 340 342 L356 402 Z" fill="{$cfg['panel']}" />
    <path d="M400 256 L512 268 L620 348 L470 368 Z" fill="{$cfg['accent']}" fill-opacity="0.65" />
    <line x1="422" y1="252" x2="468" y2="262" stroke="{$cfg['sole']}" stroke-width="4" stroke-linecap="round" />
    <line x1="454" y1="276" x2="500" y2="286" stroke="{$cfg['sole']}" stroke-width="4" stroke-linecap="round" />
    <line x1="486" y1="300" x2="532" y2="310" stroke="{$cfg['sole']}" stroke-width="4" stroke-linecap="round" />
  </g>
SVG;
    }

    private function sneakerTopSvg(array $cfg): string
    {
        return <<<SVG
  <g transform="translate(0, 10)">
    <!-- Outer Sole Rim -->
    <path d="M235 310 C235 220 330 198 465 206 C600 214 700 245 700 305 C700 365 600 396 465 404 C330 412 235 390 235 310 Z" fill="{$cfg['sole']}" stroke="#111111" stroke-opacity="0.2" stroke-width="1.5" />
    <!-- Upper Top Down -->
    <path d="M250 310 C250 234 340 214 465 220 C588 226 680 254 680 305 C680 356 588 384 465 390 C340 396 250 386 250 310 Z" fill="{$cfg['upper']}" />
    <!-- Collar Opening -->
    <ellipse cx="340" cy="308" rx="68" ry="44" fill="{$cfg['panel']}" stroke="{$cfg['accent']}" stroke-width="2" />
    <!-- Tongue & Lacing -->
    <path d="M395 270 L535 282 L535 328 L395 342 Z" fill="{$cfg['accent']}" fill-opacity="0.5" />
    <line x1="420" y1="276" x2="420" y2="336" stroke="{$cfg['sole']}" stroke-width="4" stroke-linecap="round" />
    <line x1="455" y1="280" x2="455" y2="332" stroke="{$cfg['sole']}" stroke-width="4" stroke-linecap="round" />
    <line x1="490" y1="284" x2="490" y2="328" stroke="{$cfg['sole']}" stroke-width="4" stroke-linecap="round" />
    <line x1="525" y1="288" x2="525" y2="324" stroke="{$cfg['sole']}" stroke-width="4" stroke-linecap="round" />
  </g>
SVG;
    }

    private function sneakerDetailSvg(array $cfg): string
    {
        return <<<SVG
  <g transform="translate(40, 15)">
    <!-- Zoomed Heel & Midsole Architecture -->
    <path d="M220 400 L660 400 L670 432 L212 432 Z" fill="{$cfg['sole']}" stroke="#111111" stroke-opacity="0.22" stroke-width="1.5" />
    <path d="M240 210 Q380 186 540 218 L646 398 L226 400 Z" fill="{$cfg['upper']}" />
    <path d="M236 280 Q360 256 450 400 L226 400 Z" fill="{$cfg['panel']}" />
    <rect x="260" y="232" width="120" height="24" rx="4" fill="{$cfg['accent']}" />
    <line x1="250" y1="355" x2="625" y2="355" stroke="{$cfg['sole']}" stroke-opacity="0.35" stroke-width="1.5" stroke-dasharray="6 6" />
  </g>
SVG;
    }

    private function generateApparel(string $dir): void
    {
        $items = [
            '01' => ['type' => 'knit', 'label' => 'HEAVY KNIT CREW', 'fill' => '#2E3A32', 'stroke' => '#1C1C1C'],
            '02' => ['type' => 'trouser', 'label' => 'PLEATED WOOL TROUSER', 'fill' => '#4A3F35', 'stroke' => '#1C1C1C'],
            '03' => ['type' => 'tee', 'label' => 'BOXY STUDIO TEE', 'fill' => '#EAE8E3', 'stroke' => '#7A7873'],
            '04' => ['type' => 'jacket', 'label' => 'OVERSHIRT JACKET', 'fill' => '#1C1C1C', 'stroke' => '#7A7873'],
            '05' => ['type' => 'trouser', 'label' => 'WIDE SELVEDGE DENIM', 'fill' => '#5C666E', 'stroke' => '#1C1C1C'],
            '06' => ['type' => 'jacket', 'label' => 'ARCHITECT TRENCH', 'fill' => '#7A7873', 'stroke' => '#1C1C1C'],
            '07' => ['type' => 'knit', 'label' => 'CONCRETE MOCKNECK', 'fill' => '#3A3A38', 'stroke' => '#111111'],
            '08' => ['type' => 'trouser', 'label' => 'OBSIDIAN TAILORED PANT', 'fill' => '#222220', 'stroke' => '#7A7873'],
            '09' => ['type' => 'tee', 'label' => 'ATELIER POCKET TEE', 'fill' => '#1C1C1C', 'stroke' => '#7A7873'],
            '10' => ['type' => 'trouser', 'label' => 'STONE TWILL CHINO', 'fill' => '#C9C5BC', 'stroke' => '#7A7873'],
            '11' => ['type' => 'jacket', 'label' => 'STRUCTURED BLAZER', 'fill' => '#111111', 'stroke' => '#7A7873'],
            '12' => ['type' => 'bag', 'label' => 'CANVAS STUDIO TOTE', 'fill' => '#D6D4CF', 'stroke' => '#1C1C1C'],
        ];

        foreach ($items as $num => $cfg) {
            $shape = match ($cfg['type']) {
                'knit', 'tee' => <<<SVG
  <path d="M165 168 L245 138 Q300 164 355 138 L435 168 L492 280 L432 302 L404 228 L404 468 L196 468 L196 228 L168 302 L108 280 Z" fill="{$cfg['fill']}" stroke="{$cfg['stroke']}" stroke-width="2" />
  <path d="M245 138 Q300 172 355 138" fill="none" stroke="{$cfg['stroke']}" stroke-width="2" />
SVG,
                'jacket' => <<<SVG
  <path d="M160 158 L248 130 L300 182 L352 130 L440 158 L496 310 L438 326 L406 232 L406 476 L194 476 L194 232 L162 326 L104 310 Z" fill="{$cfg['fill']}" stroke="{$cfg['stroke']}" stroke-width="2" />
  <line x1="300" y1="182" x2="300" y2="476" stroke="{$cfg['stroke']}" stroke-width="2" />
  <rect x="220" y="318" width="54" height="68" fill="none" stroke="{$cfg['stroke']}" stroke-width="1.5" />
  <rect x="326" y="318" width="54" height="68" fill="none" stroke="{$cfg['stroke']}" stroke-width="1.5" />
SVG,
                'trouser' => <<<SVG
  <path d="M206 122 L394 122 L428 486 L326 486 L300 278 L274 486 L172 486 Z" fill="{$cfg['fill']}" stroke="{$cfg['stroke']}" stroke-width="2" />
  <line x1="206" y1="146" x2="394" y2="146" stroke="{$cfg['stroke']}" stroke-width="1.5" />
  <line x1="300" y1="146" x2="300" y2="278" stroke="{$cfg['stroke']}" stroke-width="1.5" />
SVG,
                'bag' => <<<SVG
  <path d="M242 206 C242 126 358 126 358 206" fill="none" stroke="{$cfg['stroke']}" stroke-width="6" />
  <rect x="172" y="206" width="256" height="270" fill="{$cfg['fill']}" stroke="{$cfg['stroke']}" stroke-width="2" />
  <line x1="172" y1="246" x2="428" y2="246" stroke="{$cfg['stroke']}" stroke-width="1.5" />
SVG,
            };

            $svg = <<<SVG
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600">
  <rect width="600" height="600" fill="#EFEFED" />
  <text x="32" y="42" font-family="Inter, Arial, sans-serif" font-size="11" letter-spacing="3" fill="#7A7873">{$cfg['label']}</text>
  {$shape}
</svg>
SVG;

            File::put("{$dir}/apparel-{$num}.svg", $svg);
        }
    }
}
