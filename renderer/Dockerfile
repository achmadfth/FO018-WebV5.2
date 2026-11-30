FROM debian:bookworm-slim
ENV DEBIAN_FRONTEND=noninteractive PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
RUN apt-get update && apt-get install -y --no-install-recommends \
    libreoffice-writer python3 python3-pikepdf python3-pil qpdf \
    fontconfig fonts-liberation fonts-crosextra-carlito fonts-dejavu-core fonts-noto-cjk \
    && rm -rf /var/lib/apt/lists/*
COPY renderer/fonts.conf /etc/fonts/conf.d/99-fo018-template.conf
RUN fc-cache -f
COPY scripts/render_document.py /opt/fo018/render_document.py
COPY renderer/queue_worker.py /opt/fo018/queue_worker.py
USER 65532:65532
WORKDIR /tmp
ENTRYPOINT ["python3", "/opt/fo018/queue_worker.py"]
