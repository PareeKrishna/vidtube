// src/routes/video.routes.js

import { Router } from "express";
import {
    deleteVideo,
    getAllVideos,
    getVideoById,
    publishAVideo,
    togglePublishStatus,
    updateVideo,
} from "../controllers/video.controller.js";
import { verifyJWT } from "../middlewares/auth.middlewares.js";
import { upload } from "../middlewares/multer.middlewares.js";

const router = Router();

/**
 * GET /api/v1/videos
 * Public: list videos (with search, sort, pagination)
 *
 * POST /api/v1/videos
 * Auth: upload + publish a video
 */
router
    .route("/")
    .get(getAllVideos)
    .post(
        verifyJWT,
        upload.fields([
            {
                name: "videoFile",
                maxCount: 1,
            },
            {
                name: "thumbnail",
                maxCount: 1,
            },
        ]),
        publishAVideo
    );

/**
 * GET /api/v1/videos/:videoId
 * Public: get single video by id
 *
 * PATCH /api/v1/videos/:videoId
 * Auth + owner: update title/description/thumbnail
 *
 * DELETE /api/v1/videos/:videoId
 * Auth + owner: delete video
 */
router
    .route("/:videoId")
    .get(getVideoById)
    .patch(verifyJWT, upload.single("thumbnail"), updateVideo)
    .delete(verifyJWT, deleteVideo);

/**
 * PATCH /api/v1/videos/toggle/publish/:videoId
 * Auth + owner: toggle publish/unpublish video
 */
router.route("/toggle/publish/:videoId").patch(verifyJWT, togglePublishStatus);

export default router;
