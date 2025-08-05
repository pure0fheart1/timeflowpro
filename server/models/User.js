const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');

const UserSchema = new mongoose.Schema({
    email: {
        type: String,
        required: [true, 'Email is required'],
        unique: true,
        lowercase: true,
        match: [
            /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/,
            'Please enter a valid email'
        ]
    },
    password: {
        type: String,
        required: [true, 'Password is required'],
        minlength: [8, 'Password must be at least 8 characters'],
        select: false // Don't return password in queries by default
    },
    name: {
        type: String,
        required: [true, 'Name is required'],
        trim: true,
        maxlength: [50, 'Name cannot exceed 50 characters']
    },
    avatar: {
        type: String,
        default: null
    },
    isEmailVerified: {
        type: Boolean,
        default: false
    },
    emailVerificationToken: {
        type: String,
        default: null
    },
    emailVerificationExpires: {
        type: Date,
        default: null
    },
    passwordResetToken: {
        type: String,
        default: null
    },
    passwordResetExpires: {
        type: Date,
        default: null
    },
    subscription: {
        type: {
            type: String,
            enum: ['free', 'premium', 'trial'],
            default: 'free'
        },
        status: {
            type: String,
            enum: ['active', 'inactive', 'canceled', 'past_due'],
            default: 'active'
        },
        startDate: {
            type: Date,
            default: Date.now
        },
        endDate: {
            type: Date,
            default: null
        },
        trialEndsAt: {
            type: Date,
            default: null
        },
        stripeCustomerId: {
            type: String,
            default: null
        },
        stripeSubscriptionId: {
            type: String,
            default: null
        }
    },
    preferences: {
        theme: {
            type: String,
            enum: ['gold', 'blue', 'purple', 'green', 'orange', 'pink', 'teal', 'indigo', 'cyan'],
            default: 'gold'
        },
        fontFamily: {
            type: String,
            enum: ['modern', 'classic', 'mono', 'rounded'],
            default: 'modern'
        },
        soundEnabled: {
            type: Boolean,
            default: true
        },
        showParticles: {
            type: Boolean,
            default: true
        },
        notifications: {
            type: Boolean,
            default: true
        },
        darkMode: {
            type: Boolean,
            default: true
        }
    },
    stats: {
        totalWorkTime: {
            type: Number,
            default: 0
        },
        totalFunTime: {
            type: Number,
            default: 0
        },
        totalSessions: {
            type: Number,
            default: 0
        },
        currentStreak: {
            type: Number,
            default: 0
        },
        longestStreak: {
            type: Number,
            default: 0
        },
        lastActiveDate: {
            type: Date,
            default: Date.now
        }
    },
    refreshTokens: [{
        token: String,
        createdAt: {
            type: Date,
            default: Date.now,
            expires: 2592000 // 30 days
        }
    }],
    lastLogin: {
        type: Date,
        default: Date.now
    },
    loginAttempts: {
        type: Number,
        default: 0
    },
    lockUntil: {
        type: Date,
        default: null
    }
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Indexes for performance
UserSchema.index({ email: 1 });
UserSchema.index({ 'subscription.type': 1, 'subscription.status': 1 });
UserSchema.index({ createdAt: -1 });

// Virtual for account lock status
UserSchema.virtual('isLocked').get(function() {
    return !!(this.lockUntil && this.lockUntil > Date.now());
});

// Virtual for subscription status
UserSchema.virtual('isPremium').get(function() {
    const now = new Date();
    return (
        (this.subscription.type === 'premium' && this.subscription.status === 'active') ||
        (this.subscription.type === 'trial' && this.subscription.trialEndsAt > now)
    );
});

// Pre-save middleware to hash password
UserSchema.pre('save', async function(next) {
    // Only hash password if it's been modified
    if (!this.isModified('password')) return next();
    
    try {
        const salt = await bcrypt.genSalt(parseInt(process.env.BCRYPT_ROUNDS) || 12);
        this.password = await bcrypt.hash(this.password, salt);
        next();
    } catch (error) {
        next(error);
    }
});

// Method to check password
UserSchema.methods.matchPassword = async function(enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.password);
};

// Method to generate JWT token
UserSchema.methods.generateAuthToken = function() {
    return jwt.sign(
        { 
            userId: this._id,
            email: this.email,
            subscription: this.subscription.type
        },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRE || '7d' }
    );
};

// Method to generate refresh token
UserSchema.methods.generateRefreshToken = function() {
    const refreshToken = crypto.randomBytes(40).toString('hex');
    this.refreshTokens.push({ token: refreshToken });
    return refreshToken;
};

// Method to generate email verification token
UserSchema.methods.generateEmailVerificationToken = function() {
    const verificationToken = crypto.randomBytes(32).toString('hex');
    this.emailVerificationToken = crypto
        .createHash('sha256')
        .update(verificationToken)
        .digest('hex');
    this.emailVerificationExpires = Date.now() + 24 * 60 * 60 * 1000; // 24 hours
    
    return verificationToken;
};

// Method to generate password reset token
UserSchema.methods.generatePasswordResetToken = function() {
    const resetToken = crypto.randomBytes(32).toString('hex');
    this.passwordResetToken = crypto
        .createHash('sha256')
        .update(resetToken)
        .digest('hex');
    this.passwordResetExpires = Date.now() + 10 * 60 * 1000; // 10 minutes
    
    return resetToken;
};

// Method to handle failed login attempts
UserSchema.methods.handleFailedLogin = async function() {
    // If we have a lock and it hasn't expired, just return
    if (this.lockUntil && this.lockUntil > Date.now()) {
        return this;
    }
    
    // If this is the first failed attempt or we're not locked
    const updates = { $inc: { loginAttempts: 1 } };
    
    // If we've exceeded max attempts and there's no lock, set lock
    if (this.loginAttempts + 1 >= 5 && !this.isLocked) {
        updates.$set = {
            lockUntil: Date.now() + 30 * 60 * 1000 // 30 minutes
        };
    }
    
    return await this.updateOne(updates);
};

// Method to handle successful login
UserSchema.methods.handleSuccessfulLogin = async function() {
    // If we have login attempts or lock, remove them
    const updates = {
        $unset: { loginAttempts: 1, lockUntil: 1 },
        $set: { lastLogin: Date.now() }
    };
    
    return await this.updateOne(updates);
};

// Method to start free trial
UserSchema.methods.startFreeTrial = function() {
    if (this.subscription.type !== 'free') {
        throw new Error('Trial already used or user is already premium');
    }
    
    const trialEnd = new Date();
    trialEnd.setDate(trialEnd.getDate() + 3); // 3 days
    
    this.subscription.type = 'trial';
    this.subscription.trialEndsAt = trialEnd;
    this.subscription.startDate = new Date();
};

// Clean up expired refresh tokens
UserSchema.methods.cleanupRefreshTokens = function() {
    this.refreshTokens = this.refreshTokens.filter(
        token => token.createdAt.getTime() + 30 * 24 * 60 * 60 * 1000 > Date.now()
    );
};

module.exports = mongoose.model('User', UserSchema);