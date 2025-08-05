const express = require('express');
const { body, validationResult } = require('express-validator');
const UserData = require('../models/UserData');
const { protect, requirePremium } = require('../middleware/auth');

const router = express.Router();

// All routes are protected
router.use(protect);

// @desc    Get user data
// @route   GET /api/data
// @access  Private
router.get('/', async (req, res) => {
    try {
        let userData = await UserData.findOne({ userId: req.user._id });
        
        // Create user data if it doesn't exist
        if (!userData) {
            userData = await UserData.create({ userId: req.user._id });
        }

        res.status(200).json({
            success: true,
            data: userData
        });

    } catch (error) {
        console.error('Get user data error:', error);
        res.status(500).json({
            success: false,
            error: 'Error fetching user data'
        });
    }
});

// @desc    Sync user data
// @route   POST /api/data/sync
// @access  Private
router.post('/sync', [
    body('settings').optional().isObject(),
    body('stats').optional().isObject(),
    body('currentSession').optional().isObject()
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

        let userData = await UserData.findOne({ userId: req.user._id });
        
        if (!userData) {
            userData = await UserData.create({ userId: req.user._id });
        }

        // Check sync version to prevent conflicts
        const clientSyncVersion = req.body.syncVersion || 0;
        
        if (clientSyncVersion < userData.syncVersion) {
            // Client data is outdated, return server data
            return res.status(409).json({
                success: false,
                error: 'Data conflict detected',
                serverData: userData,
                message: 'Your local data is outdated. Please refresh to get the latest data.'
            });
        }

        // Update allowed fields
        const allowedFields = ['settings', 'stats', 'currentSession', 'goals'];
        const updates = {};

        allowedFields.forEach(field => {
            if (req.body[field]) {
                updates[field] = { ...userData[field].toObject(), ...req.body[field] };
            }
        });

        // Update sync metadata
        updates.lastSyncAt = new Date();
        updates.syncVersion = userData.syncVersion + 1;

        const updatedUserData = await UserData.findByIdAndUpdate(
            userData._id,
            updates,
            { new: true, runValidators: true }
        );

        res.status(200).json({
            success: true,
            message: 'Data synced successfully',
            data: updatedUserData
        });

    } catch (error) {
        console.error('Sync data error:', error);
        res.status(500).json({
            success: false,
            error: 'Error syncing data'
        });
    }
});

// @desc    Add session
// @route   POST /api/data/session
// @access  Private
router.post('/session', [
    body('mode').isIn(['work', 'fun']).withMessage('Mode must be work or fun'),
    body('duration').isNumeric().withMessage('Duration must be a number'),
    body('startTime').isISO8601().withMessage('Start time must be a valid date'),
    body('endTime').isISO8601().withMessage('End time must be a valid date'),
    body('completed').optional().isBoolean(),
    body('profile').optional().isString()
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

        let userData = await UserData.findOne({ userId: req.user._id });
        
        if (!userData) {
            userData = await UserData.create({ userId: req.user._id });
        }

        const sessionData = {
            mode: req.body.mode,
            duration: req.body.duration,
            startTime: new Date(req.body.startTime),
            endTime: new Date(req.body.endTime),
            completed: req.body.completed !== undefined ? req.body.completed : true,
            profile: req.body.profile || 'default'
        };

        // Add session using the model method
        userData.addSession(sessionData);
        await userData.save();

        res.status(201).json({
            success: true,
            message: 'Session added successfully',
            data: {
                session: sessionData,
                stats: userData.stats
            }
        });

    } catch (error) {
        console.error('Add session error:', error);
        res.status(500).json({
            success: false,
            error: 'Error adding session'
        });
    }
});

// @desc    Get sessions with pagination
// @route   GET /api/data/sessions
// @access  Private
router.get('/sessions', async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const mode = req.query.mode; // Optional filter by mode

        const userData = await UserData.findOne({ userId: req.user._id });
        
        if (!userData) {
            return res.status(404).json({
                success: false,
                error: 'User data not found'
            });
        }

        let sessions = userData.sessions;

        // Filter by mode if specified
        if (mode && ['work', 'fun'].includes(mode)) {
            sessions = sessions.filter(session => session.mode === mode);
        }

        // Sort by start time (newest first)
        sessions = sessions.sort((a, b) => new Date(b.startTime) - new Date(a.startTime));

        // Pagination
        const startIndex = (page - 1) * limit;
        const endIndex = page * limit;
        const paginatedSessions = sessions.slice(startIndex, endIndex);

        const totalSessions = sessions.length;
        const totalPages = Math.ceil(totalSessions / limit);

        res.status(200).json({
            success: true,
            data: {
                sessions: paginatedSessions,
                pagination: {
                    currentPage: page,
                    totalPages,
                    totalSessions,
                    hasNextPage: endIndex < totalSessions,
                    hasPrevPage: startIndex > 0
                }
            }
        });

    } catch (error) {
        console.error('Get sessions error:', error);
        res.status(500).json({
            success: false,
            error: 'Error fetching sessions'
        });
    }
});

// @desc    Get analytics data (Premium feature)
// @route   GET /api/data/analytics
// @access  Private + Premium
router.get('/analytics', requirePremium, async (req, res) => {
    try {
        const period = req.query.period || 'week'; // week, month, year
        const userData = await UserData.findOne({ userId: req.user._id });
        
        if (!userData) {
            return res.status(404).json({
                success: false,
                error: 'User data not found'
            });
        }

        let analytics = {};

        switch (period) {
            case 'week':
                analytics = userData.getWeeklyStats();
                break;
            case 'month':
                // Implement monthly stats
                analytics = getMonthlyStats(userData);
                break;
            case 'year':
                // Implement yearly stats
                analytics = getYearlyStats(userData);
                break;
            default:
                analytics = userData.getWeeklyStats();
        }

        // Add additional analytics
        analytics.completionRate = userData.completionRate;
        analytics.averageSessionLength = userData.averageSessionLength;
        analytics.productivityTrend = calculateProductivityTrend(userData);
        analytics.peakHours = calculatePeakHours(userData);

        res.status(200).json({
            success: true,
            data: {
                period,
                analytics
            }
        });

    } catch (error) {
        console.error('Get analytics error:', error);
        res.status(500).json({
            success: false,
            error: 'Error fetching analytics'
        });
    }
});

// @desc    Create custom profile (Premium feature)
// @route   POST /api/data/profile
// @access  Private + Premium
router.post('/profile', requirePremium, [
    body('name').trim().isLength({ min: 1, max: 50 }).withMessage('Profile name is required'),
    body('workLength').isNumeric().isFloat({ min: 1, max: 120 }).withMessage('Work length must be 1-120 minutes'),
    body('breakLength').isNumeric().isFloat({ min: 1, max: 60 }).withMessage('Break length must be 1-60 minutes'),
    body('funRatio').isNumeric().isFloat({ min: 0.1, max: 1.0 }).withMessage('Fun ratio must be 0.1-1.0'),
    body('color').optional().isString(),
    body('icon').optional().isString()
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

        const userData = await UserData.findOne({ userId: req.user._id });
        
        if (!userData) {
            return res.status(404).json({
                success: false,
                error: 'User data not found'
            });
        }

        // Check profile limit (e.g., max 10 custom profiles)
        if (userData.customProfiles.length >= 10) {
            return res.status(400).json({
                success: false,
                error: 'Maximum number of custom profiles reached (10)'
            });
        }

        const newProfile = {
            name: req.body.name,
            workLength: req.body.workLength,
            breakLength: req.body.breakLength,
            funRatio: req.body.funRatio,
            color: req.body.color || 'gold',
            icon: req.body.icon || '⚡'
        };

        userData.customProfiles.push(newProfile);
        userData.syncVersion++;
        await userData.save();

        res.status(201).json({
            success: true,
            message: 'Custom profile created successfully',
            data: {
                profile: newProfile
            }
        });

    } catch (error) {
        console.error('Create profile error:', error);
        res.status(500).json({
            success: false,
            error: 'Error creating custom profile'
        });
    }
});

// Helper functions for analytics
function getMonthlyStats(userData) {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    const monthlyStats = userData.dailyStats.filter(stat => stat.date >= thirtyDaysAgo);
    
    return monthlyStats.reduce((acc, stat) => ({
        workTime: acc.workTime + stat.workTime,
        funTime: acc.funTime + stat.funTime,
        sessions: acc.sessions + stat.sessions,
        completedSessions: acc.completedSessions + stat.completedSessions
    }), {
        workTime: 0,
        funTime: 0,
        sessions: 0,
        completedSessions: 0
    });
}

function getYearlyStats(userData) {
    const oneYearAgo = new Date();
    oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
    
    const yearlyStats = userData.dailyStats.filter(stat => stat.date >= oneYearAgo);
    
    return yearlyStats.reduce((acc, stat) => ({
        workTime: acc.workTime + stat.workTime,
        funTime: acc.funTime + stat.funTime,
        sessions: acc.sessions + stat.sessions,
        completedSessions: acc.completedSessions + stat.completedSessions
    }), {
        workTime: 0,
        funTime: 0,
        sessions: 0,
        completedSessions: 0
    });
}

function calculateProductivityTrend(userData) {
    const recentStats = userData.dailyStats.slice(-14); // Last 14 days
    if (recentStats.length < 7) return 'insufficient_data';
    
    const firstWeek = recentStats.slice(0, 7);
    const secondWeek = recentStats.slice(7, 14);
    
    const firstWeekAvg = firstWeek.reduce((sum, stat) => sum + stat.workTime, 0) / 7;
    const secondWeekAvg = secondWeek.reduce((sum, stat) => sum + stat.workTime, 0) / 7;
    
    const trend = ((secondWeekAvg - firstWeekAvg) / firstWeekAvg) * 100;
    
    if (trend > 10) return 'increasing';
    if (trend < -10) return 'decreasing';
    return 'stable';
}

function calculatePeakHours(userData) {
    const hourCounts = new Array(24).fill(0);
    
    userData.sessions.forEach(session => {
        const hour = new Date(session.startTime).getHours();
        hourCounts[hour] += session.duration;
    });
    
    const maxTime = Math.max(...hourCounts);
    const peakHour = hourCounts.indexOf(maxTime);
    
    return {
        hour: peakHour,
        timeSpent: maxTime
    };
}

module.exports = router;