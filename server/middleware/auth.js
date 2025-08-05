const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Protect routes - require authentication
const protect = async (req, res, next) => {
    let token;

    // Check for token in header
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        token = req.headers.authorization.split(' ')[1];
    }

    // Check for token in cookies (if using cookie-based auth)
    if (!token && req.cookies && req.cookies.token) {
        token = req.cookies.token;
    }

    if (!token) {
        return res.status(401).json({
            success: false,
            error: 'Not authorized to access this route'
        });
    }

    try {
        // Verify token
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        // Get user from database
        const user = await User.findById(decoded.userId).select('-password');
        
        if (!user) {
            return res.status(401).json({
                success: false,
                error: 'No user found with this token'
            });
        }

        // Check if user account is locked
        if (user.isLocked) {
            return res.status(423).json({
                success: false,
                error: 'Account is temporarily locked due to too many failed login attempts'
            });
        }

        req.user = user;
        next();
    } catch (error) {
        console.error('Auth middleware error:', error);
        
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({
                success: false,
                error: 'Token expired'
            });
        }
        
        return res.status(401).json({
            success: false,
            error: 'Not authorized to access this route'
        });
    }
};

// Check if user has premium access
const requirePremium = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({
            success: false,
            error: 'Authentication required'
        });
    }

    if (!req.user.isPremium) {
        return res.status(403).json({
            success: false,
            error: 'Premium subscription required',
            feature: 'premium'
        });
    }

    next();
};

// Check if user has active subscription (premium or trial)
const requireActiveSubscription = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({
            success: false,
            error: 'Authentication required'
        });
    }

    const now = new Date();
    const hasActivePremium = req.user.subscription.type === 'premium' && 
                            req.user.subscription.status === 'active';
    const hasActiveTrial = req.user.subscription.type === 'trial' && 
                          req.user.subscription.trialEndsAt > now;

    if (!hasActivePremium && !hasActiveTrial) {
        return res.status(403).json({
            success: false,
            error: 'Active subscription required',
            feature: 'subscription'
        });
    }

    next();
};

// Optional authentication - doesn't fail if no token
const optionalAuth = async (req, res, next) => {
    let token;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        token = req.headers.authorization.split(' ')[1];
    }

    if (!token && req.cookies && req.cookies.token) {
        token = req.cookies.token;
    }

    if (token) {
        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            const user = await User.findById(decoded.userId).select('-password');
            
            if (user && !user.isLocked) {
                req.user = user;
            }
        } catch (error) {
            // Silently fail for optional auth
            console.log('Optional auth failed:', error.message);
        }
    }

    next();
};

// Validate refresh token
const validateRefreshToken = async (req, res, next) => {
    const { refreshToken } = req.body;

    if (!refreshToken) {
        return res.status(400).json({
            success: false,
            error: 'Refresh token is required'
        });
    }

    try {
        // Find user with this refresh token
        const user = await User.findOne({
            'refreshTokens.token': refreshToken
        });

        if (!user) {
            return res.status(401).json({
                success: false,
                error: 'Invalid refresh token'
            });
        }

        // Check if refresh token is still valid (not expired)
        const tokenData = user.refreshTokens.find(t => t.token === refreshToken);
        const tokenAge = Date.now() - tokenData.createdAt.getTime();
        const maxAge = 30 * 24 * 60 * 60 * 1000; // 30 days

        if (tokenAge > maxAge) {
            // Remove expired token
            user.refreshTokens = user.refreshTokens.filter(t => t.token !== refreshToken);
            await user.save();
            
            return res.status(401).json({
                success: false,
                error: 'Refresh token expired'
            });
        }

        req.user = user;
        req.refreshToken = refreshToken;
        next();
    } catch (error) {
        console.error('Refresh token validation error:', error);
        return res.status(500).json({
            success: false,
            error: 'Server error validating refresh token'
        });
    }
};

// Rate limiting for specific users (additional protection)
const userRateLimit = (maxRequests = 100, windowMs = 15 * 60 * 1000) => {
    const userRequests = new Map();

    return (req, res, next) => {
        const userId = req.user?.id || req.ip;
        const now = Date.now();
        
        if (!userRequests.has(userId)) {
            userRequests.set(userId, { count: 1, resetTime: now + windowMs });
            return next();
        }

        const userRequest = userRequests.get(userId);
        
        if (now > userRequest.resetTime) {
            userRequest.count = 1;
            userRequest.resetTime = now + windowMs;
            return next();
        }

        if (userRequest.count >= maxRequests) {
            return res.status(429).json({
                success: false,
                error: 'Too many requests from this user',
                retryAfter: Math.ceil((userRequest.resetTime - now) / 1000)
            });
        }

        userRequest.count++;
        next();
    };
};

module.exports = {
    protect,
    requirePremium,
    requireActiveSubscription,
    optionalAuth,
    validateRefreshToken,
    userRateLimit
};