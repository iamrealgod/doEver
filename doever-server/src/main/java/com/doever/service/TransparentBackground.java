package com.doever.service;

import java.awt.image.BufferedImage;
import java.awt.image.DataBufferInt;
import java.io.IOException;
import java.nio.file.Path;
import javax.imageio.ImageIO;

final class TransparentBackground {
    private TransparentBackground() {}

    static void apply(Path png, String chromaKey) throws IOException {
        BufferedImage image;
        try (var stream = ImageIO.createImageInputStream(png.toFile())) {
            if (stream == null) throw new IOException("Missing artwork");
            var readers = ImageIO.getImageReaders(stream);
            if (!readers.hasNext()) throw new IOException("Invalid artwork");
            var reader = readers.next();
            try {
                reader.setInput(stream);
                int w = reader.getWidth(0), h = reader.getHeight(0);
                if (w < 3 || h < 3 || (long) w * h > 16_777_216) throw new IOException("Invalid artwork size");
                image = new BufferedImage(w, h, BufferedImage.TYPE_INT_ARGB);
                int[] pixels = ((DataBufferInt) image.getRaster().getDataBuffer()).getData();
                reader.read(0).getRGB(0, 0, w, h, pixels, 0, w);
                cutout(pixels, w, Integer.decode(chromaKey));
            } finally {
                reader.dispose();
            }
        }
        if (!ImageIO.write(image, "png", png.toFile())) throw new IOException("PNG encoding failed");
    }

    private static void cutout(int[] pixels, int width, int expected) throws IOException {
        int height = pixels.length / width;
        int[] queue = new int[pixels.length];
        int count = 0, red = 0, green = 0, blue = 0;
        // Estimate the actual matte from the perimeter. The model may shift the requested color.
        for (int y = 0; y < height; y++) {
            int step = y == 0 || y == height - 1 ? 1 : width - 1;
            for (int x = 0; x < width; x += step) {
                int i = y * width + x;
                int color = pixels[i];
                if (distance(color, expected) > 90) continue;
                red += channel(color, 16);
                green += channel(color, 8);
                blue += channel(color, 0);
                queue[count++] = i;
            }
        }
        if (count < width + height - 2) throw new IOException("Missing chroma background");
        int matte = red / count << 16 | green / count << 8 | blue / count;
        int tail = 0;
        for (int i = 0; i < count; i++) tail = erase(pixels, queue, tail, queue[i], matte);
        // Only remove key-colored pixels connected to the border. Enclosed details stay opaque.
        for (int head = 0; head < tail; head++) {
            int i = queue[head];
            if (i >= width) tail = erase(pixels, queue, tail, i - width, matte);
            if (i + width < pixels.length) tail = erase(pixels, queue, tail, i + width, matte);
            if (i % width > 0) tail = erase(pixels, queue, tail, i - 1, matte);
            if (i % width < width - 1) tail = erase(pixels, queue, tail, i + 1, matte);
        }
        if (tail == pixels.length || tail < pixels.length / 100) throw new IOException("Unusable chroma background");
        for (int i = width; i < pixels.length - width; i++) {
            if (pixels[i] == 0 || i % width == 0 || i % width == width - 1) continue;
            if (pixels[i - width] == 0) pixels[i] = unmix(pixels[i], pixels[i + width], matte);
            else if (pixels[i + width] == 0) pixels[i] = unmix(pixels[i], pixels[i - width], matte);
            else if (pixels[i - 1] == 0) pixels[i] = unmix(pixels[i], pixels[i + 1], matte);
            else if (pixels[i + 1] == 0) pixels[i] = unmix(pixels[i], pixels[i - 1], matte);
        }
    }

    private static int erase(int[] pixels, int[] queue, int tail, int i, int matte) {
        if (pixels[i] != 0 && distance(pixels[i], matte) <= 40) {
            pixels[i] = 0;
            queue[tail++] = i;
        }
        return tail;
    }

    // Restore an antialiased edge only when its color fits a blend of the matte and adjacent foreground.
    private static int unmix(int edge, int inside, int matte) {
        if (inside >>> 24 != 255) return edge;
        int range = distance(inside, matte);
        int offset = distance(edge, matte);
        if (range < 100 || offset >= range) return edge;
        int alpha = offset * 255 / range;
        for (int shift = 0; shift <= 16; shift += 8) {
            int mixed = (channel(inside, shift) * alpha + channel(matte, shift) * (255 - alpha)) / 255;
            if (Math.abs(channel(edge, shift) - mixed) > 12) return edge;
        }
        return alpha << 24 | inside & 0xffffff;
    }

    private static int channel(int color, int shift) {
        return color >>> shift & 255;
    }

    private static int distance(int a, int b) {
        return Math.max(Math.abs(channel(a, 16) - channel(b, 16)),
                Math.max(Math.abs(channel(a, 8) - channel(b, 8)), Math.abs(channel(a, 0) - channel(b, 0))));
    }
}
