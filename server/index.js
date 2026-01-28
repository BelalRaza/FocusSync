// FocusSync Server - Entry point

const express = require('express');
const http = require('http');
const SessionManager = require('./sessionManager');
const WSServer = require('./wsServer');

const PORT = process.env.PORT || 8080;

// Create Express app
const app = express();
app.use(express.json());

// Create HTTP server
const server = http.createServer(app);

// Create session manager
const sessionManager = new SessionManager();

// Create WebSocket server
const wsServer = new WSServer(server, sessionManager);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    activeSessions: sessionManager.getActiveSessionCount(),
    timestamp: Date.now(),
  });
});

// Get session info by code (for joining)
app.get('/session/:code', (req, res) => {
  const { code } = req.params;
  const session = sessionManager.getSessionByCode(code.toUpperCase());

  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }

  // Return limited session info (don't expose full state via REST)
  res.json({
    id: session.id,
    name: session.name,
    code: session.code,
    participantCount: Object.keys(session.participants).length,
    status: session.status,
  });
});

// Start server
server.listen(PORT, () => {
  console.log(`FocusSync server running on port ${PORT}`);
  console.log(`WebSocket endpoint: ws://localhost:${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down...');
  wsServer.close();
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down...');
  wsServer.close();
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});
