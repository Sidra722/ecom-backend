const express = require('express');
const Order = require('../models/Order');
const Product = require('../models/Product');
const { auth } = require('../middleware/authMiddleware');

const router = express.Router();

// Create order
router.post('/', auth, async (req, res) => {
  const { items, deliveryAddress } = req.body;
  if (!items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: 'Order items are required' });
  }
  if (!deliveryAddress || deliveryAddress.trim().length < 5) {
    return res.status(400).json({ message: 'Delivery address is required' });
  }

  try {
    const productIds = items.map((i) => i.product);
    const products = await Product.find({ _id: { $in: productIds } });
    const productsMap = new Map(products.map((p) => [p._id.toString(), p]));

    let totalPrice = 0;
    for (const item of items) {
      const prod = productsMap.get(item.product);
      if (!prod) continue;
      totalPrice += prod.price * item.quantity;
    }

    const order = await Order.create({
      user: req.user._id,
      items,
      totalPrice,
      deliveryAddress,
    });

    res.status(201).json(order);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get current user's orders
router.get('/my', auth, async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user._id })
      .populate({ path: 'items.product', select: 'name price imageUrl' })
      .sort({ createdAt: -1 })
      .lean();
    res.json(orders);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;

