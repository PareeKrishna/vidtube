// src/routes/subscription.routes.js

import { Router } from "express";
import {
    toggleSubscription,
    getUserChannelSubscribers,
    getSubscribedChannels,
} from "../controllers/subscription.controller.js";
import { verifyJWT } from "../middlewares/auth.middlewares.js";

const router = Router();

// Logging middleware for subscription routes
router.use((req, res, next) => {
    console.log(
        "\n🎯 [SUBSCRIPTION ROUTE] " + req.method + " " + req.originalUrl
    );
    console.log(
        "🔐 Auth Header:",
        req.headers.authorization ? "✓ Present" : "❌ Missing"
    );
    console.log("-------------------------------------------");
    next();
});

// All subscription routes require authentication
router.use(verifyJWT);

// /api/v1/subscriptions/c/:channelId
// POST -> toggle subscribe/unsubscribe
// GET  -> list subscribers of this channel
router
    .route("/c/:channelId")
    .post(toggleSubscription)
    .get(getUserChannelSubscribers);

// /api/v1/subscriptions/u/:subscriberId
// GET -> list channels this user has subscribed to
router.route("/u/:subscriberId").get(getSubscribedChannels);

export default router;
