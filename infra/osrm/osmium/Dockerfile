# Công cụ cắt bản đồ osmium-tool, dùng bởi scripts/prepare.sh khi REGION=cities.
# Gói chính thức của Debian 12, ghim cả image gốc lẫn phiên bản gói để lần nào
# build cũng ra cùng một công cụ.
FROM debian:12.8-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends osmium-tool=1.15.0-1 \
 && rm -rf /var/lib/apt/lists/*

ENTRYPOINT ["osmium"]
