import { Check, ChevronDown, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatIdr } from '../utils/formatIdr';
import { labelize, titleCase } from '../utils/formatText';
import ProductImage from './ProductImage';

export default function AdminProductPicker({ id, products = [], value, onSelect }) {
    const [isOpen, setIsOpen] = useState(false);
    const [search, setSearch] = useState('');
    const [activeCategory, setActiveCategory] = useState('all');

    const selectedProduct = products.find((product) => Number(product.id) === Number(value));

    const categories = useMemo(() => {
        const seen = new Set();
        const options = [{ value: 'all', label: 'All' }];

        products.forEach((product) => {
            const category = String(product.category ?? '').trim();

            if (category === '' || seen.has(category)) {
                return;
            }

            seen.add(category);
            options.push({ value: category, label: labelize(category) });
        });

        return options;
    }, [products]);

    const filteredProducts = useMemo(() => {
        const keyword = search.trim().toLowerCase();

        return products.filter((product) => {
            const category = String(product.category ?? '').trim();

            if (activeCategory !== 'all' && category !== activeCategory) {
                return false;
            }

            if (keyword === '') {
                return true;
            }

            return `${product.name ?? ''} ${product.sku ?? ''}`.toLowerCase().includes(keyword);
        });
    }, [activeCategory, products, search]);

    const closePicker = () => {
        setIsOpen(false);
        setSearch('');
    };

    const handleSelect = (product) => {
        if (Number(product.id) !== Number(value)) {
            onSelect(product);
        }
        setIsOpen(false);
        setSearch('');
    };

    return (
        <>
            <div className="min-w-0 flex-1">
                <label htmlFor={id} className="mb-1 block text-[11px] text-muted">
                    Product
                </label>
                <button
                    id={id}
                    type="button"
                    onClick={() => setIsOpen((open) => !open)}
                    aria-expanded={isOpen}
                    aria-haspopup="listbox"
                    className={`flex w-full items-center gap-2.5 rounded-md border bg-surface px-2.5 py-1.5 text-left transition-colors focus:outline-none focus:ring-2 focus:ring-ink/5 ${
                        isOpen ? 'border-ink' : 'border-line-strong hover:border-ink'
                    }`}
                >
                    <ProductImage
                        src={selectedProduct?.primary_image}
                        alt={selectedProduct?.name ?? ''}
                        className="h-9 w-9 shrink-0 rounded border border-line bg-subtle object-contain p-0.5"
                    />
                    <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-medium text-ink">
                            {selectedProduct ? titleCase(selectedProduct.name) : 'Pilih produk'}
                        </span>
                        <span className="mt-1 flex min-w-0 items-center gap-1.5 text-[11px] text-muted">
                            {selectedProduct?.category && (
                                <span className="badge shrink-0 bg-subtle text-muted">
                                    {labelize(selectedProduct.category)}
                                </span>
                            )}
                            <span className="truncate">
                                {selectedProduct ? selectedProduct.sku : 'Cari atau filter produk'}
                            </span>
                        </span>
                    </span>
                    {selectedProduct && (
                        <span className="hidden shrink-0 text-[11px] font-medium text-ink sm:block">
                            {formatIdr(selectedProduct.price_idr)}
                        </span>
                    )}
                    <ChevronDown
                        className={`h-3.5 w-3.5 shrink-0 text-muted transition-transform ${
                            isOpen ? 'rotate-180' : ''
                        }`}
                        strokeWidth={1.8}
                    />
                </button>
            </div>

            {isOpen && (
                <div className="w-full basis-full rounded-md border border-line bg-surface p-3">
                    <div className="relative">
                        <Search
                            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
                            strokeWidth={1.8}
                        />
                        <input
                            id={`${id}-search`}
                            type="search"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                    event.preventDefault();
                                }

                                if (event.key === 'Escape') {
                                    event.preventDefault();
                                    event.stopPropagation();
                                    closePicker();
                                }
                            }}
                            placeholder="Cari nama produk atau SKU..."
                            className="field-input py-1.5 pl-8 pr-8 text-xs"
                            autoFocus
                        />
                        {search !== '' && (
                            <button
                                type="button"
                                onClick={() => setSearch('')}
                                className="absolute right-1.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-muted transition-colors hover:bg-subtle hover:text-ink"
                                aria-label="Clear product search"
                            >
                                <X className="h-3 w-3" strokeWidth={1.8} />
                            </button>
                        )}
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-1.5" role="group" aria-label="Filter produk berdasarkan kategori">
                        {categories.map((category) => {
                            const isActive = activeCategory === category.value;

                            return (
                                <button
                                    key={category.value}
                                    type="button"
                                    onClick={() => setActiveCategory(category.value)}
                                    aria-pressed={isActive}
                                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                                        isActive
                                            ? 'border-ink bg-ink text-white'
                                            : 'border-line-strong bg-surface text-muted hover:border-ink hover:text-ink'
                                    }`}
                                >
                                    {category.label}
                                </button>
                            );
                        })}
                    </div>

                    <div className="mt-2.5 max-h-60 space-y-1 overflow-y-auto pr-0.5" role="listbox">
                        {filteredProducts.map((product) => {
                            const isSelected = Number(product.id) === Number(value);

                            return (
                                <button
                                    key={product.id}
                                    type="button"
                                    role="option"
                                    aria-selected={isSelected}
                                    onClick={() => handleSelect(product)}
                                    className={`flex w-full items-center gap-2.5 rounded-md border px-2 py-1.5 text-left transition-colors ${
                                        isSelected
                                            ? 'border-ink bg-subtle/70'
                                            : 'border-transparent hover:border-line hover:bg-canvas'
                                    }`}
                                >
                                    <ProductImage
                                        src={product.primary_image}
                                        alt={product.name}
                                        className="h-9 w-9 shrink-0 rounded border border-line bg-subtle object-contain p-0.5"
                                    />
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate text-xs font-medium text-ink">
                                            {titleCase(product.name)}
                                        </span>
                                        <span className="mt-1 flex min-w-0 items-center gap-1.5 text-[11px] text-muted">
                                            {product.category && (
                                                <span className="badge shrink-0 bg-subtle text-muted">
                                                    {labelize(product.category)}
                                                </span>
                                            )}
                                            <span className="truncate">{product.sku}</span>
                                        </span>
                                    </span>
                                    <span className="shrink-0 text-[11px] font-medium text-ink">
                                        {formatIdr(product.price_idr)}
                                    </span>
                                    {isSelected && (
                                        <Check className="h-3.5 w-3.5 shrink-0 text-ink" strokeWidth={2} />
                                    )}
                                </button>
                            );
                        })}

                        {filteredProducts.length === 0 && (
                            <div className="px-2 py-8 text-center">
                                <p className="text-xs font-medium text-ink">Tidak ada produk yang cocok</p>
                                <p className="mt-1 text-[11px] text-muted">
                                    Coba kata kunci atau kategori lain.
                                </p>
                            </div>
                        )}
                    </div>

                    <div className="mt-2 flex items-center justify-between border-t border-line pt-2 text-[11px] text-muted">
                        <span>
                            {filteredProducts.length} produk
                            {activeCategory !== 'all' ? ` · ${labelize(activeCategory)}` : ''}
                        </span>
                        <button
                            type="button"
                            onClick={closePicker}
                            className="font-medium text-ink underline decoration-line-strong underline-offset-4"
                        >
                            Tutup
                        </button>
                    </div>
                </div>
            )}
        </>
    );
}
