# ===== Build stage =====
FROM node:20-alpine AS builder
WORKDIR /app
ENV TZ=Asia/Ho_Chi_Minh

COPY package*.json ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

COPY . .
RUN npm run build && npm prune --omit=dev

# ===== Runtime stage =====
FROM node:20-alpine AS runtime
ENV NODE_ENV=production \
    TZ=Asia/Ho_Chi_Minh \
    PORT=3000

RUN apk add --no-cache tzdata && \
    cp /usr/share/zoneinfo/Asia/Ho_Chi_Minh /etc/localtime && \
    echo "Asia/Ho_Chi_Minh" > /etc/timezone

WORKDIR /app

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/package.json ./package.json

EXPOSE 3000
CMD ["node", "dist/main.js"]
