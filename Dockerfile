FROM node:20-bookworm-slim

# Install ffmpeg + Impact/Arial fonts via Microsoft TTF installer (in contrib).
# ttf-mscorefonts-installer downloads the fonts at install time.
RUN echo "deb http://deb.debian.org/debian bookworm main contrib" \
        > /etc/apt/sources.list.d/contrib.list && \
    apt-get update && \
    echo "ttf-mscorefonts-installer msttcorefonts/accepted-mscorefonts-eula select true" \
        | debconf-set-selections && \
    apt-get install -y --no-install-recommends \
        ffmpeg \
        ca-certificates \
        fontconfig \
        ttf-mscorefonts-installer && \
    fc-cache -f && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json tsconfig.json ./
RUN npm ci

COPY src ./src
RUN npx tsc

COPY assets ./assets

CMD ["node", "dist/index.js"]
