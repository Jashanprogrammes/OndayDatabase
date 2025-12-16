const express = require('express');
const { supabase } = require('../database');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(authenticate);

/**
 * GET /api/reports/pending-payments
 * Returns customers with pending amounts and order/payment details
 */
router.get('/pending-payments', async (req, res) => {
  try {
    // Fetch orders with customer + payments
    const { data: orders, error } = await supabase
      .from('orders')
      .select(`
        *,
        customer:customers(*),
        payments:payments(*)
      `)
      .order('delivery_date', { ascending: true });

    if (error) throw error;

    // Aggregate by customer
    const customersMap = {};

    (orders || []).forEach((order) => {
      const totalPaid = (order.payments || []).reduce(
        (sum, pay) => sum + parseFloat(pay.amount_paid || 0),
        0
      );
      const pendingAmount = parseFloat(order.total_amount || 0) - totalPaid;

      // Only include orders with pending > 0
      if (pendingAmount > 0) {
        const customerId = order.customer_id;
        if (!customersMap[customerId]) {
          customersMap[customerId] = {
            customer: order.customer || { id: customerId },
            total_pending: 0,
            orders: [],
          };
        }

        customersMap[customerId].total_pending += pendingAmount;
        customersMap[customerId].orders.push({
          id: order.id,
          suit_type: order.suit_type,
          delivery_date: order.delivery_date,
          status: order.status,
          total_amount: order.total_amount,
          total_paid: totalPaid,
          pending_amount: pendingAmount,
          payments: order.payments || [],
          notes: order.notes,
        });
      }
    });

    const result = Object.values(customersMap).sort(
      (a, b) => b.total_pending - a.total_pending
    );

    res.json(result);
  } catch (error) {
    console.error('Error building pending payments report:', error);
    res.status(500).json({ error: 'Failed to build pending payments report' });
  }
});

module.exports = router;

