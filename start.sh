#!/bin/bash
# SilveraV2 Startup Script
# Starts both backend (port 3852) and frontend (port 3865)

echo "==========================================="
echo "  Starting SilveraV2"
echo "==========================================="

# Start backend
cd "$(dirname "$0")/server"
echo "Starting backend server on port 3852..."
npm start &
BACKEND_PID=$!

# Wait for backend to start
sleep 3

# Start frontend
echo "Starting frontend server on port 3865..."
cd "$(dirname "$0")"
node server.js &
FRONTEND_PID=$!

echo ""
echo "==========================================="
echo "  SilveraV2 is running!"
echo "==========================================="
echo "  Backend API: http://localhost:3852/api"
echo "  Frontend:    http://localhost:3865"
echo "==========================================="
echo ""
echo "Press Ctrl+C to stop all servers"

# Wait for Ctrl+C
trap "kill $BACKEND_PID $FRONTONT_PID 2>/dev/null; exit" INT
wait
