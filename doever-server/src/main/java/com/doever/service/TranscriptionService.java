package com.doever.service;

import com.doever.common.ErrorCode;
import com.doever.exception.BusinessException;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Base64;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class TranscriptionService {
    private final Path home;
    private final DashScopeClient cloud;
    private final Semaphore worker = new Semaphore(1);

    public TranscriptionService(@Value("${asr.home:/opt/doever/asr}") Path home, DashScopeClient cloud) {
        this.cloud = cloud;
        this.home = home;
    }

    public String transcribe(String encoded) {
        if (!worker.tryAcquire()) throw new BusinessException(ErrorCode.ASR_BUSY);
        Path input = null;
        Path output = null;
        Process process = null;
        try {
            byte[] audio = Base64.getDecoder().decode(encoded);
            if (audio.length == 0 || audio.length > 8 * 1024 * 1024) {
                throw new BusinessException(ErrorCode.ASR_FORMAT);
            }
            input = Files.createTempFile("doever-asr-", ".audio");
            output = Files.createTempFile("doever-asr-", ".txt");
            Files.write(input, audio);
            if (cloud.enabled) return cloud.transcribe(input, output, audio);
            process = new ProcessBuilder(home.resolve("venv/bin/python").toString(), "-I",
                    home.resolve("transcribe.py").toString(), input.toString(), output.toString())
                    .redirectOutput(ProcessBuilder.Redirect.DISCARD)
                    .redirectError(ProcessBuilder.Redirect.DISCARD)
                    .start();
            if (!process.waitFor(120, TimeUnit.SECONDS)) throw new BusinessException(ErrorCode.ASR_FAILED);
            return switch (process.exitValue()) {
                case 0 -> {
                    String text = Files.readString(output).strip();
                    if (text.isBlank()) throw new BusinessException(ErrorCode.ASR_EMPTY);
                    yield text;
                }
                case 2 -> throw new BusinessException(ErrorCode.ASR_FORMAT);
                case 3 -> throw new BusinessException(ErrorCode.ASR_LONG);
                case 4 -> throw new BusinessException(ErrorCode.ASR_EMPTY);
                default -> throw new BusinessException(ErrorCode.ASR_FAILED);
            };
        } catch (IllegalArgumentException ex) {
            throw new BusinessException(ErrorCode.ASR_FORMAT);
        } catch (IOException ex) {
            throw new BusinessException(ErrorCode.ASR_FAILED);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new BusinessException(ErrorCode.ASR_FAILED);
        } finally {
            if (process != null && process.isAlive()) {
                process.descendants().forEach(ProcessHandle::destroyForcibly);
                process.destroyForcibly();
            }
            cleanup(input);
            cleanup(output);
            worker.release();
        }
    }

    private void cleanup(Path file) {
        if (file == null) return;
        try {
            Files.deleteIfExists(file);
        } catch (IOException ex) {
            org.slf4j.LoggerFactory.getLogger(getClass()).warn("ASR temporary file cleanup failed");
        }
    }
}
