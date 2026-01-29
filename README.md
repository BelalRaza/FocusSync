# FocusSync

> **Real-time collaborative focus session engine.**

## 🚀 Overview
**FocusSync** is a mobile-first distributed system designed to synchronize focus sessions across multiple users in real-time. Built with **React Native** for high-performance mobile experiences and **Node.js/WebSockets** for low-latency synchronization, it robustly manages session state to keep all participants aligned.

## ✨ Key Features
- **Real-time Synchronization**: Instant state updates across devices using a custom WebSocket implementation.
- **Robust Session Management**: Centralized session tracking with `sessionManager` and `eventValidator` to ensure data consistency.
- **High Performance**: Optimized mobile client using `react-native-mmkv` for ultra-fast local storage.
- **Cross-Platform**: Runs smoothly on both iOS and Android.

## 🛠 Tech Stack
### Client
- **Framework**: [React Native](https://reactnative.dev) (0.83)
- **Language**: TypeScript
- **Navigation**: React Navigation 7
- **Storage**: `react-native-mmkv`
- **Utilities**: `uuid`, `react-native-safe-area-context`

### Server
- **Runtime**: Node.js
- **Communication**: WebSockets (`ws`)
- **API**: Express
- **Architecture**: Event-driven validation and broadcasting

## 📦 Getting Started

### Prerequisites
- Node.js >= 20
- Watchman
- Ruby (for iOS dependencies)
- Android Studio / Xcode

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/yourusername/FocusSync.git
   cd FocusSync
   ```

2. **Install Client Dependencies**
   ```bash
   npm install
   # For iOS
   cd ios && pod install && cd ..
   ```

3. **Install Server Dependencies**
   ```bash
   cd server
   npm install
   ```

## 🏃‍♂️ Running the Project

### 1. Start the Server
The backend handles the real-time synchronization.
```bash
cd server
npm start
# Server runs on port 8080 (default)
```

### 2. Start the Client
Open a new terminal window for the React Native Metro bundler.
```bash
npm start
```

### 3. Launch the App
Run on your emulator or connected device.

**Android**:
```bash
npm run android
```

**iOS**:
```bash
npm run ios
```

## 🤝 Contributing
Contributions are welcome! Please open an issue to discuss proposed changes or submit a pull request.

## 📄 License
This project is private/licensed under ISC.
