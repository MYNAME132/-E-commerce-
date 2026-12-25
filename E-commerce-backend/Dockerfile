# Single image for the app. In dev, docker-compose bind-mounts the whole
# project (including node_modules) over /app, so the container shares the host's
# dependencies and source live. The COPY/npm install steps below only matter
# when the image is run standalone (without the compose bind mount).
#
# Base is node:22 + glibc to match the host runtime, so host-installed native
# modules (e.g. bcrypt) load inside the container.
FROM node:22-bookworm-slim
# procps provides `ps`, which `nest start --watch` shells out to when it kills
# the previous process tree on each reload. It's absent from the slim image.
RUN apt-get update && apt-get install -y --no-install-recommends procps \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
CMD ["npm", "run", "start:dev"]
