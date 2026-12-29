package com.doever.service;

import java.awt.image.BufferedImage;
import java.io.IOException;
import java.nio.file.Path;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import static org.junit.jupiter.api.Assertions.*;

class TransparentBackgroundTest {
    @TempDir Path directory;

    private BufferedImage canvas(int color) {
        var image = new BufferedImage(17, 17, BufferedImage.TYPE_INT_RGB);
        for (int y = 0; y < 17; y++) {
            for (int x = 0; x < 17; x++) image.setRGB(x, y, color);
        }
        return image;
    }

    @Test
    void removesOnlyConnectedMatteAndRecoversAntialiasedEdge() throws Exception {
        var image = canvas(0x08ec04);
        for (int y = 4; y <= 12; y++) {
            for (int x = 4; x <= 12; x++) image.setRGB(x, y, 0xff0000);
        }
        image.setRGB(8, 8, 0x08ec04);
        image.setRGB(8, 3, 0x847602);
        var file = directory.resolve("work.png");
        ImageIO.write(image, "png", file.toFile());
        TransparentBackground.apply(file, "#00FF00");
        var result = ImageIO.read(file.toFile());
        assertEquals(0, result.getRGB(3, 3) >>> 24);
        assertEquals(0xff08ec04, result.getRGB(8, 8));
        assertEquals(0xffff0000, result.getRGB(8, 4));
        int edge = result.getRGB(8, 3);
        assertEquals(128, edge >>> 24, 2);
        assertEquals(0xff0000, edge & 0xffffff);
    }

    @Test
    void rejectsAbsentOrEmptyKeyWithoutOverwritingSource() throws Exception {
        var file = directory.resolve("work.png");
        ImageIO.write(canvas(0x0000ff), "png", file.toFile());
        assertThrows(IOException.class, () -> TransparentBackground.apply(file, "#00FF00"));
        assertThrows(IOException.class, () -> TransparentBackground.apply(file, "#0000FF"));
        assertEquals(0xff0000ff, ImageIO.read(file.toFile()).getRGB(1, 1));
    }
}
