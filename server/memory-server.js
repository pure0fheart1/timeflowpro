const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const path = require('path');

const app = express();

// In-memory storage
const users = new Map();
const userData = new Map();
let userIdCounter = 1;

// Middleware
app.use(cors({
    origin: function (origin, callback) {
        // Allow requests with no origin (like mobile apps, curl, or file://)
        if (!origin) return callback(null, true);
        
        const allowedOrigins = [
            'http://localhost:3000',
            'http://127.0.0.1:3000',
            'http://localhost:8080',
            'http://localhost:8000',
            'null' // for file:// protocol
        ];
        
        if (allowedOrigins.includes(origin) || origin.startsWith('file://')) {
            return callback(null, true);
        }
        
        return callback(null, true); // Allow all origins for development
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());

// Serve static files from parent directory
app.use(express.static(path.join(__dirname, '..')));

// Serve index.html at root
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'index.html'));
});

const JWT_SECRET = 'flow-timer-pro-dev-secret';

// Helper functions
const generateToken = (userId) => {
    return jwt.sign({ userId }, JWT_SECRET, { expiresIn: '24h' });
};

const verifyToken = (token) => {
    try {
        return jwt.verify(token, JWT_SECRET);
    } catch (error) {
        return null;
    }
};

// Auth middleware
const protect = async (req, res, next) => {
    let token;
    
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        token = req.headers.authorization.split(' ')[1];
    }
    
    if (!token) {
        return res.status(401).json({ success: false, error: 'Not authorized' });
    }
    
    const decoded = verifyToken(token);
    if (!decoded) {
        return res.status(401).json({ success: false, error: 'Invalid token' });
    }
    
    req.user = users.get(decoded.userId);
    if (!req.user) {
        return res.status(401).json({ success: false, error: 'User not found' });
    }
    
    next();
};

// Health check
app.get('/api/health', (req, res) => {
    res.json({
        success: true,
        message: 'Flow Timer Pro API is running (Memory DB)',
        timestamp: new Date().toISOString()
    });
});

// Auth routes
app.post('/api/auth/register', async (req, res) => {
    try {
        const { name, email, password } = req.body;
        
        // Check if user exists
        for (let [id, user] of users) {
            if (user.email === email) {
                return res.status(400).json({
                    success: false,
                    error: 'User already exists with this email'
                });
            }
        }
        
        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);
        
        // Create user
        const userId = userIdCounter++;
        const user = {
            _id: userId,
            name,
            email,
            password: hashedPassword,
            subscription: {
                type: 'free',
                status: 'active'
            },
            preferences: {
                theme: 'gold',
                fontFamily: 'modern',
                darkMode: true
            },
            createdAt: new Date()
        };
        
        users.set(userId, user);
        
        // Create user data
        userData.set(userId, {
            userId,
            settings: {},
            stats: {
                totalWorkTime: 0,
                totalFunTime: 0,
                totalSessions: 0
            },
            sessions: [],
            createdAt: new Date()
        });
        
        // Generate token
        const token = generateToken(userId);
        
        res.status(201).json({
            success: true,
            message: 'User registered successfully',
            data: {
                user: {
                    id: userId,
                    name,
                    email,
                    subscription: user.subscription,
                    preferences: user.preferences
                },
                token,
                refreshToken: token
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

app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        
        // Find user
        let foundUser = null;
        for (let [id, user] of users) {
            if (user.email === email) {
                foundUser = user;
                break;
            }
        }
        
        if (!foundUser) {
            return res.status(401).json({
                success: false,
                error: 'Invalid credentials'
            });
        }
        
        // Check password
        const isMatch = await bcrypt.compare(password, foundUser.password);
        if (!isMatch) {
            return res.status(401).json({
                success: false,
                error: 'Invalid credentials'
            });
        }
        
        // Generate token
        const token = generateToken(foundUser._id);
        
        // Get user data
        const userDataDoc = userData.get(foundUser._id);
        
        res.json({
            success: true,
            message: 'Login successful',
            data: {
                user: {
                    id: foundUser._id,
                    name: foundUser.name,
                    email: foundUser.email,
                    subscription: foundUser.subscription,
                    preferences: foundUser.preferences
                },
                userData: userDataDoc,
                token,
                refreshToken: token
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

app.post('/api/auth/logout', protect, (req, res) => {
    res.json({
        success: true,
        message: 'Logged out successfully'
    });
});

app.get('/api/auth/me', protect, (req, res) => {
    const userDataDoc = userData.get(req.user._id);
    
    res.json({
        success: true,
        data: {
            user: {
                id: req.user._id,
                name: req.user.name,
                email: req.user.email,
                subscription: req.user.subscription,
                preferences: req.user.preferences
            },
            userData: userDataDoc
        }
    });
});

// Data routes
app.get('/api/data', protect, (req, res) => {
    const userDataDoc = userData.get(req.user._id);
    
    res.json({
        success: true,
        data: userDataDoc || {}
    });
});

app.post('/api/data/sync', protect, (req, res) => {
    const userId = req.user._id;
    const syncData = req.body;
    
    let userDataDoc = userData.get(userId);
    if (!userDataDoc) {
        userDataDoc = {
            userId,
            settings: {},
            stats: { totalWorkTime: 0, totalFunTime: 0, totalSessions: 0 },
            sessions: []
        };
    }
    
    // Update with synced data
    if (syncData.settings) {
        userDataDoc.settings = { ...userDataDoc.settings, ...syncData.settings };
    }
    if (syncData.stats) {
        userDataDoc.stats = { ...userDataDoc.stats, ...syncData.stats };
    }
    if (syncData.currentSession) {
        userDataDoc.currentSession = syncData.currentSession;
    }
    
    userData.set(userId, userDataDoc);
    
    res.json({
        success: true,
        message: 'Data synced successfully',
        data: userDataDoc
    });
});

app.post('/api/data/session', protect, (req, res) => {
    const userId = req.user._id;
    const sessionData = req.body;
    
    let userDataDoc = userData.get(userId);
    if (!userDataDoc) {
        userDataDoc = {
            userId,
            settings: {},
            stats: { totalWorkTime: 0, totalFunTime: 0, totalSessions: 0 },
            sessions: []
        };
    }
    
    // Add session
    userDataDoc.sessions.push({
        ...sessionData,
        createdAt: new Date()
    });
    
    // Update stats
    userDataDoc.stats.totalSessions++;
    if (sessionData.mode === 'work') {
        userDataDoc.stats.totalWorkTime += sessionData.duration;
    } else {
        userDataDoc.stats.totalFunTime += sessionData.duration;
    }
    
    userData.set(userId, userDataDoc);
    
    res.json({
        success: true,
        message: 'Session saved successfully',
        data: { session: sessionData, stats: userDataDoc.stats }
    });
});

// Subscription routes
app.get('/api/subscription', protect, (req, res) => {
    res.json({
        success: true,
        data: {
            subscription: req.user.subscription,
            isPremium: req.user.subscription.type === 'premium',
            features: {
                unlimitedSessions: req.user.subscription.type === 'premium',
                customProfiles: req.user.subscription.type === 'premium',
                advancedAnalytics: req.user.subscription.type === 'premium',
                dataExport: req.user.subscription.type === 'premium'
            }
        }
    });
});

// Debug endpoint to view all users (development only)
app.get('/api/debug/users', (req, res) => {
    const allUsers = [];
    users.forEach((user, id) => {
        allUsers.push({
            id: id,
            name: user.name,
            email: user.email,
            subscription: user.subscription,
            createdAt: user.createdAt
        });
    });
    
    res.json({
        success: true,
        totalUsers: users.size,
        users: allUsers,
        note: "This is a development endpoint - passwords are hidden for security"
    });
});

// Debug endpoint to view user data storage
app.get('/api/debug/userdata', (req, res) => {
    const allUserData = [];
    userData.forEach((data, userId) => {
        allUserData.push({
            userId: userId,
            stats: data.stats,
            sessionsCount: data.sessions?.length || 0,
            hasSettings: !!data.settings
        });
    });
    
    res.json({
        success: true,
        totalUserData: userData.size,
        userData: allUserData
    });
});

// Error handler
app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).json({
        success: false,
        error: 'Internal server error'
    });
});

const PORT = 3001;
app.listen(PORT, () => {
    console.log(`🚀 Flow Timer Pro API running on port ${PORT} (Memory Database)`);
    console.log(`💾 Using in-memory database - data will reset on restart`);
    console.log(`🌐 Health check: http://localhost:${PORT}/api/health`);
    console.log(`✅ Ready for authentication!`);
});

module.exports = app;