FROM node:24-alpine
WORKDIR /app
COPY --chown=node:node public public
COPY --chown=node:node kit kit
COPY --chown=node:node server.js package.json LICENSE NOTICE ./
ENV NODE_ENV=production PORT=8080
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/agent-manifest.json').then(r=>process.exit(+!r.ok))"
CMD ["node","server.js"]
