# ===== Build stage =====
FROM node:20-alpine AS builder
WORKDIR /app
ENV TZ=Asia/Ho_Chi_Minh

ARG VITE_API_BASE_URL=/api
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL

COPY package*.json ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

COPY . .
RUN npm run build

# ===== Runtime stage (nginx) =====
FROM nginx:1.27-alpine AS runtime
ENV TZ=Asia/Ho_Chi_Minh

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
