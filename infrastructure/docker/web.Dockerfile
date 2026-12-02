FROM node:24-bookworm-slim
WORKDIR /workspace
COPY package*.json .npmrc ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
RUN npm ci --workspace apps/web --include-workspace-root
COPY apps/web apps/web
ARG API_INTERNAL_URL=http://api:4100
ENV API_INTERNAL_URL=$API_INTERNAL_URL NEXT_TELEMETRY_DISABLED=1
RUN npm run build -w apps/web
USER node
WORKDIR /workspace/apps/web
EXPOSE 3000
CMD ["node","../../node_modules/next/dist/bin/next","start","--hostname","0.0.0.0"]
