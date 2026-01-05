import mongoose, { isValidObjectId } from "mongoose";
import { Comment } from "../models/comment.models.js";
import { Video } from "../models/video.models.js";
import { Like } from "../models/like.models.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

// GET /api/v1/comments/video/:videoId
// Public: get paginated comments for a video (WITH likes info)
const getVideoComments = asyncHandler(async (req, res) => {
    const { videoId } = req.params;
    const { page = 1, limit = 10 } = req.query;

    if (!isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid video id");
    }

    const videoExists = await Video.exists({
        _id: videoId,
        isPublished: true,
    });
    if (!videoExists) {
        throw new ApiError(404, "Video not found");
    }

    const pageNumber = Number(page) || 1;
    const limitNumber = Number(limit) || 10;

    // ✅ SAFE extraction
    const userId = req.user?._id
        ? new mongoose.Types.ObjectId(req.user._id)
        : null;

    const pipeline = [
        {
            $match: {
                video: new mongoose.Types.ObjectId(videoId),
            },
        },
        {
            $sort: { createdAt: -1 },
        },

        // 👤 owner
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

        // ❤️ likes
        {
            $lookup: {
                from: "likes",
                localField: "_id",
                foreignField: "comment",
                as: "likes",
            },
        },

        {
            $addFields: {
                owner: { $first: "$owner" },
                likesCount: { $size: "$likes" },

                // ✅ SAFE isLiked calculation
                isLiked: userId
                    ? {
                          $in: [userId, "$likes.likedBy"],
                      }
                    : false,
            },
        },

        {
            $project: {
                likes: 0,
            },
        },
    ];

    const aggregate = Comment.aggregate(pipeline);

    const result = await Comment.aggregatePaginate(aggregate, {
        page: pageNumber,
        limit: limitNumber,
    });

    return res.status(200).json(
        new ApiResponse(
            200,
            {
                comments: result.docs,
                page: result.page,
                limit: result.limit,
                totalDocs: result.totalDocs,
                totalPages: result.totalPages,
                hasNextPage: result.hasNextPage,
                hasPrevPage: result.hasPrevPage,
            },
            "Video comments fetched successfully"
        )
    );
});


// POST /api/v1/comments/video/:videoId
// Auth: add a new comment to a video
const addComment = asyncHandler(async (req, res) => {
    const { videoId } = req.params;
    const { content } = req.body;

    if (!isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid video id");
    }

    if (!content || !String(content).trim()) {
        throw new ApiError(400, "Comment content is required");
    }

    const video = await Video.findById(videoId);
    if (!video || !video.isPublished) {
        throw new ApiError(404, "Video not found or not published");
    }

    const comment = await Comment.create({
        content: content.trim(),
        video: videoId,
        owner: req.user._id,
    });

    const populatedComment = await Comment.findById(comment._id).populate(
        "owner",
        "fullname username avatar"
    );

    return res
        .status(201)
        .json(
            new ApiResponse(201, populatedComment, "Comment added successfully")
        );
});

// PATCH /api/v1/comments/:commentId
// Auth + Owner: update a comment
const updateComment = asyncHandler(async (req, res) => {
    const { commentId } = req.params;
    const { content } = req.body;

    if (!isValidObjectId(commentId)) {
        throw new ApiError(400, "Invalid comment id");
    }

    if (!content || !String(content).trim()) {
        throw new ApiError(400, "Comment content is required");
    }

    const comment = await Comment.findById(commentId);
    if (!comment) {
        throw new ApiError(404, "Comment not found");
    }

    if (comment.owner.toString() !== req.user._id.toString()) {
        throw new ApiError(403, "You are not allowed to update this comment");
    }

    comment.content = content.trim();
    await comment.save();

    const updatedComment = await comment.populate(
        "owner",
        "fullname username avatar"
    );

    return res
        .status(200)
        .json(
            new ApiResponse(200, updatedComment, "Comment updated successfully")
        );
});

// DELETE /api/v1/comments/:commentId
// Auth + Owner: delete a comment
const deleteComment = asyncHandler(async (req, res) => {
    const { commentId } = req.params;

    if (!isValidObjectId(commentId)) {
        throw new ApiError(400, "Invalid comment id");
    }

    const comment = await Comment.findById(commentId);
    if (!comment) {
        throw new ApiError(404, "Comment not found");
    }

    if (comment.owner.toString() !== req.user._id.toString()) {
        throw new ApiError(403, "You are not allowed to delete this comment");
    }

    await Comment.findByIdAndDelete(commentId);
    await Like.deleteMany({ comment: commentId });

    return res
        .status(200)
        .json(new ApiResponse(200, {}, "Comment deleted successfully"));
});

export { getVideoComments, addComment, updateComment, deleteComment };
