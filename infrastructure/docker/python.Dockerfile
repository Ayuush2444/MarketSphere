FROM python:3.11-slim
WORKDIR /workspace
COPY apps/recommendation-service/requirements.txt ./
RUN python -m venv /workspace/.venv && /workspace/.venv/bin/python -m pip install --no-cache-dir -r requirements.txt
COPY apps/recommendation-service/main.py ./
USER 65534
EXPOSE 8100
CMD ["/workspace/.venv/bin/python","-m","uvicorn","main:app","--host","0.0.0.0","--port","8100"]
