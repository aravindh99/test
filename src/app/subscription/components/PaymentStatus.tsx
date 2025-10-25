"use client";

interface PaymentStatusProps {
  success: boolean | null;
  priceId: string | null;
  sessionId: string | null;
  verifying: boolean;
  verificationMessage: string | null;
  onClose: () => void;
}

export default function PaymentStatus({
  success,
  priceId,
  sessionId,
  verifying,
  verificationMessage,
  onClose
}: PaymentStatusProps) {
  if (success === null && !verifying) return null;

  return (
    <div className={`w-full max-w-6xl mb-6 p-4 rounded-lg ${
      verifying
        ? "bg-blue-900/20 border border-blue-500/50 text-blue-400"
        : success 
        ? "bg-green-900/20 border border-green-500/50 text-green-400" 
        : "bg-red-900/20 border border-red-500/50 text-red-400"
    }`}>
      <div className="flex items-center justify-between">
        <div className="flex items-start space-x-3 flex-1">
          {verifying ? (
            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-400 mt-0.5"></div>
          ) : success ? (
            <div className="text-2xl">✓</div>
          ) : (
            <div className="text-2xl">✗</div>
          )}
          <div className="flex-1">
            {verifying ? (
              <>
                <h3 className="font-semibold text-lg">Verifying Payment...</h3>
                <p className="text-sm mt-1">{verificationMessage || "Checking subscription status with backend..."}</p>
              </>
            ) : success ? (
              <>
                <h3 className="font-semibold text-lg">Payment Successful!</h3>
                <p className="text-sm mt-1">{verificationMessage || "Your subscription has been activated."}</p>
              </>
            ) : (
              <>
                <h3 className="font-semibold text-lg">Payment Failed</h3>
                <p className="text-sm mt-1">{verificationMessage || "Your subscription was not completed. Please try again."}</p>
              </>
            )}
          </div>
        </div>
        {!verifying && (
          <button
            onClick={onClose}
            className="text-white hover:opacity-75 transition-opacity ml-4"
          >
            ✕
          </button>
        )}
      </div>
    </div>
  );
}
