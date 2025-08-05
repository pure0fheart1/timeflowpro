const express = require('express');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const UserData = require('../models/UserData');
const { protect, validateRefreshToken } = require('../middleware/auth');
const crypto = require('crypto');

const router = express.Router();

// Validation rules
const registerValidation = [
    body('email')
        .isEmail()
        .normalizeEmail()
        .withMessage('Please provide a valid email'),
    body('password')
        .isLength({ min: 8 })
        .withMessage('Password must be at least 8 characters')
        .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
        .withMessage('Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'),
    body('name')
        .trim()
        .isLength({ min: 2, max: 50 })
        .withMessage('Name must be between 2 and 50 characters')
];

const loginValidation = [
    body('email')
        .isEmail()
        .normalizeEmail()
        .withMessage('Please provide a valid email'),
    body('password')
        .notEmpty()
        .withMessage('Password is required')
];

// @desc    Register user
// @route   POST /api/auth/register
// @access  Public
router.post('/register', registerValidation, async (req, res) => {
    try {
        // Check for validation errors
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                error: 'Validation failed',
                details: errors.array()
            });
        }

        const { name, email, password } = req.body;

        // Check if user already exists
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(400).json({
                success: false,
                error: 'User already exists with this email'
            });
        }

        // Create user
        const user = await User.create({
            name,
            email,
            password
        });

        // Initialize user data
        const userData = await UserData.create({
            userId: user._id
        });

        // Generate email verification token
        const verificationToken = user.generateEmailVerificationToken();
        await user.save();

        // TODO: Send verification email
        // await sendVerificationEmail(email, verificationToken);

        // Generate tokens
        const token = user.generateAuthToken();
        const refreshToken = user.generateRefreshToken();
        await user.save();

        res.status(201).json({
            success: true,
            message: 'User registered successfully. Please check your email for verification.',
            data: {
                user: {
                    id: user._id,
                    name: user.name,
                    email: user.email,
                    isEmailVerified: user.isEmailVerified,
                    subscription: user.subscription,
                    preferences: user.preferences
                },
                token,
                refreshToken
            }
        });

    } catch (error) {
        console.error('Register error:', error);
        res.status(500).json({
            success: false,
            error: 'Error creating user account'
        });
    }
});

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
router.post('/login', loginValidation, async (req, res) => {
    try {
        // Check for validation errors
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                error: 'Validation failed',
                details: errors.array()
            });
        }

        const { email, password } = req.body;

        // Find user and include password for comparison
        const user = await User.findOne({ email }).select('+password');
        
        if (!user) {
            return res.status(401).json({
                success: false,
                error: 'Invalid credentials'
            });
        }

        // Check if account is locked
        if (user.isLocked) {
            return res.status(423).json({
                success: false,
                error: 'Account is temporarily locked due to too many failed login attempts. Please try again later.'
            });
        }

        // Check password
        const isMatch = await user.matchPassword(password);
        
        if (!isMatch) {
            await user.handleFailedLogin();
            return res.status(401).json({
                success: false,
                error: 'Invalid credentials'
            });
        }

        // Successful login
        await user.handleSuccessfulLogin();

        // Clean up old refresh tokens
        user.cleanupRefreshTokens();

        // Generate new tokens
        const token = user.generateAuthToken();
        const refreshToken = user.generateRefreshToken();
        await user.save();

        // Get user data
        const userData = await UserData.findOne({ userId: user._id });

        res.status(200).json({
            success: true,
            message: 'Login successful',
            data: {
                user: {
                    id: user._id,
                    name: user.name,
                    email: user.email,
                    isEmailVerified: user.isEmailVerified,
                    subscription: user.subscription,
                    preferences: user.preferences,
                    stats: user.stats
                },
                userData: userData || null,
                token,
                refreshToken
            }
        });

    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({
            success: false,
            error: 'Error logging in'
        });
    }
});

// @desc    Refresh access token
// @route   POST /api/auth/refresh
// @access  Public (but requires valid refresh token)
router.post('/refresh', validateRefreshToken, async (req, res) => {
    try {
        const user = req.user;

        // Generate new access token
        const token = user.generateAuthToken();

        // Optionally rotate refresh token
        const shouldRotateRefreshToken = Math.random() > 0.7; // 30% chance
        let newRefreshToken = req.refreshToken;

        if (shouldRotateRefreshToken) {
            // Remove old refresh token
            user.refreshTokens = user.refreshTokens.filter(t => t.token !== req.refreshToken);
            
            // Generate new refresh token
            newRefreshToken = user.generateRefreshToken();
            await user.save();
        }

        res.status(200).json({
            success: true,
            data: {
                token,
                refreshToken: newRefreshToken,
                user: {
                    id: user._id,
                    name: user.name,
                    email: user.email,
                    subscription: user.subscription
                }
            }
        });

    } catch (error) {
        console.error('Token refresh error:', error);
        res.status(500).json({
            success: false,
            error: 'Error refreshing token'
        });
    }
});

// @desc    Logout user
// @route   POST /api/auth/logout
// @access  Private
router.post('/logout', protect, async (req, res) => {
    try {
        const user = req.user;
        const { refreshToken } = req.body;

        if (refreshToken) {
            // Remove specific refresh token
            user.refreshTokens = user.refreshTokens.filter(t => t.token !== refreshToken);
        } else {
            // Remove all refresh tokens (logout from all devices)
            user.refreshTokens = [];
        }

        await user.save();

        res.status(200).json({
            success: true,
            message: 'Logged out successfully'
        });

    } catch (error) {
        console.error('Logout error:', error);
        res.status(500).json({
            success: false,
            error: 'Error logging out'
        });
    }
});

// @desc    Get current user
// @route   GET /api/auth/me
// @access  Private
router.get('/me', protect, async (req, res) => {
    try {
        const user = req.user;
        const userData = await UserData.findOne({ userId: user._id });

        res.status(200).json({
            success: true,
            data: {
                user: {
                    id: user._id,
                    name: user.name,
                    email: user.email,
                    isEmailVerified: user.isEmailVerified,
                    subscription: user.subscription,
                    preferences: user.preferences,
                    stats: user.stats,
                    createdAt: user.createdAt
                },
                userData: userData || null
            }
        });

    } catch (error) {
        console.error('Get user error:', error);
        res.status(500).json({
            success: false,
            error: 'Error fetching user data'
        });
    }
});

// @desc    Start free trial
// @route   POST /api/auth/start-trial
// @access  Private
router.post('/start-trial', protect, async (req, res) => {
    try {
        const user = req.user;

        // Check if user is eligible for trial
        if (user.subscription.type !== 'free') {
            return res.status(400).json({
                success: false,
                error: 'Trial already used or user is already premium'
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

// @desc    Request password reset
// @route   POST /api/auth/forgot-password
// @access  Public
router.post('/forgot-password', [
    body('email').isEmail().normalizeEmail().withMessage('Please provide a valid email')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                error: 'Please provide a valid email'
            });
        }

        const { email } = req.body;
        const user = await User.findOne({ email });

        if (!user) {
            // Don't reveal that user doesn't exist
            return res.status(200).json({
                success: true,
                message: 'If an account with that email exists, a password reset link has been sent.'
            });
        }

        // Generate reset token
        const resetToken = user.generatePasswordResetToken();
        await user.save();

        // TODO: Send password reset email
        // await sendPasswordResetEmail(email, resetToken);

        res.status(200).json({
            success: true,
            message: 'If an account with that email exists, a password reset link has been sent.'
        });

    } catch (error) {
        console.error('Forgot password error:', error);
        res.status(500).json({
            success: false,
            error: 'Error processing password reset request'
        });
    }
});

// @desc    Reset password
// @route   PUT /api/auth/reset-password/:resetToken
// @access  Public
router.put('/reset-password/:resetToken', [
    body('password')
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
                error: 'Password validation failed',
                details: errors.array()
            });
        }

        const resetToken = req.params.resetToken;
        const { password } = req.body;

        // Hash the token to compare with stored hash
        const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');

        const user = await User.findOne({
            passwordResetToken: hashedToken,
            passwordResetExpires: { $gt: Date.now() }
        });

        if (!user) {
            return res.status(400).json({
                success: false,
                error: 'Invalid or expired reset token'
            });
        }

        // Set new password
        user.password = password;
        user.passwordResetToken = null;
        user.passwordResetExpires = null;

        // Reset login attempts
        user.loginAttempts = 0;
        user.lockUntil = null;

        await user.save();

        // Generate new tokens
        const token = user.generateAuthToken();
        const refreshToken = user.generateRefreshToken();
        await user.save();

        res.status(200).json({
            success: true,
            message: 'Password reset successful',
            data: {
                token,
                refreshToken
            }
        });

    } catch (error) {
        console.error('Reset password error:', error);
        res.status(500).json({
            success: false,
            error: 'Error resetting password'
        });
    }
});

module.exports = router;