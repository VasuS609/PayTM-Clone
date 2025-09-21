// backend/config.js
module.exports = {
    JWT_SECRET: process.env.JWT_SECRET || "your-super-secret-jwt-key-please-change-in-production-123456789",
    MONGODB_URL: process.env.MONGODB_URL || "mongodb://127.0.0.1:27017/paytm-clone",
    PORT: process.env.PORT || 3000,
    BCRYPT_ROUNDS: 12
}