const express = require('express');
const { supabase } = require('../database');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(authenticate);

/**
 * GET /api/orders
 * Get all orders with optional filters
 */
router.get('/', async (req, res) => {
  try {
    const { customer_id, status } = req.query;
    
    let query = supabase
      .from('orders')
      .select(`
        *,
        customer:customers(*)
      `)
      .order('created_at', { ascending: false });

    if (customer_id) {
      query = query.eq('customer_id', customer_id);
    }
    if (status) {
      query = query.eq('status', status);
    }

    const { data: orders, error } = await query;

    if (error) throw error;

    // Calculate payments for each order
    const ordersWithPayments = await Promise.all(
      (orders || []).map(async (order) => {
        const { data: payments } = await supabase
          .from('payments')
          .select('amount_paid')
          .eq('order_id', order.id);

        const totalPaid = (payments || []).reduce(
          (sum, pay) => sum + parseFloat(pay.amount_paid || 0),
          0
        );

        return {
          ...order,
          total_paid: totalPaid,
          pending_amount: parseFloat(order.total_amount || 0) - totalPaid
        };
      })
    );

    res.json(ordersWithPayments);
  } catch (error) {
    console.error('Error fetching orders:', error);
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
});

/**
 * GET /api/orders/:id
 * Get a single order by ID
 */
router.get('/:id', async (req, res) => {
  try {
    const { data: order, error } = await supabase
      .from('orders')
      .select(`
        *,
        customer:customers(*)
      `)
      .eq('id', req.params.id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return res.status(404).json({ error: 'Order not found' });
      }
      throw error;
    }

    // Fetch all payments
    const { data: payments } = await supabase
      .from('payments')
      .select('*')
      .eq('order_id', order.id)
      .order('payment_date', { ascending: false });

    const totalPaid = (payments || []).reduce(
      (sum, pay) => sum + parseFloat(pay.amount_paid || 0),
      0
    );

    res.json({
      ...order,
      payments: payments || [],
      total_paid: totalPaid,
      pending_amount: parseFloat(order.total_amount || 0) - totalPaid
    });
  } catch (error) {
    console.error('Error fetching order:', error);
    res.status(500).json({ error: 'Failed to fetch order' });
  }
});

/**
 * POST /api/orders
 * Create a new order
 */
router.post('/', async (req, res) => {
  try {
    const {
      customer_id,
      suit_type,
      fabric_details,
      measurements,
      delivery_date,
      total_amount,
      status,
      notes
    } = req.body;

    if (!customer_id || !suit_type || !total_amount) {
      return res.status(400).json({ 
        error: 'Customer ID, suit type, and total amount are required' 
      });
    }

    // Validate customer exists
    const { data: customer, error: customerError } = await supabase
      .from('customers')
      .select('id')
      .eq('id', customer_id)
      .single();

    if (customerError || !customer) {
      return res.status(400).json({ error: 'Customer not found' });
    }

    // Validate amount
    const amount = parseFloat(total_amount);
    if (isNaN(amount) || amount < 0) {
      return res.status(400).json({ error: 'Invalid total amount' });
    }

    // Validate delivery date
    let deliveryDate = null;
    if (delivery_date) {
      deliveryDate = new Date(delivery_date);
      if (isNaN(deliveryDate.getTime())) {
        return res.status(400).json({ error: 'Invalid delivery date' });
      }
    }

    const orderData = {
      customer_id: customer_id.trim(),
      suit_type: suit_type.trim(),
      fabric_details: fabric_details?.trim() || '',
      measurements: measurements || {},
      delivery_date: deliveryDate ? deliveryDate.toISOString() : null,
      total_amount: amount,
      status: status || 'pending',
      notes: notes?.trim() || ''
    };

    const { data, error } = await supabase
      .from('orders')
      .insert([orderData])
      .select()
      .single();

    if (error) throw error;

    res.status(201).json(data);
  } catch (error) {
    console.error('Error creating order:', error);
    const errorMessage = error.message || 'Failed to create order';
    res.status(500).json({ error: errorMessage });
  }
});

/**
 * PUT /api/orders/:id
 * Update an order
 */
router.put('/:id', async (req, res) => {
  try {
    const {
      suit_type,
      fabric_details,
      measurements,
      delivery_date,
      total_amount,
      status,
      notes
    } = req.body;

    // Check if order exists
    const { data: existing } = await supabase
      .from('orders')
      .select('id')
      .eq('id', req.params.id)
      .single();

    if (!existing) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const updateData = {};
    
    if (suit_type !== undefined) updateData.suit_type = suit_type.trim();
    if (fabric_details !== undefined) updateData.fabric_details = fabric_details.trim();
    if (measurements !== undefined) updateData.measurements = measurements;
    if (status !== undefined) updateData.status = status;
    if (notes !== undefined) updateData.notes = notes.trim();
    
    if (total_amount !== undefined) {
      const amount = parseFloat(total_amount);
      if (isNaN(amount) || amount < 0) {
        return res.status(400).json({ error: 'Invalid total amount' });
      }
      updateData.total_amount = amount;
    }

    if (delivery_date !== undefined) {
      if (delivery_date === null || delivery_date === '') {
        updateData.delivery_date = null;
      } else {
        const deliveryDate = new Date(delivery_date);
        if (isNaN(deliveryDate.getTime())) {
          return res.status(400).json({ error: 'Invalid delivery date' });
        }
        updateData.delivery_date = deliveryDate.toISOString();
      }
    }

    const { data, error } = await supabase
      .from('orders')
      .update(updateData)
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) throw error;

    res.json(data);
  } catch (error) {
    console.error('Error updating order:', error);
    res.status(500).json({ error: 'Failed to update order' });
  }
});

/**
 * DELETE /api/orders/:id
 * Delete an order (only if no payments exist)
 */
router.delete('/:id', async (req, res) => {
  try {
    const orderId = req.params.id;
    
    // Check if order has any payments
    const { data: payments } = await supabase
      .from('payments')
      .select('id')
      .eq('order_id', orderId)
      .limit(1);

    if (payments && payments.length > 0) {
      return res.status(400).json({ 
        error: 'Cannot delete order with existing payments' 
      });
    }

    const { error } = await supabase
      .from('orders')
      .delete()
      .eq('id', orderId);

    if (error) throw error;

    res.json({ success: true, message: 'Order deleted successfully' });
  } catch (error) {
    console.error('Error deleting order:', error);
    res.status(500).json({ error: 'Failed to delete order' });
  }
});

module.exports = router;
