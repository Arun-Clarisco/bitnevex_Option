const rateLimit = require('express-rate-limit');
const config = require("../config/config");

const isProduction = String(config.env_mode || '').toLowerCase() === 'production';

/**
 * Baseline security headers for a JSON API (no helmet dependency needed).
 * CORP is cross-origin because the frontend and admin load images from this host.
 */ 
const securityHeaders = (req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  // API responses are data, never pages: block scripts if one is ever opened directly (e.g. an uploaded file)
  res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; frame-ancestors 'none'");
  if (isProduction) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  if (/^\/(webapi|appapi|admapi)\//.test(req.path)) res.setHeader('Cache-Control', 'no-store');
  next();
};

// KYC documents (Aadhaar, selfies) and the maintenance settings file are read from disk by the server only
const PRIVATE_PATHS = /^\/(aadhaar_image|aadhaar_profile_image|userSelfie|settings)(\/|$)/i;
const blockPrivateFiles = (req, res, next) => {
  let p = req.path;
  try { p = decodeURIComponent(p); } catch (e) { return res.status(400).json({ status: false, message: 'Bad request' }); }
  if (PRIVATE_PATHS.test(p.replace(/\/{2,}/g, '/'))) {
    return res.status(404).json({ status: false, message: 'Not found' });
  }
  next();
};

/**
 * Removes MongoDB operator keys ("$ne", "$gt", "$where", ...) from a parsed body, in place,
 * so values like {"email": {"$ne": null}} can never reach a query as an operator.
 */
const stripMongoOperators = (value, depth = 0) => {
  if (depth > 20 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    value.forEach((v) => stripMongoOperators(v, depth + 1));
    return value;
  }
  for (const key of Object.keys(value)) {
    if (key.startsWith('$') || key === '__proto__' || key === 'constructor' || key === 'prototype') {
      delete value[key];
    } else {
      stripMongoOperators(value[key], depth + 1);
    }
  }
  return value;
};

const sanitizeBody = (req, res, next) => {
  if (req.body && typeof req.body === 'object') stripMongoOperators(req.body);
  next();
};

// Broad per-IP ceiling for every API call; the strict per-route limiters in rateLimiter.js still apply
const globalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: parseInt(process.env.GLOBAL_RATE_LIMIT_PER_MIN, 10) || 600,
  standardHeaders: true,
  legacyHeaders: false,
  statusCode: 429,
  message: { status: false, message: 'Too many requests. Please slow down.' },
});

module.exports = { isProduction, securityHeaders, blockPrivateFiles, stripMongoOperators, sanitizeBody, globalLimiter };
