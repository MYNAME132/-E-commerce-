export type PaymentStatus = 'payment_pending' | 'payment_completed' | 'payment_failed';

export interface PaymentTransaction {
  id: string;
  orderId: string;
  userId: string;
  amount: number;
  status: PaymentStatus;
  processorReference: string | null;
  failureReason: string | null;
  createdAt: string;
  updatedAt: string;
}
