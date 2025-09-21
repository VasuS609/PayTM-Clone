const express = require('express');
const { authMiddleware } = require('../middleware');
const { Account } = require('../db');
const mongoose = require('mongoose');
const zod = require('zod');

const router = express.Router();

router.get("/balance", authMiddleware, async (req, res) => {
    try {
        const account = await Account.findOne({
            userId: req.userId
        });

        if (!account) {
            return res.status(404).json({
                message: "Account not found"
            });
        }

        res.json({
            balance: account.balance
        });
    } catch (error) {
        console.error('Balance fetch error:', error);
        res.status(500).json({
            message: "Internal server error"
        });
    }
});

const transferBody = zod.object({
    to: zod.string().min(1),
    amount: zod.number().positive().max(1000000) // Max transfer limit
});

router.post("/transfer", authMiddleware, async (req, res) => {
    const session = await mongoose.startSession();

    try {
        session.startTransaction();
        
        // Validate input
        const { success } = transferBody.safeParse(req.body);
        if (!success) {
            await session.abortTransaction();
            return res.status(400).json({
                message: "Invalid transfer data"
            });
        }

        const { amount, to } = req.body;

        // Check if trying to transfer to self
        if (req.userId === to) {
            await session.abortTransaction();
            return res.status(400).json({
                message: "Cannot transfer to yourself"
            });
        }

        // Fetch the accounts within the transaction
        const account = await Account.findOne({ userId: req.userId }).session(session);

        if (!account || account.balance < amount) {
            await session.abortTransaction();
            return res.status(400).json({
                message: "Insufficient balance"
            });
        }

        const toAccount = await Account.findOne({ userId: to }).session(session);

        if (!toAccount) {
            await session.abortTransaction();
            return res.status(400).json({
                message: "Invalid recipient account"
            });
        }

        // Perform the transfer
        await Account.updateOne(
            { userId: req.userId }, 
            { $inc: { balance: -amount } }
        ).session(session);
        
        await Account.updateOne(
            { userId: to }, 
            { $inc: { balance: amount } }
        ).session(session);

        // Commit the transaction
        await session.commitTransaction();
        
        res.json({
            message: "Transfer successful"
        });
    } catch (error) {
        await session.abortTransaction();
        console.error('Transfer error:', error);
        res.status(500).json({
            message: "Transfer failed"
        });
    } finally {
        session.endSession();
    }
});

module.exports = router;