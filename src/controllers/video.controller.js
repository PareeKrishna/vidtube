// src/controllers/video.controller.js

import mongoose, { isValidObjectId } from "mongoose";
import { Video } from "../models/video.models.js";
import { Comment } from "../models/comment.models.js";
import { Like } from "../models/like.models.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { uploadOnCloudinary } from "../utils/cloudinary.js";

// GET /api/v1/videos
// Public: list videos with search, sort & pagination
const getAllVideos = asyncHandler(async (req, res) => {
    const { page = 1, limit = 10, query, sortBy, sortType, userId } = req.query;

    const pageNumber = Number(page) || 1;
    const limitNumber = Number(limit) || 10;

    if (pageNumber <= 0 || limitNumber <= 0) {
        throw new ApiError(400, "Page and limit must be positive numbers");
    }

    const matchStage = {
        isPublished: true, // Only show published videos publicly
    };

    // Filter by owner if userId is provided
    if (userId && isValidObjectId(userId)) {
        matchStage.owner = new mongoose.Types.ObjectId(userId);
    }

    // Text search on title/description
    if (query && String(query).trim()) {
        const q = String(query).trim();
        matchStage.$or = [
            { title: { $regex: q, $options: "i" } },
            { description: { $regex: q, $options: "i" } },
        ];
    }

    // Sorting
    const sortStage = {};
    const validSortFields = ["createdAt", "views", "duration", "title"];
    const sortField = validSortFields.includes(sortBy) ? sortBy : "createdAt";
    const sortDirection = sortType === "asc" ? 1 : -1;
    sortStage[sortField] = sortDirection;

    const pipeline = [
        { $match: matchStage },
        { $sort: sortStage },
        {
            $lookup: {
                from: "users",
                localField: "owner",
                foreignField: "_id",
                as: "owner",
                pipeline: [
                    {
                        $project: {
                            fullname: 1,
                            username: 1,
                            avatar: 1,
                        },
                    },
                ],
            },
        },
        {
            $addFields: {
                owner: { $first: "$owner" },
            },
        },
    ];

    const aggregate = Video.aggregate(pipeline);
    const result = await Video.aggregatePaginate(aggregate, {
        page: pageNumber,
        limit: limitNumber,
    });

    return res.status(200).json(
        new ApiResponse(
            200,
            {
                videos: result.docs,
                page: result.page,
                limit: result.limit,
                totalDocs: result.totalDocs,
                totalPages: result.totalPages,
                hasNextPage: result.hasNextPage,
                hasPrevPage: result.hasPrevPage,
            },
            "Videos fetched successfully"
        )
    );
});

// POST /api/v1/videos
// Auth: upload video + thumbnail, publish video
const publishAVideo = asyncHandler(async (req, res) => {
    const { title, description } = req.body;

    if (!title || !String(title).trim()) {
        throw new ApiError(400, "Title is required");
    }
    if (!description || !String(description).trim()) {
        throw new ApiError(400, "Description is required");
    }

    const videoFileLocalPath = req.files?.videoFile?.[0]?.path;
    const thumbnailLocalPath = req.files?.thumbnail?.[0]?.path;

    if (!videoFileLocalPath) {
        throw new ApiError(400, "Video file is required");
    }
    if (!thumbnailLocalPath) {
        throw new ApiError(400, "Thumbnail file is required");
    }

    // Upload to Cloudinary
    const uploadedVideo = await uploadOnCloudinary(videoFileLocalPath);
    if (!uploadedVideo?.url) {
        throw new ApiError(500, "Failed to upload video file");
    }

    const uploadedThumbnail = await uploadOnCloudinary(thumbnailLocalPath);
    if (!uploadedThumbnail?.url) {
        throw new ApiError(500, "Failed to upload thumbnail");
    }

    const durationInSeconds = Math.round(uploadedVideo.duration || 0);

    const video = await Video.create({
        videoFile: uploadedVideo.url,
        thumbnail: uploadedThumbnail.url,
        title: String(title).trim(),
        description: String(description).trim(),
        duration: durationInSeconds,
        owner: req.user?._id,
        isPublished: true,
    });

    // populate owner for nicer response
    const populatedVideo = await Video.findById(video._id).populate(
        "owner",
        "fullname username avatar"
    );

    return res
        .status(201)
        .json(
            new ApiResponse(201, populatedVideo, "Video published successfully")
        );
});

// GET /api/v1/videos/:videoId
// Public: get a single published video by id (and increment view count)
const getVideoById = asyncHandler(async (req, res) => {
    const { videoId } = req.params;
    const userId = req.user?._id;

    if (!isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid video id");
    }

    const video = await Video.findOneAndUpdate(
        { _id: videoId, isPublished: true },
        { $inc: { views: 1 } },
        { new: true }
    ).populate("owner", "fullname username avatar");

    if (!video) {
        throw new ApiError(404, "Video not found");
    }

    const likesCount = await Like.countDocuments({ video: videoId });

    const isLiked = userId
        ? await Like.exists({ video: videoId, likedBy: userId })
        : false;

    return res.status(200).json(
        new ApiResponse(200, {
            ...video.toObject(),
            likesCount,
            isLiked: Boolean(isLiked),
        })
    );
});



// PATCH /api/v1/videos/:videoId
// Auth + owner: update title, description, and/or thumbnail
const updateVideo = asyncHandler(async (req, res) => {
    const { videoId } = req.params;
    const { title, description } = req.body;

    if (!isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid video id");
    }

    const video = await Video.findById(videoId);
    if (!video) {
        throw new ApiError(404, "Video not found");
    }

    if (video.owner.toString() !== req.user?._id.toString()) {
        throw new ApiError(403, "You are not allowed to update this video");
    }

    if (title && String(title).trim()) {
        video.title = String(title).trim();
    }

    if (description && String(description).trim()) {
        video.description = String(description).trim();
    }

    // If a new thumbnail is provided
    const thumbnailLocalPath = req.file?.path;
    if (thumbnailLocalPath) {
        const uploadedThumbnail = await uploadOnCloudinary(thumbnailLocalPath);
        if (!uploadedThumbnail?.url) {
            throw new ApiError(500, "Failed to upload new thumbnail");
        }
        video.thumbnail = uploadedThumbnail.url;
    }

    await video.save();

    const updatedVideo = await Video.findById(videoId).populate(
        "owner",
        "fullname username avatar"
    );

    return res
        .status(200)
        .json(new ApiResponse(200, updatedVideo, "Video updated successfully"));
});

// DELETE /api/v1/videos/:videoId
// Auth + owner: delete video + its comments + likes
const deleteVideo = asyncHandler(async (req, res) => {
    const { videoId } = req.params;

    if (!isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid video id");
    }

    const video = await Video.findById(videoId);
    if (!video) {
        throw new ApiError(404, "Video not found");
    }

    if (video.owner.toString() !== req.user?._id.toString()) {
        throw new ApiError(403, "You are not allowed to delete this video");
    }

    // Delete related comments and likes
    await Comment.deleteMany({ video: videoId });
    await Like.deleteMany({ video: videoId });

    await Video.findByIdAndDelete(videoId);

    return res
        .status(200)
        .json(new ApiResponse(200, {}, "Video deleted successfully"));
});

// PATCH /api/v1/videos/toggle/publish/:videoId
// Auth + owner: toggle isPublished
const togglePublishStatus = asyncHandler(async (req, res) => {
    const { videoId } = req.params;

    if (!isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid video id");
    }

    const video = await Video.findById(videoId);
    if (!video) {
        throw new ApiError(404, "Video not found");
    }

    if (video.owner.toString() !== req.user?._id.toString()) {
        throw new ApiError(
            403,
            "You are not allowed to change publish status of this video"
        );
    }

    video.isPublished = !video.isPublished;
    await video.save();

    return res
        .status(200)
        .json(
            new ApiResponse(
                200,
                { isPublished: video.isPublished },
                `Video has been ${video.isPublished ? "published" : "unpublished"}`
            )
        );
});

export {
    getAllVideos,
    publishAVideo,
    getVideoById,
    updateVideo,
    deleteVideo,
    togglePublishStatus,
};
