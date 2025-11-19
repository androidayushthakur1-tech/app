// Metro configuration for RapsApp Partner
// Configured to reduce bundle size and suppress source map warnings

const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Suppress source map warnings
config.transformer = {
  ...config.transformer,
  minifierConfig: {
    keep_classnames: true,
    keep_fnames: true,
    mangle: {
      keep_classnames: true,
      keep_fnames: true,
    },
  },
};

// Better error handling
config.server = {
  ...config.server,
  enhanceMiddleware: (middleware) => {
    return (req, res, next) => {
      // Suppress source map 404 errors
      if (req.url && req.url.includes('.map')) {
        res.writeHead(404);
        res.end();
        return;
      }
      return middleware(req, res, next);
    };
  },
};

module.exports = config;
