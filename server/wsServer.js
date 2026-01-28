// WebSocket Server - Handles client connections and message routing

const WebSocket = require('ws');
const { v4: uuidv4 } = require('uuid');

class WSServer {
  constructor(server, sessionManager) {
    this.wss = new WebSocket.Server({ server });
    this.sessionManager = sessionManager;
    
    // sessionId -> Set of WebSocket connections
    this.sessionConnections = new Map();
    
    // WebSocket -> { userId, sessionId, userName }
    this.clientInfo = new Map();

    this.setupHandlers();
  }

  setupHandlers() {
    this.wss.on('connection', (ws) => {
      console.log('New client connected');

      ws.isAlive = true;
      ws.on('pong', () => {
        ws.isAlive = true;
      });

      ws.on('message', (data) => {
        try {
          const message = JSON.parse(data.toString());
          this.handleMessage(ws, message);
        } catch (error) {
          console.error('Failed to parse message:', error);
          this.sendError(ws, 'Invalid message format');
        }
      });

      ws.on('close', () => {
        this.handleDisconnect(ws);
      });

      ws.on('error', (error) => {
        console.error('WebSocket error:', error);
        this.handleDisconnect(ws);
      });
    });

    // Heartbeat interval to detect dead connections
    this.heartbeatInterval = setInterval(() => {
      this.wss.clients.forEach((ws) => {
        if (!ws.isAlive) {
          console.log('Terminating inactive client');
          return ws.terminate();
        }
        ws.isAlive = false;
        ws.ping();
      });
    }, 30000);
  }

  handleMessage(ws, message) {
    switch (message.type) {
      case 'CREATE_SESSION':
        this.handleCreateSession(ws, message);
        break;

      case 'JOIN_SESSION':
        this.handleJoinSession(ws, message);
        break;

      case 'SEND_EVENT':
        this.handleSendEvent(ws, message);
        break;

      case 'REQUEST_STATE':
        this.handleRequestState(ws, message);
        break;

      case 'PING':
        this.send(ws, { type: 'PONG' });
        break;

      default:
        this.sendError(ws, `Unknown message type: ${message.type}`);
    }
  }

  handleCreateSession(ws, message) {
    const { userId, userName, config, sessionName } = message;

    // Generate session ID and code
    const sessionId = uuidv4();
    const code = this.sessionManager.generateSessionCode();

    // Create the SESSION_CREATED event
    const event = {
      id: uuidv4(),
      type: 'SESSION_CREATED',
      sessionId,
      actorId: userId,
      timestamp: Date.now(),
      baseVersion: 0,
      payload: {
        sessionName,
        hostId: userId,
        hostName: userName,
        config,
        code,
      },
    };

    // Apply the event
    const result = this.sessionManager.applyEvent(sessionId, event);

    if (!result.success) {
      this.sendError(ws, result.error);
      return;
    }

    // Store client info
    this.clientInfo.set(ws, { userId, sessionId, userName });

    // Add to session connections
    if (!this.sessionConnections.has(sessionId)) {
      this.sessionConnections.set(sessionId, new Set());
    }
    this.sessionConnections.get(sessionId).add(ws);

    // Send confirmation with full state
    this.send(ws, {
      type: 'EVENT_ACCEPTED',
      eventId: event.id,
      serverVersion: result.newVersion,
    });

    this.send(ws, {
      type: 'FULL_STATE',
      state: result.session,
    });

    console.log(`Session created: ${sessionId} with code ${code}`);
  }

  handleJoinSession(ws, message) {
    const { sessionId, userId, userName } = message;

    // Check if joining by code or ID
    let session;
    if (sessionId.length === 6) {
      // Joining by code
      session = this.sessionManager.getSessionByCode(sessionId);
    } else {
      session = this.sessionManager.getSession(sessionId);
    }

    if (!session) {
      this.sendError(ws, 'Session not found');
      return;
    }

    if (session.status === 'ended') {
      this.sendError(ws, 'Session has ended');
      return;
    }

    // Create PARTICIPANT_JOINED event
    const event = {
      id: uuidv4(),
      type: 'PARTICIPANT_JOINED',
      sessionId: session.id,
      actorId: userId,
      timestamp: Date.now(),
      baseVersion: session.version,
      payload: {
        participantId: userId,
        participantName: userName,
        joinedAt: Date.now(),
      },
    };

    // Apply the event
    const result = this.sessionManager.applyEvent(session.id, event);

    if (!result.success) {
      this.sendError(ws, result.error);
      return;
    }

    // Store client info
    this.clientInfo.set(ws, { userId, sessionId: session.id, userName });

    // Add to session connections
    if (!this.sessionConnections.has(session.id)) {
      this.sessionConnections.set(session.id, new Set());
    }
    this.sessionConnections.get(session.id).add(ws);

    // Send full state to joining client
    this.send(ws, {
      type: 'FULL_STATE',
      state: result.session,
    });

    // Broadcast join event to all other participants
    this.broadcastToSession(session.id, {
      type: 'EVENT_BROADCAST',
      event: { ...event, serverVersion: result.newVersion },
    }, ws);

    console.log(`User ${userName} joined session ${session.code}`);
  }

  handleSendEvent(ws, message) {
    const { event } = message;
    const clientInfo = this.clientInfo.get(ws);

    if (!clientInfo) {
      this.sendError(ws, 'Not connected to a session');
      return;
    }

    if (event.sessionId !== clientInfo.sessionId) {
      this.sendError(ws, 'Event session ID mismatch');
      return;
    }

    // Apply the event
    const result = this.sessionManager.applyEvent(event.sessionId, event);

    if (!result.success) {
      this.send(ws, {
        type: 'EVENT_REJECTED',
        eventId: event.id,
        reason: result.error,
      });
      return;
    }

    // Send confirmation to sender
    this.send(ws, {
      type: 'EVENT_ACCEPTED',
      eventId: event.id,
      serverVersion: result.newVersion,
    });

    // Broadcast to all other clients in the session
    this.broadcastToSession(event.sessionId, {
      type: 'EVENT_BROADCAST',
      event: { ...event, serverVersion: result.newVersion },
    }, ws);

    console.log(`Event ${event.type} applied to session ${clientInfo.sessionId}`);
  }

  handleRequestState(ws, message) {
    const { sessionId } = message;
    const session = this.sessionManager.getSession(sessionId);

    if (!session) {
      this.sendError(ws, 'Session not found');
      return;
    }

    this.send(ws, {
      type: 'FULL_STATE',
      state: session,
    });
  }

  handleDisconnect(ws) {
    const clientInfo = this.clientInfo.get(ws);

    if (clientInfo) {
      const { userId, sessionId, userName } = clientInfo;

      // Remove from session connections
      const connections = this.sessionConnections.get(sessionId);
      if (connections) {
        connections.delete(ws);

        // Create PARTICIPANT_LEFT event
        const session = this.sessionManager.getSession(sessionId);
        if (session && session.status !== 'ended') {
          const event = {
            id: uuidv4(),
            type: 'PARTICIPANT_LEFT',
            sessionId,
            actorId: userId,
            timestamp: Date.now(),
            baseVersion: session.version,
            payload: {
              participantId: userId,
            },
          };

          const result = this.sessionManager.applyEvent(sessionId, event);
          
          if (result.success) {
            // Broadcast to remaining participants
            this.broadcastToSession(sessionId, {
              type: 'EVENT_BROADCAST',
              event: { ...event, serverVersion: result.newVersion },
            });
          }
        }

        // Clean up empty sessions after some time
        if (connections.size === 0) {
          // Could implement session cleanup here
        }
      }

      console.log(`User ${userName} disconnected from session ${sessionId}`);
    }

    this.clientInfo.delete(ws);
  }

  send(ws, message) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  sendError(ws, message) {
    this.send(ws, { type: 'ERROR', message });
  }

  broadcastToSession(sessionId, message, excludeWs = null) {
    const connections = this.sessionConnections.get(sessionId);
    if (!connections) return;

    connections.forEach((ws) => {
      if (ws !== excludeWs) {
        this.send(ws, message);
      }
    });
  }

  close() {
    clearInterval(this.heartbeatInterval);
    this.wss.close();
  }
}

module.exports = WSServer;
