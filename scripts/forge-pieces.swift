import Foundation
import Vision
import CoreImage
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

let fileManager = FileManager.default
let rawDir = URL(fileURLWithPath: "/Users/admin/Downloads/battle-chess/assets/raw")
let outBaseDir = URL(fileURLWithPath: "/Users/admin/Downloads/battle-chess/public/assets/pieces")
let lightDir = outBaseDir.appendingPathComponent("light")
let darkDir = outBaseDir.appendingPathComponent("dark")

try fileManager.createDirectory(at: lightDir, withIntermediateDirectories: true)
try fileManager.createDirectory(at: darkDir, withIntermediateDirectories: true)

let ciContext = CIContext(options: [.useSoftwareRenderer: false])
let pieces = ["pawn", "rook", "knight", "bishop", "queen", "king"]

func savePNG(_ cgImage: CGImage, to url: URL) throws {
    guard let dest = CGImageDestinationCreateWithURL(url as CFURL, UTType.png.identifier as CFString, 1, nil) else {
        throw NSError(domain: "Cutout", code: 1, userInfo: [NSLocalizedDescriptionKey: "Failed to create PNG destination"])
    }
    CGImageDestinationAddImage(dest, cgImage, nil)
    if !CGImageDestinationFinalize(dest) {
        throw NSError(domain: "Cutout", code: 2, userInfo: [NSLocalizedDescriptionKey: "Failed to finalize PNG"])
    }
}

/// Crop tightly to non-transparent bounding box and place onto a standardized 512x896 canvas
/// with feet anchored cleanly at bottom margin so every 3D standee sits flush on its pedestal.
func normalizeToStandeeCanvas(_ image: CGImage, targetWidth: Int = 512, targetHeight: Int = 896, bottomPad: Int = 12, topPad: Int = 24) -> CGImage? {
    let width = image.width
    let height = image.height
    let bytesPerPixel = 4
    let bytesPerRow = width * bytesPerPixel
    var pixels = [UInt8](repeating: 0, count: height * bytesPerRow)

    guard let colorSpace = CGColorSpace(name: CGColorSpace.sRGB),
          let ctx = CGContext(
            data: &pixels,
            width: width,
            height: height,
            bitsPerComponent: 8,
            bytesPerRow: bytesPerRow,
            space: colorSpace,
            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
          ) else { return nil }

    ctx.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))

    var minX = width
    var maxX = 0
    var minY = height
    var maxY = 0
    var found = false

    for y in 0..<height {
        let rowOffset = y * bytesPerRow
        for x in 0..<width {
            let a = pixels[rowOffset + x * 4 + 3]
            if a > 20 {
                if x < minX { minX = x }
                if x > maxX { maxX = x }
                if y < minY { minY = y }
                if y > maxY { maxY = y }
                found = true
            }
        }
    }

    guard found else { return image }

    let cropRect = CGRect(x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1)
    guard let cropped = image.cropping(to: cropRect) else { return image }

    let availW = CGFloat(targetWidth - 24)
    let availH = CGFloat(targetHeight - bottomPad - topPad)
    let scale = min(availW / CGFloat(cropped.width), availH / CGFloat(cropped.height))
    let drawW = CGFloat(cropped.width) * scale
    let drawH = CGFloat(cropped.height) * scale
    let drawX = (CGFloat(targetWidth) - drawW) * 0.5
    // In CoreGraphics, y = 0 is bottom! So bottomPad anchors feet at bottom cleanly.
    let drawY = CGFloat(bottomPad)

    guard let outCtx = CGContext(
        data: nil,
        width: targetWidth,
        height: targetHeight,
        bitsPerComponent: 8,
        bytesPerRow: targetWidth * 4,
        space: colorSpace,
        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
    ) else { return nil }

    outCtx.interpolationQuality = .high
    outCtx.clear(CGRect(x: 0, y: 0, width: targetWidth, height: targetHeight))
    outCtx.draw(cropped, in: CGRect(x: drawX, y: drawY, width: drawW, height: drawH))
    return outCtx.makeImage()
}

/// Transform the Radiant Ivory & Gold sprite into an Obsidian Legion (Charred Volcanic Stone & Molten Crimson/Bronze) warrior
/// while keeping every battle scar, crack, highlight, and metallic rim razor-sharp!
func forgeObsidianVariant(from lightImage: CGImage) -> CGImage? {
    let width = lightImage.width
    let height = lightImage.height
    let bytesPerRow = width * 4
    var pixels = [UInt8](repeating: 0, count: height * bytesPerRow)

    guard let colorSpace = CGColorSpace(name: CGColorSpace.sRGB),
          let ctx = CGContext(
            data: &pixels,
            width: width,
            height: height,
            bitsPerComponent: 8,
            bytesPerRow: bytesPerRow,
            space: colorSpace,
            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
          ) else { return nil }

    ctx.draw(lightImage, in: CGRect(x: 0, y: 0, width: width, height: height))

    for i in stride(from: 0, to: pixels.count, by: 4) {
        let aByte = pixels[i + 3]
        if aByte == 0 { continue }

        let a = Float(aByte) / 255.0
        // Un-premultiply RGB
        let r = min(1.0, (Float(pixels[i]) / 255.0) / a)
        let g = min(1.0, (Float(pixels[i + 1]) / 255.0) / a)
        let b = min(1.0, (Float(pixels[i + 2]) / 255.0) / a)

        let maxC = max(r, max(g, b))
        let minC = min(r, min(g, b))
        let sat = maxC > 0.001 ? (maxC - minC) / maxC : 0.0
        let lum = 0.299 * r + 0.587 * g + 0.114 * b

        // Detect warm gold trim (higher saturation + warm R > G > B) vs ivory marble stone (low saturation)
        let warmth = max(0.0, (r - b))
        let goldMask = min(1.0, max(0.0, (sat - 0.18) * 2.8) * min(1.0, warmth * 3.0))

        // Obsidian dark volcanic basalt for marble armor: preserve cracks and specular relief!
        // Darken midtones deeply into slate-obsidian (#181a22 -> #3c4252) with crisp steel edge highlights
        let relief = pow(lum, 1.55)
        let stoneR = 0.07 + relief * 0.23
        let stoneG = 0.075 + relief * 0.24
        let stoneB = 0.10 + relief * 0.30

        // Molten Crimson & Tarnished Copper-Bronze for gold armor trim & crowns!
        let metalSpec = pow(lum, 1.15)
        let metalR = min(1.0, 0.22 + metalSpec * 0.86)
        let metalG = min(1.0, 0.05 + metalSpec * 0.26)
        let metalB = min(1.0, 0.06 + metalSpec * 0.18)

        let outR = stoneR * (1.0 - goldMask) + metalR * goldMask
        let outG = stoneG * (1.0 - goldMask) + metalG * goldMask
        let outB = stoneB * (1.0 - goldMask) + metalB * goldMask

        // Re-premultiply
        pixels[i]     = UInt8(max(0, min(255, Int(outR * a * 255.0))))
        pixels[i + 1] = UInt8(max(0, min(255, Int(outG * a * 255.0))))
        pixels[i + 2] = UInt8(max(0, min(255, Int(outB * a * 255.0))))
    }

    return ctx.makeImage()
}

for piece in pieces {
    let inputURL = rawDir.appendingPathComponent("\(piece).webp")
    guard let ciInput = CIImage(contentsOf: inputURL) else {
        fatalError("Could not read \(inputURL.path)")
    }

    let handler = VNImageRequestHandler(ciImage: ciInput, options: [:])
    let request = VNGenerateForegroundInstanceMaskRequest()
    try handler.perform([request])

    guard let result = request.results?.first else {
        fatalError("No foreground mask found for \(piece)")
    }

    let maskPixelBuffer = try result.generateScaledMaskForImage(forInstances: result.allInstances, from: handler)
    let maskCI = CIImage(cvPixelBuffer: maskPixelBuffer)

    // Apply mask cleanly against transparent background
    let clearBG = CIImage(color: CIColor(red: 0, green: 0, blue: 0, alpha: 0)).cropped(to: ciInput.extent)
    guard let blend = CIFilter(name: "CIBlendWithMask", parameters: [
        kCIInputImageKey: ciInput,
        kCIInputBackgroundImageKey: clearBG,
        kCIInputMaskImageKey: maskCI
    ]), let maskedCI = blend.outputImage else {
        fatalError("Failed to blend mask for \(piece)")
    }

    guard let rawCutoutCG = ciContext.createCGImage(maskedCI, from: ciInput.extent),
          let normalizedLight = normalizeToStandeeCanvas(rawCutoutCG),
          let normalizedDark = forgeObsidianVariant(from: normalizedLight) else {
        fatalError("Failed to normalize/forge \(piece)")
    }

    let lightURL = lightDir.appendingPathComponent("\(piece).png")
    let darkURL = darkDir.appendingPathComponent("\(piece).png")
    try savePNG(normalizedLight, to: lightURL)
    try savePNG(normalizedDark, to: darkURL)
    print("✓ Forged \(piece): light + obsidian (\(normalizedLight.width)x\(normalizedLight.height))")
}
