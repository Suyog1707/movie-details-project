import { z } from "zod";

const newPassword = z.string().min(8, "Use at least 8 characters").max(128, "Use at most 128 characters");
const displayName = z.string().trim().min(1, "Enter a display name").max(40, "Use at most 40 characters");

export const loginSchema = z.object({
  userName: z.string().trim().min(1, "Enter your username").max(64),
  password: z.string().min(1, "Enter your password").max(128),
});

export const registerSchema = z.object({
  userName: z
    .string()
    .trim()
    .min(8, "Use at least 8 characters")
    .max(30, "Use at most 30 characters")
    .regex(/^[A-Za-z0-9_.-]+$/, "Use only letters, numbers, dots, dashes and underscores"),
  displayName,
  password: newPassword,
});

export const profileSchema = z.object({
  displayName,
  bio: z.string().trim().max(300, "Use at most 300 characters"),
});

export const passwordSchema = z.object({
  currentPassword: z.string().min(1, "Enter your current password").max(128),
  newPassword,
});

export const reviewSchema = z.object({
  content: z.string().trim().min(3, "Write at least 3 characters").max(2000, "Use at most 2000 characters"),
});

const seconds = z.number().min(0).max(1_000_000).transform(Math.floor);
export const progressSchema = z.object({
  season: z.number().int().positive().max(999).optional(),
  episode: z.number().int().positive().max(9999).optional(),
  position: seconds,
  duration: seconds,
});
