// src/routes/comment.routes.js

import { Router } from "express";
import {
    addComment,
    deleteComment,
    getVideoComments,
    updateComment,
} from "../controllers/comment.controller.js";
import { verifyJWT } from "../middlewares/auth.middlewares.js";

const router = Router();

// GET comments for a video (public)
// POST add a comment to a video (auth required)
router
    .route("/video/:videoId")
    .get(getVideoComments)
    .post(verifyJWT, addComment);

// PATCH update comment (auth + owner)
// DELETE delete comment (auth + owner)
router
    .route("/:commentId")
    .patch(verifyJWT, updateComment)
    .delete(verifyJWT, deleteComment);

export default router;
