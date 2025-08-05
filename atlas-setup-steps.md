# MongoDB Atlas Setup - Step by Step Guide

## Step 1: Create MongoDB Atlas Account

1. **Open your browser** and go to: https://www.mongodb.com/atlas/database
2. **Click "Try Free"** (green button)
3. **Sign up with**:
   - Email address
   - Or Google/GitHub account (faster)
4. **Complete the registration form**
5. **Verify your email** if required

## Step 2: Create Your First Cluster

1. **After login**, you'll see "Create a deployment"
2. **Choose "M0 FREE"** (the free tier)
   - 512 MB storage
   - Shared CPU
   - No credit card required
3. **Select a cloud provider**:
   - AWS (recommended)
   - Choose a region close to you (e.g., US East, Europe West)
4. **Cluster Name**: Leave as "Cluster0" (or choose any name)
5. **Click "Create Deployment"**

## Step 3: Set Up Database Security

### A. Create Database User
1. **Username**: Choose a username (e.g., `flowtimer-user`)
2. **Password**: Click "Autogenerate Secure Password" (SAVE THIS PASSWORD!)
3. **Click "Create User"**

### B. Add IP Address
1. **Select "My Local Environment"**
2. **Click "Add My Current IP Address"**
3. **For development, you can also**:
   - Add IP Address: `0.0.0.0/0` (allows access from anywhere)
   - Description: "Allow all IPs for development"
4. **Click "Finish and Close"**

## Step 4: Get Your Connection String

1. **Click "Connect"** on your cluster
2. **Choose "Drivers"**
3. **Select "Node.js"** and **version 4.1 or later**
4. **Copy the connection string** - it looks like:
   ```
   mongodb+srv://flowtimer-user:<password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
   ```
5. **Replace `<password>`** with your actual password
6. **Add database name** after `.net/`: `/flow-timer-pro`

**Final connection string example:**
```
mongodb+srv://flowtimer-user:YourActualPassword@cluster0.abc123.mongodb.net/flow-timer-pro?retryWrites=true&w=majority
```

## Step 5: Update Your Application

Your connection string will be used to update the backend configuration.

## Step 6: Test Connection

Once configured, your backend should connect successfully!

## Important Notes:

- **Save your password** - you'll need it for the connection string
- **Free tier limits**: 512MB storage, which is plenty for this app
- **Atlas manages everything**: backups, updates, security
- **No installation needed** on your computer

## Need Help?

If you get stuck on any step, let me know which step you're on and I'll help you through it!