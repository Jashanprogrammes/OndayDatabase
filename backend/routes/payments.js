const express = require('express');
const { supabase } = require('../database');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(authenticate);

/**
 * GET /api/payments
 * Get all payments with optional filters
 */
router.get('/', async (req, res) => {
  try {
    const { order_id } = req.query;
    
    let query = supabase
      .from('payments')
      .select(`
        *,
        order:orders(
          *,
          customer:customers(*)
        )
      `)
      .order('payment_date', { ascending: false });

    if (order_id) {
      query = query.eq('order_id', order_id);
    }

    const { data: payments, error } = await query;

    if (error) throw error;

    // Flatten customer data for easier access
    const formattedPayments = (payments || []).map(payment => ({
      ...payment,
      customer: payment.order?.customer || null
    }));

    res.json(formattedPayments);
  } catch (error) {
    console.error('Error fetching payments:', error);
    res.status(500).json({ error: 'Failed to fetch payments' });
  }
});

/**
 * GET /api/payments/:id
 * Get a single payment by ID
 */
router.get('/:id', async (req, res) => {
  try {
    const { data: payment, error } = await supabase
      .from('payments')
      .select(`
        *,
        order:orders(*)
      `)
      .eq('id', req.params.id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return res.status(404).json({ error: 'Payment not found' });
      }
      throw error;
    }

    res.json(payment);
  } catch (error) {
    console.error('Error fetching payment:', error);
    res.status(500).json({ error: 'Failed to fetch payment' });
  }
});

/**
 * POST /api/payments
 * Create a new payment
 */
router.post('/', async (req, res) => {
  try {
    const {
      order_id,
      amount_paid,
      payment_mode,
      payment_date,
      remarks
    } = req.body;

    if (!order_id || !amount_paid) {
      return res.status(400).json({ 
        error: 'Order ID and amount paid are required' 
      });
    }

    // Validate order exists
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select('total_amount')
      .eq('id', order_id)
      .single();

    if (orderError || !order) {
      return res.status(400).json({ error: 'Order not found' });
    }

    // Validate amount
    const amount = parseFloat(amount_paid);
    if (isNaN(amount) || amount <= 0) {
      return res.status(400).json({ error: 'Invalid payment amount' });
    }

    // Validate payment date
    let payDate = new Date();
    if (payment_date) {
      payDate = new Date(payment_date);
      if (isNaN(payDate.getTime())) {
        return res.status(400).json({ error: 'Invalid payment date' });
      }
    }

    const totalAmount = parseFloat(order.total_amount || 0);

    // Calculate current total paid
    const { data: existingPayments } = await supabase
      .from('payments')
      .select('amount_paid')
      .eq('order_id', order_id);
    
    const currentTotalPaid = (existingPayments || []).reduce(
      (sum, pay) => sum + parseFloat(pay.amount_paid || 0),
      0
    );

    // Check if payment exceeds order total
    if (currentTotalPaid + amount > totalAmount) {
      return res.status(400).json({ 
        error: `Payment amount exceeds order total. Order total: ${totalAmount}, Already paid: ${currentTotalPaid}, Remaining: ${totalAmount - currentTotalPaid}` 
      });
    }

    const paymentData = {
      order_id: order_id.trim(),
      amount_paid: amount,
      payment_mode: payment_mode || 'cash',
      payment_date: payDate.toISOString(),
      remarks: remarks?.trim() || ''
    };

    const { data, error } = await supabase
      .from('payments')
      .insert([paymentData])
      .select()
      .single();

    if (error) throw error;

    res.status(201).json(data);
  } catch (error) {
    console.error('Error creating payment:', error);
    const errorMessage = error.message || 'Failed to create payment';
    res.status(500).json({ error: errorMessage });
  }
});

/**
 * PUT /api/payments/:id
 * Update a payment (only remarks and payment_mode can be updated)
 * Amount and date should not be changed to maintain integrity
 */
router.put('/:id', async (req, res) => {
  try {
    const { payment_mode, remarks } = req.body;

    // Check if payment exists
    const { data: existing } = await supabase
      .from('payments')
      .select('id')
      .eq('id', req.params.id)
      .single();

    if (!existing) {
      return res.status(404).json({ error: 'Payment not found' });
    }

    const updateData = {};
    
    if (payment_mode !== undefined) updateData.payment_mode = payment_mode;
    if (remarks !== undefined) updateData.remarks = remarks.trim();

    const { data, error } = await supabase
      .from('payments')
      .update(updateData)
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) throw error;

    res.json(data);
  } catch (error) {
    console.error('Error updating payment:', error);
    res.status(500).json({ error: 'Failed to update payment' });
  }
});

// Note: Payments should NOT be deleted to maintain financial integrity
// No DELETE endpoint provided

module.exports = router;
