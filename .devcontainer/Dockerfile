FROM mcr.microsoft.com/playwright:v1.65.2-noble@sha256:d25b33f3d4d72b7cdc149823ebe8ced8df5d9cd2ceb543cfc92e1bfac071d2e5 AS playwright

ARG TARGETARCH
RUN case "$TARGETARCH" in amd64) NODE_ARCH=x64 ;; arm64) NODE_ARCH=arm64 ;; *) echo "Unsupported architecture: $TARGETARCH" >&2; exit 1 ;; esac \
	&& curl -fsSLo /tmp/node.tar.gz "https://nodejs.org/dist/v24.22.3/node-v24.22.3-linux-${NODE_ARCH}.tar.gz" \
	&& curl -fsSLo /tmp/SHASUMS256.txt https://nodejs.org/dist/v24.22.3/SHASUMS256.txt \
	&& cd /tmp \
	&& grep " node-v24.22.3-linux-${NODE_ARCH}.tar.gz$" SHASUMS256.txt | sed "s/ node-v24.22.3-linux-${NODE_ARCH}.tar.gz$/ node.tar.gz/" | sha256sum -c - \
	&& tar -xzf node.tar.gz -C /usr/local --strip-components=1 \
	&& rm node.tar.gz SHASUMS256.txt \
	&& npm install --global pnpm@11.25.0 \
	&& printf '1.65.2\n' > /etc/ods-reference-playwright-version

WORKDIR /workspace

FROM playwright AS devcontainer
RUN apt-get update && apt-get install -y --no-install-recommends sudo \
	&& rm -rf /var/lib/apt/lists/* \
	&& printf 'pwuser ALL=(root) NOPASSWD: /usr/bin/chown\n' > /etc/sudoers.d/ods-reference-volumes \
	&& chmod 0440 /etc/sudoers.d/ods-reference-volumes \
	&& touch /etc/ods-reference-devcontainer
