import { Router, Request, Response } from 'express';
import { authenticate, createCashIn, getTransactionStatus, getMerchantInfo, WebhookPayload } from '../services/directpay';
import { sqlite } from '../db';
import { verifyToken } from '../middleware/auth';

const router = Router();

const MIN_PAYMENT_AMOUNT = parseInt(process.env.DIRECTPAY_MIN_AMOUNT || '100');

// Initialize payment with DirectPay
router.post('/initialize', verifyToken, async (req: Request, res: Response) => {
  try {
    const { orderId, amount, description, returnUrl, cancelUrl, customerInfo } = req.body;
    const userId = (req as any).userId;

    // Validation
    if (!orderId || !amount || amount < MIN_PAYMENT_AMOUNT) {
      return res.status(400).json({
        error: `Invalid payment amount. Minimum is ₱${MIN_PAYMENT_AMOUNT}`,
        minAmount: MIN_PAYMENT_AMOUNT,
      });
    }

    // Get order details
    const order: any = sqlite.prepare(
      'SELECT * FROM orders WHERE id = ? OR order_number = ?'
    ).get(orderId, orderId);

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    if (order.user_id !== userId) {
      return res.status(403).json({ error: 'Unauthorized to pay for this order' });
    }

    // Authenticate with DirectPay
    const session = await authenticate();

    // Create cash-in transaction
    const payment = await createCashIn(session, {
      amount: amount,
      merchantReference: orderId,
      webhookUrl: `${process.env.WEBHOOK_BASE_URL || 'https://api.silvera.shop'}/api/payment/webhook`,
      redirectUrl: returnUrl,
      customerName: customerInfo?.name || order.shipping_address?.name,
      customerEmail: customerInfo?.email,
      customerPhone: customerInfo?.phone || order.shipping_address?.phone,
    });

    // Update order with DirectPay transaction reference
    sqlite.prepare(`
      UPDATE orders
      SET payment_reference = ?, payment_status = 'pending', updated_at = CURRENT_TIMESTAMP
      WHERE id = ? OR order_number = ?
    `).run(payment.transactionId, orderId, orderId);

    res.json({
      success: true,
      paymentUrl: payment.paymentUrl,
      transactionId: payment.transactionId,
      merchantReference: payment.merchantReference,
      amount: payment.amount,
      status: payment.status,
    });
  } catch (error: any) {
    console.error('DirectPay initialization error:', error);
    res.status(500).json({
      error: 'Payment initialization failed',
      message: error.message,
    });
  }
});

// Webhook handler for DirectPay callbacks
router.post('/webhook', async (req: Request, res: Response) => {
  try {
    const payload = req.body as WebhookPayload;

    console.log('DirectPay webhook received:', {
      event: payload.event,
      transactionId: payload.transactionId,
      reference: payload.merchantReference,
      status: payload.status,
    });

    // Map DirectPay status to order status
    const statusMap: { [key: string]: { paymentStatus: string; orderStatus: string } } = {
      'completed': { paymentStatus: 'paid', orderStatus: 'processing' },
      'failed': { paymentStatus: 'failed', orderStatus: 'pending' },
      'expired': { paymentStatus: 'expired', orderStatus: 'cancelled' },
      'cancelled': { paymentStatus: 'cancelled', orderStatus: 'cancelled' },
      'pending': { paymentStatus: 'pending', orderStatus: 'pending' },
    };

    const mappedStatus = statusMap[payload.status] || statusMap['pending'];

    // Update order status
    const result = sqlite.prepare(`
      UPDATE orders
      SET payment_status = ?, status = ?, payment_reference = ?, updated_at = CURRENT_TIMESTAMP
      WHERE order_number = ? OR payment_reference = ?
    `).run(
      mappedStatus.paymentStatus,
      mappedStatus.orderStatus,
      payload.transactionId,
      payload.merchantReference,
      payload.transactionId
    );

    console.log(`Order ${payload.merchantReference} updated:`, {
      paymentStatus: mappedStatus.paymentStatus,
      orderStatus: mappedStatus.orderStatus,
      changes: result.changes,
    });

    // Return 200 OK to acknowledge receipt
    res.json({ received: true, processed: true });
  } catch (error: any) {
    console.error('Webhook processing error:', error);
    // Still return 200 to prevent retries
    res.json({ received: true, processed: false, error: error.message });
  }
});

// Check payment status (poll DirectPay API)
router.get('/status/:orderId', verifyToken, async (req: Request, res: Response) => {
  try {
    const { orderId } = req.params;
    const userId = (req as any).userId;

    // Get order from database
    const order: any = sqlite.prepare(
      'SELECT * FROM orders WHERE id = ? OR order_number = ?'
    ).get(orderId, orderId);

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    // Verify ownership (unless admin)
    const user: any = sqlite.prepare('SELECT role FROM users WHERE id = ?').get(userId);
    if (order.user_id !== userId && user?.role !== 'admin') {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    // If payment reference exists, check with DirectPay
    if (order.payment_reference) {
      try {
        const session = await authenticate();
        const directPayStatus = await getTransactionStatus(session, order.payment_reference);

        // Update local database if status changed
        if (directPayStatus.status !== order.payment_status) {
          const statusMap: { [key: string]: string } = {
            'completed': 'paid',
            'failed': 'failed',
            'expired': 'expired',
            'cancelled': 'cancelled',
            'pending': 'pending',
            'processing': 'pending',
          };

          const newOrderStatus = directPayStatus.status === 'completed' ? 'processing' :
                                 ['failed', 'expired', 'cancelled'].includes(directPayStatus.status) ? 'pending' : order.status;

          sqlite.prepare(`
            UPDATE orders
            SET payment_status = ?, status = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `).run(statusMap[directPayStatus.status] || 'pending', newOrderStatus, order.id);

          order.payment_status = statusMap[directPayStatus.status];
          order.status = newOrderStatus;
        }

        return res.json({
          orderId: order.id,
          orderNumber: order.order_number,
          paymentStatus: order.payment_status,
          orderStatus: order.status,
          paymentReference: order.payment_reference,
          amount: order.total,
          currency: order.currency,
          directPayStatus: directPayStatus.status,
          paymentMethod: directPayStatus.paymentMethod,
          completedAt: directPayStatus.completedAt,
        });
      } catch (directPayError: any) {
        console.error('DirectPay status check error:', directPayError);
        // Fall through to return local status
      }
    }

    // Return local database status
    res.json({
      orderId: order.id,
      orderNumber: order.order_number,
      paymentStatus: order.payment_status,
      orderStatus: order.status,
      paymentReference: order.payment_reference,
      amount: order.total,
      currency: order.currency,
    });
  } catch (error: any) {
    console.error('Status check error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get merchant/balance info (admin only)
router.get('/merchant', verifyToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;

    // Check admin role
    const user: any = sqlite.prepare('SELECT role FROM users WHERE id = ?').get(userId);
    if (user?.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }

    const session = await authenticate();
    const merchantInfo = await getMerchantInfo(session);

    res.json(merchantInfo);
  } catch (error: any) {
    console.error('Merchant info error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Test DirectPay connection
router.get('/test-connection', verifyToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    const user: any = sqlite.prepare('SELECT role FROM users WHERE id = ?').get(userId);

    if (user?.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }

    const session = await authenticate();
    const merchantInfo = await getMerchantInfo(session);

    res.json({
      connected: true,
      merchantId: merchantInfo.merchantId,
      merchantName: merchantInfo.merchantName,
      balance: merchantInfo.balance,
      currency: merchantInfo.currency,
      status: merchantInfo.status,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error('Connection test error:', error);
    res.status(500).json({
      connected: false,
      error: error.message,
    });
  }
});

export default router;
