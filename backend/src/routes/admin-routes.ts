// routes/blogPosts.js
import express from "express";
import {
  getUsersStats,
  getCommentsStats,
} from "../controllers/adminController.js";
import { verifyToken, requireAdmin } from "../middleware.js";

const router = express.Router();

// Get all blog posts
router.get("/users/stats", verifyToken, requireAdmin, getUsersStats);

// Get featured blogs
router.get("/comments/stats", verifyToken, requireAdmin, getCommentsStats);

export default router;
