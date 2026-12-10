export default {
  experimental: {serverActions:{bodySizeLimit:'6mb'}},
  allowedDevOrigins: ['127.0.0.1', ...(process.env.MMT_LAN_HOST ? [process.env.MMT_LAN_HOST] : [])]
};
