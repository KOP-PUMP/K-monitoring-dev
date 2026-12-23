FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

WORKDIR /app

RUN apt-get update && apt-get install -y \
    build-essential \
    default-libmysqlclient-dev \
    pkg-config \
    gfortran \
    libopenblas-dev \
    liblapack-dev \
    libpango-1.0-0 \
    libpangoft2-1.0-0 \
    libgdk-pixbuf-2.0-0 \
    libffi-dev \
    shared-mime-info \
    fonts-liberation \
    fonts-thai-tlwg \
    fontconfig \
    && fc-cache -f \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt gunicorn

COPY . .

# 1 process, 4 threads: requests that wait on MARS / PEC (network) no longer
# queue behind each other; one process keeps the in-memory cache shared.
CMD ["gunicorn", "core.wsgi:application", "--workers", "1", "--threads", "4", "--timeout", "120", "--bind", "127.0.0.1:8000"]