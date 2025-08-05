// Temporary in-memory database solution for development
// This allows the app to work without MongoDB installation

const users = new Map();
const userData = new Map();
let userIdCounter = 1;

class MemoryDB {
    constructor() {
        this.collections = {
            users: new Map(),
            userdata: new Map()
        };
        this.userIdCounter = 1;
    }

    // User operations
    async createUser(userData) {
        const userId = this.userIdCounter++;
        const user = {
            _id: userId,
            ...userData,
            createdAt: new Date(),
            updatedAt: new Date()
        };
        this.collections.users.set(userId, user);
        return user;
    }

    async findUserByEmail(email) {
        for (let [id, user] of this.collections.users) {
            if (user.email === email) {
                return user;
            }
        }
        return null;
    }

    async findUserById(id) {
        return this.collections.users.get(parseInt(id));
    }

    // UserData operations
    async createUserData(userId, data = {}) {
        const userDataDoc = {
            _id: this.userIdCounter++,
            userId: parseInt(userId),
            ...data,
            createdAt: new Date(),
            updatedAt: new Date()
        };
        this.collections.userdata.set(userId, userDataDoc);
        return userDataDoc;
    }

    async findUserData(userId) {
        return this.collections.userdata.get(parseInt(userId));
    }

    async updateUserData(userId, data) {
        const existing = this.collections.userdata.get(parseInt(userId));
        if (existing) {
            const updated = { ...existing, ...data, updatedAt: new Date() };
            this.collections.userdata.set(parseInt(userId), updated);
            return updated;
        }
        return null;
    }
}

module.exports = new MemoryDB();