import {deleteProduct, getProducts, updateProduct} from "../services/productService";
import { useEffect, useState } from "react";
import type { Product } from "../types/Product";
import { PRODUCT_CATEGORIES } from "../types/Product";
import {
    ArrowLeft,
    Boxes,
    Dna,
    FileSpreadsheet,
    FlaskConical,
    Headset,
    Microscope,
    Monitor,
    Package,
    PencilRuler,
    type LucideIcon,
    X,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import OverflowTooltip from './OverflowTooltip';
import './Products.css';

type SortKey = keyof Product | null;
type SortDirection = 'ascending' | 'descending' | null;

const categoryIcons: Record<string, LucideIcon> = {
    Consumables: Package,
    Chemicals: FlaskConical,
    Services: Headset,
    Enzymes: Dna,
    'Office Supplies': PencilRuler,
    'Lab equipment': Microscope,
    Computing: Monitor,
};

export default function Products() {
  const [products, setProducts] = useState<Product[]>([]);
  const [sortKey, setSortKey] = useState<SortKey>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>(null);
    const [searchTerm, setSearchTerm] = useState('');
  const [message, setMessage] = useState('');
        const [isLoading, setIsLoading] = useState(true);
    const [editingProduct, setEditingProduct] = useState<Product | null>(null);
        const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

    function getErrorMessage(error: any): string {
    if (error.response && error.response.data && error.response.data.message) {
      return error.response.data.message;
    }
    return error.message || 'An unknown error occurred';
  }

    function handleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDirection(sortDirection === 'ascending' ? 'descending' : 'ascending');
    } else {
      setSortKey(key);
      setSortDirection('ascending');
    }
    }
    function getSortIndicator(key: SortKey): string {
        if (sortKey !== key) {
            return '';
        }
        return sortDirection === 'ascending' ? ' ↑' : ' ↓';
    }

    function handleExport() {
        const productsToExport = selectedCategory
            ? sortedProducts
            : products.filter((product) => normalizedSearchTerm
                ? product.category?.toLowerCase().includes(normalizedSearchTerm)
                    || [product.product_name, product.cat_number, product.supplier].some((value) => String(value ?? '').toLowerCase().includes(normalizedSearchTerm))
                : true);
        if (productsToExport.length === 0) {
            setMessage(normalizedSearchTerm ? 'No products match your search.' : 'No products found.');
            return;
        }

        const worksheet = XLSX.utils.json_to_sheet(productsToExport.map((product) => ({
            'Product ID': product.product_id ?? '',
            'Product Name': product.product_name,
            'Catalog Number': product.cat_number,
            Supplier: product.supplier,
            Category: product.category || 'Uncategorized',
            'Last Price/Unit': product.price_in_last_order ?? '',
        })));
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Products');
        XLSX.writeFile(workbook, selectedCategory
            ? `${selectedCategory.replace(/[^a-z0-9-_]+/gi, '-')}-products.xlsx`
            : normalizedSearchTerm ? 'matching-products.xlsx' : 'all-products.xlsx');
        setMessage('');
    }

    const normalizedSearchTerm = searchTerm.trim().toLowerCase();
    const categoryGroups = PRODUCT_CATEGORIES.reduce<Record<string, Product[]>>((groups, category) => {
        groups[category] = [];
        return groups;
    }, {});
    for (const product of products) {
        const category = product.category?.trim() || 'Uncategorized';
        (categoryGroups[category] ??= []).push(product);
    }
    const categories = Object.entries(categoryGroups)
        .sort(([firstCategory], [secondCategory]) => firstCategory.localeCompare(secondCategory));
    const visibleCategories = normalizedSearchTerm
        ? categories.filter(([category, categoryProducts]) => category.toLowerCase().includes(normalizedSearchTerm)
            || categoryProducts.some((product) => [
                product.product_name,
                product.cat_number,
                product.supplier,
            ].some((value) => String(value ?? '').toLowerCase().includes(normalizedSearchTerm))))
        : categories;
    const productsInCategory = selectedCategory
        ? categoryGroups[selectedCategory] ?? []
        : [];
    const filteredProducts = productsInCategory.filter((product) => !normalizedSearchTerm || [
            product.product_name,
            product.cat_number,
            product.supplier,
            product.category,
        ].some((value) => String(value ?? '').toLowerCase().includes(normalizedSearchTerm)));

    const sortedProducts = [...filteredProducts].sort((firstProduct, secondProduct) => {    
        if (sortKey === null || sortDirection === null) {
            return 0;
        }
        const firstValue = String(firstProduct[sortKey] ?? '');
        const secondValue = String(secondProduct[sortKey] ?? '');
        if (firstValue < secondValue) {
            return sortDirection === 'ascending' ? -1 : 1;
        }
        if (firstValue > secondValue) {
            return sortDirection === 'ascending' ? 1 : -1;
        }
        return 0;
    });
    async function fetchProducts() {
        setIsLoading(true);
        try {
            const data = await getProducts('');
            setProducts(data);
            setMessage('');
        } catch (error: any) {
            console.error('Error fetching products:', error);
            setMessage(getErrorMessage(error));
        } finally {
            setIsLoading(false);
        }
    }

    useEffect(() => {
        fetchProducts();
    }, []);

    function handleEditChange(event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
        if (!editingProduct) {
            return;
        }

        setEditingProduct({
            ...editingProduct,
            [event.target.name]: event.target.value,
        });
    }

    async function handleEditSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!editingProduct) {
            return;
        }

        try {
            const updatedProduct = await updateProduct(editingProduct);
            setProducts((currentProducts) => currentProducts.map((product) => product.product_id === updatedProduct.product_id ? updatedProduct : product));
            setEditingProduct(null);
            setMessage('Product updated successfully');
        } catch (error: any) {
            setMessage(getErrorMessage(error));
        }
    }

    async function handleDelete(productId: number) {
        if (!window.confirm('Are you sure you want to delete this product?')) {
            return;
        }

        try {
            await deleteProduct(productId);
            setProducts((currentProducts) => currentProducts.filter((product) => product.product_id !== productId));
            setMessage('Product deleted successfully');
        } catch (error: any) {
            setMessage(getErrorMessage(error));
        }
    }

    return (
        <div className="products-container">
            <div className="list-title-row">
                <div className="products-heading">
                    {selectedCategory && (
                        <button type="button" className="products-back-button" onClick={() => { setSelectedCategory(null); setSearchTerm(''); }}>
                            <ArrowLeft size={18} aria-hidden="true" />
                            Categories
                        </button>
                    )}
                    <h2>{selectedCategory || 'Products'}</h2>
                </div>
                <label className="list-search" aria-label="Search products">
                    <input
                        type="search"
                        value={searchTerm}
                        onChange={(event) => setSearchTerm(event.target.value)}
                        placeholder={selectedCategory ? 'Search products' : 'Search categories or products'}
                    />
                </label>
                <button
                    type="button"
                    className="products-export-button"
                    onClick={handleExport}
                    title="Export products to Excel"
                    aria-label="Export products to Excel"
                >
                    <FileSpreadsheet size={21} aria-hidden="true" />
                    <span>Export</span>
                </button>
            </div>
            {message && (
                <div className="error-message products-message" role="status" aria-live="polite">
                    <span>{message}</span>
                    <button
                        type="button"
                        className="products-message-dismiss"
                        onClick={() => setMessage('')}
                        aria-label="Dismiss message"
                        title="Dismiss message"
                    >
                        <X size={18} aria-hidden="true" />
                    </button>
                </div>
            )}
            {isLoading ? (
                <p className="loading-state" role="status" aria-live="polite">
                    Loading<span className="loading-dots" aria-hidden="true"><span>.</span><span>.</span><span>.</span></span>
                </p>
            ) : products.length === 0 && !message ? (
                <p>No products found.</p>
            ) : !selectedCategory ? (
                visibleCategories.length === 0 ? (
                    <p>No categories match your search.</p>
                ) : (
                    <div className="product-category-grid">
                        {visibleCategories.map(([category, categoryProducts], index) => {
                            const CategoryIcon = categoryIcons[category] ?? Boxes;
                            return (
                                <button
                                    type="button"
                                    className="product-category-card"
                                    key={category}
                                    onClick={() => { setSelectedCategory(category); setSearchTerm(''); }}
                                >
                                    <CategoryIcon className="product-category-icon" size={38} strokeWidth={1.8} aria-hidden="true" />
                                    <span className="product-category-name">{category}</span>
                                    <span className={`product-category-count product-category-count-${index % 4}`}>
                                        {categoryProducts.length} {categoryProducts.length === 1 ? 'product' : 'products'}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                )
            ) : filteredProducts.length === 0 ? (
                <p>{normalizedSearchTerm ? 'No products match your search.' : 'No products in this category.'}</p>
            ) : (
                <div className="products-list">
                    <div className="products-header">
                        <button type="button" onClick={() => handleSort('product_name')}>Product Name{getSortIndicator('product_name')}</button>
                        <button type="button" onClick={() => handleSort('cat_number')}>Catalog Number{getSortIndicator('cat_number')}</button>
                        <button type="button" onClick={() => handleSort('supplier')}>Supplier{getSortIndicator('supplier')}</button>
                        <button type="button" onClick={() => handleSort('price_in_last_order')}>Last Price/Unit{getSortIndicator('price_in_last_order')}</button>
                        <span>Actions</span>
                    </div>
                    {sortedProducts.map((product) => (
                        <div className="product-row" key={product.product_id}>
                            <OverflowTooltip text={product.product_name} />
                            <OverflowTooltip text={product.cat_number || '-'} />
                            <OverflowTooltip text={product.supplier || '-'} />
                            <OverflowTooltip text={String(product.price_in_last_order || '-')} />
                            <span className="product-actions">
                                <button type="button" onClick={() => setEditingProduct({ ...product })}>Edit</button>
                                <button type="button" onClick={() => handleDelete(product.product_id!)}>Delete</button>
                            </span>
                        </div>
                    ))}
                </div>
            )}
            {editingProduct && (
                <div className="product-modal-backdrop" onClick={() => setEditingProduct(null)}>
                    <form className="product-edit-modal" onSubmit={handleEditSubmit} onClick={(event) => event.stopPropagation()}>
                        <h2>Edit Product</h2>
                        <label>
                            Product Name
                            <input name="product_name" value={editingProduct.product_name} onChange={handleEditChange} required />
                        </label>
                        <label>
                            Category
                            <select name="category" value={PRODUCT_CATEGORIES.find((category) => category === editingProduct.category) ?? ''} onChange={handleEditChange} required>
                                <option value="">Select category</option>
                                {PRODUCT_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
                            </select>
                        </label>
                        <label>
                            Catalog Number
                            <input name="cat_number" value={editingProduct.cat_number} onChange={handleEditChange} />
                        </label>
                        <label>
                            Supplier
                            <input name="supplier" value={editingProduct.supplier} onChange={handleEditChange} />
                        </label>
                        <label>
                            Last Price/Unit
                            <input name="price_in_last_order" value={editingProduct.price_in_last_order ?? ''} onChange={handleEditChange} />
                        </label>
                        <div className="product-edit-actions">
                            <button type="button" onClick={() => setEditingProduct(null)}>Cancel</button>
                            <button type="submit">Update</button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}