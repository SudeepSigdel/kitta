# The NEPSE REST API, built from the synced fork. Kitta does not use its MCP
# server, whose unpinned dependencies no longer install together.
FROM python:3.12-alpine
RUN apk add --no-cache git gcc musl-dev
ADD https://github.com/SudeepSigdel/NepseAPI-Unofficial.git#main /app
WORKDIR /app
RUN grep -v "^fastmcp" requirements.txt > rest.txt \
    && pip install --no-cache-dir -r rest.txt \
    && python -c "import server"
HEALTHCHECK --interval=30s --timeout=10s CMD wget -qO /dev/null http://127.0.0.1:8000/health || exit 1
CMD ["uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8000"]
