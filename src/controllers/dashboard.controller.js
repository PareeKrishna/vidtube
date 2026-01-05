// src/controllers/dashboard.controller.js
import mongoose from "mongoose";
import { Video } from "../models/video.models.js";
import { Subscription } from "../models/subscription.models.js";
import { Like } from "../models/like.models.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import {asyncHandler} from "../utils/asyncHandler.js";

/**
 * GET /api/v1/dashboard/stats
 */
const getChannelStats = asyncHandler(async (req, res) => {
    const channelId = req.user?._id;
    if (!channelId) throw new ApiError(401, "Unauthorized");

    const objectChannelId = new mongoose.Types.ObjectId(channelId); // FIXED

    const videoAgg = await Video.aggregate([
        { $match: { owner: objectChannelId } },
        {
            $group: {
                _id: null,
                videosCount: { $sum: 1 },
                totalViews: { $sum: { $ifNull: ["$views", 0] } },
            },
        },
    ]);

    const videosCount = videoAgg[0]?.videosCount || 0;
    const totalViews = videoAgg[0]?.totalViews || 0;

    const subscribersCount = await Subscription.countDocuments({
        channel: channelId,
    });

    const likesAgg = await Like.aggregate([
        {
            $lookup: {
                from: "videos",
                localField: "video",
                foreignField: "_id",
                as: "videoDoc",
            },
        },
        { $unwind: "$videoDoc" },
        { $match: { "videoDoc.owner": objectChannelId } },
        { $group: { _id: null, likesCount: { $sum: 1 } } },
    ]);

    const likesCount = likesAgg[0]?.likesCount || 0;

    return res.status(200).json(
        new ApiResponse(200, {
            totalViews,
            videosCount,
            subscribersCount,
            likesCount,
        })
    );
});

/**
 * GET /api/v1/dashboard/videos
 */
const getChannelVideos = asyncHandler(async (req, res) => {
    const channelId = req.user?._id;
    if (!channelId) throw new ApiError(401, "Unauthorized");

    const page = Math.max(1, parseInt(req.query.page || "1"));
    const limit = Math.max(1, Math.min(50, parseInt(req.query.limit || "10")));
    const skip = (page - 1) * limit;

    const objectChannelId = new mongoose.Types.ObjectId(channelId); // FIXED

    const videos = await Video.aggregate([
        { $match: { owner: objectChannelId } },
        { $sort: { createdAt: -1 } },
        { $skip: skip },
        { $limit: limit },
        {
            $lookup: {
                from: "likes",
                localField: "_id",
                foreignField: "video",
                as: "likesArray",
            },
        },
        {
            $addFields: {
                likesCount: { $size: "$likesArray" },
            },
        },
        { $project: { likesArray: 0 } },
    ]);

    const total = await Video.countDocuments({ owner: channelId });

    return res.status(200).json(
        new ApiResponse(200, {
            page,
            limit,
            total,
            videos,
        })
    );
});

export { getChannelStats, getChannelVideos };
