FROM node:22-bookworm-slim

WORKDIR /app

# Cài ffmpeg + curl
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    curl \
    ca-certificates \
 && rm -rf /var/lib/apt/lists/*

# Cài yt-dlp binary chính thức cho Linux
RUN curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux \
    -o /usr/local/bin/yt-dlp \
 && chmod a+rx /usr/local/bin/yt-dlp

# Cài package Node
COPY package*.json ./
RUN npm install

# Copy source
COPY . .

ENV NODE_ENV=production
ENV PORT=10000
ENV YT_DLP_BIN=yt-dlp
ENV YT_DLP_JS_RUNTIMES=node
ENV FFMPEG_LOCATION=/usr/bin

EXPOSE 10000

CMD ["npm", "start"]