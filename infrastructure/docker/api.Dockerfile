FROM node:24-bookworm-slim
WORKDIR /workspace
COPY package*.json .npmrc ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
RUN npm ci --workspace apps/api --include-workspace-root
COPY apps/api apps/api
USER node
WORKDIR /workspace/apps/api
ENV HOST=0.0.0.0
EXPOSE 4100
CMD ["node","--import","tsx","src/server.ts"]
