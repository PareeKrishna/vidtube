// src/controllers/subscription.controller.js

import mongoose, { isValidObjectId } from "mongoose";
import { User } from "../models/user.models.js";
import { Subscription } from "../models/subscription.models.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

// POST /api/v1/subscriptions/c/:channelId
// Toggle subscribe / unsubscribe to a channel
const toggleSubscription = asyncHandler(async (req, res) => {
    const { channelId } = req.params;

    console.log("\n=== TOGGLE SUBSCRIPTION ===");
    console.log("📋 Route: POST /api/v1/subscriptions/c/:channelId");
    console.log("📦 Incoming channelId:", channelId);
    console.log("👤 Current User ID:", req.user?._id);
    console.log("✓ User authenticated:", !!req.user);

    if (!isValidObjectId(channelId)) {
        console.log("❌ Invalid channelId format");
        throw new ApiError(400, "Invalid channel id");
    }
    console.log("✓ ChannelId is valid ObjectId");

    // prevent subscribing to self
    if (channelId.toString() === req.user?._id.toString()) {
        console.log("❌ User trying to subscribe to their own channel");
        throw new ApiError(400, "You cannot subscribe to your own channel");
    }

    console.log("🔍 Fetching channel user from DB...");
    const channel = await User.findById(channelId).select("_id username");
    if (!channel) {
        console.log("❌ Channel user not found in database");
        throw new ApiError(404, "Channel (user) not found");
    }
    console.log("✓ Channel found:", channel.username, "(", channel._id, ")");

    console.log("🔍 Checking existing subscription...");
    const existing = await Subscription.findOne({
        subscriber: req.user._id,
        channel: channelId,
    });

    if (existing) {
        console.log("📝 Existing subscription found, unsubscribing...");
        await Subscription.findByIdAndDelete(existing._id);
        console.log("✓ Successfully unsubscribed");

        return res
            .status(200)
            .json(
                new ApiResponse(
                    200,
                    { subscribed: false },
                    "Unsubscribed from channel successfully"
                )
            );
    }

    console.log("➕ Creating new subscription...");
    await Subscription.create({
        subscriber: req.user._id,
        channel: channelId,
    });
    console.log("✓ Successfully subscribed");

    return res
        .status(200)
        .json(
            new ApiResponse(
                200,
                { subscribed: true },
                "Subscribed to channel successfully"
            )
        );
});

// GET /api/v1/subscriptions/c/:channelId
// Get list of subscribers for a given channel
const getUserChannelSubscribers = asyncHandler(async (req, res) => {
    const { channelId } = req.params;

    console.log("\n=== GET CHANNEL SUBSCRIBERS ===");
    console.log("📋 Route: GET /api/v1/subscriptions/c/:channelId");
    console.log("📦 ChannelId:", channelId);

    if (!isValidObjectId(channelId)) {
        console.log("❌ Invalid channelId format");
        throw new ApiError(400, "Invalid channel id");
    }
    console.log("✓ ChannelId is valid ObjectId");

    console.log("🔍 Fetching channel info...");
    const channel = await User.findById(channelId).select(
        "_id username fullname avatar"
    );
    if (!channel) {
        console.log("❌ Channel not found");
        throw new ApiError(404, "Channel (user) not found");
    }
    console.log("✓ Channel found:", channel.username);

    console.log("🔍 Fetching subscribers...");
    const subs = await Subscription.find({ channel: channelId })
        .populate("subscriber", "username fullname avatar")
        .select("-__v");

    const subscribers = subs.map((s) => s.subscriber).filter((u) => !!u);
    console.log("✓ Found", subscribers.length, "subscribers");

    return res.status(200).json(
        new ApiResponse(
            200,
            {
                channel,
                subscribersCount: subscribers.length,
                subscribers,
            },
            "Channel subscribers fetched successfully"
        )
    );
});

// GET /api/v1/subscriptions/u/:subscriberId
// Get list of channels a user has subscribed to
const getSubscribedChannels = asyncHandler(async (req, res) => {
    const { subscriberId } = req.params;

    console.log("\n=== GET SUBSCRIBED CHANNELS ===");
    console.log("📋 Route: GET /api/v1/subscriptions/u/:subscriberId");
    console.log("📦 SubscriberId:", subscriberId);

    if (!isValidObjectId(subscriberId)) {
        console.log("❌ Invalid subscriberId format");
        throw new ApiError(400, "Invalid subscriber id");
    }
    console.log("✓ SubscriberId is valid ObjectId");

    console.log("🔍 Fetching subscriber info...");
    const subscriber = await User.findById(subscriberId).select(
        "_id username fullname avatar"
    );
    if (!subscriber) {
        console.log("❌ Subscriber not found");
        throw new ApiError(404, "Subscriber (user) not found");
    }
    console.log("✓ Subscriber found:", subscriber.username);

    console.log("🔍 Fetching subscribed channels...");
    const subs = await Subscription.find({ subscriber: subscriberId })
        .populate("channel", "username fullname avatar")
        .select("-__v");

    const channels = subs.map((s) => s.channel).filter((c) => !!c);
    console.log("✓ Found", channels.length, "subscribed channels");

    return res.status(200).json(
        new ApiResponse(
            200,
            {
                subscriber,
                channelsCount: channels.length,
                channels,
            },
            "Subscribed channels fetched successfully"
        )
    );
});

export { toggleSubscription, getUserChannelSubscribers, getSubscribedChannels };
