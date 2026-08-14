import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { Request, Response, NextFunction } from 'express';

// ✅ اضافه کردن rateLimiter به عنوان export جداگانه
export const rateLimiter = rateLimit({
  windowMs: (parseInt(process.env.RATE_LIMIT_WINDOW || '15') * 60 * 1000),
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100'),
  message: {
    error: 'Too many requests, please try again later.',
    retryAfter: parseInt(process.env.RATE_LIMIT_WINDOW || '15'),
  },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: Request) => {
    return req.ip || req.headers['x-forwarded-for']?.toString() || 'unknown';
  },
  skip: (req: Request) => {
    // می‌تونید بعضی IP‌ها رو از rate limiting حذف کنید
    // مثلاً IP های داخلی یا admin ها
    return false;
  },
});

// ✅ rateLimiter مخصوص لاگین (محدودیت کمتر)
export const authRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 ساعت
  max: 5, // فقط 5 بار در ساعت
  message: {
    error: 'Too many login attempts, please try again after an hour.',
  },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true, // درخواست‌های موفق رو حساب نکن
});

// ✅ rateLimiter مخصوص API
export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 دقیقه
  max: 60, // 60 درخواست در دقیقه
  message: {
    error: 'API rate limit exceeded.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

export const securityMiddleware = {
  helmet: helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'https:'],
        connectSrc: ["'self'", process.env.CORS_ORIGIN || ''],
        fontSrc: ["'self'", 'https:'],
        objectSrc: ["'none'"],
        mediaSrc: ["'self'"],
        frameSrc: ["'none'"],
      },
    },
    hsts: {
      maxAge: 31536000,
      includeSubDomains: true,
      preload: true,
    },
    // ✅ اضافه کردن تنظیمات بیشتر
    noSniff: true,
    hidePoweredBy: true,
  }),

  cors: cors({
    origin: (origin, callback) => {
      const allowedOrigins = process.env.CORS_ORIGIN?.split(',') || ['http://localhost:3000'];
      
      // Allow requests with no origin (like mobile apps)
      if (!origin) return callback(null, true);
      
      if (allowedOrigins.indexOf(origin) !== -1 || process.env.NODE_ENV === 'development') {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept'],
    exposedHeaders: ['X-RateLimit-Limit', 'X-RateLimit-Remaining'],
    maxAge: 86400,
    optionsSuccessStatus: 204,
  }),

  // ✅ استفاده از rateLimiter که export کردیم
  rateLimiter: rateLimiter,

  // Custom security headers
  securityHeaders: (req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    next();
  },

  // ✅ اضافه کردن sanitize برای ورودی‌ها
  sanitizeInput: (req: Request, res: Response, next: NextFunction) => {
    // حذف whitespace از ورودی‌های string
    if (req.body) {
      Object.keys(req.body).forEach(key => {
        if (typeof req.body[key] === 'string') {
          req.body[key] = req.body[key].trim();
        }
      });
    }
    next();
  },
};

// ✅ export های جداگانه برای استفاده در routes
export default securityMiddleware;