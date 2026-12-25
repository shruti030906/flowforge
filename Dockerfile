FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY index.html main.jsx style.css server.mjs ./
RUN npm run build
USER node
CMD ["node","server.mjs"]
