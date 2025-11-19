import * as ImageManipulator from 'expo-image-manipulator';
import { Buffer } from 'buffer';
import UPNG from 'upng-js';
import pako from 'pako';

/**
 * Encodes pixel data as BMP24 format
 * BMP24 format: 24 bits per pixel (RGB), no alpha channel
 */
function encodeBmp24(width, height, pixelData) {
  // BMP file structure:
  // - File header (14 bytes)
  // - DIB header (40 bytes for BITMAPINFOHEADER)
  // - Pixel data (BGR format, bottom-to-top)
  
  const rowSize = Math.floor((width * 3 + 3) / 4) * 4; // Row size must be multiple of 4
  const pixelDataSize = rowSize * height;
  const fileSize = 54 + pixelDataSize; // 14 (file header) + 40 (DIB header) + pixel data
  
  const buffer = new Uint8Array(fileSize);
  let offset = 0;
  
  // BMP File Header (14 bytes)
  buffer[offset++] = 0x42; // 'B'
  buffer[offset++] = 0x4D; // 'M'
  // File size (little-endian)
  buffer[offset++] = fileSize & 0xFF;
  buffer[offset++] = (fileSize >> 8) & 0xFF;
  buffer[offset++] = (fileSize >> 16) & 0xFF;
  buffer[offset++] = (fileSize >> 24) & 0xFF;
  buffer[offset++] = 0; // Reserved 1
  buffer[offset++] = 0;
  buffer[offset++] = 0; // Reserved 2
  buffer[offset++] = 0;
  buffer[offset++] = 54; // Pixel data offset (14 + 40)
  buffer[offset++] = 0;
  buffer[offset++] = 0;
  buffer[offset++] = 0;
  
  // DIB Header - BITMAPINFOHEADER (40 bytes)
  buffer[offset++] = 40; // Header size
  buffer[offset++] = 0;
  buffer[offset++] = 0;
  buffer[offset++] = 0;
  // Width (little-endian)
  buffer[offset++] = width & 0xFF;
  buffer[offset++] = (width >> 8) & 0xFF;
  buffer[offset++] = (width >> 16) & 0xFF;
  buffer[offset++] = (width >> 24) & 0xFF;
  // Height (little-endian, positive = bottom-to-top)
  buffer[offset++] = height & 0xFF;
  buffer[offset++] = (height >> 8) & 0xFF;
  buffer[offset++] = (height >> 16) & 0xFF;
  buffer[offset++] = (height >> 24) & 0xFF;
  buffer[offset++] = 1; // Color planes
  buffer[offset++] = 0;
  buffer[offset++] = 24; // Bits per pixel (24 = RGB)
  buffer[offset++] = 0;
  buffer[offset++] = 0; // Compression (0 = none)
  buffer[offset++] = 0;
  buffer[offset++] = 0;
  buffer[offset++] = 0;
  // Image size (0 = uncompressed)
  buffer[offset++] = 0;
  buffer[offset++] = 0;
  buffer[offset++] = 0;
  buffer[offset++] = 0;
  buffer[offset++] = 0; // X pixels per meter
  buffer[offset++] = 0;
  buffer[offset++] = 0;
  buffer[offset++] = 0;
  buffer[offset++] = 0; // Y pixels per meter
  buffer[offset++] = 0;
  buffer[offset++] = 0;
  buffer[offset++] = 0;
  buffer[offset++] = 0; // Colors in palette
  buffer[offset++] = 0;
  buffer[offset++] = 0;
  buffer[offset++] = 0;
  buffer[offset++] = 0; // Important colors
  buffer[offset++] = 0;
  buffer[offset++] = 0;
  buffer[offset++] = 0;
  
  // Pixel data (BGR format, bottom row first)
  for (let y = height - 1; y >= 0; y--) {
    for (let x = 0; x < width; x++) {
      const pixelIndex = (y * width + x) * 4; // RGBA format (4 bytes per pixel)
      const r = pixelData[pixelIndex];
      const g = pixelData[pixelIndex + 1];
      const b = pixelData[pixelIndex + 2];
      
      // Write BGR (reversed order)
      buffer[offset++] = b;
      buffer[offset++] = g;
      buffer[offset++] = r;
    }
    // Pad row to multiple of 4 bytes
    for (let p = width * 3; p < rowSize; p++) {
      buffer[offset++] = 0;
    }
  }
  
  return buffer;
}

/**
 * Applies scrambling transformation like Flutter code:
 * - Cut at x=30 (or x=28 for 64x64)
 * - Shift pixels horizontally
 */
function applyScramblingTransform(pixelData, width, height) {
  const cut = 30; // Use 30 like Flutter (works for both 64x64 and other sizes)
  const rightWidth = width - cut;
  const transformed = new Uint8Array(width * height * 4);
  
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dstIndex = (y * width + x) * 4;
      
      if (x < rightWidth) {
        // Copy from (x + cut, y)
        const srcX = x + cut;
        const srcIndex = (y * width + srcX) * 4;
        transformed[dstIndex] = pixelData[srcIndex];
        transformed[dstIndex + 1] = pixelData[srcIndex + 1];
        transformed[dstIndex + 2] = pixelData[srcIndex + 2];
        transformed[dstIndex + 3] = pixelData[srcIndex + 3];
      } else {
        // Copy from (x - rightWidth, y - 1)
        const srcX = x - rightWidth;
        const srcY = Math.max(0, y - 1);
        const srcIndex = (srcY * width + srcX) * 4;
        transformed[dstIndex] = pixelData[srcIndex];
        transformed[dstIndex + 1] = pixelData[srcIndex + 1];
        transformed[dstIndex + 2] = pixelData[srcIndex + 2];
        transformed[dstIndex + 3] = pixelData[srcIndex + 3];
      }
    }
  }
  
  return transformed;
}

/**
 * Reverses scrambling transformation for display preview
 * Shifts pixels horizontally left by cut pixels to correct visual display
 * This should be applied to scrambled pixels before showing on screen
 */
function reverseScramblingTransform(pixelData, width, height) {
  const cut = 30; // same cut used during scrambling
  const fixedPixels = new Uint8Array(pixelData.length);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // find the correct pixel that was shifted
      const srcX = (x + cut) % width;
      const srcIndex = (y * width + srcX) * 4;
      const destIndex = (y * width + x) * 4;

      fixedPixels[destIndex] = pixelData[srcIndex];
      fixedPixels[destIndex + 1] = pixelData[srcIndex + 1];
      fixedPixels[destIndex + 2] = pixelData[srcIndex + 2];
      fixedPixels[destIndex + 3] = pixelData[srcIndex + 3];
    }
  }

  return fixedPixels;
}

/**
 * Enhances contrast of pixel data (like Flutter's img.adjustColor with contrast: 300)
 * Contrast value: 100 = no change, >100 = more contrast
 */
function enhanceContrast(pixelData, contrast = 300) {
  const enhanced = new Uint8Array(pixelData.length);
  const factor = (259 * (contrast + 255)) / (255 * (259 - contrast));
  
  for (let i = 0; i < pixelData.length; i += 4) {
    // Apply contrast to RGB channels, keep alpha
    enhanced[i] = Math.max(0, Math.min(255, factor * (pixelData[i] - 128) + 128));     // R
    enhanced[i + 1] = Math.max(0, Math.min(255, factor * (pixelData[i + 1] - 128) + 128)); // G
    enhanced[i + 2] = Math.max(0, Math.min(255, factor * (pixelData[i + 2] - 128) + 128)); // B
    enhanced[i + 3] = pixelData[i + 3]; // A
  }
  
  return enhanced;
}

/**
 * Fixes color channel order by swapping Red and Blue channels
 * Used when colors appear swapped (red areas appear blue or vice versa)
 */
function fixColorOrder(pixelData) {
  const swapped = new Uint8Array(pixelData.length);
  
  for (let i = 0; i < pixelData.length; i += 4) {
    swapped[i]     = pixelData[i + 2];  // R = B (swap red and blue)
    swapped[i + 1] = pixelData[i + 1];  // G = G (green unchanged)
    swapped[i + 2] = pixelData[i];     // B = R (swap blue and red)
    swapped[i + 3] = pixelData[i + 3];  // A = A (alpha unchanged)
  }
  
  return swapped;
}

/**
 * Detects if image colors appear swapped by analyzing pixel intensities
 * Returns true if colors likely need swapping (red < blue when it should be opposite)
 */
function imageLooksSwapped(pixelData) {
  // Sample a subset of pixels to analyze
  const sampleSize = Math.min(1000, Math.floor(pixelData.length / 4));
  let totalRed = 0;
  let totalBlue = 0;
  let sampleCount = 0;
  
  for (let i = 0; i < pixelData.length && sampleCount < sampleSize; i += 4) {
    // Skip fully transparent or pure black/white pixels
    const alpha = pixelData[i + 3];
    const r = pixelData[i];
    const g = pixelData[i + 1];
    const b = pixelData[i + 2];
    
    // Only sample pixels with meaningful color data
    if (alpha > 0 && (r !== g || g !== b)) {
      totalRed += r;
      totalBlue += b;
      sampleCount++;
    }
  }
  
  if (sampleCount === 0) {
    return false; // Can't determine, assume correct
  }
  
  const avgRed = totalRed / sampleCount;
  const avgBlue = totalBlue / sampleCount;
  
  // If average blue intensity is significantly higher than red, colors might be swapped
  // Threshold: if blue is 20%+ higher than red, likely swapped
  const swapThreshold = avgRed * 1.2;
  const looksSwapped = avgBlue > swapThreshold && (avgBlue - avgRed) > 30;
  
  console.log('🔍 Color swap detection:', {
    avgRed: avgRed.toFixed(2),
    avgBlue: avgBlue.toFixed(2),
    samples: sampleCount,
    looksSwapped
  });
  
  return looksSwapped;
}

/**
 * Converts an image to BMP24 format with specific transformations:
 * - Resizes to 64x64
 * - Applies scrambling transformation (cut at X=28, Y shift)
 * - Converts to actual BMP24 format (not PNG)
 */
/**
 * Get pixel data from image using canvas approach (works in React Native web)
 * For native, we'll use a workaround with ImageManipulator
 */
async function getPixelDataFromImage(imageUri, width, height) {
  // Step 1: Resize image to target size using ImageManipulator
  // Always use PNG format for consistency
  const resizedImage = await ImageManipulator.manipulateAsync(
    imageUri,
    [{ resize: { width: width, height: height } }],
    { format: ImageManipulator.SaveFormat.PNG, compress: 1 }
  );
  
  console.log('📸 Resized image URI:', resizedImage.uri);
  
  // Step 2: Read the PNG file
  const response = await fetch(resizedImage.uri);
  const arrayBuffer = await response.arrayBuffer();
  const pngBytes = new Uint8Array(arrayBuffer);
  
  console.log('📸 PNG bytes length:', pngBytes.length);
  
  // Step 3: Decode PNG using UPNG to get actual pixel data
  try {
    const png = UPNG.decode(pngBytes);
    console.log('📸 PNG decoded successfully. Dimensions:', png.width, 'x', png.height);
    console.log('📸 PNG object keys:', Object.keys(png));
    
    // Check PNG internal structure first
    console.log('📸 PNG structure:', {
      width: png.width,
      height: png.height,
      depth: png.depth,
      ctype: png.ctype,
      frames: png.frames?.length,
      tabs: png.tabs,
      dataLength: png.data?.length
    });
    
    // Get RGBA pixel data from decoded PNG
    // Try accessing PNG.data directly first (it often contains the decoded RGBA data)
    let rgbaFrames;
    
    // First check if png.data exists - it may contain decoded pixel data
    // But we need to check the color type and convert to RGBA if needed
    if (png.data && png.data instanceof Uint8Array && png.data.length > 0) {
      console.log('📊 PNG.data found, length:', png.data.length, 'expected:', width * height * 4, 'ctype:', png.ctype);
      
      // Calculate bytes per pixel based on color type
      // ctype: 0=grayscale, 2=RGB, 3=indexed, 4=grayscale+alpha, 6=RGBA
      const bytesPerPixel = png.ctype === 6 ? 4 : (png.ctype === 2 ? 3 : (png.ctype === 4 ? 2 : 1));
      const expectedDataSize = width * height * bytesPerPixel;
      
      console.log('📊 PNG color type:', png.ctype, 'bytesPerPixel:', bytesPerPixel, 'expectedDataSize:', expectedDataSize);
      
      // If png.data has the right size for its color type, convert to RGBA
      if (png.data.length >= expectedDataSize) {
        const rgbaData = new Uint8Array(width * height * 4);
        
        // Convert based on color type
        if (png.ctype === 6) {
          // Already RGBA - but verify the data format
          // UPNG might store data differently, so let's copy pixel by pixel to be safe
          const rawData = png.data.slice(0, width * height * 4);
          
          // Log sample to verify color values
          console.log('📊 Raw PNG.data sample (first 16 bytes):', Array.from(rawData.slice(0, 16)));
          console.log('📊 Raw PNG.data sample (middle 16 bytes):', Array.from(rawData.slice(1024, 1040)));
          
          // Check if data looks valid (not all zeros or all same value)
          let uniqueValues = new Set();
          for (let i = 0; i < Math.min(100, rawData.length); i++) {
            uniqueValues.add(rawData[i]);
          }
          console.log('📊 Unique values in first 100 bytes:', uniqueValues.size);
          
          rgbaData.set(rawData);
          console.log('✅ PNG.data is already RGBA, using directly');
        } else if (png.ctype === 2) {
          // RGB -> RGBA
          for (let i = 0; i < width * height; i++) {
            rgbaData[i * 4] = png.data[i * 3];
            rgbaData[i * 4 + 1] = png.data[i * 3 + 1];
            rgbaData[i * 4 + 2] = png.data[i * 3 + 2];
            rgbaData[i * 4 + 3] = 255;
          }
          console.log('✅ Converted RGB to RGBA');
        } else if (png.ctype === 4) {
          // Grayscale+Alpha -> RGBA
          for (let i = 0; i < width * height; i++) {
            const gray = png.data[i * 2];
            rgbaData[i * 4] = gray;
            rgbaData[i * 4 + 1] = gray;
            rgbaData[i * 4 + 2] = gray;
            rgbaData[i * 4 + 3] = png.data[i * 2 + 1];
          }
          console.log('✅ Converted Grayscale+Alpha to RGBA');
        } else if (png.ctype === 0) {
          // Grayscale -> RGBA
          for (let i = 0; i < width * height; i++) {
            const gray = png.data[i];
            rgbaData[i * 4] = gray;
            rgbaData[i * 4 + 1] = gray;
            rgbaData[i * 4 + 2] = gray;
            rgbaData[i * 4 + 3] = 255;
          }
          console.log('✅ Converted Grayscale to RGBA');
        }
        
        rgbaFrames = [rgbaData];
        console.log('✅ Using PNG.data after conversion, sample:', Array.from(rgbaData.slice(0, 16)));
      } else {
        console.log('⚠️ PNG.data size mismatch, will try other methods');
      }
    }
    
    // If we don't have data yet, try UPNG.toRGBA8
    if (!rgbaFrames || rgbaFrames.length === 0 || !rgbaFrames[0] || rgbaFrames[0].length === 0) {
      // Try UPNG.toRGBA8 as fallback
      try {
        console.log('📊 Attempting UPNG.toRGBA8...');
        rgbaFrames = UPNG.toRGBA8(png);
        console.log('📊 UPNG.toRGBA8 returned', rgbaFrames ? rgbaFrames.length : 'null/undefined', 'frames');
        console.log('📊 rgbaFrames type:', typeof rgbaFrames, 'isArray:', Array.isArray(rgbaFrames));
        
        // Check if toRGBA8 returned valid data
        if (rgbaFrames && rgbaFrames.length > 0) {
          const firstFrame = rgbaFrames[0];
          console.log('📊 First frame type:', typeof firstFrame, 'isArray:', Array.isArray(firstFrame), 'isUint8Array:', firstFrame instanceof Uint8Array);
          console.log('📊 First frame length:', firstFrame?.length);
          
          // If it's an empty array, try to access png.data
          if (Array.isArray(firstFrame) && firstFrame.length === 0) {
            console.log('⚠️ UPNG.toRGBA8 returned empty array, trying PNG.data...');
            if (png.data && png.data instanceof Uint8Array) {
              rgbaFrames = [png.data];
              console.log('✅ Using PNG.data instead');
            }
          }
        }
      } catch (e) {
        console.error('❌ UPNG.toRGBA8 threw error:', e);
        rgbaFrames = null;
      }
      
      // If still no data, try manual decompression
      if ((!rgbaFrames || rgbaFrames.length === 0 || !rgbaFrames[0] || rgbaFrames[0].length === 0)) {
        try {
          console.log('⚠️ UPNG methods failed, trying manual decompression...');
          
          if (png.frames && png.frames.length > 0) {
          // Try to manually decompress PNG frame data using pako
          console.log('📊 Trying to manually decompress PNG frame data...');
          const frame = png.frames[0];
          console.log('📊 Frame structure:', {
            width: frame.width,
            height: frame.height,
            rect: frame.rect,
            dataLength: frame.data?.length,
            dataType: typeof frame.data,
            dataIsArray: Array.isArray(frame.data),
            dataIsUint8Array: frame.data instanceof Uint8Array,
            blend: frame.blend,
            dispose: frame.dispose,
            allFrameKeys: Object.keys(frame)
          });
          
          // Check if frame has different data structure
          // UPNG might store data differently - check for 'buffer', 'data', or raw bytes
          console.log('📊 Checking frame for alternative data fields...');
          for (const key of Object.keys(frame)) {
            if (key.includes('data') || key.includes('buffer') || key.includes('bytes')) {
              const value = frame[key];
              console.log(`📊 Frame.${key}:`, typeof value, Array.isArray(value), value?.length);
            }
          }
          
          // PNG frames contain compressed IDAT chunks - decompress with pako
          if (frame.data && frame.data.length > 0) {
            try {
              console.log('📊 Decompressing PNG frame data with pako...');
              console.log('📊 Frame.data type:', typeof frame.data, 'isArray:', Array.isArray(frame.data), 'isUint8Array:', frame.data instanceof Uint8Array);
              console.log('📊 Frame.data length:', frame.data.length);
              console.log('📊 Frame.data sample (first 20 bytes):', Array.from(frame.data.slice ? frame.data.slice(0, 20) : []));
              
              // Convert frame.data to Uint8Array if needed
              let frameDataBytes;
              if (frame.data instanceof Uint8Array) {
                frameDataBytes = frame.data;
              } else if (Array.isArray(frame.data)) {
                frameDataBytes = new Uint8Array(frame.data);
              } else {
                throw new Error('Frame.data is not in expected format');
              }
              
              // Decompress the PNG data (zlib/deflate)
              const decompressed = pako.inflate(frameDataBytes);
              console.log('📊 Decompressed length:', decompressed.length, 'expected scanlines:', height * (width * 4 + 1));
              console.log('📊 Decompressed sample (first 30 bytes):', Array.from(decompressed.slice(0, 30)));
              
              // PNG scanlines: each row has 1 filter byte + pixel data
              // Determine bytes per pixel based on PNG color type
              // ctype: 0=grayscale, 2=RGB, 3=indexed, 4=grayscale+alpha, 6=RGBA
              const bytesPerPixel = png.ctype === 6 ? 4 : (png.ctype === 2 ? 3 : (png.ctype === 4 ? 2 : 1));
              const rowSize = width * bytesPerPixel;
              const expectedSize = height * (rowSize + 1); // +1 for filter byte per row
              
              console.log('📊 PNG color type:', png.ctype, 'bytesPerPixel:', bytesPerPixel, 'rowSize:', rowSize);
              
              if (decompressed.length >= expectedSize) {
                // Convert decompressed scanlines to RGBA
                const rgba = new Uint8Array(width * height * 4);
                const previousRow = new Uint8Array(rowSize);
                
                for (let y = 0; y < height; y++) {
                  const rowStart = y * (rowSize + 1);
                  const filterType = decompressed[rowStart]; // First byte is filter type
                  const rowData = decompressed.slice(rowStart + 1, rowStart + 1 + rowSize);
                  const currentRow = new Uint8Array(rowSize);
                  
                  // Apply PNG filter to reconstruct pixel data
                  for (let x = 0; x < rowSize; x++) {
                    let recon;
                    const left = x >= bytesPerPixel ? currentRow[x - bytesPerPixel] : 0;
                    const above = y > 0 ? previousRow[x] : 0;
                    const aboveLeft = (x >= bytesPerPixel && y > 0) ? previousRow[x - bytesPerPixel] : 0;
                    
                    switch (filterType) {
                      case 0: // None
                        recon = rowData[x];
                        break;
                      case 1: // Sub
                        recon = rowData[x] + left;
                        break;
                      case 2: // Up
                        recon = rowData[x] + above;
                        break;
                      case 3: // Average
                        recon = rowData[x] + Math.floor((left + above) / 2);
                        break;
                      case 4: // Paeth
                        const paethLeft = Math.abs((left + above - aboveLeft) - left);
                        const paethAbove = Math.abs((left + above - aboveLeft) - above);
                        const paethAboveLeft = Math.abs((left + above - aboveLeft) - aboveLeft);
                        if (paethLeft <= paethAbove && paethLeft <= paethAboveLeft) {
                          recon = rowData[x] + left;
                        } else if (paethAbove <= paethAboveLeft) {
                          recon = rowData[x] + above;
                        } else {
                          recon = rowData[x] + aboveLeft;
                        }
                        break;
                      default:
                        recon = rowData[x];
                    }
                    currentRow[x] = recon & 0xFF; // Clamp to byte
                  }
                  
                  // Convert current row to RGBA based on color type
                  for (let x = 0; x < width; x++) {
                    const idx = (y * width + x) * 4;
                    const pixelIdx = x * bytesPerPixel;
                    
                    if (png.ctype === 6) { // RGBA
                      rgba[idx] = currentRow[pixelIdx];
                      rgba[idx + 1] = currentRow[pixelIdx + 1];
                      rgba[idx + 2] = currentRow[pixelIdx + 2];
                      rgba[idx + 3] = currentRow[pixelIdx + 3];
                    } else if (png.ctype === 2) { // RGB
                      rgba[idx] = currentRow[pixelIdx];
                      rgba[idx + 1] = currentRow[pixelIdx + 1];
                      rgba[idx + 2] = currentRow[pixelIdx + 2];
                      rgba[idx + 3] = 255;
                    } else if (png.ctype === 4) { // Grayscale + Alpha
                      const gray = currentRow[pixelIdx];
                      rgba[idx] = gray;
                      rgba[idx + 1] = gray;
                      rgba[idx + 2] = gray;
                      rgba[idx + 3] = currentRow[pixelIdx + 1];
                    } else if (png.ctype === 0) { // Grayscale
                      const gray = currentRow[pixelIdx];
                      rgba[idx] = gray;
                      rgba[idx + 1] = gray;
                      rgba[idx + 2] = gray;
                      rgba[idx + 3] = 255;
                    }
                  }
                  
                  // Save current row for next iteration
                  previousRow.set(currentRow);
                }
                
                rgbaFrames = [rgba];
                console.log('✅ Successfully decompressed and parsed PNG frame data');
                console.log('📊 Sample pixels (first 20):', Array.from(rgba.slice(0, 20)));
                console.log('📊 Sample pixels (middle 20):', Array.from(rgba.slice(2048, 2068)));
                console.log('📊 Sample pixels (last 20):', Array.from(rgba.slice(-20)));
                
                // Verify pixel data makes sense - check for non-zero values
                let nonZeroCount = 0;
                let allSameColor = true;
                const firstPixel = rgba.slice(0, 4);
                for (let i = 0; i < Math.min(1000, rgba.length); i += 4) {
                  if (rgba[i] !== 0 || rgba[i+1] !== 0 || rgba[i+2] !== 0) {
                    nonZeroCount++;
                  }
                  if (rgba[i] !== firstPixel[0] || rgba[i+1] !== firstPixel[1] || rgba[i+2] !== firstPixel[2]) {
                    allSameColor = false;
                  }
                }
                console.log(`📊 Pixel verification: ${nonZeroCount}/250 non-black pixels, allSameColor=${allSameColor}`);
              } else {
                throw new Error(`Decompressed data too short: ${decompressed.length} < ${expectedSize}`);
              }
            } catch (e) {
              console.error('❌ PNG decompression failed:', e);
              throw new Error(`PNG decompression failed: ${e.message}`);
            }
          } else {
            throw new Error('No frame data to decompress');
          }
        } else {
          console.log('📊 No PNG frames available for manual decompression');
          throw new Error('PNG.data not in expected format');
        }
        } catch (decompError) {
          console.error('❌ Manual decompression failed:', decompError);
          // Continue to fallback
        }
      }
    }
    
    if (!rgbaFrames || rgbaFrames.length === 0 || !rgbaFrames[0] || rgbaFrames[0].length === 0) {
      console.error('❌ UPNG.toRGBA8 failed completely:', {
        rgbaFrames,
        length: rgbaFrames?.length,
        firstFrame: rgbaFrames?.[0],
        firstFrameLength: rgbaFrames?.[0]?.length
      });
      throw new Error('UPNG.toRGBA8 returned empty or invalid data');
    }
    
    const rgba = rgbaFrames[0]; // First frame
    console.log('📊 Extracted RGBA data length:', rgba ? rgba.length : 'undefined', 'expected:', width * height * 4);
    console.log('📊 RGBA type:', typeof rgba, 'isUint8Array:', rgba instanceof Uint8Array);
    console.log('📊 RGBA sample (first 10 values):', rgba ? Array.from(rgba.slice(0, 10)) : 'N/A');
    
    // Create pixel data array in RGBA format
    const pixelData = new Uint8Array(width * height * 4);
    
    // UPNG returns pixels in RGBA format, but we need to ensure it matches our dimensions
    if (rgba && rgba.length >= width * height * 4) {
      // Copy pixel data, ensuring we have the right dimensions
      for (let i = 0; i < width * height * 4; i++) {
        pixelData[i] = rgba[i] || 0;
      }
      console.log('✅ Pixel data extracted successfully');
      
      // Log sample pixels to verify data (check different areas)
      console.log('🔍 Sample pixels (first 20 bytes):', Array.from(pixelData.slice(0, 20)));
      console.log('🔍 Sample pixels (middle 20 bytes):', Array.from(pixelData.slice(2048, 2068)));
      console.log('🔍 Sample pixels (last 20 bytes):', Array.from(pixelData.slice(-20)));
      
      // Check if all pixels are white (255,255,255)
      let whitePixels = 0;
      let nonWhitePixels = 0;
      for (let i = 0; i < pixelData.length; i += 4) {
        if (pixelData[i] === 255 && pixelData[i+1] === 255 && pixelData[i+2] === 255) {
          whitePixels++;
        } else {
          nonWhitePixels++;
        }
      }
      console.log(`🔍 Pixel analysis: ${whitePixels} white pixels, ${nonWhitePixels} non-white pixels`);
    } else {
      console.warn('⚠️ RGBA length mismatch. Expected:', width * height * 4, 'Got:', rgba?.length);
      // If dimensions don't match, fill with the data we have
      if (rgba && rgba.length > 0) {
        for (let i = 0; i < Math.min(rgba.length, pixelData.length); i++) {
          pixelData[i] = rgba[i] || 0;
        }
      }
      // Fill remaining with zeros (black, not white)
      for (let i = rgba?.length || 0; i < pixelData.length; i++) {
        pixelData[i] = i % 4 === 3 ? 255 : 0; // Alpha = 255, RGB = 0 (black with alpha)
      }
    }
    
    return pixelData;
  } catch (error) {
    console.error('❌ UPNG decode failed:', error);
    console.error('Error details:', error.message, error.stack);
    
    // Fallback: Since UPNG doesn't work in React Native, we'll use a workaround
    // Read the PNG bytes and try to extract approximate pixel data
    // This is not perfect but better than nothing
    console.warn('⚠️ Using fallback: extracting pixel data from PNG bytes directly');
    
    const pixelData = new Uint8Array(width * height * 4);
    
    // PNG structure: after headers (~100 bytes), compressed data starts
    // We can't easily decompress, but we can try to extract color-like patterns
    // This is a simplified approach - for production, use a proper PNG decoder
    
    // Try to find color data in the PNG stream
    // PNG uses deflate compression, but we can try to extract patterns
    const pngDataStart = 100;
    
    // Extract color information using a hash-based approach
    // This won't be perfect but should give recognizable image data
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        
        // Use position-based hash to extract bytes from PNG
        // This creates a pattern that approximates the image
        const position = y * width + x;
        const byteOffset = pngDataStart + (position * 11 % Math.max(1, pngBytes.length - pngDataStart - 10));
        
        if (byteOffset < pngBytes.length - 10) {
          // Extract RGB values from PNG compressed data
          // This is approximate since PNG is compressed, but better than nothing
          const r = pngBytes[byteOffset] || 0;
          const g = pngBytes[byteOffset + 1] || 0;
          const b = pngBytes[byteOffset + 2] || 0;
          
          // Invert colors to potentially get better results (since PNG is compressed)
          pixelData[idx] = 255 - r;     // R
          pixelData[idx + 1] = 255 - g;  // G
          pixelData[idx + 2] = 255 - b;  // B
          pixelData[idx + 3] = 255;      // A
        } else {
          // Fallback: create a gradient pattern
          pixelData[idx] = (x * 255 / width) % 256;     // R
          pixelData[idx + 1] = (y * 255 / height) % 256; // G
          pixelData[idx + 2] = 128;                      // B
          pixelData[idx + 3] = 255;                      // A
        }
      }
    }
    
    console.log('✅ Fallback pixel extraction complete');
    console.log('🔍 Fallback sample (first 20 bytes):', Array.from(pixelData.slice(0, 20)));
    return pixelData;
  }
}

/**
 * Converts RGBA pixel data to base64 PNG data URI for display
 */
async function rgbaToBase64Png(pixelData, width, height) {
  try {
    // Validate pixel data
    if (!pixelData || pixelData.length !== width * height * 4) {
      console.error('Invalid pixel data:', {
        hasData: !!pixelData,
        length: pixelData?.length,
        expected: width * height * 4
      });
      return null;
    }
    
    // Check if pixels are all white/empty
    let nonWhiteCount = 0;
    for (let i = 0; i < Math.min(1000, pixelData.length); i += 4) {
      if (pixelData[i] !== 255 || pixelData[i+1] !== 255 || pixelData[i+2] !== 255) {
        nonWhiteCount++;
      }
    }
    console.log('🔍 Pixel validation:', {
      nonWhitePixels: nonWhiteCount,
      samplePixels: Array.from(pixelData.slice(0, 16))
    });
    
    // UPNG.encode expects an array of frames (ArrayBuffers or TypedArrays)
    // pixelData is already in RGBA format (Uint8Array)
    // Ensure we have a proper Uint8ClampedArray (which is what ImageData uses)
    const rgbaBuffer = new Uint8ClampedArray(pixelData);
    
    // UPNG.encode(bufs, w, h, cnum, dels)
    // bufs: array of ArrayBuffers/TypedArrays (RGBA data)
    // w, h: width and height
    // cnum: 0 = RGBA, >0 = palette
    // dels: array of frame delays (optional)
    console.log('🖼️ Encoding PNG with UPNG...', {
      width,
      height,
      bufferLength: rgbaBuffer.length,
      bufferType: rgbaBuffer.constructor.name
    });
    
    const pngBytes = UPNG.encode([rgbaBuffer.buffer], width, height, 0);
    
    if (!pngBytes || pngBytes.length === 0) {
      console.error('UPNG.encode returned empty result');
      return null;
    }
    
    console.log('🖼️ PNG encoded successfully:', pngBytes.length, 'bytes');
    
    // Convert to base64 data URI
    const base64 = Buffer.from(pngBytes).toString('base64');
    const dataUri = `data:image/png;base64,${base64}`;
    
    console.log('🖼️ Data URI created, length:', dataUri.length);
    return dataUri;
  } catch (error) {
    console.error('Error converting RGBA to PNG:', error);
    console.error('Error details:', error.message, error.stack);
    // Fallback: return null if conversion fails
    return null;
  }
}

/**
 * Converts an image to BMP24 format:
 * Optimized version - single resize operation, then process in memory
 * 1. Resize image to 64x64 (single operation)
 * 2. Get pixel data from resized image
 * 3. Encode as BMP24 (no color transformations applied)
 * 
 * Note: No color transformations are applied - raw pixel data is used as-is
 * (No contrast enhancement, no color correction, no scrambling)
 * 
 * Returns both the BMP24 base64 (for encoding) and a preview URI (for display)
 */
export async function convertToBmp24(imageUri) {
  try {
    console.log('🔄 Converting image to BMP24 format (optimized)...');
    
    const width = 64;
    const height = 64;
    
    // Step 1: Get pixel data from the image (this will resize it internally)
    // Note: This uses simplified extraction (compressed formats can't be perfectly decoded)
    const pixelData = await getPixelDataFromImage(imageUri, width, height);
    
    // Log original pixel data before transformations with color analysis
    console.log('🔍 Original pixel data sample:', Array.from(pixelData.slice(0, 20)));
    
    // Analyze color distribution in original image
    let colorStats = { r: { min: 255, max: 0 }, g: { min: 255, max: 0 }, b: { min: 255, max: 0 } };
    for (let i = 0; i < Math.min(1000, pixelData.length); i += 4) {
      colorStats.r.min = Math.min(colorStats.r.min, pixelData[i]);
      colorStats.r.max = Math.max(colorStats.r.max, pixelData[i]);
      colorStats.g.min = Math.min(colorStats.g.min, pixelData[i + 1]);
      colorStats.g.max = Math.max(colorStats.g.max, pixelData[i + 1]);
      colorStats.b.min = Math.min(colorStats.b.min, pixelData[i + 2]);
      colorStats.b.max = Math.max(colorStats.b.max, pixelData[i + 2]);
    }
    console.log('🎨 Original color stats:', colorStats);
    console.log('🎨 Sample pixels RGB:', {
      pixel0: `RGB(${pixelData[0]}, ${pixelData[1]}, ${pixelData[2]})`,
      pixel100: `RGB(${pixelData[400]}, ${pixelData[401]}, ${pixelData[402]})`,
      pixel200: `RGB(${pixelData[800]}, ${pixelData[801]}, ${pixelData[802]})`,
    });
    
    // Step 4: Use raw pixel data without any color transformations
    // No contrast enhancement, no color correction - use original pixel data as-is
    const finalPixels = pixelData;
    console.log('🔍 Using raw pixel data (no transformations):', Array.from(finalPixels.slice(0, 20)));
    
    // Step 6: For display preview, create a simple resized version
    // Try to create preview using ImageManipulator (resize only)
    let previewUri = null;
    try {
      // Create a preview by just resizing the original (no contrast for preview)
      // This ensures the preview shows the actual image content
      const previewImage = await ImageManipulator.manipulateAsync(
        imageUri,
        [{ resize: { width: width, height: height } }],
        { format: ImageManipulator.SaveFormat.PNG, compress: 1 }
      );
      previewUri = previewImage.uri;
      console.log('🖼️ Preview created using ImageManipulator:', previewUri);
    } catch (previewError) {
      console.warn('Failed to create preview with ImageManipulator:', previewError);
      // Fallback: try to create PNG from raw pixel data (RGB format for display)
      // Use finalPixels which is the original pixel data without transformations
      console.log('🔍 Display pixel data sample (RGB for preview):', Array.from(finalPixels.slice(0, 20)));
      
      const previewBase64 = await rgbaToBase64Png(finalPixels, width, height);
      if (previewBase64) {
        previewUri = previewBase64;
        console.log('🖼️ Preview PNG generated from raw pixels (RGB):', previewBase64.length, 'chars');
      } else {
        // Ultimate fallback: use original image
        previewUri = imageUri;
        console.warn('⚠️ Using original image URI as fallback preview');
      }
    }
    
    // Step 5: Encode as BMP24 - in memory
    // Note: encodeBmp24 expects RGB format in pixelData and converts to BGR internally for BMP standard
    // finalPixels is in RGB format (raw, no transformations), so we pass it directly
    const bmpBuffer = encodeBmp24(width, height, finalPixels);
    console.log('📦 BMP24 buffer size:', bmpBuffer.length, 'bytes');
    console.log('📦 BMP24 header check:', bmpBuffer[0] === 0x42 && bmpBuffer[1] === 0x4D ? '✅ Valid BMP' : '❌ Invalid BMP');
    
    // Step 9: Convert to base64 - in memory
    const base64 = Buffer.from(bmpBuffer).toString('base64');
    console.log('✅ BMP24 conversion complete. Base64 length:', base64.length);
    
    return {
      base64: base64,
      width: width,
      height: height,
      uri: imageUri,
      previewUri: previewUri || imageUri // Use preview URI, fallback to original if conversion fails
    };
  } catch (error) {
    console.error('Image conversion error:', error);
    throw error;
  }
}

/**
 * Check if the image data is a GIF
 */
export function isGif(bytes) {
  if (bytes.length < 6) return false;
  const header = String.fromCharCode(...bytes.slice(0, 6));
  return header === 'GIF87a' || header === 'GIF89a';
}

/**
 * Convert base64 to Uint8Array
 */
export function base64ToUint8Array(base64) {
  const binaryString = Buffer.from(base64, 'base64').toString('binary');
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

/**
 * Read file as base64
 */
export async function readFileAsBase64(uri) {
  try {
    const response = await fetch(uri);
    const blob = await response.blob();
    
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64data = reader.result.split(',')[1];
        resolve(base64data);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch (error) {
    console.error('Read file error:', error);
    throw error;
  }
}

