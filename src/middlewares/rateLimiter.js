import rateLimit from "express-rate-limit";

const limitMessage = (message) => ({ success: false, message });

// পুরো API এর জন্য
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: limitMessage("Too many requests, please try again later."),
});

// Login/Signup এর জন্য (Task 03 এ ব্যবহার হবে)
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: limitMessage("Too many attempts, please try again after 15 minutes."),
});

export const uploadLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: limitMessage("Too many uploads, please try again later."),
});

export const cartLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: 150,
  standardHeaders: true,
  legacyHeaders: false,
  message: limitMessage("Too many cart requests, please slow down."),
});


export const orderLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: limitMessage("Too many orders placed, please try again later."),
});

