'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useSession, signOut } from 'next-auth/react';
import { useCart } from '../contexts/CartContext';
import { useWishlist } from '../contexts/WishlistContext';

export default function Header() {
  const router = useRouter();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [subcategories, setSubcategories] = useState([]);
  const [loadingSubcategories, setLoadingSubcategories] = useState(false);
  const [expandedCategories, setExpandedCategories] = useState(new Set());
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSubcategory, setSelectedSubcategory] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const searchTimeoutRef = useRef(null);
  const desktopSearchRef = useRef(null);
  const mobileSearchRef = useRef(null);
  
  // Categories from backend (main categories)
  const [categories, setCategories] = useState([]);
  const { data: session, status } = useSession();
  const { getCartCount } = useCart();
  const { getWishlistCount } = useWishlist();
  const profileMenuRef = useRef(null);

  // Fetch categories & subcategories from backend
  useEffect(() => {
    const fetchFilters = async () => {
      try {
        setLoadingSubcategories(true);
        const response = await fetch('/api/shop/filters');
        const data = await response.json();
        
        if (data.success) {
          // Main categories for header/menu
          if (Array.isArray(data.data.categories)) {
            setCategories(data.data.categories);
          }
          // Subcategories for mobile menu & search dropdown
          if (data.data.subcategories) {
            const allSubcategories = Object.values(data.data.subcategories).flat();
            setSubcategories(allSubcategories);
          }
        }
      } catch (error) {
        console.error('Error fetching shop filters:', error);
      } finally {
        setLoadingSubcategories(false);
      }
    };

    fetchFilters();
  }, []);

  // Close profile menu when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) {
        setIsProfileMenuOpen(false);
      }
      // Close search results when clicking outside of either search area
      const clickedInsideDesktopSearch = desktopSearchRef.current?.contains(event.target);
      const clickedInsideMobileSearch = mobileSearchRef.current?.contains(event.target);
      if (!clickedInsideDesktopSearch && !clickedInsideMobileSearch) {
        setShowSearchResults(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Prevent body scroll when mobile menu is open
  useEffect(() => {
    if (isMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isMenuOpen]);

  // Debounced search function
  useEffect(() => {
    // Clear previous timeout
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    // If search term is empty, clear results
    if (!searchTerm.trim()) {
      setSearchResults([]);
      setShowSearchResults(false);
      return;
    }

    // Set loading state
    setSearchLoading(true);

    // Debounce search API call
    searchTimeoutRef.current = setTimeout(async () => {
      try {
        const params = new URLSearchParams({
          search: searchTerm.trim(),
          limit: '10',
          status: 'active'
        });

        if (selectedSubcategory) {
          params.append('subcategory', selectedSubcategory);
        }

        const response = await fetch(`/api/products?${params}`);
        const result = await response.json();

        if (result.success) {
          setSearchResults(result.data.products || []);
          setShowSearchResults(true);
        } else {
          setSearchResults([]);
          setShowSearchResults(false);
        }
      } catch (error) {
        console.error('Search error:', error);
        setSearchResults([]);
        setShowSearchResults(false);
      } finally {
        setSearchLoading(false);
      }
    }, 300); // 300ms debounce

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [searchTerm, selectedSubcategory]);

  // Group subcategories by parent category
  const subcategoriesByParent = subcategories.reduce((acc, subcategory) => {
    const parentName = subcategory.parent?.name || 'Other';
    if (!acc[parentName]) {
      acc[parentName] = [];
    }
    acc[parentName].push(subcategory);
    return acc;
  }, {});

  // Toggle category expansion
  const toggleCategory = (categoryName) => {
    const newExpanded = new Set(expandedCategories);
    if (newExpanded.has(categoryName)) {
      newExpanded.delete(categoryName);
    } else {
      newExpanded.add(categoryName);
    }
    setExpandedCategories(newExpanded);
  };

  // Handle search form submission
  const handleSearch = (e) => {
    e.preventDefault();
    if (!searchTerm.trim() && !selectedSubcategory) return;
    
    const params = new URLSearchParams();
    
    if (searchTerm.trim()) {
      params.append('search', searchTerm.trim());
    }
    
    if (selectedSubcategory) {
      params.append('subcategory', selectedSubcategory);
    }
    
    // Navigate to shop page with search parameters
    const queryString = params.toString();
    router.push(`/shop${queryString ? `?${queryString}` : ''}`);
    
    // Close search results and mobile search
    setShowSearchResults(false);
  };

  // Calculate discount percentage
  const calculateDiscount = (product) => {
    if (product.discountPercentage && product.discountPercentage > 0) {
      return product.discountPercentage;
    }
    if (product.regularPrice && product.salePrice && product.regularPrice > product.salePrice) {
      return Math.round(((product.regularPrice - product.salePrice) / product.regularPrice) * 100);
    }
    if (product.originalPrice && product.price && product.originalPrice > product.price) {
      return Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100);
    }
    return 0;
  };

  // Get display price
  const getDisplayPrice = (product) => {
    return product.salePrice || product.price;
  };

  // Get regular price
  const getRegularPrice = (product) => {
    return product.regularPrice || product.originalPrice;
  };

  // Format price with ৳ symbol
  const formatPrice = (price) => {
    if (!price) return '';
    return `৳ ${parseInt(price).toLocaleString('en-BD')}`;
  };


  return (
    <header className="bg-white dark:bg-gray-900 shadow-sm sticky top-0 z-60 border-b border-[#F3E8EE] dark:border-gray-800">
      {/* Main Header */}
      <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-8 xl:px-12 2xl:px-16 py-2 sm:py-2">
        <div className="flex items-center gap-1.5 sm:gap-2 w-full">
          {/* Logo Section - Image - Visible on all screens */}
          <div className="flex items-center flex-shrink-0">
            <Link href="/" className="flex items-center group">
              <Image 
                src="/logo/looklify-logo.png" 
                alt="Looklify Logo" 
                width={160} 
                height={55}
                className="h-9 sm:h-11 lg:h-14 xl:h-16 w-auto object-contain hover:scale-105 transition-transform duration-300"
                priority
              />
            </Link>
          </div>

          {/* Mobile Search Bar - inline with header - Only visible on mobile */}
          <div className="flex lg:hidden items-center gap-1.5 sm:gap-2 ml-auto">
            <div ref={mobileSearchRef} className="relative w-[55vw] max-w-[200px]">
              <form onSubmit={handleSearch} className="w-full">
                <div className="flex items-stretch w-full border border-gray-300 dark:border-gray-700 rounded-full overflow-hidden bg-white dark:bg-gray-800 shadow-sm hover:border-[#881337]/60 focus-within:border-[#881337] focus-within:ring-2 focus-within:ring-[#881337]/15 transition-all duration-200">
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => {
                      setSearchTerm(e.target.value);
                      if (e.target.value.trim()) {
                        setShowSearchResults(true);
                      }
                    }}
                    onFocus={() => {
                      if (searchTerm.trim() && searchResults.length > 0) {
                        setShowSearchResults(true);
                      }
                    }}
                    placeholder="Search"
                    className="flex-1 border-0 px-2.5 sm:px-3 py-1 text-[11px] sm:text-xs text-[#1F2937] dark:text-gray-100 placeholder-[#6B7280] focus:outline-none focus:ring-0 font-medium bg-transparent"
                  />
                  <button
                    type="submit"
                    className="self-stretch rounded-none bg-[#881337] text-white px-3 py-1 flex items-center justify-center flex-shrink-0 hover:bg-[#9D174D] transition-colors min-w-[36px]"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24" preserveAspectRatio="xMidYMid meet">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  </button>
                </div>
              </form>

              {/* Mobile Search Results */}
              {showSearchResults && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-gray-900 rounded-xl shadow-2xl border border-[#F1E8EC] dark:border-gray-700 max-h-[60vh] overflow-y-auto z-50">
                  {searchLoading ? (
                    <div className="p-6 text-center">
                      <div className="inline-block w-5 h-5 border-2 border-[#881337] border-t-transparent rounded-full animate-spin"></div>
                      <p className="mt-2 text-xs text-[#6B7280]">Searching...</p>
                    </div>
                  ) : searchResults.length === 0 ? (
                    <div className="p-6 text-center">
                      <p className="text-xs text-[#6B7280]">No products found</p>
                    </div>
                  ) : (
                    <div className="divide-y divide-[#F1E8EC] dark:divide-gray-800">
                      {searchResults.map((product) => {
                        const primaryImage = product.images?.find(img => img.isPrimary) || product.images?.[0];
                        const imageUrl = primaryImage?.url || '/slider/1.webp';
                        const displayPrice = getDisplayPrice(product);
                        const regularPrice = getRegularPrice(product);
                        const discount = calculateDiscount(product);
                        const isOutOfStock = product.status === 'out_of_stock' || product.stock === 0;

                        return (
                          <Link
                            key={product._id}
                            href={`/shop/${product._id}`}
                            onClick={() => {
                              setShowSearchResults(false);
                              setSearchTerm('');
                            }}
                            className="flex items-center p-3 hover:bg-[#FDF2F8]/60 dark:hover:bg-gray-800 transition-colors duration-200"
                          >
                            <div className="flex-shrink-0 w-16 h-16 relative bg-[#F9F5F6] rounded-lg overflow-hidden">
                              <Image
                                src={imageUrl}
                                alt={primaryImage?.alt || product.name}
                                fill
                                className="object-cover"
                                sizes="64px"
                              />
                            </div>
                            <div className="flex-1 ml-3 min-w-0">
                              <h3 className="text-sm font-semibold text-[#1F2937] dark:text-gray-100 line-clamp-2">
                                {product.name}
                              </h3>
                              <p className="text-xs text-[#6B7280] dark:text-gray-400 mt-0.5">
                                {typeof product.brand === 'object' ? product.brand?.name : product.brand || 'No Brand'}
                              </p>
                              <div className="flex items-center gap-2 mt-1.5">
                                <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${
                                  isOutOfStock
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-emerald-50 text-emerald-700'
                                }`}>
                                  {isOutOfStock ? 'Out of Stock' : 'In Stock'}
                                </span>
                                {discount > 0 && (
                                  <span className="text-[10px] px-1.5 py-0.5 bg-[#FCE7F3] text-[#9D174D] rounded font-medium">
                                    {discount}% OFF
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 mt-1">
                                <span className="text-base font-bold text-[#1F2937] dark:text-gray-100">
                                  {formatPrice(displayPrice)}
                                </span>
                                {regularPrice && regularPrice > displayPrice && (
                                  <span className="text-xs text-[#6B7280] line-through">
                                    {formatPrice(regularPrice)}
                                  </span>
                                )}
                              </div>
                            </div>
                          </Link>
                        );
                      })}
                      {searchResults.length > 0 && (
                        <div className="p-2 bg-[#F9F5F6] dark:bg-gray-800 border-t border-[#F1E8EC] dark:border-gray-700">
                          <button
                            onClick={handleSearch}
                            className="w-full text-center text-xs font-semibold text-[#881337] dark:text-[#FBCFE8] hover:text-[#9D174D] py-2"
                          >
                            View All Results ({searchResults.length}+)
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Mobile menu button - Hamburger menu - Only visible on mobile */}
            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="lg:hidden p-2 text-[#1E293B] dark:text-gray-200 hover:text-[#881337] hover:bg-[#FDF2F8] dark:hover:bg-gray-800 transition-all duration-200 rounded-lg flex-shrink-0 ml-1 sm:ml-2"
              aria-label="Menu"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          </div>

          {/* Desktop Search Bar - Professional design */}
          <div ref={desktopSearchRef} className="hidden lg:flex flex-1 max-w-2xl mx-6 lg:mx-8 relative">
            <form onSubmit={handleSearch} className="w-full">
              <div className="flex items-stretch w-full shadow-sm border border-gray-300 dark:border-gray-700 rounded-xl overflow-hidden bg-white dark:bg-gray-800 hover:border-[#881337]/60 focus-within:border-[#881337] focus-within:ring-2 focus-within:ring-[#881337]/15 transition-all duration-200">
                <select 
                  value={selectedSubcategory}
                  onChange={(e) => setSelectedSubcategory(e.target.value)}
                  className="bg-[#F9F5F6] dark:bg-gray-800 border-0 border-r border-gray-200 dark:border-gray-700 px-3 py-2 text-sm text-[#1E293B] dark:text-gray-200 focus:outline-none focus:ring-0 min-w-[160px] cursor-pointer font-medium"
                >
                  <option value="">All Categories</option>
                  {loadingSubcategories ? (
                    <option value="" disabled>Loading...</option>
                  ) : (
                    subcategories.map((subcategory) => (
                      <option key={subcategory._id || subcategory.slug} value={subcategory.slug}>
                        {subcategory.name}
                      </option>
                    ))
                  )}
                </select>
                <input 
                  type="text" 
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    if (e.target.value.trim()) {
                      setShowSearchResults(true);
                    }
                  }}
                  onFocus={() => {
                    if (searchTerm.trim() && searchResults.length > 0) {
                      setShowSearchResults(true);
                    }
                  }}
                  placeholder="Search for products..." 
                  className="flex-1 border-0 px-3 py-2 text-sm text-[#1E293B] dark:text-gray-100 placeholder-[#6B7280] bg-transparent focus:outline-none focus:ring-0 font-medium"
                />
                <button 
                  type="submit"
                  className="self-stretch rounded-none bg-[#881337] text-white px-4 py-2 hover:bg-[#9D174D] transition-colors duration-200 flex items-center justify-center flex-shrink-0"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </button>
              </div>
            </form>

            {/* Search Results Panel */}
            {showSearchResults && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-gray-900 rounded-xl shadow-2xl border border-[#F1E8EC] dark:border-gray-700 max-h-[600px] overflow-y-auto z-50">
                {searchLoading ? (
                  <div className="p-8 text-center">
                    <div className="inline-block w-6 h-6 border-2 border-[#881337] border-t-transparent rounded-full animate-spin"></div>
                    <p className="mt-2 text-sm text-[#6B7280]">Searching...</p>
                  </div>
                ) : searchResults.length === 0 ? (
                  <div className="p-8 text-center">
                    <p className="text-sm text-[#6B7280]">No products found</p>
                  </div>
                ) : (
                  <div className="divide-y divide-[#F1E8EC] dark:divide-gray-800">
                    {searchResults.map((product) => {
                      const primaryImage = product.images?.find(img => img.isPrimary) || product.images?.[0];
                      const imageUrl = primaryImage?.url || '/slider/1.webp';
                      const displayPrice = getDisplayPrice(product);
                      const regularPrice = getRegularPrice(product);
                      const discount = calculateDiscount(product);
                      const isOutOfStock = product.status === 'out_of_stock' || product.stock === 0;

                      return (
                        <Link
                          key={product._id}
                          href={`/shop/${product._id}`}
                          onClick={() => {
                            setShowSearchResults(false);
                            setSearchTerm('');
                          }}
                          className="flex items-center p-4 hover:bg-[#FDF2F8]/60 dark:hover:bg-gray-800 transition-colors duration-200"
                        >
                          {/* Product Image */}
                          <div className="flex-shrink-0 w-20 h-20 sm:w-24 sm:h-24 relative bg-[#F9F5F6] rounded-lg overflow-hidden">
                            <Image
                              src={imageUrl}
                              alt={primaryImage?.alt || product.name}
                              fill
                              className="object-cover"
                              sizes="96px"
                            />
                          </div>

                          {/* Product Details */}
                          <div className="flex-1 ml-4 min-w-0">
                            <h3 className="text-sm sm:text-base font-semibold text-[#1F2937] dark:text-gray-100 truncate">
                              {product.name}
                            </h3>
                            <p className="text-xs sm:text-sm text-[#6B7280] dark:text-gray-400 mt-1">
                              {typeof product.brand === 'object' ? product.brand?.name : product.brand || 'No Brand'}
                            </p>
                            <div className="flex items-center gap-3 mt-2">
                              <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                                isOutOfStock 
                                  ? 'bg-rose-100 text-rose-800' 
                                  : 'bg-emerald-50 text-emerald-700'
                              }`}>
                                {isOutOfStock ? 'Out of Stock' : 'In Stock'}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 mt-2">
                              <span className="text-base sm:text-lg font-bold text-[#1F2937] dark:text-gray-100">
                                {formatPrice(displayPrice)}
                              </span>
                              {regularPrice && regularPrice > displayPrice && (
                                <span className="text-xs sm:text-sm text-[#6B7280] line-through">
                                  {formatPrice(regularPrice)}
                                </span>
                              )}
                              {discount > 0 && (
                                <span className="text-xs px-2 py-0.5 bg-[#FCE7F3] text-[#9D174D] rounded font-medium">
                                  {discount}% OFF
                                </span>
                              )}
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                    {/* View All Results Link */}
                    {searchResults.length > 0 && (
                      <div className="p-3 bg-[#F9F5F6] dark:bg-gray-800 border-t border-[#F1E8EC] dark:border-gray-700">
                        <button
                          onClick={handleSearch}
                          className="w-full text-center text-sm font-semibold text-[#881337] dark:text-[#FBCFE8] hover:text-[#9D174D] py-2"
                        >
                          View All Results ({searchResults.length}+)
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Section - Cart, Wishlist, Profile, Login/Signup - Hidden on mobile */}
          <div className="hidden lg:flex items-center space-x-2 sm:space-x-3 lg:space-x-6 flex-shrink-0">
            {/* Wishlist Section */}
            {session && (
              <Link href="/wishlist" className="flex items-center space-x-2 text-[#1E293B] dark:text-gray-200 hover:text-[#881337] transition-all duration-200 group p-2 rounded-lg hover:bg-[#FDF2F8] dark:hover:bg-gray-800">
                <div className="relative">
                  <svg className="w-6 h-6 group-hover:scale-110 transition-transform duration-200" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                  </svg>
                  {getWishlistCount() > 0 && (
                    <span className="absolute -top-1 -right-1 bg-[#D94E67] text-white text-xs rounded-full h-4 w-4 flex items-center justify-center font-semibold text-[10px]">{getWishlistCount()}</span>
                  )}
                </div>
                <span className="hidden sm:block text-sm font-semibold">Wishlist</span>
              </Link>
            )}
            
            {/* Cart Section */}
            <Link href="/cart" className="flex items-center space-x-2 text-[#1E293B] dark:text-gray-200 hover:text-[#881337] transition-all duration-200 group p-2 rounded-lg hover:bg-[#FDF2F8] dark:hover:bg-gray-800">
              <div className="relative">
                {/* Professional shopping bag icon */}
                <svg className="w-6 h-6 group-hover:scale-110 transition-transform duration-200" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7V6a3 3 0 116 0v1m-9 0h12l-1.2 11.04A2 2 0 0114.81 21H9.19a2 2 0 01-1.99-1.96L7 7z" />
                </svg>
                <span className="absolute -top-1 -right-1 bg-[#D94E67] text-white text-xs rounded-full h-4 w-4 flex items-center justify-center font-semibold text-[10px]">{getCartCount()}</span>
              </div>
              <span className="hidden sm:block text-sm font-semibold">Cart</span>
            </Link>

            {/* Profile/Login Section */}
            <div className="flex items-center space-x-3">
              {session ? (
                // User is logged in - show profile
                <div className="relative" ref={profileMenuRef}>
                  <button
                    onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
                    className="flex items-center space-x-2 text-[#1E293B] dark:text-gray-200 hover:text-[#881337] transition-colors duration-200 p-2 rounded-lg hover:bg-[#FDF2F8] dark:hover:bg-gray-800"
                  >
                    <div className="w-8 h-8 bg-[#881337] rounded-full flex items-center justify-center text-white text-sm font-semibold">
                      {session.user?.name?.charAt(0) || session.user?.email?.charAt(0) || 'U'}
                    </div>
                    <span className="hidden sm:block text-sm font-semibold">
                      {session.user?.name || session.user?.email?.split('@')[0]}
                    </span>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>

                  {/* Profile Dropdown Menu */}
                  {isProfileMenuOpen && (
                    <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-gray-900 rounded-lg shadow-lg border border-[#F1E8EC] dark:border-gray-700 py-1 z-50">
                      <div className="px-4 py-2 border-b border-[#F3E8EE] dark:border-gray-800">
                        <p className="text-sm font-semibold text-[#1F2937] dark:text-gray-100">
                          {session.user?.name || 'User'}
                        </p>
                        <p className="text-xs text-[#6B7280]">{session.user?.email}</p>
                        {session.user?.role && (
                          <p className="text-xs text-[#9D174D] dark:text-[#FBCFE8] font-medium mt-1">
                            {session.user.role}
                          </p>
                        )}
                      </div>
                      <Link
                        href="/profile"
                        className="block px-4 py-2 text-sm text-[#1E293B] dark:text-gray-200 hover:bg-[#FDF2F8] dark:hover:bg-gray-800 hover:text-[#881337]"
                        onClick={() => setIsProfileMenuOpen(false)}
                      >
                        Profile
                      </Link>
                      <Link
                        href="/my-orders"
                        className="block px-4 py-2 text-sm text-[#1E293B] dark:text-gray-200 hover:bg-[#FDF2F8] dark:hover:bg-gray-800 hover:text-[#881337]"
                        onClick={() => setIsProfileMenuOpen(false)}
                      >
                        Orders
                      </Link>
                      
                      {/* Admin Links */}
                      {session.user?.role && ['Super Admin', 'Admin'].includes(session.user.role) && (
                        <>
                          <div className="border-t border-[#F3E8EE] dark:border-gray-800 my-1"></div>
                          <Link
                            href="/dashboard"
                            className="block px-4 py-2 text-sm text-[#1E293B] dark:text-gray-200 hover:bg-[#FDF2F8] dark:hover:bg-gray-800 hover:text-[#881337]"
                            onClick={() => setIsProfileMenuOpen(false)}
                          >
                            Admin Panel
                          </Link>
                        </>
                      )}
                      
                      <div className="border-t border-[#F3E8EE] dark:border-gray-800 my-1"></div>
                      <button
                        onClick={() => {
                          signOut({ callbackUrl: '/' });
                          setIsProfileMenuOpen(false);
                        }}
                        className="block w-full text-left px-4 py-2 text-sm text-[#1E293B] dark:text-gray-200 hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:text-[#BE123C]"
                      >
                        Sign Out
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                // User is not logged in - show login/signup buttons
                <div className="flex items-center space-x-3">
                  <Link href="/login" className="text-sm font-semibold text-[#1E293B] dark:text-gray-200 hover:text-[#881337] transition-colors duration-200 px-3 py-2 rounded-lg hover:bg-[#FDF2F8] dark:hover:bg-gray-800">Log In</Link>
                  <Link href="/signup" className="text-sm font-semibold bg-[#D94E67] text-white px-4 py-2 rounded-lg hover:bg-[#C43D56] transition-all duration-200 shadow-sm hover:shadow-md">
                    Sign Up
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Desktop Navigation Bar */}
      <nav className="hidden md:block bg-[#881337] dark:bg-[#6E0F2C] shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16">
          <div className="flex items-center justify-center space-x-1 lg:space-x-2 py-1 lg:py-1.5">
            {/* Static Home Link */}
            <Link
              href="/"
              prefetch={true}
              className="text-white hover:text-[#FCE7F3] font-medium transition-all duration-200 text-xs whitespace-nowrap px-2 py-1 rounded-md hover:bg-white/10"
            >
              Home
            </Link>
            {/* Static Shop Link */}
            <Link
              href="/shop"
              prefetch={true}
              className="text-white hover:text-[#FCE7F3] font-medium transition-all duration-200 text-xs whitespace-nowrap px-2 py-1 rounded-md hover:bg-white/10"
            >
              Shop
            </Link>
            {/* Backend Categories */}
            {categories.map((category) => (
              <Link
                key={category._id || category.slug}
                href={`/shop/${category.slug}`}
                prefetch={true}
                className="text-white hover:text-[#FCE7F3] font-medium transition-all duration-200 text-xs whitespace-nowrap px-2 py-1 rounded-md hover:bg-white/10"
              >
                {category.name}
              </Link>
            ))}
          </div>
        </div>
        {/* Bottom accent line */}
        <div className="h-0.5 bg-[#9D174D]"></div>
      </nav>

      {/* Mobile Menu Sidebar */}
      {isMenuOpen && (
        <>
          {/* Backdrop Overlay */}
          <div 
            className="fixed inset-0 bg-black/50 z-50 md:hidden transition-opacity duration-300"
            onClick={() => setIsMenuOpen(false)}
          />
          
          {/* Sidebar Menu */}
          <div className="fixed left-0 top-0 h-full w-[70%] max-w-sm bg-white dark:bg-gray-900 shadow-2xl z-50 md:hidden transform translate-x-0 transition-transform duration-300 ease-in-out flex flex-col">
            {/* Menu Header */}
            <div className="flex items-center justify-between px-4 py-4 border-b border-[#F3E8EE] dark:border-gray-800 flex-shrink-0 bg-white dark:bg-gray-900">
              <h2 className="text-lg font-semibold text-[#1F2937] dark:text-gray-100">Menu</h2>
              <button
                onClick={() => setIsMenuOpen(false)}
                className="p-2 text-[#6B7280] hover:text-[#1F2937] hover:bg-[#FDF2F8] dark:hover:bg-gray-800 rounded-lg transition-colors"
                aria-label="Close menu"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Menu Content - Scrollable */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-1">
              {/* Shop Link */}
              <Link
                href="/shop"
                className="block px-4 py-3.5 text-[#1F2937] dark:text-gray-100 hover:text-[#881337] hover:bg-[#FDF2F8] dark:hover:bg-gray-800 rounded-lg font-semibold transition-all duration-200 text-base"
                onClick={() => {
                  setIsMenuOpen(false);
                }}
              >
                Shop
              </Link>
              
              {/* Categories with Chevron Icons */}
              {categories.map((category) => {
                const isExpanded = expandedCategories.has(category.name);
                const categorySubcategories = subcategoriesByParent[category.name] || [];
                
                return (
                  <div key={category.name} className="space-y-1">
                    <div className="flex items-center justify-between">
                      <Link
                        href={`/shop/${category.slug}`}
                        className="flex-1 px-4 py-3.5 text-[#1F2937] dark:text-gray-100 hover:text-[#881337] hover:bg-[#FDF2F8] dark:hover:bg-gray-800 rounded-lg font-semibold transition-all duration-200 text-base"
                        onClick={() => {
                          setIsMenuOpen(false);
                        }}
                      >
                        {category.name}
                      </Link>
                      {categorySubcategories.length > 0 && (
                        <button
                          onClick={() => toggleCategory(category.name)}
                          className="px-3 py-3.5 text-[#6B7280] hover:text-[#881337] transition-colors duration-200"
                          aria-label="Toggle submenu"
                        >
                          <svg 
                            className={`w-5 h-5 transform transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} 
                            fill="none" 
                            stroke="currentColor" 
                            viewBox="0 0 24 24"
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                          </svg>
                        </button>
                      )}
                    </div>
                    
                    {/* Subcategories - Show when expanded */}
                    {isExpanded && categorySubcategories.length > 0 && (
                      <div className="ml-4 space-y-1 border-l-2 border-[#FBCFE8] dark:border-[#9D174D] pl-4">
                        {categorySubcategories.map((subcategory) => (
                          <Link
                            key={subcategory._id || subcategory.slug}
                            href={`/shop/${subcategory.slug}`}
                            className="block px-4 py-2.5 text-[#6B7280] dark:text-gray-300 hover:text-[#881337] hover:bg-[#FDF2F8] dark:hover:bg-gray-800 rounded-lg font-medium transition-all duration-200 text-sm"
                            onClick={() => {
                              setIsMenuOpen(false);
                            }}
                          >
                            {subcategory.name}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </header>
  );
}