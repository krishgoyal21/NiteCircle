declare global {
  interface Window {
    Razorpay?: any;
  }
}

let razorpayScriptPromise: Promise<boolean> | null = null;

export function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (razorpayScriptPromise) return razorpayScriptPromise;

  razorpayScriptPromise = new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
  return razorpayScriptPromise;
}

export async function openRazorpayCheckout(options: {
  keyId: string;
  orderId: string;
  amountInr: number;
  userName?: string;
  userEmail?: string;
  userPhone?: string;
}): Promise<{
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}> {
  const loaded = await loadRazorpayScript();
  if (!loaded || !window.Razorpay) {
    throw new Error("Unable to load Razorpay Checkout SDK. Check your network connection.");
  }

  return new Promise((resolve, reject) => {
    const rzp = new window.Razorpay({
      key: options.keyId,
      amount: Math.round(options.amountInr * 100),
      currency: "INR",
      name: "NIGHT GO · Delhi NCR",
      description: "One-Time Participation Pass (₹99 incl. taxes)",
      order_id: options.orderId,
      prefill: {
        name: options.userName || "",
        email: options.userEmail || "",
        contact: options.userPhone || "",
      },
      theme: {
        color: "#A855F7",
      },
      handler: (response: any) => {
        resolve({
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_order_id: response.razorpay_order_id || options.orderId,
          razorpay_signature: response.razorpay_signature,
        });
      },
      modal: {
        ondismiss: () => reject(new Error("Payment window closed before completion.")),
      },
    });
    rzp.on("payment.failed", (resp: any) => {
      reject(new Error(resp?.error?.description || "Razorpay payment failed."));
    });
    rzp.open();
  });
}
