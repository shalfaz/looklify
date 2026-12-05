'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Swal from 'sweetalert2';

function CheckoutSuccessContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [verifying, setVerifying] = useState(true);
  const [orderId, setOrderId] = useState(null);
  const [paymentID, setPaymentID] = useState(null);
  const [verified, setVerified] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState(null);
  const [feedbackRating, setFeedbackRating] = useState(0);
  const [feedbackSubmitted, setFeedbackSubmitted] = useState(false);

  useEffect(() => {
    const orderIdParam = searchParams.get('orderId');
    const paymentIDParam = searchParams.get('paymentID');
    const methodParam = searchParams.get('method');

    if (orderIdParam && paymentIDParam) {
      setOrderId(orderIdParam);
      setPaymentID(paymentIDParam);
      verifyPayment(orderIdParam, paymentIDParam);
    } else if (orderIdParam) {
      setOrderId(orderIdParam);
      setPaymentMethod(methodParam || 'cod');
      setVerified(true);
      setVerifying(false);
    } else {
      setVerifying(false);
    }
  }, [searchParams]);

  const verifyPayment = async (orderId, paymentID) => {
    try {
      const response = await fetch('/api/payments/bkash/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paymentID,
          orderId
        })
      });

      const result = await response.json();

      if (result.success && result.verified) {
        setVerified(true);
        Swal.fire({
          title: 'Payment Successful!',
          html: `
            <div class="text-center">
              <p class="mb-3">Your payment has been successfully processed.</p>
              <p class="text-lg font-bold text-[#881337] mt-4">Order ID: ${orderId}</p>
              <p class="text-sm text-gray-600 mt-2">Payment ID: ${paymentID}</p>
            </div>
          `,
          icon: 'success',
          confirmButtonText: 'View Orders',
          confirmButtonColor: '#881337',
          allowOutsideClick: false
        }).then((result) => {
          if (result.isConfirmed) {
            router.push('/my-orders');
          } else {
            router.push('/');
          }
        });
      } else {
        setVerified(false);
        Swal.fire({
          title: 'Payment Verification Failed',
          text: result.data?.statusMessage || 'Please contact support if payment was deducted.',
          icon: 'warning',
          confirmButtonText: 'OK',
          confirmButtonColor: '#881337'
        });
      }
    } catch (error) {
      console.error('Payment verification error:', error);
      setVerified(false);
      Swal.fire({
        title: 'Verification Error',
        text: 'Unable to verify payment. Please contact support with your order ID.',
        icon: 'error',
        confirmButtonText: 'OK',
        confirmButtonColor: '#881337'
      });
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFFDFD] flex items-center justify-center py-10 px-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-sm border border-[#F1E8EC] p-8 text-center">
        {verifying ? (
          <>
            <div className="h-14 w-14 border-4 border-[#881337] border-t-transparent rounded-full animate-spin mx-auto mb-6" />
            <h2 className="text-2xl font-bold text-[#1F2937] mb-2">Verifying Payment...</h2>
            <p className="text-[#6B7280] text-sm">Please wait while we verify your payment</p>
          </>
        ) : verified ? (
          <>
            <div className="mb-5">
              <div className="w-16 h-16 bg-emerald-50 border border-emerald-200 rounded-full flex items-center justify-center mx-auto">
                <svg className="w-8 h-8 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.25} d="M5 13l4 4L19 7" />
                </svg>
              </div>
            </div>
            <h2 className="text-2xl font-bold text-[#1F2937] mb-1.5">
              {paymentMethod === 'cod' ? 'Order Placed Successfully!' : 'Payment Successful!'}
            </h2>
            <p className="text-[#6B7280] text-sm mb-5">
              Thank you for shopping with Looklify. Your order has been confirmed.
            </p>
            {orderId && (
              <div className="bg-[#FDF2F8] border border-[#FBCFE8] rounded-xl p-4 mb-5">
                <p className="text-xs text-[#6B7280] mb-1">Order ID</p>
                <p className="text-lg font-bold text-[#881337]">{orderId}</p>
              </div>
            )}

            <div className="space-y-2.5">
              <Link
                href="/my-orders"
                className="inline-block w-full px-6 py-3 bg-[#881337] text-white rounded-xl hover:bg-[#6E0F2C] font-semibold text-sm transition-colors"
              >
                View My Orders
              </Link>
              <Link
                href="/shop"
                className="inline-block w-full px-6 py-2.5 border border-[#9D174D] text-[#881337] rounded-xl hover:bg-[#FDF2F8] font-semibold text-sm transition-colors"
              >
                Continue Shopping
              </Link>
            </div>

            {/* Optional Non-Intrusive Post-Order Review Prompt */}
            <div className="mt-6 pt-5 border-t border-[#F3E8EE] text-left">
              {feedbackSubmitted ? (
                <div className="text-center py-1">
                  <p className="text-xs font-semibold text-[#881337]">Thank you for your feedback!</p>
                  <Link href="/reviews" className="text-xs text-[#6B7280] hover:text-[#881337] underline mt-1 inline-block">
                    Browse customer reviews
                  </Link>
                </div>
              ) : (
                <div className="text-center">
                  <p className="text-xs font-semibold text-[#1F2937]">How was your checkout experience? <span className="font-normal text-[#6B7280]">(Optional)</span></p>
                  <div className="flex items-center justify-center gap-1.5 mt-2.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => {
                          setFeedbackRating(star);
                          setFeedbackSubmitted(true);
                        }}
                        aria-label={`Rate ${star} out of 5`}
                        className="p-1 text-[#C59B6D] hover:scale-110 transition-transform"
                      >
                        <svg
                          className="w-6 h-6"
                          fill={feedbackRating >= star ? 'currentColor' : 'none'}
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={1.75}
                            d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z"
                          />
                        </svg>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="mb-5">
              <div className="w-16 h-16 bg-rose-50 border border-rose-200 rounded-full flex items-center justify-center mx-auto">
                <svg className="w-8 h-8 text-rose-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </div>
            </div>
            <h2 className="text-2xl font-bold text-[#1F2937] mb-2">Payment Verification Failed</h2>
            <p className="text-[#6B7280] text-sm mb-6">Please contact support with your order details</p>
            <Link
              href="/my-orders"
              className="inline-block w-full px-6 py-3 bg-[#881337] text-white rounded-xl hover:bg-[#6E0F2C] font-semibold text-sm transition-colors mb-3"
            >
              View My Orders
            </Link>
            <Link
              href="/"
              className="inline-block w-full px-6 py-2.5 border border-gray-300 text-[#1F2937] rounded-xl hover:bg-[#F9F5F6] font-semibold text-sm transition-colors"
            >
              Back to Home
            </Link>
          </>
        )}
      </div>
    </div>
  );
}

export default function CheckoutSuccessPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center py-8 px-4">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-lg p-8 text-center">
          <div className="h-16 w-16 border-4 border-[#9D174D] border-t-transparent rounded-full animate-spin mx-auto mb-6" />
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Loading...</h2>
        </div>
      </div>
    }>
      <CheckoutSuccessContent />
    </Suspense>
  );
}

