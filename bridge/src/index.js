/**
 * PulseChat Bridge Server
 * 
 * Bridges WebSocket connections from React clients to the Python TCP server.
 * Each WebSocket client gets its own TCP connection to the Python backend.
 */

import { WebSocketServer } from 'ws';
import net from 'net';

// Configuration
const WS_PORT = process.env.WS_PORT || 3001;
const TCP_HOST = process.env.TCP_HOST || 'localhost';
const TCP_PORT = process.env.TCP_PORT || 5000;

// Store client connections
const clients = new Map(); // wsId -> { ws, tcp, username, buffer }

// Create WebSocket server
const wss = new WebSocketServer({ port: WS_PORT });

console.log(`[Bridge] WebSocket server listening on port ${WS_PORT}`);
console.log(`[Bridge] Connecting to Python backend at ${TCP_HOST}:${TCP_PORT}`);

wss.on('connection', (ws) => {
    const clientId = generateId();
    console.log(`[Bridge] New WebSocket connection: ${clientId}`);

    // Create TCP connection to Python backend
    const tcp = net.createConnection({ host: TCP_HOST, port: TCP_PORT }, () => {
        console.log(`[Bridge] TCP connected for client ${clientId}`);
    });

    // Store client data
    const client = {
        ws,
        tcp,
        username: null,
        buffer: '', // Buffer for incomplete TCP messages
        authenticated: false,
    };
    clients.set(clientId, client);

    // Handle TCP data from Python server
    tcp.on('data', (data) => {
        handleTcpData(clientId, data);
    });

    tcp.on('error', (err) => {
        console.error(`[Bridge] TCP error for ${clientId}:`, err.message);
        sendToClient(ws, { type: 'error', code: 'TCP_ERROR', message: 'Backend connection error' });
    });

    tcp.on('close', () => {
        console.log(`[Bridge] TCP closed for ${clientId}`);
        if (ws.readyState === ws.OPEN) {
            sendToClient(ws, { type: 'error', code: 'TCP_CLOSED', message: 'Backend connection closed' });
            ws.close();
        }
        clients.delete(clientId);
    });

    // Handle WebSocket messages from React client
    ws.on('message', (data) => {
        try {
            const message = JSON.parse(data.toString());
            handleClientMessage(clientId, message);
        } catch (err) {
            console.error(`[Bridge] Failed to parse client message:`, err.message);
        }
    });

    ws.on('close', () => {
        console.log(`[Bridge] WebSocket closed: ${clientId}`);
        tcp.end();
        clients.delete(clientId);
    });

    ws.on('error', (err) => {
        console.error(`[Bridge] WebSocket error for ${clientId}:`, err.message);
    });
});

/**
 * Handle incoming TCP data from Python server
 */
function handleTcpData(clientId, data) {
    const client = clients.get(clientId);
    if (!client) return;

    // Add to buffer and process complete messages
    client.buffer += data.toString('utf-8');

    // Check for file download header
    if (client.buffer.startsWith('FileDownload:')) {
        // Handle file download specially
        handleFileDownload(clientId, client.buffer);
        client.buffer = '';
        return;
    }

    // Process each line as a message
    const lines = client.buffer.split('\n');
    client.buffer = lines.pop() || ''; // Keep incomplete line in buffer

    for (const line of lines) {
        if (line.trim()) {
            processServerMessage(clientId, line.trim());
        }
    }

    // Also process any complete messages in buffer (TCP may not always use newlines)
    if (client.buffer && !client.buffer.includes('\n')) {
        // Check if it looks like a complete message
        const msg = client.buffer.trim();
        if (msg && isCompleteMessage(msg)) {
            processServerMessage(clientId, msg);
            client.buffer = '';
        }
    }
}

/**
 * Check if a message appears complete
 */
function isCompleteMessage(msg) {
    // Complete messages usually end with these patterns
    return msg.endsWith('.') ||
        msg.endsWith('!') ||
        msg.endsWith('?') ||
        msg.endsWith(')') ||
        msg.includes(':') ||
        msg === 'OK' ||
        msg.includes('taken') ||
        msg.includes('joined') ||
        msg.includes('left') ||
        msg.includes('group') ||
        msg.includes('users:');
}

/**
 * Process a single message from Python server
 */
function processServerMessage(clientId, message) {
    const client = clients.get(clientId);
    if (!client) return;

    console.log(`[Bridge] From Python for ${clientId}:`, message.substring(0, 100));

    const parsed = parseServerMessage(message, client);
    if (parsed) {
        sendToClient(client.ws, parsed);
    }
}

/**
 * Parse Python server message into structured JSON
 */
function parseServerMessage(message, client) {
    const timestamp = Date.now();

    // Welcome message
    if (message.startsWith('Welcome from server')) {
        return { type: 'welcome', message };
    }

    // Authentication result
    if (message === 'OK' && !client.authenticated) {
        client.authenticated = true;
        return { type: 'authResult', success: true };
    }

    if (message.includes('already taken')) {
        return { type: 'authResult', success: false, error: 'Username already taken' };
    }

    // User joined/left
    const joinMatch = message.match(/^(\w+) has joined$/);
    if (joinMatch) {
        return { type: 'userJoined', username: joinMatch[1], timestamp };
    }

    const leftMatch = message.match(/^(\w+) has left$/);
    if (leftMatch) {
        return { type: 'userLeft', username: leftMatch[1], timestamp };
    }

    // Your own message echo
    if (message.startsWith('You: ')) {
        const content = message.slice(5);
        return { type: 'broadcast', sender: 'You', content, timestamp, isEcho: true };
    }

    // Private message
    const privateMatch = message.match(/^\[Private\] (\w+): (.+)$/);
    if (privateMatch) {
        return { type: 'private', sender: privateMatch[1], content: privateMatch[2], timestamp };
    }

    // Group message
    const groupMatch = message.match(/^\[([^\]]+)\] (\w+): (.+)$/);
    if (groupMatch) {
        return { type: 'groupMessage', group: groupMatch[1], sender: groupMatch[2], content: groupMatch[3], timestamp };
    }

    // Multicast message
    const multiMatch = message.match(/^\[To: ([^\]]+)\] (\w+): (.+)$/);
    if (multiMatch) {
        const recipients = multiMatch[1].split(',').map(r => r.trim());
        return { type: 'multicast', recipients, sender: multiMatch[2], content: multiMatch[3], timestamp };
    }

    // User list
    if (message.startsWith('List of Connected users:')) {
        const lines = message.split('\n').slice(1);
        const users = lines.filter(l => l.trim()).map(l => l.trim());
        return { type: 'userList', users };
    }

    // Group list
    if (message.startsWith('Available groups:')) {
        const lines = message.split('\n').slice(1);
        const groups = lines.filter(l => l.trim()).map(l => {
            const match = l.match(/(\w+) \((\d+) members?\)/);
            if (match) {
                return { name: match[1], memberCount: parseInt(match[2]) };
            }
            return { name: l.trim(), memberCount: 0 };
        }).filter(g => g.name);
        return { type: 'groupList', groups };
    }

    // Group created/joined
    if (message.includes('Created and joined group')) {
        const match = message.match(/group '(\w+)'/);
        if (match) return { type: 'groupCreated', groupName: match[1] };
    }

    if (message.match(/^Joined group/)) {
        const match = message.match(/group '(\w+)'/);
        if (match) return { type: 'groupJoined', groupName: match[1] };
    }

    // Group left
    if (message.includes('Left group') || message.includes('Left and deleted')) {
        const match = message.match(/group '(\w+)'/);
        if (match) return { type: 'groupLeft', groupName: match[1] };
    }

    // Group invite notification
    if (message.includes("You've been added to group")) {
        const match = message.match(/group '(\w+)' by (\w+)/);
        if (match) return { type: 'groupInvite', groupName: match[1], invitedBy: match[2] };
    }

    // File list
    if (message.startsWith('Files (')) {
        const lines = message.split('\n').slice(1);
        const files = lines.filter(l => l.trim()).map(l => {
            const match = l.match(/^\s*(.+) \((\d+) bytes\)$/);
            if (match) {
                return { name: match[1].trim(), sizeBytes: parseInt(match[2]) };
            }
            return null;
        }).filter(Boolean);
        return { type: 'fileList', files };
    }

    // No files message
    if (message === 'No files found in the shared folder' || message === 'SharedFiles was not found') {
        return { type: 'fileList', files: [] };
    }

    // No groups message
    if (message.includes('No groups exist')) {
        return { type: 'groupList', groups: [] };
    }

    // Error messages
    if (message.startsWith('ERROR:') || message.startsWith('Usage:')) {
        return { type: 'error', code: 'SERVER_ERROR', message };
    }

    // Unknown command response
    if (message.includes('Unknown command')) {
        return { type: 'error', code: 'UNKNOWN_COMMAND', message };
    }

    // Regular broadcast message (username: message)
    const broadcastMatch = message.match(/^(\w+): (.+)$/);
    if (broadcastMatch) {
        return { type: 'broadcast', sender: broadcastMatch[1], content: broadcastMatch[2], timestamp };
    }

    // Generic notification for unrecognized messages
    if (message) {
        return { type: 'notification', message, eventType: 'info' };
    }

    return null;
}

/**
 * Handle file download (placeholder - full implementation would stream binary)
 */
function handleFileDownload(clientId, data) {
    const client = clients.get(clientId);
    if (!client) return;

    // Parse header
    const headerEnd = data.indexOf('\n');
    if (headerEnd === -1) return;

    const header = data.substring(0, headerEnd);
    const parts = header.split(':');
    if (parts.length >= 3) {
        const filename = parts[1];
        const size = parseInt(parts[2]);

        sendToClient(client.ws, {
            type: 'fileDownloadStart',
            filename,
            size
        });

        // For MVP, we'll just notify completion (full implementation would stream chunks)
        setTimeout(() => {
            sendToClient(client.ws, { type: 'fileDownloadComplete', filename });
        }, 1000);
    }
}

/**
 * Handle incoming WebSocket message from React client
 */
function handleClientMessage(clientId, message) {
    const client = clients.get(clientId);
    if (!client) return;

    console.log(`[Bridge] From client ${clientId}:`, message.type);

    const tcpMessage = translateToTcp(message, client);
    if (tcpMessage) {
        client.tcp.write(tcpMessage);
    }
}

/**
 * Translate JSON message to TCP command for Python server
 */
function translateToTcp(message, client) {
    switch (message.type) {
        case 'auth':
            client.username = message.username;
            return message.username + '\n';

        case 'broadcast':
            return message.content + '\n';

        case 'private':
            return `/msg ${message.recipient} ${message.content}\n`;

        case 'groupMessage':
            return `/group ${message.group} ${message.content}\n`;

        case 'msgToMany':
            return `/msgto ${message.recipients.join(',')} ${message.content}\n`;

        case 'joinGroup':
            return `/join ${message.groupName}\n`;

        case 'leaveGroup':
            return `/leave ${message.groupName}\n`;

        case 'inviteToGroup':
            return `/invite ${message.group} ${message.users.join(',')}\n`;

        case 'listUsers':
            return '/list\n';

        case 'listGroups':
            return '/groups\n';

        case 'listFiles':
            return '/files\n';

        case 'downloadFile':
            return `/download ${message.filename}\n`;

        default:
            console.log(`[Bridge] Unknown message type: ${message.type}`);
            return null;
    }
}

/**
 * Send JSON message to WebSocket client
 */
function sendToClient(ws, message) {
    if (ws.readyState === ws.OPEN) {
        ws.send(JSON.stringify(message));
    }
}

/**
 * Generate unique client ID
 */
function generateId() {
    return `client-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

// Handle process termination
process.on('SIGINT', () => {
    console.log('\n[Bridge] Shutting down...');
    wss.close(() => {
        console.log('[Bridge] WebSocket server closed');
        process.exit(0);
    });
});
