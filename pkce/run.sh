#!/bin/bash

# Kill process đang dùng port 3000
lsof -ti:3000 | xargs kill -9 2>/dev/null

# Start server
node server.js
