import ProductListing from './ProductListing';

/** /search?q=... - search results reuse the product listing with search mode (filters + sorting + paging). */
export default function SearchResults() {
  return <ProductListing mode="search" />;
}
