const mongoose = require('mongoose');

const SessionSchema = new mongoose.Schema({
    mode: {
        type: String,
        enum: ['work', 'fun'],
        required: true
    },
    duration: {
        type: Number,
        required: true,
        min: 0
    },
    startTime: {
        type: Date,
        required: true
    },
    endTime: {
        type: Date,
        required: true
    },
    completed: {
        type: Boolean,
        default: true
    },
    profile: {
        type: String,
        default: 'default'
    }
}, {
    timestamps: true
});

const DailyStatsSchema = new mongoose.Schema({
    date: {
        type: Date,
        required: true
    },
    workTime: {
        type: Number,
        default: 0
    },
    funTime: {
        type: Number,
        default: 0
    },
    sessions: {
        type: Number,
        default: 0
    },
    completedSessions: {
        type: Number,
        default: 0
    },
    streak: {
        type: Number,
        default: 0
    }
});

const UserDataSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        unique: true
    },
    // Current session state (for resuming sessions)
    currentSession: {
        isRunning: {
            type: Boolean,
            default: false
        },
        mode: {
            type: String,
            enum: ['work', 'fun'],
            default: 'work'
        },
        currentSessionTime: {
            type: Number,
            default: 0
        },
        sessionStartTime: {
            type: Date,
            default: null
        },
        profile: {
            type: String,
            default: 'default'
        }
    },
    
    // User preferences and settings
    settings: {
        workSessionLength: {
            type: Number,
            default: 25,
            min: 1,
            max: 120
        },
        shortBreakLength: {
            type: Number,
            default: 5,
            min: 1,
            max: 30
        },
        longBreakLength: {
            type: Number,
            default: 15,
            min: 1,
            max: 60
        },
        funTimeRatio: {
            type: Number,
            default: 0.5,
            min: 0.1,
            max: 1.0
        },
        autoBreakReminder: {
            type: Boolean,
            default: true
        },
        soundEnabled: {
            type: Boolean,
            default: true
        },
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
        darkMode: {
            type: Boolean,
            default: true
        }
    },
    
    // Lifetime statistics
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
        completedSessions: {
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
        },
        firstSessionDate: {
            type: Date,
            default: Date.now
        }
    },
    
    // Session history
    sessions: [SessionSchema],
    
    // Daily statistics
    dailyStats: [DailyStatsSchema],
    
    // Goals and targets
    goals: {
        dailyWorkMinutes: {
            type: Number,
            default: 480, // 8 hours
            min: 30,
            max: 1440
        },
        weeklyWorkMinutes: {
            type: Number,
            default: 2400, // 40 hours
            min: 180,
            max: 10080
        },
        streakTarget: {
            type: Number,
            default: 7,
            min: 1,
            max: 365
        }
    },
    
    // Custom profiles (premium feature)
    customProfiles: [{
        name: {
            type: String,
            required: true,
            maxlength: 50
        },
        workLength: {
            type: Number,
            required: true,
            min: 1,
            max: 120
        },
        breakLength: {
            type: Number,
            required: true,
            min: 1,
            max: 60
        },
        funRatio: {
            type: Number,
            required: true,
            min: 0.1,
            max: 1.0
        },
        color: {
            type: String,
            default: 'gold'
        },
        icon: {
            type: String,
            default: '⚡'
        }
    }],
    
    // Data sync metadata
    lastSyncAt: {
        type: Date,
        default: Date.now
    },
    syncVersion: {
        type: Number,
        default: 1
    }
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Indexes for performance
UserDataSchema.index({ userId: 1 });
UserDataSchema.index({ 'sessions.startTime': -1 });
UserDataSchema.index({ 'dailyStats.date': -1 });
UserDataSchema.index({ updatedAt: -1 });

// Virtual for completion rate
UserDataSchema.virtual('completionRate').get(function() {
    if (this.stats.totalSessions === 0) return 0;
    return (this.stats.completedSessions / this.stats.totalSessions) * 100;
});

// Virtual for average session length
UserDataSchema.virtual('averageSessionLength').get(function() {
    if (this.sessions.length === 0) return 0;
    const totalDuration = this.sessions.reduce((sum, session) => sum + session.duration, 0);
    return Math.round(totalDuration / this.sessions.length);
});

// Method to add a new session
UserDataSchema.methods.addSession = function(sessionData) {
    this.sessions.push(sessionData);
    
    // Update stats
    this.stats.totalSessions++;
    if (sessionData.completed) {
        this.stats.completedSessions++;
    }
    
    if (sessionData.mode === 'work') {
        this.stats.totalWorkTime += sessionData.duration;
    } else {
        this.stats.totalFunTime += sessionData.duration;
    }
    
    this.stats.lastActiveDate = new Date();
    
    // Update daily stats
    this.updateDailyStats(sessionData);
    
    // Update sync metadata
    this.lastSyncAt = new Date();
    this.syncVersion++;
};

// Method to update daily stats
UserDataSchema.methods.updateDailyStats = function(sessionData) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    let dailyStat = this.dailyStats.find(stat => 
        stat.date.getTime() === today.getTime()
    );
    
    if (!dailyStat) {
        dailyStat = {
            date: today,
            workTime: 0,
            funTime: 0,
            sessions: 0,
            completedSessions: 0,
            streak: this.stats.currentStreak
        };
        this.dailyStats.push(dailyStat);
    }
    
    // Update daily stats
    dailyStat.sessions++;
    if (sessionData.completed) {
        dailyStat.completedSessions++;
    }
    
    if (sessionData.mode === 'work') {
        dailyStat.workTime += sessionData.duration;
        
        // Update streak if this is a work session
        this.updateStreak();
    } else {
        dailyStat.funTime += sessionData.duration;
    }
    
    // Keep only last 90 days of daily stats
    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
    
    this.dailyStats = this.dailyStats.filter(stat => stat.date >= ninetyDaysAgo);
};

// Method to update streak
UserDataSchema.methods.updateStreak = function() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    
    const lastActive = new Date(this.stats.lastActiveDate);
    lastActive.setHours(0, 0, 0, 0);
    
    if (lastActive.getTime() === yesterday.getTime()) {
        // Continuing streak
        this.stats.currentStreak++;
    } else if (lastActive.getTime() < yesterday.getTime()) {
        // Broken streak
        this.stats.currentStreak = 1;
    }
    // If lastActive is today, keep current streak
    
    // Update longest streak
    if (this.stats.currentStreak > this.stats.longestStreak) {
        this.stats.longestStreak = this.stats.currentStreak;
    }
};

// Method to get weekly stats
UserDataSchema.methods.getWeeklyStats = function() {
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
    
    const weeklyStats = this.dailyStats.filter(stat => stat.date >= oneWeekAgo);
    
    return weeklyStats.reduce((acc, stat) => ({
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
};

// Method to export data (premium feature)
UserDataSchema.methods.exportData = function(format = 'json') {
    const exportData = {
        user: this.userId,
        exportDate: new Date(),
        stats: this.stats,
        settings: this.settings,
        goals: this.goals,
        sessions: this.sessions,
        dailyStats: this.dailyStats,
        customProfiles: this.customProfiles
    };
    
    if (format === 'csv') {
        // Convert to CSV format
        // This would require a CSV conversion library in a real implementation
        return this.convertToCSV(exportData);
    }
    
    return exportData;
};

module.exports = mongoose.model('UserData', UserDataSchema);