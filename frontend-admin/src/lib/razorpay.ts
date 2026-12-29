const CHECKOUT_SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js';

interface CheckoutResult {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface CheckoutOptions {
  key: string;
  order_id: string;
  amount: number;
  currency: 'INR';
  name: string;
  description: string;
  handler: (result: CheckoutResult) => void;
  modal: { ondismiss: () => void };
}

declare global {
  interface Window {
    Razorpay?: new (options: CheckoutOptions) => { open: () => void };
  }
}

function loadCheckout(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = CHECKOUT_SCRIPT;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      reject(new Error('Could not open the payment page. Check your connection.'));
    };
    document.head.appendChild(script);
  });
}

/** Opens Razorpay's payment window. Returns null when it is closed without paying. */
export async function payWithRazorpay(order: {
  orderId: string;
  keyId: string;
  /** Rupees. */
  amount: number;
  planName: string;
}): Promise<{ orderId: string; paymentId: string; signature: string } | null> {
  await loadCheckout();
  const { Razorpay } = window;
  if (!Razorpay) throw new Error('Could not open the payment page. Please try again.');
  return new Promise(resolve => {
    new Razorpay({
      key: order.keyId,
      order_id: order.orderId,
      amount: order.amount * 100,
      currency: 'INR',
      name: 'Apna PG',
      description: `${order.planName} plan, 1 month`,
      handler: result =>
        resolve({
          orderId: result.razorpay_order_id,
          paymentId: result.razorpay_payment_id,
          signature: result.razorpay_signature,
        }),
      modal: { ondismiss: () => resolve(null) },
    }).open();
  });
}
