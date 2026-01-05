// src/routes/playlist.routes.js
import { Router } from "express";
import {
    createPlaylist,
    getPlaylists,
    getPlaylistById,
    addVideoToPlaylist,
    removeVideoFromPlaylist,
    updatePlaylist,
    deletePlaylist,
} from "../controllers/playlist.controller.js";
import { verifyJWT } from "../middlewares/auth.middlewares.js";

const router = Router();

/**
 * Public:
 *   GET /api/v1/playlists              -> list (public + user's)
 *
 * Protected:
 *   POST /api/v1/playlists             -> create playlist (owner)
 */
router.route("/").get(getPlaylists).post(verifyJWT, createPlaylist);

/**
 * Playlist id routes:
 * GET    /api/v1/playlists/:playlistId      -> get one (public check inside)
 * PATCH  /api/v1/playlists/:playlistId      -> update (owner only)
 * DELETE /api/v1/playlists/:playlistId      -> delete (owner only)
 */
router
    .route("/:playlistId")
    .get(getPlaylistById)
    .patch(verifyJWT, updatePlaylist)
    .delete(verifyJWT, deletePlaylist);

/**
 * Add / remove videos
 * POST   /api/v1/playlists/:playlistId/videos   -> add video (owner only)
 * DELETE /api/v1/playlists/:playlistId/videos/:videoId -> remove video (owner only)
 */
router.post("/:playlistId/videos", verifyJWT, addVideoToPlaylist);
router.delete(
    "/:playlistId/videos/:videoId",
    verifyJWT,
    removeVideoFromPlaylist
);

export default router;
