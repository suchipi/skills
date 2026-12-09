# Extends a native build of suchipi/novnc (Xvnc + fluxbox + noVNC) with
# everything needed to drive and observe the desktop: Node + suchibot for input,
# ffmpeg/vncsnapshot/imagemagick for capture, x11-utils (geometry probe) +
# x11-xserver-utils (xrandr, for live resolution changes).

# Node.js is copied from the official image (glibc/Debian build, ABI-compatible
# with the Ubuntu 24.04 base) rather than installed via nodesource.
FROM node:20-bookworm-slim AS nodejs

# We don't use FROM suchipi/novnc because that image is only published for
# amd64. This stage rebuilds it natively for any architecture by mirroring the
# Dockerfile of suchipi/docker-novnc at the commit pinned in the ADD below.
FROM ubuntu:24.04 AS novnc

ENV DEBIAN_FRONTEND=noninteractive \
    LANG=en_US.UTF-8 \
    LANGUAGE=en_US.UTF-8 \
    LC_ALL=C.UTF-8

RUN set -ex; \
    apt-get update; \
    apt-get install -y \
      fluxbox \
      novnc \
      supervisor \
      tigervnc-common \
      tigervnc-standalone-server \
      xterm \
      expect \
      git

WORKDIR /root

# Replace noVNC frontend with newer version in order to get quality/compression support
RUN git clone --depth 1 --branch v1.3.0 https://github.com/novnc/noVNC.git && \
  cd noVNC && \
  rm -rf /usr/share/novnc/app /usr/share/novnc/core /usr/share/novnc/vendor /usr/share/novnc/*.html && \
  cp -R ./app /usr/share/novnc/ && \
  cp -R ./core /usr/share/novnc/ && \
  cp -R ./vendor /usr/share/novnc/ && \
  cp -R ./vnc.html /usr/share/novnc/ && \
  cp -R ./vnc_lite.html /usr/share/novnc/ && \
  cd /usr/share/novnc && \
  ln -s vnc.html index.html

ENV HOME=/root \
    DISPLAY=:0.0 \
    DISPLAY_WIDTH=1024 \
    DISPLAY_HEIGHT=768

ADD https://github.com/suchipi/docker-novnc.git#31b45fb5e0d471b7c1c3ebdf006ab0b0a6944b15 /vnc
ENTRYPOINT ["/vnc/entrypoint.tcl"]
EXPOSE 8080

FROM novnc

# Copy the Node.js runtime from the stage above and recreate the npm/npx shims
# (the official image ships them as relative symlinks under /usr/local/bin).
COPY --from=nodejs /usr/local/bin/node /usr/local/bin/node
COPY --from=nodejs /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -sf ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
 && ln -sf ../lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx

# On architectures other than amd64 we compile suchibot's two native modules
# from source, because their published Linux binaries are x86-64 only.
# uiohook-napi's linux-arm64 prebuild is actually an x86-64 file, and
# @suchipi/libnut-linux ships a single x86-64 libnut.node without sources, so
# libnut is built from the libnut-core tag matching the installed version.
RUN set -ex; \
    apt-get update; \
    apt-get install -y --no-install-recommends \
      ca-certificates \
      build-essential python3 libxtst-dev \
      ffmpeg vncsnapshot x11-utils x11-xserver-utils imagemagick; \
    npm install -g suchibot; \
    if [ "$(dpkg --print-architecture)" != amd64 ]; then \
      apt-get install -y --no-install-recommends cmake libxrandr-dev libxt-dev; \
      (cd /usr/local/lib/node_modules/suchibot && npm rebuild uiohook-napi --build-from-source); \
      libnut=/usr/local/lib/node_modules/suchibot/node_modules/@suchipi/libnut-linux; \
      git clone --depth 1 --branch "v$(node -p "require('$libnut/package.json').version")" \
        https://github.com/suchipi/libnut-core.git /tmp/libnut-core; \
      (cd /tmp/libnut-core && npm ci && npx cmake-js compile); \
      cp /tmp/libnut-core/build/Release/libnut.node "$libnut/build/Release/libnut.node"; \
      rm -rf /tmp/libnut-core; \
    fi; \
    apt-get clean; \
    rm -rf /var/lib/apt/lists/*

# So `node /work/script.js` resolves require("suchibot") from the global install.
ENV NODE_PATH=/usr/local/lib/node_modules

# The novnc base runs fluxbox with the ubuntu-light style, which paints the
# Ubuntu logo across the root window. A plain black desktop makes captured
# screenshots much easier to read at a glance. "background: none" is fluxbox's
# documented switch to leave the root unpainted, and Xvnc initializes it to
# solid black; fluxbox copies this system template into ~/.fluxbox/overlay on
# first launch.
RUN printf '%s\n' \
      '! Solid-black desktop instead of the ubuntu-light logo wallpaper,' \
      '! so screenshots are easy to read at a glance.' \
      'background: none' \
      > /etc/X11/fluxbox/overlay

# Base image already sets ENTRYPOINT to /vnc/entrypoint.tcl, which starts the
# VNC stack and then (optionally) launches argv as the target app. We inherit it.
