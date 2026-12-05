'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { useCart } from '../contexts/CartContext';
import { useAuth } from '../contexts/AuthContext';
import Swal from 'sweetalert2';

export default function CheckoutPage() {
  const router = useRouter();
  const { cartItems, clearCart } = useCart();
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [shippingLocation, setShippingLocation] = useState('insideDhaka');
  const [promoCode, setPromoCode] = useState('');
  const [appliedPromoCode, setAppliedPromoCode] = useState(null);
  const [promoCodeError, setPromoCodeError] = useState('');
  const [promoCodeLoading, setPromoCodeLoading] = useState(false);

  // Form states
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    address: ''
  });

  const [formErrors, setFormErrors] = useState({});
  const [paymentMethod, setPaymentMethod] = useState('cod'); // cod or eps
  const [epsPaymentLoading, setEpsPaymentLoading] = useState(false);

  useEffect(() => {
    if (!authLoading) {
      // Prefill user data if authenticated; allow guests to continue
      if (user) {
        setFormData({
          fullName: user.name || '',
          email: user.email || '',
          phone: user.phone || '',
          address: user.address || ''
        });
      }

      // Check if cart is empty (unless order was just placed)
      if (cartItems.length === 0 && !orderPlaced) {
        router.push('/cart');
        return;
      }

      setLoading(false);
    }
  }, [authLoading, isAuthenticated, user, cartItems, orderPlaced, router]);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    // Clear error when user starts typing
    if (formErrors[field]) {
      setFormErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  const validateForm = () => {
    const errors = {};

    if (!formData.fullName.trim()) {
      errors.fullName = 'Full name is required';
    }

    if (!formData.email.trim()) {
      errors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      errors.email = 'Invalid email format';
    }

    if (!formData.phone.trim()) {
      errors.phone = 'Phone number is required';
    } else if (!/^(?:\+88|01)[0-9]{9}$/.test(formData.phone.replace(/\s/g, ''))) {
      errors.phone = 'Invalid phone number format (use 01XXXXXXXXX or +880XXXXXXXXXX)';
    }

    if (!formData.address.trim()) {
      errors.address = 'Delivery address is required';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const calculateSubtotal = () => {
    return cartItems.reduce((total, item) => total + (item.price * item.quantity), 0);
  };

  const calculateTax = () => {
    return cartItems.reduce((total, item) => {
      if (item.taxPercentage && item.taxPercentage > 0) {
        return total + ((item.price * item.quantity) * item.taxPercentage / 100);
      }
      return total;
    }, 0);
  };

  // Calculate shipping charges for both locations
  const getShippingCharges = () => {
    // Filter out items that have free delivery enabled
    // Only calculate shipping for items that don't have free delivery
    const itemsWithoutFreeDelivery = cartItems.filter(item => item.freeDelivery !== true);
    
    // If all items have free delivery, return 0
    if (itemsWithoutFreeDelivery.length === 0) {
      return { insideDhaka: 0, outsideDhaka: 0 };
    }
    
    let maxInsideDhaka = 0;
    let maxOutsideDhaka = 0;
    
    // Calculate shipping only for items without free delivery
    itemsWithoutFreeDelivery.forEach(item => {
      if (item.shippingCharges) {
        const insideCharge = item.shippingCharges.insideDhaka || 0;
        const outsideCharge = item.shippingCharges.outsideDhaka || 0;
        
        if (insideCharge > maxInsideDhaka) {
          maxInsideDhaka = insideCharge;
        }
        if (outsideCharge > maxOutsideDhaka) {
          maxOutsideDhaka = outsideCharge;
        }
      }
    });
    
    // If no product-specific shipping, use defaults
    if (maxInsideDhaka === 0) {
      maxInsideDhaka = 70;
    }
    if (maxOutsideDhaka === 0) {
      maxOutsideDhaka = 130;
    }
    
    return { insideDhaka: maxInsideDhaka, outsideDhaka: maxOutsideDhaka };
  };

  const calculateShipping = () => {
    const charges = getShippingCharges();
    return charges[shippingLocation] || 0;
  };
  
  const hasFreeDelivery = () => {
    // Check if ALL items have free delivery enabled
    // If all items have free delivery, return true
    // Otherwise, return false (even if some items have free delivery)
    if (cartItems.length === 0) return false;
    return cartItems.every(item => item.freeDelivery === true);
  };

  const calculatePromoDiscount = () => {
    if (!appliedPromoCode) return 0;
    
    const subtotal = calculateSubtotal();
    
    // Check minimum order amount
    if (appliedPromoCode.minimumOrderAmount && subtotal < appliedPromoCode.minimumOrderAmount) {
      return 0;
    }
    
    let discountAmount = 0;
    
    if (appliedPromoCode.type === 'percentage') {
      discountAmount = (subtotal * appliedPromoCode.value) / 100;
    } else if (appliedPromoCode.type === 'fixed_amount') {
      discountAmount = appliedPromoCode.value;
    }
    
    // Apply maximum discount limit
    if (appliedPromoCode.maximumDiscountAmount && discountAmount > appliedPromoCode.maximumDiscountAmount) {
      discountAmount = appliedPromoCode.maximumDiscountAmount;
    }
    
    // Ensure discount doesn't exceed order amount
    return Math.min(discountAmount, subtotal);
  };

  const calculateTotal = () => {
    const subtotal = calculateSubtotal();
    const tax = calculateTax();
    const shipping = calculateShipping();
    const promoDiscount = calculatePromoDiscount();
    
    return subtotal + tax + shipping - promoDiscount;
  };

  const handleApplyPromoCode = async () => {
    if (!promoCode.trim()) {
      setPromoCodeError('Please enter a promo code');
      return;
    }

    setPromoCodeLoading(true);
    setPromoCodeError('');

    try {
      const productIds = cartItems.map(item => item.productId);
      const categoryIds = [...new Set(cartItems.map(item => item.categoryId).filter(Boolean))];
      const brandIds = [...new Set(cartItems.map(item => item.brandId).filter(Boolean))];

      const response = await fetch('/api/promo-codes/validate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          code: promoCode.trim(),
          orderAmount: calculateSubtotal(),
          productIds,
          categoryIds,
          brandIds,
          userId: user?.id
        }),
      });

      const result = await response.json();

      if (result.success && result.valid) {
        setAppliedPromoCode(result.data.promoCode);
        setPromoCodeError('');
        setPromoCode('');
      } else {
        setPromoCodeError(result.message || 'Invalid promo code');
        setAppliedPromoCode(null);
      }
    } catch (error) {
      console.error('Error validating promo code:', error);
      setPromoCodeError('Network error. Please try again.');
      setAppliedPromoCode(null);
    } finally {
      setPromoCodeLoading(false);
    }
  };

  const handleSubmitCheckout = () => {
    if (!validateForm()) {
      const deliverySection = document.getElementById('delivery-details-section');
      if (deliverySection) {
        deliverySection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      return;
    }

    if (paymentMethod === 'eps') {
      handleEPSPayment();
    } else {
      handlePlaceOrder();
    }
  };

  const handleEPSPayment = async () => {
    if (!validateForm()) {
      return;
    }

    setEpsPaymentLoading(true);

    try {
      console.log('💳 Starting EPS payment flow (New Spec)...');

      // Step 1: Get authentication token
      const tokenResponse = await fetch('/api/eps/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });

      const tokenData = await tokenResponse.json();

      if (!tokenData.token) {
        throw new Error(tokenData.error || 'Failed to get payment token');
      }

      console.log('✅ Token received');

      // Step 2: Create order first with pending payment status
      const orderData = {
        items: cartItems.map(item => ({
          productId: item.productId,
          name: item.name,
          price: item.price,
          quantity: item.quantity,
          image: item.image,
          sku: item.sku || ''
        })),
        shipping: {
          fullName: formData.fullName,
          email: formData.email,
          phone: formData.phone,
          address: formData.address,
          location: shippingLocation
        },
        payment: {
          method: 'eps',
          status: 'processing',
          provider: 'eps'
        },
        pricing: {
          subtotal: calculateSubtotal(),
          tax: calculateTax(),
          shipping: calculateShipping(),
          discount: calculatePromoDiscount(),
          total: calculateTotal()
        },
        promoCode: appliedPromoCode?.code || null
      };

      // Create order
      const orderResponse = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderData)
      });

      const orderResult = await orderResponse.json();

      if (!orderResult.success) {
        throw new Error(orderResult.error || 'Failed to create order');
      }

      const orderId = orderResult.data.orderId;
      console.log('✅ Order created:', orderId);

      // Step 3: Initialize EPS payment with correct spec
      const initResponse = await fetch('/api/eps/init', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: tokenData.token,
          merchantTransactionId: orderId,
          customerOrderId: orderId, // This is the "OrderId" field
          totalAmount: calculateTotal(),
          customerName: formData.fullName,
          customerEmail: formData.email,
          customerPhone: formData.phone,
          customerAddress: formData.address,
          customerCity: shippingLocation === 'insideDhaka' ? 'Dhaka' : 'Outside Dhaka',
          customerState: shippingLocation === 'insideDhaka' ? 'Dhaka' : 'Bangladesh',
          customerPostcode: '1000',
          customerCountry: 'BD',
          productName: `Order ${orderId}`,
          productProfile: 'general',
          productCategory: 'General'
        })
      });

      const initData = await initResponse.json();

      if (!initData.success || !initData.redirectUrl) {
        throw new Error(initData.error || 'Failed to initialize payment');
      }

      console.log('✅ Payment initialized, redirecting...');

      // Step 4: Redirect to EPS payment page
      window.location.href = initData.redirectUrl;

    } catch (error) {
      console.error('❌ EPS Payment Error:', error);
      setEpsPaymentLoading(false);

      Swal.fire({
        title: 'Payment Error',
        text: error.message || 'Failed to process EPS payment',
        icon: 'error',
        confirmButtonText: 'OK',
        confirmButtonColor: '#881337'
      });
    }
  };
  const handlePlaceOrder = async () => {

    if (!validateForm()) {
      return;
    }

    setSubmitting(true);

    try {
      const orderData = {
        items: cartItems.map(item => ({
          productId: item.productId,
          name: item.name,
          price: item.price,
          quantity: item.quantity,
          image: item.image,
          sku: item.sku || ''
        })),
        shipping: {
          fullName: formData.fullName,
          email: formData.email,
          phone: formData.phone,
          address: formData.address,
          location: shippingLocation
        },
        payment: {
          method: 'cod',
          status: 'pending',
          provider: null,
          phoneNumber: null,
          transactionId: null
        },
        pricing: {
          subtotal: calculateSubtotal(),
          tax: calculateTax(),
          shipping: calculateShipping(),
          discount: calculatePromoDiscount(),
          total: calculateTotal()
        },
        promoCode: appliedPromoCode?.code || null
      };

      // Create order via API
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderData)
      });

      const result = await response.json();

      if (result.success) {
        setOrderPlaced(true);
        clearCart();
        router.push(`/checkout/success?orderId=${encodeURIComponent(result.data.orderId)}&method=cod`);
      } else {
        // Check if it's a stock error
        const errorMessage = result.error || 'Failed to create order';
        if (errorMessage.includes('Insufficient stock')) {
          // Extract product name and stock info from error message
          const stockMatch = errorMessage.match(/Insufficient stock for (.+?)\. Available: (\d+), Requested: (\d+)/);
          if (stockMatch) {
            const [, productName, available, requested] = stockMatch;
            Swal.fire({
              title: 'Stock Unavailable',
              html: `
                <div class="text-center">
                  <p class="mb-3 text-gray-700">
                    <strong>${productName}</strong> is currently out of stock or has insufficient quantity.
                  </p>
                  <p class="text-sm text-gray-600 mb-2">
                    Available: <strong>${available}</strong> | Requested: <strong>${requested}</strong>
                  </p>
                  <p class="text-sm text-gray-600">
                    Please update your cart and try again.
                  </p>
                </div>
              `,
              icon: 'warning',
              showCancelButton: true,
              confirmButtonText: 'Go to Cart',
              cancelButtonText: 'Stay Here',
              confirmButtonColor: '#881337',
              cancelButtonColor: '#6b7280'
            }).then((result) => {
              if (result.isConfirmed) {
                router.push('/cart');
              }
            });
            return;
          }
        }
        throw new Error(errorMessage);
      }

    } catch (error) {
      console.error('Error placing order:', error);
      const errorMessage = error.message || 'Failed to place order. Please try again.';
      
      // Check if it's a stock error in catch block too
      if (errorMessage.includes('Insufficient stock')) {
        const stockMatch = errorMessage.match(/Insufficient stock for (.+?)\. Available: (\d+), Requested: (\d+)/);
        if (stockMatch) {
          const [, productName, available, requested] = stockMatch;
          Swal.fire({
            title: 'Stock Unavailable',
            html: `
              <div class="text-center">
                <p class="mb-3 text-gray-700">
                  <strong>${productName}</strong> is currently out of stock or has insufficient quantity.
                </p>
                <p class="text-sm text-gray-600 mb-2">
                  Available: <strong>${available}</strong> | Requested: <strong>${requested}</strong>
                </p>
                <p class="text-sm text-gray-600">
                  Please update your cart and try again.
                </p>
              </div>
            `,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Go to Cart',
            cancelButtonText: 'Stay Here',
            confirmButtonColor: '#881337',
            cancelButtonColor: '#6b7280'
          }).then((result) => {
            if (result.isConfirmed) {
              router.push('/cart');
            }
          });
          return;
        }
      }
      
      Swal.fire({
        title: 'Error',
        text: errorMessage,
        icon: 'error',
        confirmButtonText: 'OK',
        confirmButtonColor: '#881337'
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || authLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center">
        <div className="text-center">
          <div className="h-14 w-14 border-4 border-[#9D174D] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="mt-4 text-gray-600 font-medium">Loading checkout...</p>
        </div>
      </div>
    );
  }

  if (cartItems.length === 0 && !orderPlaced) {
    return null; // Will redirect
  }

  return (
    <div className="min-h-screen bg-[#FFFDFD] py-6 sm:py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-6">
          <Link href="/cart" className="inline-flex items-center text-sm font-medium text-[#881337] hover:text-[#6E0F2C] mb-3 transition-colors">
            <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back to Cart
          </Link>
          <div className="border-b border-[#F1E8EC] pb-3">
            <h1 className="text-2xl sm:text-3xl font-bold text-[#1F2937]">Checkout</h1>
            <p className="text-sm text-[#6B7280] mt-1">Enter your delivery details and choose your payment method to complete your order</p>
          </div>
        </div>

        {/* Unified Single-Page Two-Column Checkout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Left Column: Delivery Details + Payment Method */}
          <div className="lg:col-span-2 space-y-6">
            {/* Section 1: Delivery Details */}
            <div id="delivery-details-section" className="bg-white rounded-xl shadow-sm border border-[#F1E8EC] p-5 sm:p-6">
              <h2 className="text-lg font-bold text-[#1F2937] mb-5 pb-3 border-b border-[#F3E8EE] flex items-center">
                <span className="w-2 h-2 bg-[#881337] rounded-full mr-2.5"></span>
                Delivery Details
              </h2>

              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Name */}
                  <div>
                    <label className="block text-sm font-semibold text-[#1F2937] mb-1.5">
                      Name (নাম) <span className="text-[#D94E67]">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.fullName}
                      onChange={(e) => handleInputChange('fullName', e.target.value)}
                      className={`w-full px-3.5 py-2.5 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#881337]/15 focus:border-[#881337] transition-all bg-white text-[#1F2937] ${
                        formErrors.fullName ? 'border-rose-400 bg-rose-50/40' : 'border-gray-300 hover:border-[#881337]/50'
                      }`}
                      placeholder="Enter your full name"
                    />
                    {formErrors.fullName && (
                      <p className="mt-1 text-xs text-rose-600 font-medium">{formErrors.fullName}</p>
                    )}
                  </div>

                  {/* Phone Number */}
                  <div>
                    <label className="block text-sm font-semibold text-[#1F2937] mb-1.5">
                      Phone Number (মোবাইল নাম্বার) <span className="text-[#D94E67]">*</span>
                    </label>
                    <input
                      type="tel"
                      value={formData.phone}
                      onChange={(e) => handleInputChange('phone', e.target.value)}
                      className={`w-full px-3.5 py-2.5 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#881337]/15 focus:border-[#881337] transition-all bg-white text-[#1F2937] ${
                        formErrors.phone ? 'border-rose-400 bg-rose-50/40' : 'border-gray-300 hover:border-[#881337]/50'
                      }`}
                      placeholder="01XXXXXXXXX or +880XXXXXXXXXX"
                    />
                    {formErrors.phone && (
                      <p className="mt-1 text-xs text-rose-600 font-medium">{formErrors.phone}</p>
                    )}
                  </div>
                </div>

                {/* Email */}
                <div>
                  <label className="block text-sm font-semibold text-[#1F2937] mb-1.5">
                    Email (ইমেইল) <span className="text-[#D94E67]">*</span>
                  </label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => handleInputChange('email', e.target.value)}
                    className={`w-full px-3.5 py-2.5 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#881337]/15 focus:border-[#881337] transition-all bg-white text-[#1F2937] ${
                      formErrors.email ? 'border-rose-400 bg-rose-50/40' : 'border-gray-300 hover:border-[#881337]/50'
                    }`}
                    placeholder="Enter your email address"
                  />
                  {formErrors.email && (
                    <p className="mt-1 text-xs text-rose-600 font-medium">{formErrors.email}</p>
                  )}
                </div>

                {/* Delivery Address */}
                <div>
                  <label className="block text-sm font-semibold text-[#1F2937] mb-1.5">
                    Delivery Address (ঠিকানা) <span className="text-[#D94E67]">*</span>
                  </label>
                  <textarea
                    value={formData.address}
                    onChange={(e) => handleInputChange('address', e.target.value)}
                    rows="3"
                    className={`w-full px-3.5 py-2.5 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#881337]/15 focus:border-[#881337] transition-all resize-none bg-white text-[#1F2937] ${
                      formErrors.address ? 'border-rose-400 bg-rose-50/40' : 'border-gray-300 hover:border-[#881337]/50'
                    }`}
                    placeholder="House, Road, Area, City"
                  />
                  {formErrors.address && (
                    <p className="mt-1 text-xs text-rose-600 font-medium">{formErrors.address}</p>
                  )}
                </div>

                {/* Delivery Charge */}
                <div className="pt-1">
                  <label className="block text-sm font-semibold text-[#1F2937] mb-2.5">
                    Delivery Charge (ডেলিভারী চার্জ)
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className={`flex items-center space-x-3 p-3.5 border rounded-xl cursor-pointer transition-all ${
                      shippingLocation === 'insideDhaka'
                        ? 'border-[#881337] bg-[#FDF2F8] ring-1 ring-[#881337]/20'
                        : 'border-[#F1E8EC] hover:border-[#D94E67]/60 hover:bg-[#FDF2F8]/40'
                    }`}>
                      <input
                        type="radio"
                        name="deliveryLocation"
                        value="insideDhaka"
                        checked={shippingLocation === 'insideDhaka'}
                        onChange={() => setShippingLocation('insideDhaka')}
                        className="w-4 h-4 accent-[#881337] cursor-pointer"
                      />
                      <span className="text-sm text-[#1F2937] font-medium">
                        ঢাকা সিটির ভিতরে - {getShippingCharges().insideDhaka} টাকা
                      </span>
                    </label>
                    <label className={`flex items-center space-x-3 p-3.5 border rounded-xl cursor-pointer transition-all ${
                      shippingLocation === 'outsideDhaka'
                        ? 'border-[#881337] bg-[#FDF2F8] ring-1 ring-[#881337]/20'
                        : 'border-[#F1E8EC] hover:border-[#D94E67]/60 hover:bg-[#FDF2F8]/40'
                    }`}>
                      <input
                        type="radio"
                        name="deliveryLocation"
                        value="outsideDhaka"
                        checked={shippingLocation === 'outsideDhaka'}
                        onChange={() => setShippingLocation('outsideDhaka')}
                        className="w-4 h-4 accent-[#881337] cursor-pointer"
                      />
                      <span className="text-sm text-[#1F2937] font-medium">
                        ঢাকা সিটির বাইরে - {getShippingCharges().outsideDhaka} টাকা
                      </span>
                    </label>
                  </div>
                </div>
              </div>
            </div>

            {/* Section 2: Payment Method */}
            <div className="bg-white rounded-xl shadow-sm border border-[#F1E8EC] p-5 sm:p-6">
              <h2 className="text-lg font-bold text-[#1F2937] mb-5 pb-3 border-b border-[#F3E8EE] flex items-center">
                <span className="w-2 h-2 bg-[#881337] rounded-full mr-2.5"></span>
                Payment Method
              </h2>

              <div className="space-y-3">
                {/* Cash on Delivery */}
                <button
                  type="button"
                  onClick={() => setPaymentMethod('cod')}
                  className={`w-full p-4 border rounded-xl text-left transition-all ${
                    paymentMethod === 'cod'
                      ? 'border-[#881337] bg-[#FDF2F8] ring-1 ring-[#881337]/20'
                      : 'border-[#F1E8EC] hover:border-[#D94E67]/60 hover:bg-[#FFFDFD]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center space-x-3">
                      <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                        paymentMethod === 'cod' ? 'border-[#881337]' : 'border-gray-300'
                      }`}>
                        {paymentMethod === 'cod' && (
                          <div className="w-2.5 h-2.5 bg-[#881337] rounded-full"></div>
                        )}
                      </div>
                      <div>
                        <h3 className="font-semibold text-[#1F2937] text-sm sm:text-base">Cash on Delivery</h3>
                        <p className="text-xs sm:text-sm text-[#6B7280] mt-0.5">Pay with cash when you receive your order</p>
                      </div>
                    </div>
                    <div className="w-10 h-10 rounded-lg bg-white border border-[#F1E8EC] flex items-center justify-center flex-shrink-0 text-[#881337]">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                      </svg>
                    </div>
                  </div>
                </button>

                {/* EPS Payment Gateway */}
                <button
                  type="button"
                  onClick={() => setPaymentMethod('eps')}
                  className={`w-full p-4 border rounded-xl text-left transition-all ${
                    paymentMethod === 'eps'
                      ? 'border-[#881337] bg-[#FDF2F8] ring-1 ring-[#881337]/20'
                      : 'border-[#F1E8EC] hover:border-[#D94E67]/60 hover:bg-[#FFFDFD]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center space-x-3">
                      <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                        paymentMethod === 'eps' ? 'border-[#881337]' : 'border-gray-300'
                      }`}>
                        {paymentMethod === 'eps' && (
                          <div className="w-2.5 h-2.5 bg-[#881337] rounded-full"></div>
                        )}
                      </div>
                      <div>
                        <h3 className="font-semibold text-[#1F2937] text-sm sm:text-base">EPS Payment Gateway</h3>
                        <p className="text-xs sm:text-sm text-[#6B7280] mt-0.5">Pay securely with Card, Mobile Banking (bKash, Nagad, Rocket) & Bank</p>
                      </div>
                    </div>
                    <div className="w-10 h-10 rounded-lg bg-white border border-[#F1E8EC] flex items-center justify-center flex-shrink-0 text-[#881337]">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                      </svg>
                    </div>
                  </div>
                </button>

                {/* EPS Payment Info */}
                {paymentMethod === 'eps' && (
                  <div className="mt-2 p-3.5 bg-[#F9F5F6] border border-[#F1E8EC] rounded-xl">
                    <div className="flex items-start space-x-2.5">
                      <svg className="w-4 h-4 text-[#881337] flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <div>
                        <h4 className="font-semibold text-[#1F2937] text-xs sm:text-sm">Secure EPS Payment Redirect</h4>
                        <p className="text-xs text-[#6B7280] mt-0.5">
                          You will be redirected to EPS Payment Gateway to complete your payment securely using Card, bKash, Nagad, Rocket, or Bank Transfer, then returned to Looklify.
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Security Notice */}
              <div className="mt-4 p-3 bg-[#F9F5F6] border border-[#F1E8EC] rounded-xl flex items-center space-x-2.5">
                <svg className="w-4 h-4 text-[#881337] flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
                <p className="text-xs text-[#6B7280]">
                  Your order and payment details are encrypted and secure. We never store your card or banking credentials.
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Sticky Order Summary + Place Order CTA */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-xl shadow-sm border border-[#F1E8EC] p-5 sticky top-24">
              <h2 className="text-lg font-bold text-[#1F2937] mb-4 pb-3 border-b border-[#F3E8EE]">
                Order Summary
              </h2>

              {/* Cart Items */}
              <div className="space-y-3 mb-4 max-h-56 overflow-y-auto pr-1">
                {cartItems.map((item) => (
                  <div key={item.productId} className="flex items-center space-x-3 pb-3 border-b border-[#F1E8EC] last:border-b-0 last:pb-0">
                    <div className="flex-shrink-0 w-12 h-12 bg-[#F9F5F6] rounded-lg overflow-hidden border border-[#F1E8EC]">
                      {item.image ? (
                        <Image
                          src={item.image}
                          alt={item.name}
                          width={48}
                          height={48}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[#9D174D]/50">
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                          </svg>
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-[#1F2937] text-xs sm:text-sm line-clamp-1">{item.name}</p>
                      <p className="text-xs text-[#6B7280]">Qty: {item.quantity}</p>
                    </div>
                    <p className="text-xs sm:text-sm font-bold text-[#1F2937] flex-shrink-0">
                      ৳{(item.price * item.quantity).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>

              {/* Promo Code */}
              <div className="mb-4 pt-3 border-t border-[#F3E8EE]">
                {!appliedPromoCode ? (
                  <div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={promoCode}
                        onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                        placeholder="Promo code"
                        className={`flex-1 px-3 py-2 text-xs border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#881337]/15 focus:border-[#881337] transition-all ${
                          promoCodeError ? 'border-rose-400 bg-rose-50/40' : 'border-gray-300 bg-white'
                        }`}
                        onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleApplyPromoCode())}
                      />
                      <button
                        type="button"
                        onClick={handleApplyPromoCode}
                        disabled={promoCodeLoading || !promoCode.trim()}
                        className="px-4 py-2 bg-[#881337] text-white rounded-lg hover:bg-[#6E0F2C] disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-xs font-semibold flex-shrink-0"
                      >
                        {promoCodeLoading ? (
                          <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin mx-auto" />
                        ) : (
                          'Apply'
                        )}
                      </button>
                    </div>
                    {promoCodeError && (
                      <p className="text-xs text-rose-600 mt-1.5">{promoCodeError}</p>
                    )}
                  </div>
                ) : (
                  <div className="bg-[#FDF2F8] border border-[#FBCFE8] rounded-lg p-2.5 flex items-center justify-between">
                    <div>
                      <span className="text-xs font-semibold text-[#881337]">✓ {appliedPromoCode.code}</span>
                      <p className="text-[11px] text-[#6B7280] mt-0.5">{appliedPromoCode.discountDisplay || 'Promo applied'}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedPromoCode(null);
                        setPromoCode('');
                      }}
                      className="text-[#881337] hover:bg-white px-2 py-1 rounded text-xs font-bold transition-colors"
                      title="Remove promo code"
                    >
                      ✕
                    </button>
                  </div>
                )}
              </div>

              {/* Price Breakdown */}
              <div className="space-y-2.5 mb-5 pt-3 border-t border-[#F3E8EE] text-sm">
                <div className="flex justify-between text-[#6B7280]">
                  <span>Subtotal</span>
                  <span className="font-semibold text-[#1F2937]">৳{calculateSubtotal().toLocaleString()}</span>
                </div>

                {calculateTax() > 0 && (
                  <div className="flex justify-between text-[#6B7280]">
                    <span>Tax</span>
                    <span className="font-semibold text-[#1F2937]">৳{calculateTax().toFixed(2)}</span>
                  </div>
                )}

                <div className="flex justify-between text-[#6B7280]">
                  <span>Shipping ({shippingLocation === 'insideDhaka' ? 'Inside Dhaka' : 'Outside Dhaka'})</span>
                  <span className="font-semibold text-[#1F2937]">
                    {calculateShipping() === 0 ? (
                      <span className="text-emerald-700">Free</span>
                    ) : (
                      `৳${calculateShipping().toLocaleString()}`
                    )}
                  </span>
                </div>

                {appliedPromoCode && calculatePromoDiscount() > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Promo Discount</span>
                    <span className="font-semibold">-৳{calculatePromoDiscount().toFixed(2)}</span>
                  </div>
                )}

                <div className="pt-3 border-t border-[#F3E8EE] flex justify-between items-baseline">
                  <span className="text-base font-bold text-[#1F2937]">Total</span>
                  <span className="text-xl font-bold text-[#881337]">৳{calculateTotal().toLocaleString()}</span>
                </div>
              </div>

              {/* Primary Place Order Button */}
              <button
                type="button"
                onClick={handleSubmitCheckout}
                disabled={submitting || epsPaymentLoading}
                className="w-full py-3.5 px-5 bg-[#881337] text-white rounded-xl hover:bg-[#6E0F2C] font-semibold text-sm sm:text-base transition-all shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {(submitting || epsPaymentLoading) ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Processing...</span>
                  </>
                ) : (
                  <span>{paymentMethod === 'eps' ? 'Pay with EPS' : 'Place Order'}</span>
                )}
              </button>

              {/* Trust Badges */}
              <div className="mt-4 pt-4 border-t border-[#F3E8EE]">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2 bg-[#F9F5F6] rounded-lg flex flex-col items-center">
                    <svg className="w-4 h-4 text-[#881337] mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0" />
                    </svg>
                    <p className="text-[10px] text-[#6B7280] font-medium">Fast Delivery</p>
                  </div>
                  <div className="p-2 bg-[#F9F5F6] rounded-lg flex flex-col items-center">
                    <svg className="w-4 h-4 text-[#881337] mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                    <p className="text-[10px] text-[#6B7280] font-medium">Easy Returns</p>
                  </div>
                  <div className="p-2 bg-[#F9F5F6] rounded-lg flex flex-col items-center">
                    <svg className="w-4 h-4 text-[#881337] mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                    </svg>
                    <p className="text-[10px] text-[#6B7280] font-medium">100% Authentic</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

