import { verifyToken, requireAdmin } from "../middleware.js";
import {
  fetchAllMessages,
  unreadMessageCount,
  markMessageAsRead,
} from "../controllers/messagesController.js";
import express from "express";

const router = express.Router();

router.get("/unread/count", verifyToken, requireAdmin, unreadMessageCount);

router.get("/", verifyToken, requireAdmin, fetchAllMessages);

router.post("/mark-read", verifyToken, requireAdmin, markMessageAsRead);

export default router;
