FROM debian:bookworm-slim AS builder

RUN apt-get update \
    && apt-get install -y --no-install-recommends g++ make \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY . .
RUN make all

FROM python:3.12-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends libgeos-dev ca-certificates curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY --from=builder /app /app
RUN pip install --no-cache-dir -r requirements.txt

# Run as non-root user for container hardening
RUN useradd --create-home --shell /usr/sbin/nologin dharti \
    && mkdir -p /app/data/vault \
    && chown -R dharti:dharti /app/data
USER dharti

ENV PYTHONUNBUFFERED=1
ENV ENV_MODE=production
ENV DATA_RESIDENCY_REGION=ap-south-1
ENV PORT=8080
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD curl -fsS http://127.0.0.1:${PORT}/api/health || exit 1

CMD ["sh", "-c", "exec uvicorn backend.main:app --host 0.0.0.0 --port \"${PORT}\""]
