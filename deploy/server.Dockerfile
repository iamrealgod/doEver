FROM eclipse-temurin:21-jre-alpine
RUN apk add --no-cache ffmpeg curl && addgroup -g 10001 doever && adduser -D -u 10001 -G doever doever
WORKDIR /app
COPY app.jar /app/app.jar
USER doever
EXPOSE 18080
HEALTHCHECK --interval=15s --timeout=5s --start-period=50s --retries=4 \
    CMD curl -fsS http://127.0.0.1:18080/api/test | grep -q '"code":0' || exit 1
ENTRYPOINT ["java","-jar","/app/app.jar"]
