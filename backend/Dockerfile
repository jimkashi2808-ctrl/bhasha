FROM node:20-alpine

WORKDIR /app

# Install packages first (faster rebuilds when only code changes).
COPY backend/package*.json ./backend/
RUN cd backend && npm install --omit=dev

# Then copy the code.
COPY backend ./backend
COPY frontend ./frontend

WORKDIR /app/backend
ENV PORT=3000
EXPOSE 3000

CMD ["node", "server.js"]
