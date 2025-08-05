# Flow Timer Pro - Setup Instructions

## Frontend Application
✅ **RUNNING** - The frontend application should now be open in your browser at `file:///.../index.html`

The app works in offline mode without authentication. You can:
- Start/stop timer sessions
- Switch between work and fun modes  
- Customize settings and themes
- View statistics and progress

## Backend Setup (Optional - for Authentication & Cloud Sync)

### Prerequisites
1. **Install MongoDB:**
   - Download MongoDB Community Server from: https://www.mongodb.com/try/download/community
   - Or use MongoDB Atlas (cloud): https://www.mongodb.com/atlas
   - Or install via Chocolatey: `choco install mongodb`

### Quick Start with MongoDB
1. **Start MongoDB locally:**
   ```bash
   # If installed via installer
   mongod --dbpath C:\data\db
   
   # Or if using MongoDB service
   net start MongoDB
   ```

2. **Start the backend server:**
   ```bash
   cd server
   npm start
   ```

### Using MongoDB Atlas (Cloud Database)
1. Create free account at https://www.mongodb.com/atlas
2. Create a cluster and get connection string
3. Update `server/.env` file:
   ```
   MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/flow-timer-pro
   ```
4. Start the server: `npm start`

## Features Available

### Without Backend (Offline Mode)
- ✅ Timer functionality
- ✅ Local data storage
- ✅ Settings and themes
- ✅ Basic statistics
- ✅ Profile management
- ❌ User accounts
- ❌ Cloud sync
- ❌ Premium features

### With Backend (Full Features)
- ✅ All offline features
- ✅ User registration/login
- ✅ Cloud data synchronization
- ✅ Session security
- ✅ Premium subscription management
- ✅ Advanced analytics
- ✅ Data export
- ✅ Multi-device sync

## API Endpoints (Backend Running)
- Health Check: http://localhost:3001/api/health
- API Documentation: http://localhost:3001/api/docs

## Troubleshooting

### MongoDB Connection Issues
- Ensure MongoDB is running on port 27017
- Check `.env` file has correct MONGODB_URI
- Try using MongoDB Atlas for easier setup

### Port Conflicts
- Backend runs on port 3001 by default
- Change PORT in `.env` file if needed

### CORS Issues
- Backend is configured for http://localhost:3000
- Add your domain to ALLOWED_ORIGINS in `.env`

## Next Steps
1. Try the app in offline mode first
2. Set up MongoDB for full features
3. Create user account and test cloud sync
4. Explore premium features