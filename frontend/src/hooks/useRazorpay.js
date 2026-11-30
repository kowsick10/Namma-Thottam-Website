import { useCallback } from 'react';
import { paymentApi } from '../api/services';

const SCRIPT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';
let scriptPromise = null;

function loadScript() {
  if (window.Razorpay) return Promise.resolve(true);
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = SCRIPT_SRC;
      script.onload = () => resolve(true);
      script.onerror = () => {
        scriptPromise = null;
        resolve(false);
      };
      document.body.appendChild(script);
    });
  }
  return scriptPromise;
}

/**
 * Opens Razorpay Checkout for an existing Namma Thottam order.
 * Resolves with { status: 'success', order } | { status: 'failed', reason } | { status: 'dismissed' }.
 * The payment is only treated as successful after the backend verifies the signature.
 */
export function useRazorpay() {
  return useCallback(async (orderNumber) => {
    const loaded = await loadScript();
    if (!loaded) throw new Error('Could not load Razorpay. Check your internet connection and try again.');

    const rp = await paymentApi.createRazorpayOrder(orderNumber);

    return new Promise((resolve) => {
      let settled = false;
      const finish = (result) => {
        if (!settled) {
          settled = true;
          resolve(result);
        }
      };

      const checkout = new window.Razorpay({
        key: rp.keyId, // public key id only - the secret stays on the server
        order_id: rp.razorpayOrderId,
        amount: rp.amountInPaise,
        currency: rp.currency,
        name: 'Namma Thottam',
        description: `Order ${rp.orderNumber}`,
        image: `${window.location.origin}/logo.png`,
        prefill: { name: rp.customerName, email: rp.customerEmail, contact: rp.customerPhone },
        notes: { order_number: rp.orderNumber },
        theme: { color: '#2e7d32' },
        handler: async (response) => {
          try {
            const order = await paymentApi.verify({
              orderNumber: rp.orderNumber,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            finish({ status: 'success', order });
          } catch (e) {
            finish({ status: 'failed', reason: e.response?.data?.message || 'Payment verification failed' });
          }
        },
        modal: {
          ondismiss: async () => {
            await paymentApi
              .failure({ orderNumber: rp.orderNumber, razorpayOrderId: rp.razorpayOrderId, reason: 'Payment cancelled by customer' })
              .catch(() => {});
            finish({ status: 'dismissed' });
          },
        },
      });

      checkout.on('payment.failed', async (resp) => {
        const reason = resp?.error?.description || 'Payment failed';
        await paymentApi
          .failure({ orderNumber: rp.orderNumber, razorpayOrderId: rp.razorpayOrderId, reason })
          .catch(() => {});
        checkout.close();
        finish({ status: 'failed', reason });
      });

      checkout.open();
    });
  }, []);
}
