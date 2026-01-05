// src/models/playlist.models.js
import mongoose from "mongoose";

const { Schema, Types } = mongoose;

const PlaylistSchema = new Schema(
    {
        title: {
            type: String,
            required: [true, "Playlist title is required"],
            trim: true,
            maxlength: [150, "Title too long (max 150 chars)"],
        },

        description: {
            type: String,
            default: "",
            trim: true,
            maxlength: [2000, "Description too long (max 2000 chars)"],
        },

        isPublic: {
            type: Boolean,
            default: false,
        },

        videos: [
            {
                type: Schema.Types.ObjectId,
                ref: "Video",
            },
        ],

        owner: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: [true, "Playlist must have an owner"],
            index: true,
        },
    },
    {
        timestamps: true,
        toJSON: { virtuals: true, versionKey: false },
        toObject: { virtuals: true, versionKey: false },
    }
);

/**
 * Virtual: videosCount
 * Simple virtual to expose how many videos are in the playlist without extra query.
 */
PlaylistSchema.virtual("videosCount").get(function () {
    return Array.isArray(this.videos) ? this.videos.length : 0;
});

/**
 * Pre-save hook: sanitize videos array
 * - ensures the array exists
 * - removes duplicates while preserving order
 * - converts string ids to real ObjectId instances using `new Types.ObjectId(...)`
 * - ignores invalid/empty ids
 */
PlaylistSchema.pre("save", function (next) {
    try {
        if (!Array.isArray(this.videos)) {
            // nothing to sanitize
            return next();
        }

        // create unique list of string ids preserving insertion order
        const uniqueIdStrings = Array.from(
            new Set(this.videos.map((v) => String(v)))
        );

        // map to ObjectId instances safely; skip invalid ids
        const normalized = [];
        for (const idStr of uniqueIdStrings) {
            if (!idStr) continue;
            // attempt to create a Types.ObjectId only if looks like a valid hex string
            if (Types.ObjectId.isValid(idStr)) {
                normalized.push(new Types.ObjectId(idStr));
            }
        }

        this.videos = normalized;
        return next();
    } catch (err) {
        return next(err);
    }
});

/**
 * Pre-findOneAndUpdate hook (optional)
 * If you use findOneAndUpdate to change `videos`, ensure the array is sanitized similarly.
 * This normalizes `videos` when using findOneAndUpdate with { new: true } patterns.
 */
PlaylistSchema.pre("findOneAndUpdate", function (next) {
    try {
        const update = this.getUpdate();
        if (!update) return next();

        const videos = update.videos ?? (update.$set && update.$set.videos);
        if (!Array.isArray(videos)) return next();

        const uniqueIdStrings = Array.from(
            new Set(videos.map((v) => String(v)))
        );
        const normalized = [];
        for (const idStr of uniqueIdStrings) {
            if (!idStr) continue;
            if (Types.ObjectId.isValid(idStr)) {
                normalized.push(new Types.ObjectId(idStr));
            }
        }

        // ensure we put the sanitized array back into the update object
        if (update.videos) update.videos = normalized;
        if (update.$set && update.$set.videos) update.$set.videos = normalized;

        this.setUpdate(update);
        return next();
    } catch (err) {
        return next(err);
    }
});

export const Playlist = mongoose.model("Playlist", PlaylistSchema);
