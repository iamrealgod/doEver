package com.doever.service;

import com.aliyun.oss.ClientBuilderConfiguration;
import com.aliyun.oss.OSS;
import com.aliyun.oss.OSSClientBuilder;
import com.aliyun.oss.common.auth.DefaultCredentialProvider;
import com.aliyun.oss.common.comm.SignVersion;
import com.aliyun.oss.model.*;
import com.doever.common.ErrorCode;
import com.doever.exception.BusinessException;
import jakarta.annotation.PreDestroy;
import java.io.IOException;
import java.nio.file.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
class AudioStore {
    private final OSS client;
    private final String bucket;
    private final boolean local;

    AudioStore(@Value("${oss.bucket}") String bucket, @Value("${oss.region}") String region,
               @Value("${oss.access-key-id}") String id, @Value("${oss.access-key-secret}") String secret,
               @Value("${oss.local:false}") boolean local) {
        this.bucket = bucket;
        this.local = local;
        var config = new ClientBuilderConfiguration();
        config.setSignatureVersion(SignVersion.V4);
        config.setConnectionTimeout(5000);
        config.setSocketTimeout(30000);
        client = local || bucket.isBlank() || region.isBlank() || id.isBlank() || secret.isBlank()
                ? null : OSSClientBuilder.create()
                .endpoint("https://oss-" + region + ".aliyuncs.com").region(region)
                .credentialsProvider(new DefaultCredentialProvider(id, secret)).clientConfiguration(config).build();
    }

    boolean local() {
        return local;
    }

    void check() {
        if (!local && client == null) throw new BusinessException(ErrorCode.TTS_STORAGE);
    }

    void upload(Path file, String key) {
        if (local) return;
        check();
        var metadata = new ObjectMetadata();
        metadata.setContentType("audio/mpeg");
        metadata.setObjectAcl(CannedAccessControlList.Private);
        client.putObject(bucket, key, file.toFile(), metadata);
    }

    boolean exists(Path file, String key) {
        if (local) return Files.isRegularFile(file);
        try {
            return client.doesObjectExist(bucket, key);
        } catch (RuntimeException ex) {
            throw new BusinessException(ErrorCode.TTS_STORAGE);
        }
    }

    void remove(String key) {
        if (local) return;
        check();
        try {
            client.deleteObject(bucket, key);
        } catch (RuntimeException ex) {
            throw new BusinessException(ErrorCode.TTS_STORAGE);
        }
    }

    synchronized void fetch(Path file, String key) {
        if (Files.isRegularFile(file)) return;
        check();
        if (local) throw new BusinessException(ErrorCode.TTS_MISSING);
        Path partial = file.resolveSibling(file.getFileName() + ".part");
        try {
            client.getObject(new GetObjectRequest(bucket, key), partial.toFile());
            Files.move(partial, file, StandardCopyOption.REPLACE_EXISTING);
        } catch (RuntimeException | IOException ex) {
            throw new BusinessException(ErrorCode.TTS_STORAGE);
        }
    }

    @PreDestroy
    void close() {
        if (client != null) client.shutdown();
    }
}
