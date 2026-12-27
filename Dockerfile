# Stage 1: build the React dashboard
FROM node:22-slim AS frontend
WORKDIR /frontend
COPY frontend/package.json frontend/package-lock.json ./
# certs/ is normally empty; see "Run with Docker" in the README
COPY certs/ /certs/
RUN cat /certs/*.crt > /extra.pem 2>/dev/null; NODE_EXTRA_CA_CERTS=/extra.pem npm ci
COPY frontend/ ./
RUN npm run build

# Stage 2: run the API, which also serves the dashboard
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt ./
COPY certs/ /usr/local/share/ca-certificates/
RUN update-ca-certificates
RUN PIP_CERT=/etc/ssl/certs/ca-certificates.crt pip install --no-cache-dir -r requirements.txt
COPY backend/ backend/
COPY --from=frontend /frontend/dist frontend/dist

# The SQLite file is created in the working directory, so /data can be a volume
WORKDIR /data
EXPOSE 8000
CMD ["uvicorn", "backend.app.main:app", "--app-dir", "/app", "--host", "0.0.0.0", "--port", "8000"]
