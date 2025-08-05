const express = require('express');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const { protect, requirePremium } = require('../middleware/auth');

const router = express.Router();

// All routes are protected
router.use(protect);

// @desc    Get subscription status
// @route   GET /api/subscription
// @access  Private
router.get('/', async (req, res) => {
    try {
        const user = req.user;

        res.status(200).json({
            success: true,
            data: {
                subscription: user.subscription,
                isPremium: user.isPremium,
                features: {
                    unlimitedSessions: user.isPremium,
                    customProfiles: user.isPremium,
                    advancedAnalytics: user.isPremium,
                    dataExport: user.isPremium,
                    prioritySupport: user.isPremium
                }
            }
        });

    } catch (error) {
        console.error('Get subscription error:', error);
        res.status(500).json({
            success: false,
            error: 'Error fetching subscription data'
        });
    }
});

// @desc    Start free trial
// @route   POST /api/subscription/trial
// @access  Private
router.post('/trial', async (req, res) => {
    try {
        const user = req.user;

        // Check if user is eligible for trial
        if (user.subscription.type !== 'free') {
            return res.status(400).json({
                success: false,
                error: 'Trial already used or user is already premium'
            });
        }

        if (user.subscription.trialUsed) {
            return res.status(400).json({
                success: false,
                error: 'Free trial has already been used'
            });
        }

        // Start trial
        user.startFreeTrial();
        await user.save();

        res.status(200).json({
            success: true,
            message: '3-day free trial started successfully!',
            data: {
                subscription: user.subscription
            }
        });

    } catch (error) {
        console.error('Start trial error:', error);
        res.status(500).json({
            success: false,
            error: 'Error starting trial'
        });
    }
});

// @desc    Upgrade to premium (mock payment)
// @route   POST /api/subscription/upgrade
// @access  Private
router.post('/upgrade', [
    body('plan').isIn(['monthly', 'yearly']).withMessage('Plan must be monthly or yearly'),
    body('paymentMethod').optional().isString()
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                error: 'Validation failed',
                details: errors.array()
            });
        }

        const { plan, paymentMethod } = req.body;
        const user = req.user;

        // Mock payment processing
        const paymentSuccess = await mockPaymentProcessor(user, plan, paymentMethod);
        
        if (!paymentSuccess) {
            return res.status(400).json({
                success: false,
                error: 'Payment processing failed'
            });
        }

        // Upgrade subscription
        user.subscription.type = 'premium';
        user.subscription.status = 'active';
        user.subscription.plan = plan;
        user.subscription.startedAt = new Date();
        
        // Set renewal date
        const renewalDate = new Date();
        if (plan === 'monthly') {
            renewalDate.setMonth(renewalDate.getMonth() + 1);
        } else {
            renewalDate.setFullYear(renewalDate.getFullYear() + 1);
        }
        user.subscription.renewsAt = renewalDate;

        await user.save();

        res.status(200).json({
            success: true,
            message: 'Successfully upgraded to premium!',
            data: {
                subscription: user.subscription
            }
        });

    } catch (error) {
        console.error('Upgrade subscription error:', error);
        res.status(500).json({
            success: false,
            error: 'Error upgrading subscription'
        });
    }
});

// @desc    Cancel subscription
// @route   DELETE /api/subscription
// @access  Private + Premium
router.delete('/', requirePremium, async (req, res) => {
    try {
        const user = req.user;

        // Set subscription to cancel at end of current period
        user.subscription.status = 'cancelled';
        user.subscription.cancelledAt = new Date();
        
        // Keep premium features until renewal date
        // The subscription will automatically downgrade when renewsAt date passes

        await user.save();

        res.status(200).json({
            success: true,
            message: 'Subscription cancelled. Premium features will remain active until the end of your billing period.',
            data: {
                subscription: user.subscription,
                activeUntil: user.subscription.renewsAt
            }
        });

    } catch (error) {
        console.error('Cancel subscription error:', error);
        res.status(500).json({
            success: false,
            error: 'Error cancelling subscription'
        });
    }
});

// @desc    Get billing history (mock)
// @route   GET /api/subscription/billing
// @access  Private + Premium
router.get('/billing', requirePremium, async (req, res) => {
    try {
        const user = req.user;

        // Mock billing history
        const billingHistory = generateMockBillingHistory(user);

        res.status(200).json({
            success: true,
            data: {
                billingHistory,
                currentPlan: user.subscription.plan,
                nextBillingDate: user.subscription.renewsAt
            }
        });

    } catch (error) {
        console.error('Get billing history error:', error);
        res.status(500).json({
            success: false,
            error: 'Error fetching billing history'
        });
    }
});

// @desc    Update payment method (mock)
// @route   PUT /api/subscription/payment
// @access  Private + Premium
router.put('/payment', requirePremium, [
    body('paymentMethod').isString().withMessage('Payment method is required')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                error: 'Validation failed',
                details: errors.array()
            });
        }

        const { paymentMethod } = req.body;
        const user = req.user;

        // Mock payment method update
        const updateSuccess = await mockUpdatePaymentMethod(user, paymentMethod);
        
        if (!updateSuccess) {
            return res.status(400).json({
                success: false,
                error: 'Failed to update payment method'
            });
        }

        res.status(200).json({
            success: true,
            message: 'Payment method updated successfully'
        });

    } catch (error) {
        console.error('Update payment method error:', error);
        res.status(500).json({
            success: false,
            error: 'Error updating payment method'
        });
    }
});

// Mock payment processor
async function mockPaymentProcessor(user, plan, paymentMethod) {
    // Simulate payment processing delay
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Mock success rate (95% success)
    return Math.random() > 0.05;
}

// Mock payment method update
async function mockUpdatePaymentMethod(user, paymentMethod) {
    // Simulate update delay
    await new Promise(resolve => setTimeout(resolve, 500));
    
    // Mock success rate (98% success)
    return Math.random() > 0.02;
}

// Generate mock billing history
function generateMockBillingHistory(user) {
    const history = [];
    const startDate = user.subscription.startedAt || new Date();
    
    // Generate up to 12 months of billing history
    for (let i = 0; i < 12; i++) {
        const billingDate = new Date(startDate);
        
        if (user.subscription.plan === 'monthly') {
            billingDate.setMonth(billingDate.getMonth() - i);
        } else {
            billingDate.setFullYear(billingDate.getFullYear() - i);
        }
        
        // Stop if billing date is before user creation
        if (billingDate < user.createdAt) break;
        
        history.push({
            date: billingDate,
            amount: user.subscription.plan === 'monthly' ? 9.99 : 99.99,
            plan: user.subscription.plan,
            status: 'paid',
            invoiceId: `INV-${Date.now()}-${i}`
        });
    }
    
    return history.reverse(); // Most recent first
}

module.exports = router;