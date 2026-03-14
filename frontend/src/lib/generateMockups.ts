/**
 * Canvas API mockup generator — composites real logo onto professional business card templates.
 * Generates 3 views: Front, Back, Perspective.
 */

interface BrandColors {
  primary: { hex: string };
  secondary: { hex: string };
  accent: { hex: string };
  neutral: { hex: string };
}

function hexToRgba(hex: string, alpha = 1): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number, r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawLogoFit(
  ctx: CanvasRenderingContext2D,
  logo: HTMLImageElement,
  cx: number, cy: number, maxW: number, maxH: number
) {
  const scale = Math.min(maxW / logo.width, maxH / logo.height);
  const w = logo.width * scale;
  const h = logo.height * scale;
  ctx.drawImage(logo, cx - w / 2, cy - h / 2, w, h);
}

// ─── BUSINESS CARD FRONT ───
async function generateCardFront(
  logo: HTMLImageElement,
  brandName: string,
  colors: BrandColors,
  fontFamily: string
): Promise<string> {
  const W = 1200, H = 700;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  // Elegant background
  ctx.fillStyle = "#f0ece6";
  ctx.fillRect(0, 0, W, H);

  // Card shadow
  ctx.fillStyle = "rgba(0,0,0,0.06)";
  drawRoundedRect(ctx, 112, 112, 976, 476, 16);
  ctx.fill();

  // Card body
  const cx = 100, cy = 100, cw = 976, ch = 476;
  ctx.fillStyle = "#ffffff";
  drawRoundedRect(ctx, cx, cy, cw, ch, 16);
  ctx.fill();

  // Left accent bar
  ctx.fillStyle = colors.primary.hex;
  drawRoundedRect(ctx, cx, cy, 8, ch, 16);
  ctx.fill();
  ctx.fillRect(cx + 4, cy, 4, ch);

  // Logo
  drawLogoFit(ctx, logo, cx + 180, cy + ch / 2 - 40, 200, 160);

  // Brand name
  ctx.fillStyle = "#1a1a1a";
  ctx.font = `bold 42px '${fontFamily}', 'Manrope', sans-serif`;
  ctx.textAlign = "left";
  ctx.fillText(brandName, cx + 360, cy + 170);

  // Divider
  ctx.fillStyle = colors.primary.hex;
  ctx.fillRect(cx + 360, cy + 190, 80, 3);

  // Info lines
  ctx.fillStyle = "#666666";
  ctx.font = `400 20px '${fontFamily}', 'Manrope', sans-serif`;
  ctx.fillText("info@" + brandName.toLowerCase().replace(/\s+/g, "") + ".com", cx + 360, cy + 250);
  ctx.fillText("+39 000 000 0000", cx + 360, cy + 285);
  ctx.fillText("www." + brandName.toLowerCase().replace(/\s+/g, "") + ".com", cx + 360, cy + 320);

  // Bottom color strip
  const stripW = cw / 4;
  [colors.primary.hex, colors.secondary.hex, colors.accent.hex, colors.neutral.hex].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(cx + i * stripW, cy + ch - 12, stripW, 12);
  });

  return canvas.toDataURL("image/png");
}

// ─── BUSINESS CARD BACK ───
async function generateCardBack(
  logo: HTMLImageElement,
  brandName: string,
  colors: BrandColors,
  fontFamily: string
): Promise<string> {
  const W = 1200, H = 700;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  // Background
  ctx.fillStyle = "#f0ece6";
  ctx.fillRect(0, 0, W, H);

  // Card shadow
  ctx.fillStyle = "rgba(0,0,0,0.06)";
  drawRoundedRect(ctx, 112, 112, 976, 476, 16);
  ctx.fill();

  // Card body — brand color
  const cx = 100, cy = 100, cw = 976, ch = 476;
  const grad = ctx.createLinearGradient(cx, cy, cx + cw, cy + ch);
  grad.addColorStop(0, colors.primary.hex);
  grad.addColorStop(1, colors.secondary.hex);
  ctx.fillStyle = grad;
  drawRoundedRect(ctx, cx, cy, cw, ch, 16);
  ctx.fill();

  // Subtle pattern
  ctx.fillStyle = hexToRgba("#ffffff", 0.04);
  for (let i = 0; i < 20; i++) {
    ctx.fillRect(cx, cy + i * 24, cw, 1);
  }

  // Centered logo (white bg circle)
  ctx.fillStyle = "rgba(255,255,255,0.15)";
  ctx.beginPath();
  ctx.arc(cx + cw / 2, cy + ch / 2 - 20, 100, 0, Math.PI * 2);
  ctx.fill();

  drawLogoFit(ctx, logo, cx + cw / 2, cy + ch / 2 - 20, 140, 120);

  // Brand name below
  ctx.fillStyle = "#ffffff";
  ctx.font = `bold 36px '${fontFamily}', 'Manrope', sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText(brandName, cx + cw / 2, cy + ch / 2 + 100);

  // Tagline
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.font = `400 18px '${fontFamily}', 'Manrope', sans-serif`;
  ctx.fillText("Your brand, your story.", cx + cw / 2, cy + ch / 2 + 135);

  return canvas.toDataURL("image/png");
}

// ─── BUSINESS CARD PERSPECTIVE (Stacked) ───
async function generateCardPerspective(
  logo: HTMLImageElement,
  brandName: string,
  colors: BrandColors,
  fontFamily: string
): Promise<string> {
  const W = 1200, H = 800;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  // Background
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, "#e8e4df");
  bgGrad.addColorStop(1, "#d4d0cb");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Back card (rotated slightly, behind)
  ctx.save();
  ctx.translate(W / 2, H / 2 + 30);
  ctx.rotate(-0.06);

  // Shadow
  ctx.fillStyle = "rgba(0,0,0,0.08)";
  drawRoundedRect(ctx, -430, -210, 860, 420, 16);
  ctx.fill();

  // Card body - gradient
  const backGrad = ctx.createLinearGradient(-430, 0, 430, 0);
  backGrad.addColorStop(0, colors.primary.hex);
  backGrad.addColorStop(1, colors.secondary.hex);
  ctx.fillStyle = backGrad;
  drawRoundedRect(ctx, -430, -210, 860, 420, 16);
  ctx.fill();

  // Logo on back
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.beginPath();
  ctx.arc(0, -10, 80, 0, Math.PI * 2);
  ctx.fill();
  drawLogoFit(ctx, logo, 0, -10, 110, 90);

  ctx.fillStyle = "#ffffff";
  ctx.font = `bold 28px '${fontFamily}', 'Manrope', sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText(brandName, 0, 90);

  ctx.restore();

  // Front card (on top)
  ctx.save();
  ctx.translate(W / 2, H / 2 - 20);
  ctx.rotate(0.04);

  // Shadow
  ctx.fillStyle = "rgba(0,0,0,0.1)";
  drawRoundedRect(ctx, -428, -208, 856, 416, 16);
  ctx.fill();

  // White card
  ctx.fillStyle = "#ffffff";
  drawRoundedRect(ctx, -430, -210, 860, 420, 16);
  ctx.fill();

  // Left accent
  ctx.fillStyle = colors.primary.hex;
  ctx.fillRect(-430, -210, 8, 420);

  // Logo
  drawLogoFit(ctx, logo, -250, -10, 160, 130);

  // Name
  ctx.fillStyle = "#1a1a1a";
  ctx.font = `bold 34px '${fontFamily}', 'Manrope', sans-serif`;
  ctx.textAlign = "left";
  ctx.fillText(brandName, -80, -50);

  // Divider
  ctx.fillStyle = colors.primary.hex;
  ctx.fillRect(-80, -30, 60, 3);

  // Info
  ctx.fillStyle = "#888888";
  ctx.font = `400 18px '${fontFamily}', 'Manrope', sans-serif`;
  ctx.fillText("info@" + brandName.toLowerCase().replace(/\s+/g, "") + ".com", -80, 20);
  ctx.fillText("www." + brandName.toLowerCase().replace(/\s+/g, "") + ".com", -80, 50);

  // Bottom strip
  const stripW = 860 / 4;
  [colors.primary.hex, colors.secondary.hex, colors.accent.hex, colors.neutral.hex].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(-430 + i * stripW, 200, stripW, 10);
  });

  ctx.restore();

  return canvas.toDataURL("image/png");
}

/**
 * Generate 3 business card views using Canvas API with real logo.
 */
export async function generateBrandMockups(
  logoUrl: string,
  brandName: string,
  colors: BrandColors,
  fontFamily = "Manrope"
): Promise<string[]> {
  const logo = await loadImage(logoUrl);

  const [front, back, perspective] = await Promise.all([
    generateCardFront(logo, brandName, colors, fontFamily),
    generateCardBack(logo, brandName, colors, fontFamily),
    generateCardPerspective(logo, brandName, colors, fontFamily),
  ]);

  return [front, back, perspective];
}
