// src/controllers/playlist.controller.js
import mongoose from "mongoose";
import { Playlist } from "../models/playlist.models.js";
import { Video } from "../models/video.models.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const isValidObjectId = mongoose.Types.ObjectId.isValid;

/**
 * Create a new playlist
 * POST /api/v1/playlists
 * body: { title, description?, isPublic? }
 */
const createPlaylist = asyncHandler(async (req, res) => {
    const { title, description = "", isPublic = false } = req.body;

    if (!title || !String(title).trim()) {
        throw new ApiError(400, "Playlist title is required");
    }

    const playlist = await Playlist.create({
        title: String(title).trim(),
        description: String(description).trim(),
        isPublic: Boolean(isPublic),
        owner: req.user._id,
        videos: [],
    });

    const populated = await Playlist.findById(playlist._id).populate(
        "owner",
        "fullname username avatar"
    );

    return res
        .status(201)
        .json(new ApiResponse(201, populated, "Playlist created successfully"));
});

/**
 * Get all playlists for current user (or public lists if query param owner provided)
 * GET /api/v1/playlists?owner=<userId>&page=&limit=
 */
const getPlaylists = asyncHandler(async (req, res) => {
    const { owner, page = 1, limit = 20 } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, parseInt(limit, 10));
    const skip = (pageNum - 1) * limitNum;

    const filter = {};
    if (owner && isValidObjectId(owner)) {
        filter.owner = owner;
        // if owner is not the current user, only show public playlists
        if (String(owner) !== String(req.user?._id)) {
            filter.isPublic = true;
        }
    } else if (!owner) {
        // if no owner provided, show current user's playlists (if logged in) OR public playlists
        if (req.user) {
            filter.$or = [{ owner: req.user._id }, { isPublic: true }];
        } else {
            filter.isPublic = true;
        }
    }

    const totalDocs = await Playlist.countDocuments(filter);
    const docs = await Playlist.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .populate("owner", "fullname username avatar")
        .lean();

    return res.status(200).json(
        new ApiResponse(
            200,
            {
                playlists: docs,
                page: pageNum,
                limit: limitNum,
                totalDocs,
                totalPages: Math.ceil(totalDocs / limitNum),
            },
            "Playlists fetched successfully"
        )
    );
});

/**
 * Get playlist by id (populate videos with basic fields)
 * GET /api/v1/playlists/:playlistId
 */
const getPlaylistById = asyncHandler(async (req, res) => {
    const { playlistId } = req.params;
    if (!isValidObjectId(playlistId))
        throw new ApiError(400, "Invalid playlist id");

    const playlist = await Playlist.findById(playlistId)
        .populate("owner", "fullname username avatar")
        .populate({
            path: "videos",
            select: "title thumbnail videoFile duration isPublished owner views",
            populate: { path: "owner", select: "fullname username avatar" },
        });

    if (!playlist) throw new ApiError(404, "Playlist not found");

    // If playlist is not public, only owner can view
    if (
        !playlist.isPublic &&
        (!req.user || String(req.user._id) !== String(playlist.owner._id))
    ) {
        throw new ApiError(403, "You are not allowed to view this playlist");
    }

    return res
        .status(200)
        .json(new ApiResponse(200, playlist, "Playlist fetched successfully"));
});

/**
 * Add a video to playlist
 * POST /api/v1/playlists/:playlistId/videos
 * body: { videoId }
 */
const addVideoToPlaylist = asyncHandler(async (req, res) => {
    const { playlistId } = req.params;
    const { videoId } = req.body;

    if (!isValidObjectId(playlistId))
        throw new ApiError(400, "Invalid playlist id");
    if (!isValidObjectId(videoId)) throw new ApiError(400, "Invalid video id");

    const playlist = await Playlist.findById(playlistId);
    if (!playlist) throw new ApiError(404, "Playlist not found");

    // Only owner can modify
    if (String(playlist.owner) !== String(req.user._id)) {
        throw new ApiError(403, "You are not allowed to modify this playlist");
    }

    const video = await Video.findById(videoId);
    if (!video) throw new ApiError(404, "Video not found");

    // Avoid duplicates
    if (playlist.videos.map(String).includes(String(videoId))) {
        return res
            .status(200)
            .json(new ApiResponse(200, playlist, "Video already in playlist"));
    }

    playlist.videos.push(videoId);
    await playlist.save();

    const populated = await Playlist.findById(playlistId).populate(
        "videos owner",
        "title thumbnail fullname username avatar"
    );

    return res
        .status(200)
        .json(new ApiResponse(200, populated, "Video added to playlist"));
});

/**
 * Remove a video from playlist
 * DELETE /api/v1/playlists/:playlistId/videos/:videoId
 */
const removeVideoFromPlaylist = asyncHandler(async (req, res) => {
    const { playlistId, videoId } = req.params;

    if (!isValidObjectId(playlistId) || !isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid id(s) provided");
    }

    const playlist = await Playlist.findById(playlistId);
    if (!playlist) throw new ApiError(404, "Playlist not found");

    if (String(playlist.owner) !== String(req.user._id)) {
        throw new ApiError(403, "You are not allowed to modify this playlist");
    }

    playlist.videos = playlist.videos.filter(
        (v) => String(v) !== String(videoId)
    );
    await playlist.save();

    const populated = await Playlist.findById(playlistId).populate(
        "videos owner",
        "title thumbnail fullname username avatar"
    );
    return res
        .status(200)
        .json(new ApiResponse(200, populated, "Video removed from playlist"));
});

/**
 * Update playlist metadata
 * PATCH /api/v1/playlists/:playlistId
 * body: { title?, description?, isPublic? }
 */
const updatePlaylist = asyncHandler(async (req, res) => {
    const { playlistId } = req.params;
    const { title, description, isPublic } = req.body;

    if (!isValidObjectId(playlistId))
        throw new ApiError(400, "Invalid playlist id");

    const playlist = await Playlist.findById(playlistId);
    if (!playlist) throw new ApiError(404, "Playlist not found");

    if (String(playlist.owner) !== String(req.user._id)) {
        throw new ApiError(403, "You are not allowed to update this playlist");
    }

    if (title && String(title).trim()) playlist.title = String(title).trim();
    if (description !== undefined) playlist.description = String(description);
    if (isPublic !== undefined) playlist.isPublic = Boolean(isPublic);

    await playlist.save();

    const populated = await Playlist.findById(playlistId).populate(
        "owner",
        "fullname username avatar"
    );
    return res
        .status(200)
        .json(new ApiResponse(200, populated, "Playlist updated successfully"));
});

/**
 * Delete playlist
 * DELETE /api/v1/playlists/:playlistId
 */
const deletePlaylist = asyncHandler(async (req, res) => {
    const { playlistId } = req.params;
    if (!isValidObjectId(playlistId))
        throw new ApiError(400, "Invalid playlist id");

    const playlist = await Playlist.findById(playlistId);
    if (!playlist) throw new ApiError(404, "Playlist not found");

    if (String(playlist.owner) !== String(req.user._id)) {
        throw new ApiError(403, "You are not allowed to delete this playlist");
    }

    await Playlist.findByIdAndDelete(playlistId);
    return res
        .status(200)
        .json(new ApiResponse(200, {}, "Playlist deleted successfully"));
});

export {
    createPlaylist,
    getPlaylists,
    getPlaylistById,
    addVideoToPlaylist,
    removeVideoFromPlaylist,
    updatePlaylist,
    deletePlaylist,
};
