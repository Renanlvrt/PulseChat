# PulseChat - Modern React Messaging Frontend

A beautiful, real-time messaging application built with React, TypeScript, and Tailwind CSS. Connects to a Python TCP socket backend via a Node.js WebSocket bridge.

![PulseChat Screenshot](./screenshot.png)

## Features

- 🚀 **Real-time messaging** - Instant message delivery via WebSocket
- 📢 **Broadcast messages** - Send to all online users
- 🔒 **Private messages** - Direct messages between users  
- 👥 **Group chat** - Create, join, and leave groups
- 📁 **File sharing** - List and download shared files
- 🌓 **Dark mode** - System preference detection + toggle
- 📱 **Responsive design** - Works on desktop and mobile
- ⚡ **Offline support** - Message queue for when disconnected
- 🔄 **Auto-reconnect** - Exponential backoff reconnection

## Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS
- **State Management**: Zustand (6 stores)
- **Real-time**: WebSocket
- **Build Tool**: Vite
- **Bridge**: Node.js with `ws` library

## Quick Start

### Prerequisites

- Node.js 18+ 
- Python 3.8+
- npm or yarn

### Installation

```bash
# Clone the repository (if applicable) or navigate to project
cd real_app_launching

# 1. Install frontend dependencies
cd frontend
npm install

# 2. Install bridge dependencies  
cd ../bridge
npm install

# 3. Go back to root
cd ..
```

### Running the Application

You need three terminals:

**Terminal 1 - Python Backend:**
```bash
cd real_app_launching
python server.py 5000
```

**Terminal 2 - Node.js Bridge:**
```bash
cd real_app_launching/bridge
npm start
```

**Terminal 3 - React Frontend:**
```bash
cd real_app_launching/frontend
npm run dev
```

Then open http://localhost:5173 in your browser.

## Configuration

### Environment Variables

Create a `.env` file in the `frontend` directory:

```env
VITE_WS_URL=ws://localhost:3001
```

For the bridge, set these environment variables:

```bash
WS_PORT=3001      # WebSocket server port
TCP_HOST=localhost # Python server host
TCP_PORT=5000      # Python server port
```

## Project Structure

```
real_app_launching/
├── server.py                 # Python TCP backend
├── client.py                 # Python CLI client (for testing)
├── SharedFiles/              # Shared files directory
│
├── bridge/                   # Node.js WebSocket bridge
│   ├── package.json
│   └── src/
│       └── index.js          # Bridge server
│
└── frontend/                 # React application
    ├── package.json
    ├── tailwind.config.js
    ├── postcss.config.js
    ├── vite.config.ts
    │
    └── src/
        ├── main.tsx          # Entry point
        ├── App.tsx           # Root component
        ├── index.css         # Global styles
        │
        ├── components/       # React components
        │   ├── LoginPage.tsx
        │   ├── MainLayout.tsx
        │   ├── Sidebar.tsx
        │   ├── ChatWindow.tsx
        │   ├── MessageList.tsx
        │   ├── MessageInput.tsx
        │   └── NotificationCenter.tsx
        │
        ├── stores/           # Zustand state stores
        │   ├── authStore.ts
        │   ├── messageStore.ts
        │   ├── userStore.ts
        │   ├── connectionStore.ts
        │   ├── notificationStore.ts
        │   └── fileStore.ts
        │
        ├── services/         # WebSocket service
        │   └── websocket.ts
        │
        └── types/            # TypeScript interfaces
            └── index.ts
```

## Commands Reference

In the chat, you can use these commands:

| Command | Description |
|---------|-------------|
| `/msg user message` | Send private message |
| `/join groupname` | Create or join a group |
| `/leave groupname` | Leave a group |
| `/list` | List online users |
| `/groups` | List available groups |
| `/files` | List shared files |
| `/download filename` | Download a file |

## Architecture

```
┌─────────────────┐     WebSocket      ┌─────────────────┐      TCP        ┌─────────────────┐
│  React Client   │ ◄─────────────────► │  Node.js Bridge  │ ◄───────────► │  Python Server  │
│  (Browser)      │     JSON Events     │  (Port 3001)     │   Text Commands │  (Port 5000)    │
└─────────────────┘                     └─────────────────┘                 └─────────────────┘
```

The bridge translates:
- **Client → Server**: JSON messages to TCP text commands
- **Server → Client**: TCP text responses to structured JSON events

## Design Principles Applied

Based on extensive research from WhatsApp, Telegram, Signal, and Material Design:

- **8-point spacing grid** for consistent layout
- **Blue primary color** (#0088cc) for trust
- **Rounded chat bubbles** (18px radius)
- **Message animations** (200-300ms, ease-out)
- **Dark mode** with #121212 background (not pure black)
- **4.5:1 contrast ratios** for accessibility
- **Progressive disclosure** for advanced features

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests: `npm test`
5. Submit a pull request

## License

MIT License - feel free to use for personal or commercial projects.
