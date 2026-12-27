FROM node:22-bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    git \
    python3 \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./
RUN npm install --legacy-peer-deps --omit=dev

COPY . .

ENV NODE_ENV=production
ENV PORT=3000
ENV TZ=Africa/Casablanca

EXPOSE 3000

CMD ["npm", "run", "start:optimized"]
