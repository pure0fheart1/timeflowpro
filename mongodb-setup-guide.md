# MongoDB Installation Guide

## Option 1: MongoDB Atlas (Cloud Database - Recommended)

This is the **easiest and fastest** way to get MongoDB running:

### Steps:
1. **Go to MongoDB Atlas**: https://www.mongodb.com/atlas/database
2. **Sign up** for a free account (no credit card required)
3. **Create a free cluster** (M0 Sandbox - 512MB storage)
4. **Get connection string**:
   - In Atlas Dashboard, click "Connect"
   - Choose "Connect your application"
   - Copy the connection string
5. **Update backend configuration**:
   - Open: `C:\Users\jamie\Desktop\flow-timer-pro\server\.env`
   - Replace the MONGODB_URI line with your Atlas connection string:
   ```
   MONGODB_URI=mongodb+srv://username:password@cluster0.xxxxx.mongodb.net/flow-timer-pro?retryWrites=true&w=majority
   ```

### Advantages:
- ✅ No local installation needed
- ✅ Always available and backed up
- ✅ Free tier with 512MB storage
- ✅ Works from anywhere
- ✅ Automatic updates and maintenance

---

## Option 2: Local MongoDB Installation

### Method A: Wait for Windows Package Manager (Recommended for Local)
The `winget install MongoDB.Server` command was downloading MongoDB 8.0.12 (726MB). 

**Check if it completed:**
```bash
mongod --version
```

If installed, start MongoDB:
```bash
# Create data directory
mkdir C:\data\db

# Start MongoDB
mongod --dbpath C:\data\db
```

### Method B: Manual Download (If winget failed)
1. **Download MongoDB Community Server**: https://www.mongodb.com/try/download/community
2. **Run the installer** (choose "Complete" installation)
3. **Start MongoDB as a Service** (recommended during installation)

### Method C: Docker (If you have Docker)
```bash
docker run --name mongodb -d -p 27017:27017 mongo:latest
```

---

## Quick Test - Is MongoDB Working?

### For Atlas:
Your connection string should work immediately after setup.

### For Local MongoDB:
```bash
# Test if MongoDB is running
mongod --version

# Connect to MongoDB shell
mongosh

# In the shell, test:
show dbs
```

---

## Start Flow Timer Pro Backend

Once MongoDB is ready (Atlas or Local):

```bash
cd C:\Users\jamie\Desktop\flow-timer-pro\server
npm start
```

You should see:
```
🚀 Flow Timer Pro API running on port 3001
MongoDB Connected: cluster0-shard-00-00.xxxxx.mongodb.net:27017
```

## Test the Complete Application

1. **Backend**: http://localhost:3001/api/health
2. **Frontend**: Open `index.html` in browser
3. **Try Authentication**: Click "Sign Up" and create an account!

---

## Troubleshooting

### Atlas Issues:
- Ensure IP address is whitelisted (use 0.0.0.0/0 for development)
- Check username/password in connection string
- Ensure network access is configured

### Local MongoDB Issues:
- Ensure port 27017 is not in use
- Check Windows Firewall settings
- Try running as Administrator

### Backend Connection Issues:
- Check `.env` file has correct MONGODB_URI
- Ensure MongoDB is running before starting backend
- Check backend logs for connection errors