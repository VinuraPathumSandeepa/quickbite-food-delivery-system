export async function cropProfilePhoto(file, x = 50, y = 50) {
  if (!file || file.size > 5 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Choose a JPEG, PNG, or WebP photo up to 5 MB.");
  }
  const image = await createImageBitmap(file);
  try {
    if (image.width > 4096 || image.height > 4096 || image.width * image.height > 12_000_000) {
      throw new Error("Choose a photo smaller than 4096 pixels and 12 megapixels.");
    }
    const side = Math.min(image.width, image.height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const context = canvas.getContext("2d");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, 256, 256);
    context.drawImage(image, (image.width - side) * x / 100, (image.height - side) * y / 100, side, side, 0, 0, 256, 256);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
    if (!blob) throw new Error("Could not crop this photo. Please try another.");
    return new File([blob], "profile-photo.jpg", { type: "image/jpeg" });
  } finally {
    image.close();
  }
}
