const express = require('express');
const router = express.Router();
const zod = require("zod");
const bcrypt = require('bcrypt');
const { User, Account } = require("../db");
const jwt = require("jsonwebtoken");
const { JWT_SECRET } = require("../config");
const { authMiddleware } = require("../middleware");

const signupBody = zod.object({
    username: zod.string().email(),
    firstName: zod.string().min(1).max(50),
    lastName: zod.string().min(1).max(50),
    password: zod.string().min(6)
})

router.post("/signup", async (req, res) => {
    try {
        const { success } = signupBody.safeParse(req.body);
        if (!success) {
            return res.status(411).json({
                message: "Invalid input data"
            });
        }

        const existingUser = await User.findOne({
            username: req.body.username
        });

        if (existingUser) {
            return res.status(411).json({
                message: "Email already taken"
            });
        }

        // Hash password before storing
        const saltRounds = 12;
        const hashedPassword = await bcrypt.hash(req.body.password, saltRounds);

        const user = await User.create({
            username: req.body.username,
            password: hashedPassword, // Store hashed password
            firstName: req.body.firstName,
            lastName: req.body.lastName,
        });

        const userId = user._id;

        // Create account with random balance
        await Account.create({
            userId,
            balance: 1 + Math.random() * 10000
        });

        const token = jwt.sign({
            userId
        }, JWT_SECRET, { expiresIn: '24h' }); // Add expiration

        res.json({
            message: "User created successfully",
            token: token
        });
    } catch (error) {
        console.error('Signup error:', error);
        res.status(500).json({
            message: "Internal server error"
        });
    }
});

const signinBody = zod.object({
    username: zod.string().email(),
    password: zod.string()
})

router.post("/signin", async (req, res) => {
    try {
        const { success } = signinBody.safeParse(req.body);
        if (!success) {
            return res.status(411).json({
                message: "Invalid input data"
            });
        }

        const user = await User.findOne({
            username: req.body.username
        });

        if (!user) {
            return res.status(411).json({
                message: "Invalid credentials"
            });
        }

        // Compare hashed password
        const passwordMatch = await bcrypt.compare(req.body.password, user.password);
        
        if (!passwordMatch) {
            return res.status(411).json({
                message: "Invalid credentials"
            });
        }

        const token = jwt.sign({
            userId: user._id
        }, JWT_SECRET, { expiresIn: '24h' });

        res.json({
            token: token
        });
    } catch (error) {
        console.error('Signin error:', error);
        res.status(500).json({
            message: "Internal server error"
        });
    }
});

const updateBody = zod.object({
    password: zod.string().min(6).optional(),
    firstName: zod.string().min(1).max(50).optional(),
    lastName: zod.string().min(1).max(50).optional(),
})

router.put("/", authMiddleware, async (req, res) => {
    try {
        const { success } = updateBody.safeParse(req.body);
        if (!success) {
            return res.status(411).json({
                message: "Error while updating information"
            });
        }

        const updateData = { ...req.body };
        
        // Hash password if being updated
        if (updateData.password) {
            const saltRounds = 12;
            updateData.password = await bcrypt.hash(updateData.password, saltRounds);
        }

        await User.updateOne(
            { _id: req.userId }, // Fixed: was using wrong filter
            updateData
        );

        res.json({
            message: "Updated successfully"
        });
    } catch (error) {
        console.error('Update error:', error);
        res.status(500).json({
            message: "Internal server error"
        });
    }
});

// FIXED: Added authentication and input validation
router.get("/bulk", authMiddleware, async (req, res) => {
    try {
        const filter = req.query.filter || "";
        
        // Input validation
        if (filter.length > 50) {
            return res.status(400).json({
                message: "Search filter too long"
            });
        }

        const users = await User.find({
            $and: [
                { _id: { $ne: req.userId } }, // Exclude current user
                {
                    $or: [{
                        firstName: {
                            $regex: filter,
                            $options: "i" // Case insensitive
                        }
                    }, {
                        lastName: {
                            $regex: filter,
                            $options: "i"
                        }
                    }]
                }
            ]
        }).limit(20); // Limit results

        res.json({
            user: users.map(user => ({
                username: user.username,
                firstName: user.firstName,
                lastName: user.lastName,
                _id: user._id
            }))
        });
    } catch (error) {
        console.error('Bulk users error:', error);
        res.status(500).json({
            message: "Internal server error"
        });
    }
});

module.exports = router;