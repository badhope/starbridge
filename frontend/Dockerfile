FROM node:22-alpine AS build
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY index.html vite.config.js ./
COPY public ./public
COPY src ./src

ARG VITE_API_SERVER=
ARG VITE_SITE_NAME=StarBridge
ARG VITE_REPO_URL=
ARG VITE_GITEE_ENABLED=false
ENV VITE_API_SERVER=$VITE_API_SERVER
ENV VITE_SITE_NAME=$VITE_SITE_NAME
ENV VITE_REPO_URL=$VITE_REPO_URL
ENV VITE_GITEE_ENABLED=$VITE_GITEE_ENABLED

RUN npm run build

FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv
EXPOSE 80 443