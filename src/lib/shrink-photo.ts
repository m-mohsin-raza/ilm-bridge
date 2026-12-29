"use client";

const MAX_SIDE = 1600;

/** Makes a phone photo small enough to upload and turns it the right way up. Call it before readPhoto(). */
export async function shrinkPhoto(photo: File): Promise<File> {
  const image = await createImageBitmap(photo); // throws if the file is not a photo
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot resize the photo.");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.85));
  if (!blob) throw new Error("This browser cannot resize the photo.");
  return new File([blob], "register.jpg", { type: "image/jpeg" });
}

/** Cuts a square out of the middle, for the photo of a person. */
export async function squarePhoto(photo: File, side = 320): Promise<File> {
  const image = await createImageBitmap(photo); // throws if the file is not a photo
  const size = Math.min(image.width, image.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = side;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot resize the photo.");
  context.fillStyle = "#ffffff"; // a see-through picture would turn black
  context.fillRect(0, 0, side, side);
  context.drawImage(image, (image.width - size) / 2, (image.height - size) / 2, size, size, 0, 0, side, side);
  image.close();
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.85));
  if (!blob) throw new Error("This browser cannot resize the photo.");
  return new File([blob], "photo.jpg", { type: "image/jpeg" });
}
