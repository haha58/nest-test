# Dockerfile
# 使用多阶段构建：减小最终镜像体积，提高安全性

# ============================================================================
# Builder stage
# Install dependencies, generate Prisma Client, and compile TypeScript.
# ============================================================================
FROM node:22-alpine AS builder

# Set working directory
WORKDIR /app

# Install pnpm
RUN npm install -g pnpm@11.1.1

# Copy package files first to use Docker layer cache
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

# Install dependencies, including devDependencies required for build
RUN pnpm install --frozen-lockfile

# Copy Prisma files before source code so prisma generate can use cache when possible
COPY prisma ./prisma
COPY prisma.config.ts ./

# Copy source and project config
COPY nest-cli.json tsconfig*.json ./
COPY src ./src

# Generate Prisma Client into generated/prisma
RUN pnpm exec prisma generate

# Compile TypeScript to dist/
RUN pnpm run build

# ============================================================================
# Runner stage
# Install production dependencies and copy compiled application only.
# ============================================================================
FROM node:22-alpine AS runner

ENV NODE_ENV=production

WORKDIR /app

# Install pnpm
RUN npm install -g pnpm@11.1.1

# Copy package files
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

# Install only production dependencies
RUN pnpm install --prod --frozen-lockfile

# Copy built application. dist already contains the compiled generated Prisma client.
COPY --from=builder /app/dist ./dist

# Copy Prisma files for runtime tooling such as migrations
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/prisma.config.ts ./

EXPOSE 3000

CMD ["node", "dist/src/main"]
