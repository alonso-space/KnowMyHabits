FROM node:24-alpine
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY backend ./
ENV NODE_ENV=production
EXPOSE 3000
# Mínimo privilegio: el proceso no corre como root
USER node
CMD ["npm", "start"]
