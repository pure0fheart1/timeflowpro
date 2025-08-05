const express = require('express');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const { protect, requirePremium } = require('../middleware/auth');

const router = express.Router();

// All routes are protected
router.use(protect);

// @desc    Update user profile
// @route   PUT /api/user/profile
// @access  Private
router.put('/profile', [
    body('name').optional().trim().isLength({ min: 2, max: 50 }),
    body('preferences.theme').optional().isIn(['gold', 'blue', 'purple', 'green', 'orange', 'pink', 'teal', 'indigo', 'cyan']),
    body('preferences.fontFamily').optional().isIn(['modern', 'classic', 'mono', 'rounded']),
    body('preferences.soundEnabled').optional().isBoolean(),
    body('preferences.showParticles').optional().isBoolean(),
    body('preferences.notifications').optional().isBoolean(),
    body('preferences.darkMode').optional().isBoolean()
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

        const user = req.user;
        const updates = {};

        // Safe fields that can be updated
        const allowedFields = ['name', 'preferences'];
        
        Object.keys(req.body).forEach(key => {
            if (allowedFields.includes(key)) {
                if (key === 'preferences') {
                    updates.preferences = { ...user.preferences.toObject(), ...req.body.preferences };
                } else {
                    updates[key] = req.body[key];
                }
            }
        });

        const updatedUser = await User.findByIdAndUpdate(
            user._id,
            updates,
            { new: true, runValidators: true }
        ).select('-password');

        res.status(200).json({
            success: true,
            message: 'Profile updated successfully',
            data: {
                user: updatedUser
            }
        });

    } catch (error) {
        console.error('Profile update error:', error);
        res.status(500).json({
            success: false,
            error: 'Error updating profile'
        });
    }
});

// @desc    Change password
// @route   PUT /api/user/password
// @access  Private
router.put('/password', [
    body('currentPassword').notEmpty().withMessage('Current password is required'),
    body('newPassword')
        .isLength({ min: 8 })
        .withMessage('Password must be at least 8 characters')
        .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
        .withMessage('Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character')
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

        const { currentPassword, newPassword } = req.body;
        
        // Get user with password
        const user = await User.findById(req.user._id).select('+password');
        
        // Check current password
        const isMatch = await user.matchPassword(currentPassword);
        if (!isMatch) {
            return res.status(400).json({
                success: false,
                error: 'Current password is incorrect'
            });
        }

        // Update password
        user.password = newPassword;
        await user.save();

        res.status(200).json({
            success: true,
            message: 'Password updated successfully'
        });

    } catch (error) {
        console.error('Password change error:', error);
        res.status(500).json({
            success: false,
            error: 'Error changing password'
        });
    }
});

// @desc    Delete account
// @route   DELETE /api/user/account
// @access  Private
router.delete('/account', [
    body('password').notEmpty().withMessage('Password is required to delete account'),
    body('confirmation').equals('DELETE').withMessage('Please type DELETE to confirm')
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

        const { password } = req.body;
        
        // Get user with password
        const user = await User.findById(req.user._id).select('+password');
        
        // Verify password
        const isMatch = await user.matchPassword(password);
        if (!isMatch) {
            return res.status(400).json({
                success: false,
                error: 'Password is incorrect'
            });
        }

        // TODO: Cancel any active subscriptions
        // TODO: Delete user data
        // TODO: Send account deletion confirmation email

        // Delete user account
        await User.findByIdAndDelete(req.user._id);

        res.status(200).json({
            success: true,
            message: 'Account deleted successfully'
        });

    } catch (error) {
        console.error('Account deletion error:', error);
        res.status(500).json({
            success: false,
            error: 'Error deleting account'
        });
    }
});

// @desc    Get user statistics
// @route   GET /api/user/stats
// @access  Private
router.get('/stats', async (req, res) => {
    try {
        const user = req.user;
        
        // Basic stats available to all users
        const stats = {
            basic: {
                totalWorkTime: user.stats.totalWorkTime,
                totalSessions: user.stats.totalSessions,
                currentStreak: user.stats.currentStreak,
                accountAge: Math.floor((Date.now() - user.createdAt) / (1000 * 60 * 60 * 24))
            }
        };

        // Premium stats
        if (user.isPremium) {
            stats.premium = {
                totalFunTime: user.stats.totalFunTime,
                longestStreak: user.stats.longestStreak,
                lastActiveDate: user.stats.lastActiveDate,
                averageDailyTime: user.stats.totalWorkTime / Math.max(stats.basic.accountAge, 1)
            };
        }

        res.status(200).json({
            success: true,
            data: stats
        });

    } catch (error) {
        console.error('Get stats error:', error);
        res.status(500).json({
            success: false,
            error: 'Error fetching statistics'
        });
    }
});

// @desc    Export user data (Premium feature)
// @route   GET /api/user/export
// @access  Private + Premium
router.get('/export', requirePremium, async (req, res) => {
    try {
        const format = req.query.format || 'json';
        const user = req.user;

        // Get user data
        const UserData = require('../models/UserData');
        const userData = await UserData.findOne({ userId: user._id });

        if (!userData) {
            return res.status(404).json({
                success: false,
                error: 'No user data found'
            });
        }

        const exportData = userData.exportData(format);

        if (format === 'csv') {
            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', 'attachment; filename=flow-timer-data.csv');
        } else {
            res.setHeader('Content-Type', 'application/json');
            res.setHeader('Content-Disposition', 'attachment; filename=flow-timer-data.json');
        }

        res.status(200).send(exportData);

    } catch (error) {
        console.error('Export data error:', error);
        res.status(500).json({
            success: false,
            error: 'Error exporting data'
        });
    }
});

module.exports = router;