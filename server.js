// SilveraV2 Frontend Server
// Serves the frontend on port 3865 and proxies API requests to backend on port 3852

const express = require('express');
const http = require('http');
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = 3865;
const BACKEND_URL = 'http://localhost:3852';

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// MIME types for static files
const mimeTypes = {
    '.html': 'text/html',
    '.js': 'application/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.ttf': 'font/ttf',
    '.eot': 'application/vnd.ms-fontobject'
};

// Serve static files from frontend directory
const frontendDir = path.join(__dirname, 'frontend');

// API Proxy middleware
app.use('/api', (req, res) => {
    const options = {
        hostname: 'localhost',
        port: 3852,
        path: '/api' + req.url,
        method: req.method,
        headers: {
            ...req.headers,
            'host': 'localhost:3852'
        }
    };

    const proxyReq = http.request(options, (proxyRes) => {
        // Forward CORS headers
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

        res.writeHead(proxyRes.statusCode, proxyRes.headers);
        proxyRes.pipe(res);
    });

    proxyReq.on('error', (err) => {
        console.error('Proxy error:', err.message);
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Bad Gateway', message: 'Cannot connect to backend server' }));
    });

    req.pipe(proxyReq);
});

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({ 
        status: 'ok', 
        app: 'SilveraV2 Frontend Server', 
        port: PORT,
        timestamp: new Date().toISOString()
    });
});

// Serve static files
app.use(express.static(frontendDir, {
    setHeaders: (res, filePath) => {
        const ext = path.extname(filePath).toLowerCase();
        const contentType = mimeTypes[ext] || 'application/octet-stream';
        res.setHeader('Content-Type', contentType);
    }
}));

// SPA fallback - serve index.html for all non-file routes
app.get('*', (req, res) => {
    // Skip API routes
    if (req.path.startsWith('/api')) {
        return res.status(404).json({ error: 'API endpoint not found' });
    }

    // Serve index.html for all other routes
    res.sendFile(path.join(frontendDir, 'index.html'), (err) => {
        if (err) {
            console.error('Error serving index.html:', err);
            res.status(500).send('Server Error');
        }
    });
});

// Create HTTP server
const server = http.createServer(app);

// Start server
server.listen(PORT, '0.0.0.0', () => {
    console.log('===========================================');
    console.log('  SilveraV2 Frontend Server');
    console.log('===========================================');
    console.log(`  Frontend URL: http://localhost:${PORT}`);
    console.log(`  API Proxy:    http://localhost:${PORT}/api`);
    console.log(`  Backend API:  ${BACKEND_URL}/api`);
    console.log('===========================================');
    console.log('  Status: Running');
    console.log('===========================================');
});

// Graceful shutdown
process.on('SIGTERM', () => {
    console.log('SIGTERM received, shutting down gracefully...');
    server.close(() => {
        console.log('Server closed');
        process.exit(0);
    });
});

process.on('SIGINT', () => {
    console.log('SIGINT received, shutting down gracefully...');
    server.close(() => {
        console.log('Server closed');
        process.exit(0);
    });
});

module.exports = app;
