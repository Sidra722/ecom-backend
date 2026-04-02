const express = require('express');
const { body, validationResult } = require('express-validator');
const { auth } = require('../middleware/authMiddleware');
const User = require('../models/User');

const router = express.Router();

// Get current user profile
router.get('/me', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    res.json(user);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Update profile (name, phone, address)
router.put(
  '/me',
  auth,
  [
    body('name').optional().isLength({ min: 2 }).withMessage('Name too short'),
    body('phone').optional().isLength({ min: 7 }).withMessage('Phone must be at least 7 digits'),
    body('address').optional().isLength({ min: 5 }).withMessage('Address too short'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, phone, address } = req.body;
    try {
      const user = await User.findByIdAndUpdate(
        req.user._id,
        { $set: { name, phone, address } },
        { new: true }
      ).select('-password');
      res.json(user);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: 'Server error' });
    }
  }
);

module.exports = router;

